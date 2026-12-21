import { describe, expect, it } from "vitest";
import { type CliRuntime, main, parseArgs } from "./cli.mts";
import { fakeReader, passingCheck } from "./fakes.test-helper.mts";
import { WatcherQueryError } from "./github.mts";
import { renderJson, renderPretty } from "./render.mts";
import type { GitHubReader, WatcherVerdict } from "./types.mts";
import { parsePrNumber } from "./types.mts";

const silentIo = { stdout: () => {}, stderr: () => {} };

function testRuntime(reader: GitHubReader): {
  readonly runtime: CliRuntime;
  readonly stdout: string[];
  readonly stderr: string[];
} {
  const stdout: string[] = [];
  const stderr: string[] = [];
  return {
    stdout,
    stderr,
    runtime: {
      reader,
      clock: {
        now: () => 0,
        observedAt: () => "2026-07-26T00:00:00.000Z",
        async sleep() {
          throw new Error("test unexpectedly slept");
        },
      },
      stdout: (value) => stdout.push(value),
      stderr: (value) => stderr.push(value),
    },
  };
}

describe("parseArgs", () => {
  it("uses the specified defaults", () => {
    expect(parseArgs([], silentIo)).toMatchObject({
      owner: null,
      repo: null,
      pr: null,
      mode: "single",
      stackPrs: [],
      statusOnly: false,
      pretty: false,
      polling: {
        interval: 60,
        sweepInterval: 300,
        timeout: 0,
        maxQueryErrors: 5,
        allowDraft: false,
      },
    });
  });

  it("parses a frozen queued stack bottom-to-top", () => {
    const parsed = parseArgs(
      [
        "--queued-stack",
        "--stack-prs",
        "#10, 11,#12",
        "--interval",
        "2.5",
        "--sweep-interval",
        "30",
        "--timeout",
        "0",
        "--max-query-errors",
        "3",
        "--allow-draft",
        "--pretty",
      ],
      silentIo
    );
    expect(parsed.mode).toBe("queued-stack");
    expect(parsed.stackPrs.map(Number)).toEqual([10, 11, 12]);
    expect(parsed.polling).toEqual({
      interval: 2.5,
      sweepInterval: 30,
      timeout: 0,
      maxQueryErrors: 3,
      allowDraft: true,
    });
    expect(parsed.pretty).toBe(true);
  });

  it("rejects every invalid mode and numeric shape as usage", async () => {
    const invalid = [
      ["--unknown"],
      ["--interval", "0"],
      ["--sweep-interval", "-1"],
      ["--timeout", "-1"],
      ["--max-query-errors", "1.5"],
      ["--stack", "--queued-stack"],
      ["--stack-prs", "1,2"],
      ["--queued-stack", "--stack-prs", "1,1"],
      ["--trigger-codex", "--stack"],
      ["--trigger-codex", "--queued-stack"],
    ];
    for (const argv of invalid) {
      const harness = testRuntime(fakeReader());
      expect(await main(argv, harness.runtime)).toBe(64);
      expect(harness.stdout).toEqual([]);
      expect(harness.stderr.join("")).toContain("error:");
    }
  });
});

describe("rendering", () => {
  const context = {
    owner: "owner",
    repo: "repo",
    number: parsePrNumber(1),
  };
  const status = {
    schemaVersion: 1,
    sequence: 1,
    observedAt: "2026-07-26T00:00:00.000Z",
    mode: "single",
    kind: "STATUS",
    terminal: true,
    exitCode: 0,
    reason: "status-only",
    rows: [
      {
        kind: "merged",
        context,
        facts: {
          context,
          mergeable: "MERGEABLE",
          mergeStateStatus: "CLEAN",
          reviewDecision: "APPROVED",
          headRefOid: "head",
          headRefName: "feature",
          baseRefName: "main",
          state: "MERGED",
          mergedAt: "now",
          isDraft: false,
        },
      },
    ],
  } satisfies WatcherVerdict;

  it("emits compact valid JSON by default", () => {
    const rendered = renderJson(status);
    expect(rendered.endsWith("\n")).toBe(true);
    expect(JSON.parse(rendered)).toEqual(status);
  });

  it("renders the Markdown table from the same verdict only", () => {
    const rendered = renderPretty(status);
    expect(rendered).toContain("| PR | CI | Review | Merge |");
    expect(rendered).toContain(
      "| [#1](https://github.com/owner/repo/pull/1) | \u2014 | \u2014 | ✅ merged |"
    );
  });
});

describe("main", () => {
  it("returns EX_USAGE 64 and writes usage errors only to stderr", async () => {
    const harness = testRuntime(fakeReader());
    expect(await main(["--interval", "0"], harness.runtime)).toBe(64);
    expect(harness.stdout).toEqual([]);
    expect(harness.stderr.join("")).toContain(
      "option '--interval <seconds>' argument '0' is invalid"
    );
  });

  it("bypasses the queue machine for queued-stack status-only", async () => {
    const reader = fakeReader();
    const harness = testRuntime(reader);
    const code = await main(
      [
        "--owner",
        "owner",
        "--repo",
        "repo",
        "--queued-stack",
        "--stack-prs",
        "1",
        "--status-only",
      ],
      harness.runtime
    );
    expect(code).toBe(0);
    expect(harness.stdout).toHaveLength(1);
    const verdict: unknown = JSON.parse(harness.stdout[0]);
    expect(verdict).toMatchObject({
      kind: "STATUS",
      terminal: true,
      exitCode: 0,
      mode: "queued-stack",
    });
    expect(harness.stdout[0]).not.toContain('"kind":"QUEUE"');
  });

  it("returns exit 4 for a hidden GitHub-side CI refusal", async () => {
    const reader = fakeReader({
      facts: { mergeStateStatus: "BLOCKED" },
      fastPath: { kind: "checks", checks: [passingCheck()] },
      commitRollups: [{ oid: "head", state: "FAILURE" }],
    });
    const harness = testRuntime(reader);
    const code = await main(
      ["--owner", "owner", "--repo", "repo", "--pr", "1"],
      harness.runtime
    );
    expect(code).toBe(4);
    expect(harness.stdout).toHaveLength(1);
    expect(JSON.parse(harness.stdout[0])).toMatchObject({
      kind: "BLOCKER",
      exitCode: 4,
      blocker: {
        kind: "failing-checks",
        ci: { kind: "ci-github-rejected" },
      },
    });
  });

  it("shows help without touching the reader", async () => {
    const reader = fakeReader();
    const harness = testRuntime(reader);
    expect(await main(["--help"], harness.runtime)).toBe(0);
    expect(harness.stdout.join("")).toContain("JSON (NDJSON while polling)");
    expect(reader.calls).toEqual([]);
  });

  it("triggers @codex review idempotently when head is unreviewed or failed, and skips when already requested or reviewed", async () => {
    const headSha = "40c8b02b001f9f1229a4a1c7a9d48c3365cac6ec";
    const unreviewed = fakeReader({
      facts: { headRefOid: headSha },
    });
    const first = testRuntime(unreviewed);
    expect(
      await main(
        ["--owner", "owner", "--repo", "repo", "--pr", "7", "--trigger-codex", "--status-only"],
        first.runtime
      )
    ).toBe(0);
    expect(unreviewed.postedComments).toEqual([{ pr: 7, body: "@codex review" }]);
    expect(JSON.parse(first.stdout[0])).toMatchObject({
      kind: "STATUS",
      rows: [{ kind: "open", codex: { headState: "requested" } }],
    });

    const second = testRuntime(unreviewed);
    expect(
      await main(
        ["--owner", "owner", "--repo", "repo", "--pr", "7", "--trigger-codex", "--status-only"],
        second.runtime
      )
    ).toBe(0);
    expect(unreviewed.postedComments).toHaveLength(1);

    const reviewed = fakeReader({
      facts: { headRefOid: headSha },
      codexSignals: {
        headCommittedAt: "2026-07-26T00:00:00.000Z",
        comments: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            body: `Codex Review: Didn't find any major issues.\n\n**Reviewed commit:** \`${headSha}\``,
            createdAt: "2026-07-26T00:00:05.000Z",
            url: null,
          },
        ],
        reviews: [],
      },
    });
    const third = testRuntime(reviewed);
    expect(
      await main(
        ["--owner", "owner", "--repo", "repo", "--pr", "7", "--trigger-codex", "--status-only"],
        third.runtime
      )
    ).toBe(0);
    expect(reviewed.postedComments).toEqual([]);
  });

  it("keeps watching instead of exiting 6 after --trigger-codex retries a failed review", async () => {
    const headSha = "40c8b02b001f9f1229a4a1c7a9d48c3365cac6ec";
    let reads = 0;
    const base = fakeReader({
      facts: { headRefOid: headSha },
      codexSignals: {
        headCommittedAt: "2026-07-26T00:00:00.000Z",
        comments: [
          {
            authorLogin: "chatgpt-codex-connector[bot]",
            body: [
              "<!-- codex-pull-request-review-summary -->",
              `<!-- codex-review-state:v1 {"code_review":{"commit_sha":"${headSha}","has_any_findings":false,"has_unresolved_findings":false,"status":"failed"}} -->`,
              "| 📝 **Code Review** | **Failed** <relative-time datetime=\"2026-07-26T00:00:05.000Z\">Jul 26</relative-time> | `40c8b02` | Manual request |",
            ].join("\n"),
            createdAt: "2026-07-26T00:00:01.000Z",
            url: null,
          },
        ],
        reviews: [],
      },
    });
    const stdout: string[] = [];
    let sleeps = 0;
    const code = await main(
      ["--owner", "owner", "--repo", "repo", "--pr", "7", "--trigger-codex"],
      {
        reader: {
          ...base,
          async codexSignals(pr) {
            reads += 1;
            const current = await base.codexSignals(pr);
            if (reads === 1) return current;
            return {
              ...current,
              comments: [
                {
                  authorLogin: "chatgpt-codex-connector[bot]",
                  body: [
                    "<!-- codex-pull-request-review-summary -->",
                    `<!-- codex-review-state:v1 {"code_review":{"commit_sha":"${headSha}","has_any_findings":false,"has_unresolved_findings":false,"status":"completed"}} -->`,
                    "| 📝 **Code Review** | **Completed** <relative-time datetime=\"2026-07-26T00:01:00.000Z\">Jul 26</relative-time> | `40c8b02` | Manual request |",
                  ].join("\n"),
                  createdAt: "2026-07-26T00:00:01.000Z",
                  url: null,
                },
              ],
            };
          },
        },
        clock: {
          now: () => sleeps * 60,
          observedAt: () => "2026-07-26T00:00:10.000Z",
          async sleep() {
            sleeps += 1;
          },
        },
        stdout: (value) => stdout.push(value),
        stderr: () => {},
      }
    );
    expect(base.postedComments).toEqual([{ pr: 7, body: "@codex review" }]);
    expect(sleeps).toBe(1);
    expect(code).toBe(0);
    expect(JSON.parse(stdout[0])).toMatchObject({
      kind: "WAITING",
      reason: { kind: "codex-review", state: "requested" },
    });
    expect(JSON.parse(stdout[1])).toMatchObject({ kind: "READY" });
  });

  it("returns exit 7 immediately instead of hanging when --stack encounters a cyclic open-PR graph", async () => {
    const cyclic = fakeReader({
      openPullRequests: [
        {
          number: parsePrNumber(1),
          headRefName: "branch-a",
          baseRefName: "branch-b",
          isCrossRepository: false,
        },
        {
          number: parsePrNumber(2),
          headRefName: "branch-b",
          baseRefName: "branch-a",
          isCrossRepository: false,
        },
      ],
    });
    const harness = testRuntime(cyclic);
    expect(
      await main(
        ["--owner", "owner", "--repo", "repo", "--pr", "1", "--stack"],
        harness.runtime
      )
    ).toBe(7);
    expect(JSON.parse(harness.stdout[0])).toMatchObject({
      kind: "BLOCKER",
      exitCode: 7,
      blocker: {
        kind: "status-query",
        failure: { kind: "cyclic-stack", retryable: false },
      },
    });
  });

  it("re-triggers @codex review if a new unreviewed head commit is pushed while --trigger-codex is polling", async () => {
    const headA = "aaaaaaa000000000000000000000000000000000";
    const headB = "bbbbbbb000000000000000000000000000000000";
    let poll = 0;
    const base = fakeReader({
      facts: { headRefOid: headA },
      fastPath: { kind: "checks", checks: [passingCheck()] },
    });
    const stdout: string[] = [];
    const code = await main(
      ["--owner", "owner", "--repo", "repo", "--pr", "9", "--trigger-codex"],
      {
        reader: {
          ...base,
          async pullRequest(pr) {
            poll += 1;
            const facts = await base.pullRequest(pr);
            return { ...facts, headRefOid: poll === 1 ? headA : headB };
          },
          async codexSignals(pr) {
            const current = await base.codexSignals(pr);
            const headCommittedAt =
              poll === 1
                ? "2026-07-26T00:00:00.000Z"
                : "2026-07-26T00:00:20.000Z";
            if (poll < 3) return { ...current, headCommittedAt };
            return {
              ...current,
              headCommittedAt,
              comments: [
                ...current.comments,
                {
                  authorLogin: "chatgpt-codex-connector[bot]",
                  body: `Codex Review: Didn't find any major issues.\n\n**Reviewed commit:** \`${headB}\``,
                  createdAt: "2026-07-26T00:02:00.000Z",
                  url: null,
                },
              ],
            };
          },
        },
        clock: {
          now: () => poll * 10,
          observedAt: () => "2026-07-26T00:00:30.000Z",
          async sleep() {},
        },
        stdout: (value) => stdout.push(value),
        stderr: () => {},
      }
    );
    expect(code).toBe(0);
    expect(base.postedComments).toEqual([
      { pr: 9, body: "@codex review" },
      { pr: 9, body: "@codex review" },
    ]);
    expect(JSON.parse(stdout.at(-1) ?? "{}")).toMatchObject({ kind: "READY" });
  });

  it("retries posting @codex review after a transient postPrComment failure before reporting READY", async () => {
    const headSha = "40c8b02b001f9f1229a4a1c7a9d48c3365cac6ec";
    let attempts = 0;
    let polls = 0;
    const base = fakeReader({
      facts: { headRefOid: headSha },
      fastPath: { kind: "checks", checks: [passingCheck()] },
    });
    const stdout: string[] = [];
    const code = await main(
      ["--owner", "owner", "--repo", "repo", "--pr", "12", "--trigger-codex"],
      {
        reader: {
          ...base,
          async postPrComment(pr, body) {
            attempts += 1;
            if (attempts === 1) {
              throw new WatcherQueryError({
                kind: "command-exit",
                retryable: true,
                code: 1,
                detail: "HTTP 503 Service Unavailable",
              });
            }
            return base.postPrComment(pr, body);
          },
          async codexSignals(pr) {
            polls += 1;
            const current = await base.codexSignals(pr);
            if (polls < 3) return current;
            return {
              ...current,
              comments: [
                ...current.comments,
                {
                  authorLogin: "chatgpt-codex-connector[bot]",
                  body: `Codex Review: Didn't find any major issues.\n\n**Reviewed commit:** \`${headSha}\``,
                  createdAt: "2026-07-26T00:01:00.000Z",
                  url: null,
                },
              ],
            };
          },
        },
        clock: {
          now: () => polls * 10,
          observedAt: () => "2026-07-26T00:00:15.000Z",
          async sleep() {},
        },
        stdout: (value) => stdout.push(value),
        stderr: () => {},
      }
    );
    expect(code).toBe(0);
    expect(attempts).toBe(2);
    expect(base.postedComments).toEqual([{ pr: 12, body: "@codex review" }]);
    expect(JSON.parse(stdout[0])).toMatchObject({ kind: "RETRY" });
    expect(JSON.parse(stdout.at(-1) ?? "{}")).toMatchObject({ kind: "READY" });
  });
});
