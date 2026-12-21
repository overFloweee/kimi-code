import type {
  Check,
  ChecksFastPath,
  CodexSignals,
  CommitRollup,
  GitHubReader,
  IssueComment,
  OpenPullRequest,
  PrContext,
  PullRequestFacts,
  Repository,
  RawReviewThread,
  ReviewThread,
  ReviewThreadPage,
  RollupPage,
} from "./types.mts";
import { parsePrNumber } from "./types.mts";

export interface FakeReaderOptions {
  readonly facts?: Partial<Omit<PullRequestFacts, "context">>;
  readonly fastPath?: ChecksFastPath;
  readonly rollupPages?: readonly RollupPage[];
  readonly threads?: readonly ReviewThread[];
  readonly threadPages?: readonly ReviewThreadPage[];
  readonly commitRollups?: readonly CommitRollup[];
  readonly codexSignals?: CodexSignals;
  readonly openPullRequests?: readonly OpenPullRequest[];
  readonly origin?: Repository | null;
  readonly current?: PrContext;
}

function toRawThread(thread: ReviewThread): RawReviewThread {
  return {
    id: thread.id,
    firstComment: thread.firstComment,
    resolved: false,
    outdated: thread.outdated,
  };
}

export function passingCheck(name = "ci"): Check {
  return {
    kind: "passed",
    name,
    reportedState: "SUCCESS",
    description: "",
    link: "",
    workflow: "",
  };
}

export function pendingCheck(name = "ci"): Check {
  return {
    kind: "pending",
    name,
    reportedState: "PENDING",
    description: "",
    link: "",
    workflow: "",
  };
}

export function failedCheck(name = "ci"): Check {
  return {
    kind: "failed",
    name,
    reportedState: "FAILURE",
    description: "",
    link: "",
    workflow: "",
  };
}

export function fakeReader(
  options: FakeReaderOptions = {}
): GitHubReader & {
  readonly calls: readonly string[];
  readonly postedComments: readonly {
    readonly pr: number;
    readonly body: string;
  }[];
} {
  const calls: string[] = [];
  const postedComments: { readonly pr: number; readonly body: string }[] = [];
  const liveComments: IssueComment[] = [
    ...(options.codexSignals?.comments ?? []),
  ];
  const context = options.current ?? {
    owner: "owner",
    repo: "repo",
    number: parsePrNumber(1),
  };
  const defaults: PullRequestFacts = {
    context,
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
  let page = 0;
  let threadPage = 0;
  return {
    calls,
    postedComments,
    async originRepo() {
      calls.push("originRepo");
      return options.origin === undefined
        ? { owner: "owner", repo: "repo" }
        : options.origin;
    },
    async currentPr(pr, repository) {
      calls.push(
        repository ? `currentPr:${repository.owner}/${repository.repo}` : "currentPr"
      );
      return {
        owner: repository?.owner ?? context.owner,
        repo: repository?.repo ?? context.repo,
        number: pr ?? context.number,
      };
    },
    async pullRequest(requested) {
      calls.push("pullRequest");
      return { ...defaults, ...options.facts, context: requested };
    },
    async openPullRequests() {
      calls.push("openPullRequests");
      return options.openPullRequests ?? [];
    },
    async checksFastPath() {
      calls.push("checksFastPath");
      return options.fastPath ?? { kind: "checks", checks: [passingCheck()] };
    },
    async checkRollupPage(_requested, after) {
      calls.push(`checkRollupPage:${after ?? "null"}`);
      return options.rollupPages?.[page++] ?? { checks: [], endCursor: null };
    },
    async reviewThreadPage(_requested, after) {
      calls.push(`reviewThreadPage:${after ?? "null"}`);
      return options.threadPages?.[threadPage++] ?? {
        threads: (options.threads ?? []).map(toRawThread),
        endCursor: null,
      };
    },
    async commitRollups() {
      calls.push("commitRollups");
      return options.commitRollups ?? [{ oid: "head", state: "SUCCESS" }];
    },
    async codexSignals() {
      calls.push("codexSignals");
      return {
        headCommittedAt:
          options.codexSignals?.headCommittedAt ?? "2026-07-26T00:00:00.000Z",
        comments: [...liveComments],
        reviews: options.codexSignals?.reviews ?? [],
      };
    },
    async postPrComment(requested, body) {
      calls.push(`postPrComment:${body}`);
      postedComments.push({ pr: Number(requested.number), body });
      liveComments.push({
        authorLogin: "operator",
        body,
        createdAt: new Date(
          Date.UTC(2026, 6, 26, 0, 0, 9 + postedComments.length)
        ).toISOString(),
        url: null,
      });
    },
  };
}
