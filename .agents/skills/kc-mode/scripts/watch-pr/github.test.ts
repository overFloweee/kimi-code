import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ChecksUnavailable,
  WatcherQueryError,
  buildReviewThreads,
  evaluateCodexReview,
  mapRollupNode,
  orderStack,
  parseFastCheck,
  parsePullRequest,
  parseReviewThreadPage,
  resolveChecks,
  resolveContext,
  resolveReviewThreads,
} from "./github.mts";
import {
  fakeReader,
  failedCheck,
  passingCheck,
  pendingCheck,
} from "./fakes.test-helper.mts";
import { parsePrNumber } from "./types.mts";

const context = {
  owner: "owner",
  repo: "repo",
  number: parsePrNumber(42),
};

describe("checks fallback chain", () => {
  it("uses a non-empty fast-path result without a rollup query", async () => {
    const reader = fakeReader({
      fastPath: { kind: "checks", checks: [passingCheck("fast")] },
    });
    const read = await resolveChecks(reader, context);
    expect(read.source).toBe("gh-pr-checks");
    expect(read.checks.map((check) => check.name)).toEqual(["fast"]);
    expect(reader.calls).toEqual(["checksFastPath"]);
  });

  it("paginates GraphQL when the fast path is unusable", async () => {
    const reader = fakeReader({
      fastPath: { kind: "unusable", exitCode: 8, stderr: "" },
      rollupPages: [
        { checks: [passingCheck("first")], endCursor: "next" },
        { checks: [failedCheck("second")], endCursor: null },
      ],
    });
    const read = await resolveChecks(reader, context);
    expect(read.source).toBe("graphql-rollup");
    expect(read.checks.map((check) => check.name)).toEqual(["first", "second"]);
    expect(reader.calls).toEqual([
      "checksFastPath",
      "checkRollupPage:null",
      "checkRollupPage:next",
    ]);
  });

  it("falls back when valid fast-path JSON represented an empty list", async () => {
    const reader = fakeReader({
      fastPath: { kind: "checks", checks: [] },
      rollupPages: [{ checks: [pendingCheck("fallback")], endCursor: null }],
    });
    expect((await resolveChecks(reader, context)).checks[0].name).toBe(
      "fallback"
    );
    expect(reader.calls).toEqual(["checksFastPath", "checkRollupPage:null"]);
  });

  it("fails closed when both paths are empty", async () => {
    const reader = fakeReader({
      fastPath: {
        kind: "unusable",
        exitCode: 8,
        stderr: "credential cannot read checks",
      },
    });
    await expect(resolveChecks(reader, context)).rejects.toBeInstanceOf(
      ChecksUnavailable
    );
    expect(reader.calls).toEqual(["checksFastPath", "checkRollupPage:null"]);
  });
});

describe("rollup node mapping", () => {
  it("maps terminal and non-terminal CheckRun states fail closed", () => {
    const cases = [
      ["IN_PROGRESS", null, "pending", "PENDING"],
      ["COMPLETED", "SUCCESS", "passed", "SUCCESS"],
      ["COMPLETED", "NEUTRAL", "skipped", "NEUTRAL"],
      ["COMPLETED", "SKIPPED", "skipped", "SKIPPED"],
      ["COMPLETED", "ACTION_REQUIRED", "failed", "ACTION_REQUIRED"],
      ["COMPLETED", "TIMED_OUT", "failed", "FAILURE"],
      ["COMPLETED", "FUTURE_VALUE", "failed", "FAILURE"],
    ] as const;
    for (const [status, conclusion, kind, reportedState] of cases) {
      expect(
        mapRollupNode({
          __typename: "CheckRun",
          name: "ci",
          status,
          conclusion,
        })
      ).toMatchObject({ kind, reportedState });
    }
  });

  it("classifies an in-progress Code Review Gate from the rollup as the gate", () => {
    expect(
      mapRollupNode({
        __typename: "CheckRun",
        name: "Code Review Gate",
        status: "IN_PROGRESS",
        conclusion: null,
      })
    ).toMatchObject({ kind: "code-review-gate" });
    expect(
      mapRollupNode({
        __typename: "StatusContext",
        context: "Code Review Gate",
        state: "PENDING",
      })
    ).toMatchObject({ kind: "code-review-gate" });
  });

  it("classifies a Code Review Gate waiting on an owner approval as the gate", () => {
    expect(
      mapRollupNode({
        __typename: "CheckRun",
        name: "Code Review Gate",
        status: "COMPLETED",
        conclusion: "ACTION_REQUIRED",
        description: "1 of 2 policies",
      })
    ).toMatchObject({
      kind: "code-review-gate",
      reportedState: "ACTION_REQUIRED",
    });
  });

  it("classifies a fast-path Code Review Gate waiting on an owner approval as the gate", () => {
    expect(
      parseFastCheck({
        name: "Code Review Gate",
        state: "ACTION_REQUIRED",
        bucket: "fail",
      })
    ).toMatchObject({
      kind: "code-review-gate",
      reportedState: "ACTION_REQUIRED",
    });
    expect(
      parseFastCheck({ name: "ci", state: "ACTION_REQUIRED", bucket: "fail" })
    ).toMatchObject({ kind: "failed", reportedState: "ACTION_REQUIRED" });
  });

  it("maps StatusContext states and drops unknown typenames", () => {
    expect(
      mapRollupNode({
        __typename: "StatusContext",
        context: "ci",
        state: "EXPECTED",
      })
    ).toMatchObject({ kind: "pending", reportedState: "PENDING" });
    expect(
      mapRollupNode({
        __typename: "StatusContext",
        context: "ci",
        state: "FUTURE_VALUE",
      })
    ).toMatchObject({ kind: "failed", reportedState: "FUTURE_VALUE" });
    expect(mapRollupNode({ __typename: "FutureNode" })).toBeNull();
  });
});

describe("closed enum parsing", () => {
  const rawPullRequest = {
    mergeable: "MERGEABLE",
    mergeStateStatus: "CLEAN",
    reviewDecision: "APPROVED",
    headRefOid: "head",
    headRefName: "feature",
    baseRefName: "main",
    state: "OPEN",
    mergedAt: null,
    isDraft: false,
  };

  it("accepts mergeStateStatus CONFLICTING", () => {
    expect(
      parsePullRequest(
        { ...rawPullRequest, mergeStateStatus: "CONFLICTING" },
        context
      ).mergeStateStatus
    ).toBe("CONFLICTING");
  });

  it("reads gh's empty reviewDecision as no decision rather than a parse failure", () => {
    expect(
      parsePullRequest({ ...rawPullRequest, reviewDecision: "" }, context)
        .reviewDecision
    ).toBeNull();
  });

  it("still rejects an unknown reviewDecision", () => {
    expect(() =>
      parsePullRequest({ ...rawPullRequest, reviewDecision: "MAYBE" }, context)
    ).toThrow(WatcherQueryError);
  });

  it("rejects unknown enum values as retryable errors carrying the raw value", () => {
    let caught: unknown = null;
    try {
      parsePullRequest(
        { ...rawPullRequest, mergeStateStatus: "FUTURE_STATE" },
        context
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(WatcherQueryError);
    expect((caught as WatcherQueryError).failure).toMatchObject({
      kind: "missing-key",
      retryable: true,
      rawValue: '"FUTURE_STATE"',
    });
  });
});

it("annotates Bugbot threads with distinct review-pass counts", () => {
  const response = {
    data: {
      repository: {
        pullRequest: {
          reviewThreads: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [
              {
                id: "one",
                isResolved: false,
                comments: {
                  nodes: [
                    {
                      body: "RUN_ID: run-1",
                      createdAt: "now",
                      path: "a.ts",
                      line: 1,
                      author: { login: "bugbot" },
                    },
                  ],
                },
              },
              {
                id: "two",
                isResolved: false,
                comments: {
                  nodes: [
                    {
                      body: "CURSOR_AUTOMATION_ID: run-2 severity high",
                      createdAt: "now",
                      path: null,
                      line: null,
                      author: { login: "cursor" },
                    },
                  ],
                },
              },
              {
                id: "resolved",
                isResolved: true,
                comments: {
                  nodes: [
                    {
                      body: "RUN_ID: run-3",
                      createdAt: "now",
                      path: null,
                      line: null,
                      author: { login: "bugbot" },
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    },
  };
  const threads = buildReviewThreads(parseReviewThreadPage(response).threads);
  expect(threads).toHaveLength(2);
  expect(threads.map((thread) => thread.isBugbot)).toEqual([true, true]);
  expect(threads.map((thread) => thread.bugbotReviewPasses)).toEqual([3, 3]);
});

describe("review thread pagination", () => {
  const thread = (id: string, resolved = false) => ({
    id,
    firstComment: {
      authorLogin: "someone",
      body: "please fix",
      path: "a.ts",
      line: 1,
      createdAt: "now",
    },
    resolved,
  });

  it("keeps walking pages until the cursor is exhausted", async () => {
    const reader = fakeReader({
      threadPages: [
        { threads: [thread("one")], endCursor: "next" },
        { threads: [thread("two")], endCursor: "last" },
        { threads: [thread("three")], endCursor: null },
      ],
    });
    const threads = await resolveReviewThreads(reader, context);
    expect(threads.map((item) => item.id)).toEqual(["one", "two", "three"]);
    expect(reader.calls).toEqual([
      "reviewThreadPage:null",
      "reviewThreadPage:next",
      "reviewThreadPage:last",
    ]);
  });

  it("sees an unresolved thread that sits past the first page", async () => {
    const reader = fakeReader({
      threadPages: [
        { threads: [thread("early", true)], endCursor: "next" },
        { threads: [thread("late")], endCursor: null },
      ],
    });
    const threads = await resolveReviewThreads(reader, context);
    expect(threads.map((item) => item.id)).toEqual(["late"]);
  });

  it("stops after a single page when the cursor is exhausted", async () => {
    const reader = fakeReader({
      threadPages: [{ threads: [thread("only")], endCursor: null }],
    });
    expect((await resolveReviewThreads(reader, context)).length).toBe(1);
    expect(reader.calls).toEqual(["reviewThreadPage:null"]);
  });

  it("counts Bugbot review passes across every page", async () => {
    const bugbot = (id: string, runId: string) => ({
      id,
      firstComment: {
        authorLogin: "bugbot",
        body: `RUN_ID: ${runId}`,
        path: "a.ts",
        line: 1,
        createdAt: "now",
      },
      resolved: false,
    });
    const reader = fakeReader({
      threadPages: [
        { threads: [bugbot("one", "run-1")], endCursor: "next" },
        { threads: [bugbot("two", "run-2")], endCursor: null },
      ],
    });
    const threads = await resolveReviewThreads(reader, context);
    expect(threads.map((item) => item.bugbotReviewPasses)).toEqual([2, 2]);
  });

  it("drops resolved threads from later pages too", async () => {
    const reader = fakeReader({
      threadPages: [
        { threads: [thread("one")], endCursor: "next" },
        { threads: [thread("two", true)], endCursor: null },
      ],
    });
    expect(
      (await resolveReviewThreads(reader, context)).map((item) => item.id)
    ).toEqual(["one"]);
  });

  it("rejects a page that omits pageInfo instead of assuming one page", async () => {
    const response = {
      data: {
        repository: {
          pullRequest: { reviewThreads: { nodes: [] } },
        },
      },
    };
    expect(() => parseReviewThreadPage(response)).toThrow(WatcherQueryError);
  });
});

describe("context and stack discovery", () => {
  it("returns a fully explicit context without any reader call", async () => {
    const reader = fakeReader();
    expect(
      await resolveContext({
        reader,
        owner: "explicit",
        repo: "repo",
        pr: context.number,
      })
    ).toEqual({ owner: "explicit", repo: "repo", number: context.number });
    expect(reader.calls).toEqual([]);
  });

  it("uses the local origin before currentPr for an explicit number", async () => {
    const reader = fakeReader({ origin: { owner: "local", repo: "checkout" } });
    expect(
      await resolveContext({
        reader,
        owner: null,
        repo: null,
        pr: context.number,
      })
    ).toEqual({ owner: "local", repo: "checkout", number: context.number });
    expect(reader.calls).toEqual(["originRepo"]);
  });

  it("passes repository overrides into currentPr when --pr is omitted", async () => {
    const base = fakeReader({
      current: { owner: "local", repo: "checkout", number: parsePrNumber(7) },
    });
    const reader = {
      ...base,
      async currentPr(
        pr: ReturnType<typeof parsePrNumber> | null,
        repository?: { readonly owner: string; readonly repo: string } | null
      ) {
        await base.currentPr(pr, repository);
        return repository?.owner === "target" && repository.repo === "project"
          ? { owner: "target", repo: "project", number: parsePrNumber(19) }
          : { owner: "local", repo: "checkout", number: parsePrNumber(7) };
      },
    };
    expect(
      await resolveContext({
        reader,
        owner: "target",
        repo: "project",
        pr: null,
      })
    ).toEqual({ owner: "target", repo: "project", number: parsePrNumber(19) });
    expect(base.calls).toEqual(["currentPr:target/project"]);
  });

  it("orders the connected stack bottom-to-top", () => {
    const ordered = orderStack(context, [
      {
        number: parsePrNumber(41),
        headRefName: "base-feature",
        isCrossRepository: false,
        baseRefName: "main",
      },
      {
        number: context.number,
        headRefName: "feature",
        isCrossRepository: false,
        baseRefName: "base-feature",
      },
      {
        number: parsePrNumber(43),
        headRefName: "upstack",
        isCrossRepository: false,
        baseRefName: "feature",
      },
    ]);
    expect(ordered.map((item) => Number(item.number))).toEqual([41, 42, 43]);
  });
  it("does not use a fork's same-named head as a stack parent", () => {
    const ordered = orderStack(context, [
      { number: parsePrNumber(41), headRefName: "base-feature", baseRefName: "main", isCrossRepository: true },
      { number: context.number, headRefName: "feature", baseRefName: "base-feature", isCrossRepository: false },
    ]);
    expect(ordered.map((item) => Number(item.number))).toEqual([42]);
  });

  it("does not attach upstream branch children to a fork head", () => {
    const ordered = orderStack(context, [
      { number: context.number, headRefName: "feature", baseRefName: "main", isCrossRepository: true },
      { number: parsePrNumber(43), headRefName: "upstack", baseRefName: "feature", isCrossRepository: false },
    ]);
    expect(ordered.map((item) => Number(item.number))).toEqual([42]);
  });

  it("reports a non-retryable cyclic-stack error when two same-repository open PRs form a base/head cycle", () => {
    let caught: unknown = null;
    try {
      orderStack(context, [
        {
          number: parsePrNumber(41),
          headRefName: "branch-a",
          baseRefName: "branch-b",
          isCrossRepository: false,
        },
        {
          number: context.number,
          headRefName: "branch-b",
          baseRefName: "branch-a",
          isCrossRepository: false,
        },
      ]);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(WatcherQueryError);
    expect((caught as WatcherQueryError).failure).toMatchObject({
      kind: "cyclic-stack",
      retryable: false,
    });
  });

  it("terminates when an unrelated fork opens main against main", () => {
    const program = `import { orderStack } from ${JSON.stringify(import.meta.dirname + "/github.mts")};
      console.log(JSON.stringify(orderStack(${JSON.stringify(context)}, [
        { number: 41, headRefName: "main", baseRefName: "main", isCrossRepository: true },
        { number: 42, headRefName: "feature", baseRefName: "main", isCrossRepository: false }
      ])));`;
    const child = spawnSync(process.execPath, ["--input-type=module", "-e", program], { encoding: "utf8", timeout: 2000 });
    expect(child.error).toBeUndefined();
    expect(child.status).toBe(0);
    expect(JSON.parse(child.stdout).map((item: { number: number }) => item.number)).toEqual([42]);
  });

  it("requests and parses fork identity from gh before stack discovery", () => {
    const directory = mkdtempSync(join(tmpdir(), "watch-pr-fork-"));
    try {
      writeFileSync(join(directory, "gh"), `#!/bin/sh
case "$*" in
  *number,headRefName,baseRefName,isCrossRepository*) ;;
  *) exit 2 ;;
esac
printf '%s\\n' '[{"number":42,"headRefName":"feature","baseRefName":"main","isCrossRepository":true}]'
`, { mode: 0o755 });
      const program = `import { GhGitHubReader } from ${JSON.stringify(import.meta.dirname + "/github.mts")};
        console.log(JSON.stringify(await new GhGitHubReader().openPullRequests({ owner: "owner", repo: "repo" })));`;
      const child = spawnSync(process.execPath, ["--input-type=module", "-e", program], {
        encoding: "utf8", timeout: 2000,
        env: { ...process.env, PATH: directory + ":" + process.env.PATH },
      });
      expect(child.error).toBeUndefined();
      expect(child.status).toBe(0);
      expect(JSON.parse(child.stdout)).toEqual([
        { number: 42, headRefName: "feature", baseRefName: "main", isCrossRepository: true },
      ]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("paginates GraphQL open pull requests when gh pr list hits the 300-PR cap", () => {
    const directory = mkdtempSync(join(tmpdir(), "watch-pr-cap-"));
    try {
      const cappedList = Array.from({ length: 300 }, (_, i) => ({
        number: i + 10,
        headRefName: `b-${i + 10}`,
        baseRefName: "main",
        isCrossRepository: false,
      }));
      const page1 = {
        data: {
          repository: {
            pullRequests: {
              pageInfo: { hasNextPage: true, endCursor: "c1" },
              nodes: cappedList,
            },
          },
        },
      };
      const page2 = {
        data: {
          repository: {
            pullRequests: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  number: 1,
                  headRefName: "seed-head",
                  baseRefName: "main",
                  isCrossRepository: false,
                },
                {
                  number: 2,
                  headRefName: "child-head",
                  baseRefName: "seed-head",
                  isCrossRepository: false,
                },
              ],
            },
          },
        },
      };
      writeFileSync(join(directory, "list.json"), JSON.stringify(cappedList));
      writeFileSync(join(directory, "page1.json"), JSON.stringify(page1));
      writeFileSync(join(directory, "page2.json"), JSON.stringify(page2));
      writeFileSync(
        join(directory, "gh"),
        `#!/bin/sh
case "$*" in
  *"pr list"*) cat "${directory}/list.json" ;;
  *"after=c1"*) cat "${directory}/page2.json" ;;
  *"graphql"*) cat "${directory}/page1.json" ;;
  *) exit 2 ;;
esac
`,
        { mode: 0o755 }
      );
      const program = `import { GhGitHubReader, discoverStack } from ${JSON.stringify(import.meta.dirname + "/github.mts")};
        import { parsePrNumber } from ${JSON.stringify(import.meta.dirname + "/types.mts")};
        const stack = await discoverStack(new GhGitHubReader(), { owner: "owner", repo: "repo", number: parsePrNumber(1) });
        console.log(JSON.stringify(stack.map((p) => Number(p.number))));`;
      const child = spawnSync(
        process.execPath,
        ["--input-type=module", "-e", program],
        {
          encoding: "utf8",
          timeout: 3000,
          env: { ...process.env, PATH: directory + ":" + process.env.PATH },
        }
      );
      expect(child.error).toBeUndefined();
      expect(child.status).toBe(0);
      expect(JSON.parse(child.stdout)).toEqual([1, 2]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

});

describe("Codex review threads and state evaluation", () => {
  const headSha = "40c8b02b001f9f1229a4a1c7a9d48c3365cac6ec";
  const prevSha = "1111111b001f9f1229a4a1c7a9d48c3365cac6ec";

  it("extracts databaseId, url, isOutdated, and isCodex from review threads", () => {
    const response = {
      data: {
        repository: {
          pullRequest: {
            reviewThreads: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  id: "PRRT_codex_1",
                  isResolved: false,
                  isOutdated: true,
                  comments: {
                    nodes: [
                      {
                        databaseId: 987654,
                        body: "P1: race condition on close",
                        createdAt: "2026-12-21T05:45:00Z",
                        path: "src/server.ts",
                        line: 42,
                        url: "https://github.com/owner/repo/pull/42#discussion_r987654",
                        author: { login: "chatgpt-codex-connector[bot]" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        },
      },
    };
    const threads = buildReviewThreads(parseReviewThreadPage(response).threads);
    expect(threads).toEqual([
      {
        id: "PRRT_codex_1",
        firstComment: {
          commentId: 987654,
          authorLogin: "chatgpt-codex-connector[bot]",
          body: "P1: race condition on close",
          path: "src/server.ts",
          line: 42,
          url: "https://github.com/owner/repo/pull/42#discussion_r987654",
          createdAt: "2026-12-21T05:45:00Z",
        },
        outdated: true,
        isCodex: true,
        isBugbot: false,
        bugbotReviewPasses: 0,
      },
    ]);
  });

  it("detects same-second @codex review requests as requested", () => {
    const status = evaluateCodexReview({
      headRefOid: headSha,
      observedAt: "2026-12-21T05:41:15Z",
      signals: {
        headCommittedAt: "2026-12-21T05:41:12Z",
        comments: [
          {
            authorLogin: "author",
            body: "@codex review",
            createdAt: "2026-12-21T05:41:12Z",
            url: null,
          },
        ],
        reviews: [],
      },
    });
    expect(status.headState).toBe("requested");
    expect(status.rounds).toBe(0);
  });

  it("ignores @codex review comments already consumed by an earlier commit review", () => {
    const status = evaluateCodexReview({
      headRefOid: headSha,
      observedAt: "2026-12-21T06:00:00Z",
      signals: {
        headCommittedAt: "2026-12-21T05:40:00Z",
        comments: [
          {
            authorLogin: "author",
            body: "@codex review",
            createdAt: "2026-12-21T05:45:00Z",
            url: null,
          },
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            body: [
              "<!-- codex-pull-request-review-summary -->",
              `<!-- codex-review-state:v1 {"code_review":{"commit_sha":"${prevSha}","has_any_findings":true,"has_unresolved_findings":false,"status":"completed"}} -->`,
              "| 📝 **Code Review** | ✅ **Completed** <relative-time datetime=\"2026-12-21T05:47:00Z\">Dec 21</relative-time> | `1111111` | Manual request |",
            ].join("\n"),
            createdAt: "2026-12-21T05:30:00Z",
            url: "https://github.com/owner/repo/pull/42#issuecomment-1",
          },
        ],
        reviews: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            commitOid: prevSha,
            submittedAt: "2026-12-21T05:46:55Z",
            url: "https://github.com/owner/repo/pull/42#pullrequestreview-1",
          },
        ],
      },
    });
    expect(status.headState).toBe("not-requested");
    expect(status.rounds).toBe(1);
  });

  it("resolves silent clean immediately from codex-review-state:v1 and counts silent rounds", () => {
    const status = evaluateCodexReview({
      headRefOid: headSha,
      observedAt: "2026-12-21T05:50:05Z",
      signals: {
        headCommittedAt: "2026-12-21T05:48:00Z",
        comments: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            body: [
              "<!-- codex-pull-request-review-summary -->",
              `<!-- codex-review-state:v1 {"code_review":{"commit_sha":"${headSha}","has_any_findings":false,"has_unresolved_findings":false,"status":"completed"}} -->`,
              "| 📝 **Code Review** | ✅ **Completed** <relative-time datetime=\"2026-12-21T05:50:00Z\">Dec 21</relative-time> | `40c8b02` | Manual request |",
            ].join("\n"),
            createdAt: "2026-12-21T05:30:00Z",
            url: "https://github.com/owner/repo/pull/42#issuecomment-1",
          },
        ],
        reviews: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            commitOid: prevSha,
            submittedAt: "2026-12-21T05:35:00Z",
            url: "https://github.com/owner/repo/pull/42#pullrequestreview-1",
          },
        ],
      },
    });
    expect(status).toMatchObject({
      headState: "reviewed",
      rounds: 2,
      result: {
        kind: "clean",
        via: "summary",
        commit: headSha,
      },
    });
  });

  it("waits 30s on table-only Completed summary before declaring silent clean, and detects running/failed", () => {
    const tableBody = (stateLabel: "Running" | "Completed" | "Failed") =>
      [
        "<!-- codex-pull-request-review-summary -->",
        `| 📝 **Code Review** | **${stateLabel}** <relative-time datetime="2026-12-21T05:50:00Z">Dec 21</relative-time> | \`40c8b02\` | Manual request |`,
      ].join("\n");

    const withinGrace = evaluateCodexReview({
      headRefOid: headSha,
      observedAt: "2026-12-21T05:50:20Z",
      signals: {
        headCommittedAt: "2026-12-21T05:48:00Z",
        comments: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            body: tableBody("Completed"),
            createdAt: "2026-12-21T05:30:00Z",
            url: "https://github.com/owner/repo/pull/42#issuecomment-1",
          },
        ],
        reviews: [],
      },
    });
    expect(withinGrace.headState).toBe("running");

    const afterGrace = evaluateCodexReview({
      headRefOid: headSha,
      observedAt: "2026-12-21T05:50:31Z",
      signals: {
        headCommittedAt: "2026-12-21T05:48:00Z",
        comments: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            body: tableBody("Completed"),
            createdAt: "2026-12-21T05:30:00Z",
            url: "https://github.com/owner/repo/pull/42#issuecomment-1",
          },
        ],
        reviews: [],
      },
    });
    expect(afterGrace).toMatchObject({
      headState: "reviewed",
      rounds: 1,
      result: { kind: "clean", via: "summary" },
    });

    const failed = evaluateCodexReview({
      headRefOid: headSha,
      observedAt: "2026-12-21T05:50:31Z",
      signals: {
        headCommittedAt: "2026-12-21T05:48:00Z",
        comments: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            body: tableBody("Failed"),
            createdAt: "2026-12-21T05:30:00Z",
            url: "https://github.com/owner/repo/pull/42#issuecomment-1",
          },
        ],
        reviews: [],
      },
    });
    expect(failed.headState).toBe("failed");

    const retriedAfterFailure = evaluateCodexReview({
      headRefOid: headSha,
      observedAt: "2026-12-21T05:51:10Z",
      signals: {
        headCommittedAt: "2026-12-21T05:48:00Z",
        comments: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            body: tableBody("Failed"),
            createdAt: "2026-12-21T05:30:00Z",
            url: "https://github.com/owner/repo/pull/42#issuecomment-1",
          },
          {
            authorLogin: "author",
            body: "@codex review",
            createdAt: "2026-12-21T05:51:00Z",
            url: null,
          },
        ],
        reviews: [],
      },
    });
    expect(retriedAfterFailure.headState).toBe("requested");
  });

  it("reports running or requested during an active rerun on an already-reviewed head", () => {
    const runningRerun = evaluateCodexReview({
      headRefOid: headSha,
      observedAt: "2026-12-21T06:00:00Z",
      signals: {
        headCommittedAt: "2026-12-21T05:48:00Z",
        comments: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            body: [
              "<!-- codex-pull-request-review-summary -->",
              `<!-- codex-review-state:v1 {"code_review":{"commit_sha":"${headSha}","has_any_findings":true,"has_unresolved_findings":false,"status":"running"}} -->`,
              "| 📝 **Code Review** | **Running** <relative-time datetime=\"2026-12-21T05:59:00Z\">Dec 21</relative-time> | `40c8b02` | Manual request |",
            ].join("\n"),
            createdAt: "2026-12-21T05:30:00Z",
            url: "https://github.com/owner/repo/pull/42#issuecomment-1",
          },
        ],
        reviews: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            commitOid: headSha,
            submittedAt: "2026-12-21T05:50:00Z",
            url: "https://github.com/owner/repo/pull/42#pullrequestreview-1",
          },
        ],
      },
    });
    expect(runningRerun.headState).toBe("running");

    const requestedRerun = evaluateCodexReview({
      headRefOid: headSha,
      observedAt: "2026-12-21T06:00:00Z",
      signals: {
        headCommittedAt: "2026-12-21T05:48:00Z",
        comments: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            body: [
              "<!-- codex-pull-request-review-summary -->",
              `<!-- codex-review-state:v1 {"code_review":{"commit_sha":"${headSha}","has_any_findings":true,"has_unresolved_findings":false,"status":"completed"}} -->`,
              "| 📝 **Code Review** | **Completed** <relative-time datetime=\"2026-12-21T05:50:05Z\">Dec 21</relative-time> | `40c8b02` | Manual request |",
            ].join("\n"),
            createdAt: "2026-12-21T05:30:00Z",
            url: "https://github.com/owner/repo/pull/42#issuecomment-1",
          },
          {
            authorLogin: "author",
            body: "@codex review",
            createdAt: "2026-12-21T05:58:00Z",
            url: null,
          },
        ],
        reviews: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            commitOid: headSha,
            submittedAt: "2026-12-21T05:50:00Z",
            url: "https://github.com/owner/repo/pull/42#pullrequestreview-1",
          },
        ],
      },
    });
    expect(requestedRerun.headState).toBe("requested");
  });

  it("ignores prefix-spoofed accounts like chatgpt-codex-connector-fake", () => {
    const spoofed = evaluateCodexReview({
      headRefOid: headSha,
      observedAt: "2026-12-21T06:00:00Z",
      signals: {
        headCommittedAt: "2026-12-21T05:48:00Z",
        comments: [
          {
            authorLogin: "chatgpt-codex-connector-fake",
            body: `Codex Review: Didn't find any major issues.\n\n**Reviewed commit:** \`${headSha}\``,
            createdAt: "2026-12-21T05:50:00Z",
            url: null,
          },
        ],
        reviews: [
          {
            authorLogin: "chatgpt-codex-connector-fake",
            commitOid: headSha,
            submittedAt: "2026-12-21T05:50:00Z",
            url: null,
          },
        ],
      },
    });
    expect(spoofed.headState).toBe("not-requested");
    expect(spoofed.rounds).toBe(0);
  });
});
