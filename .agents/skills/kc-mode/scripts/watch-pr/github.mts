import { spawn } from "node:child_process";
import type * as T from "./types.mts";
import { nonEmpty, parsePrNumber } from "./types.mts";
export const REVIEW_THREADS_QUERY =
  "\nquery ReviewThreads($owner: String!, $repo: String!, $pr: Int!, $after: String) {\n  repository(owner: $owner, name: $repo) {\n    pullRequest(number: $pr) {\n      reviewThreads(first: 100, after: $after) {\n        pageInfo {\n          hasNextPage\n          endCursor\n        }\n        nodes {\n          id\n          isResolved\n          isOutdated\n          comments(first: 10) {\n            nodes {\n              databaseId\n              body\n              createdAt\n              path\n              line\n              url\n              author { login }\n            }\n          }\n        }\n      }\n    }\n  }\n}\n";
export const PR_CODEX_SIGNALS_QUERY =
  "\nquery PrCodexSignals($owner: String!, $repo: String!, $pr: Int!) {\n  repository(owner: $owner, name: $repo) {\n    pullRequest(number: $pr) {\n      commits(last: 1) {\n        nodes {\n          commit {\n            oid\n            committedDate\n          }\n        }\n      }\n      comments(first: 100) {\n        pageInfo {\n          hasNextPage\n          endCursor\n        }\n        nodes {\n          body\n          createdAt\n          url\n          author { login }\n        }\n      }\n      reviews(first: 100) {\n        pageInfo {\n          hasNextPage\n          endCursor\n        }\n        nodes {\n          submittedAt\n          url\n          author { login }\n          commit { oid }\n        }\n      }\n    }\n  }\n}\n";
export const PR_ISSUE_COMMENTS_PAGE_QUERY =
  "\nquery PrIssueCommentsPage($owner: String!, $repo: String!, $pr: Int!, $after: String) {\n  repository(owner: $owner, name: $repo) {\n    pullRequest(number: $pr) {\n      comments(first: 100, after: $after) {\n        pageInfo {\n          hasNextPage\n          endCursor\n        }\n        nodes {\n          body\n          createdAt\n          url\n          author { login }\n        }\n      }\n    }\n  }\n}\n";
export const PR_REVIEWS_PAGE_QUERY =
  "\nquery PrReviewsPage($owner: String!, $repo: String!, $pr: Int!, $after: String) {\n  repository(owner: $owner, name: $repo) {\n    pullRequest(number: $pr) {\n      reviews(first: 100, after: $after) {\n        pageInfo {\n          hasNextPage\n          endCursor\n        }\n        nodes {\n          submittedAt\n          url\n          author { login }\n          commit { oid }\n        }\n      }\n    }\n  }\n}\n";
export const OPEN_PULL_REQUESTS_QUERY =
  "\nquery OpenPullRequests($owner: String!, $repo: String!, $after: String) {\n  repository(owner: $owner, name: $repo) {\n    pullRequests(states: OPEN, first: 100, after: $after) {\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n      nodes {\n        number\n        headRefName\n        baseRefName\n        isCrossRepository\n      }\n    }\n  }\n}\n";
export const PR_COMMIT_STATUS_QUERY =
  "\nquery PrCommitStatuses($owner: String!, $repo: String!, $pr: Int!) {\n  repository(owner: $owner, name: $repo) {\n    pullRequest(number: $pr) {\n      commits(last: 50) {\n        nodes {\n          commit {\n            oid\n            statusCheckRollup {\n              state\n            }\n          }\n        }\n      }\n    }\n  }\n}\n";
export const PR_CHECK_ROLLUP_QUERY =
  "\nquery PrCheckRollup($owner: String!, $repo: String!, $pr: Int!, $after: String) {\n  repository(owner: $owner, name: $repo) {\n    pullRequest(number: $pr) {\n      commits(last: 1) {\n        nodes {\n          commit {\n            statusCheckRollup {\n              contexts(first: 100, after: $after) {\n                pageInfo {\n                  hasNextPage\n                  endCursor\n                }\n                nodes {\n                  __typename\n                  ... on CheckRun {\n                    name\n                    status\n                    conclusion\n                    detailsUrl\n                  }\n                  ... on StatusContext {\n                    context\n                    state\n                    targetUrl\n                  }\n                }\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n}\n";

interface CommandResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}
export class WatcherQueryError extends Error {
  readonly failure: T.QueryFailure;
  constructor(failure: T.QueryFailure) {
    super(failure.detail);
    this.name = "WatcherQueryError";
    this.failure = failure;
  }
}
export class ChecksUnavailable extends WatcherQueryError {
  constructor(detail: string) {
    super({ kind: "checks-unavailable", retryable: true, detail });
    this.name = "ChecksUnavailable";
  }
}
const firstLine = (value: string): string =>
  value.trim().split(/\r?\n/, 1)[0]?.slice(0, 240) ?? "";
function run(argv: readonly [string, ...string[]]): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(argv[0], argv.slice(1), {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? -1, stdout, stderr }));
  });
}
function parseJson(text: string, label: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new WatcherQueryError({
      kind: "json-parse",
      retryable: true,
      detail: `${label}: ${error instanceof Error ? error.message : String(error)}`,
    });
  }
}
async function runJson(argv: readonly [string, ...string[]]): Promise<unknown> {
  const result = await run(argv);
  if (result.code !== 0)
    throw new WatcherQueryError({
      kind: "command-exit",
      retryable: true,
      code: result.code,
      detail:
        firstLine(result.stderr) || `${argv.join(" ")} exited ${result.code}`,
    });
  return parseJson(result.stdout, argv.join(" "));
}
function raw(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
function missing(path: string, value?: unknown): never {
  throw new WatcherQueryError({
    kind: "missing-key",
    retryable: true,
    detail:
      value === undefined
        ? `missing ${path}`
        : `invalid ${path}: ${raw(value)}`,
    ...(value === undefined ? {} : { rawValue: raw(value) }),
  });
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function record(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) missing(path, value);
  return value;
}
function list(value: unknown, path: string): readonly unknown[] {
  if (!Array.isArray(value)) missing(path, value);
  return value;
}
function at(value: unknown, path: readonly string[]): unknown {
  let current = value;
  for (const key of path) {
    const object = record(current, path.join("."));
    if (!(key in object)) missing(path.join("."));
    current = object[key];
  }
  return current;
}
function string(value: unknown, path: string): string {
  if (typeof value !== "string") missing(path, value);
  return value;
}
const optionalString = (value: unknown, path: string): string | null =>
  value === null ? null : string(value, path);
function enumValue<const V extends readonly string[]>(
  value: unknown,
  values: V,
  path: string
): V[number] {
  if (typeof value === "string")
    for (const candidate of values) if (candidate === value) return candidate;
  return missing(path, value);
}
const nullableEnum = <const V extends readonly string[]>(
  value: unknown,
  values: V,
  path: string
): V[number] | null => (value === null ? null : enumValue(value, values, path));
const MERGE_STATES = [
  "BEHIND",
  "BLOCKED",
  "CLEAN",
  "CONFLICTING",
  "DIRTY",
  "DRAFT",
  "HAS_HOOKS",
  "UNKNOWN",
  "UNSTABLE",
] as const satisfies readonly T.MergeStateStatus[];
const ROLLUP_STATES = [
  "ERROR",
  "EXPECTED",
  "FAILURE",
  "PENDING",
  "SUCCESS",
] as const;
const REVIEW_DECISIONS = [
  "APPROVED",
  "CHANGES_REQUESTED",
  "REVIEW_REQUIRED",
] as const;
const reviewDecision = (value: unknown): T.ReviewDecision =>
  nullableEnum(
    value === "" ? null : value,
    REVIEW_DECISIONS,
    "pull request.reviewDecision"
  );
function parseRemote(value: string): T.Repository | null {
  let normalized = value.trim();
  if (normalized.startsWith("git@github.com:"))
    normalized = `https://github.com/${normalized.slice(15)}`;
  if (normalized.startsWith("ssh://git@github.com/"))
    normalized = `https://github.com/${normalized.slice(21)}`;
  try {
    const url = new URL(normalized);
    const parts = url.pathname
      .replace(/\.git$/, "")
      .split("/")
      .filter(Boolean);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "github.com" ||
      url.port ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      parts.length !== 2
    )
      return null;
    return { owner: parts[0], repo: parts[1] };
  } catch {
    return null;
  }
}
function parsePrUrl(value: string): T.PrContext {
  try {
    const url = new URL(value);
    const parts = url.pathname.split("/").filter(Boolean);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "github.com" ||
      url.port ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      parts.length !== 4 ||
      parts[2] !== "pull"
    )
      throw new Error("not a canonical GitHub pull URL");
    return {
      owner: parts[0],
      repo: parts[1],
      number: parsePrNumber(Number(parts[3])),
    };
  } catch (error) {
    throw new WatcherQueryError({
      kind: "invalid-context-url",
      retryable: false,
      rawValue: value,
      detail: `could not infer owner/repo from PR URL: ${value} (${error instanceof Error ? error.message : String(error)})`,
    });
  }
}
function checkDetails(value: Record<string, unknown>, nameKey: string) {
  return {
    name: string(value[nameKey], nameKey),
    description: typeof value.description === "string" ? value.description : "",
    link:
      typeof value.link === "string"
        ? value.link
        : typeof value.detailsUrl === "string"
          ? value.detailsUrl
          : "",
    workflow: typeof value.workflow === "string" ? value.workflow : "",
  };
}
export function parseFastCheck(value: unknown): T.Check {
  const object = record(value, "check");
  const details = checkDetails(object, "name");
  const state = string(object.state, "check.state").toUpperCase();
  const bucket = string(object.bucket, "check.bucket");
  if (state === "ACTION_REQUIRED") return gateOr("failed", details, state);
  if (bucket === "fail" || ["FAILURE", "ERROR"].includes(state))
    return { ...details, kind: "failed", reportedState: state };
  if (bucket === "pending") return gateOr("pending", details, state);
  if (bucket === "pass")
    return { ...details, kind: "passed", reportedState: state };
  if (bucket === "skipping")
    return { ...details, kind: "skipped", reportedState: state };
  return { ...details, kind: "failed", reportedState: state };
}
function gateOr(
  kind: "pending" | "failed",
  details: {
    readonly name: string;
    readonly description: string;
    readonly link: string;
    readonly workflow: string;
  },
  reportedState: string
): T.Check {
  return details.name === "Code Review Gate"
    ? {
        ...details,
        kind: "code-review-gate",
        name: "Code Review Gate",
        reportedState,
      }
    : { ...details, kind, reportedState };
}
export function mapRollupNode(value: unknown): T.Check | null {
  const object = record(value, "rollup node");
  const typename = object.__typename;
  if (typename !== "CheckRun" && typename !== "StatusContext") return null;
  const details = checkDetails(
    object,
    typename === "CheckRun" ? "name" : "context"
  );
  const link =
    typeof object.targetUrl === "string" ? object.targetUrl : details.link;
  if (typename === "CheckRun") {
    const status =
      typeof object.status === "string" ? object.status.toUpperCase() : "";
    const conclusion =
      typeof object.conclusion === "string"
        ? object.conclusion.toUpperCase()
        : "";
    if (status !== "COMPLETED")
      return gateOr("pending", { ...details, link }, "PENDING");
    if (conclusion === "SUCCESS")
      return { ...details, link, kind: "passed", reportedState: "SUCCESS" };
    if (conclusion === "NEUTRAL" || conclusion === "SKIPPED")
      return { ...details, link, kind: "skipped", reportedState: conclusion };
    if (conclusion === "ACTION_REQUIRED")
      return gateOr("failed", { ...details, link }, conclusion);
    return { ...details, link, kind: "failed", reportedState: "FAILURE" };
  }
  const state =
    typeof object.state === "string" ? object.state.toUpperCase() : "";
  if (state === "PENDING" || state === "EXPECTED")
    return gateOr("pending", { ...details, link }, "PENDING");
  return state === "SUCCESS"
    ? { ...details, link, kind: "passed", reportedState: state }
    : { ...details, link, kind: "failed", reportedState: state || "FAILURE" };
}
function parseComment(value: unknown): T.ReviewComment {
  const object = record(value, "review comment");
  const author =
    object.author === null
      ? null
      : record(object.author, "review comment.author");
  return {
    commentId:
      object.databaseId === undefined || object.databaseId === null
        ? null
        : Number.isInteger(object.databaseId)
          ? Number(object.databaseId)
          : missing("review comment.databaseId", object.databaseId),
    authorLogin:
      author === null
        ? null
        : optionalString(author.login, "review comment.author.login"),
    body: string(object.body, "review comment.body"),
    path: optionalString(object.path, "review comment.path"),
    line:
      object.line === null
        ? null
        : Number.isInteger(object.line)
          ? Number(object.line)
          : missing("review comment.line", object.line),
    url:
      object.url === undefined
        ? null
        : optionalString(object.url, "review comment.url"),
    createdAt: string(object.createdAt, "review comment.createdAt"),
  };
}
const CODEX_BOT_LOGINS = new Set([
  "chatgpt-codex-connector",
  "chatgpt-codex-connector[bot]",
]);
export function isCodexAuthor(login: string | null): boolean {
  return login !== null && CODEX_BOT_LOGINS.has(login.toLowerCase());
}
function isBugbot(comment: T.ReviewComment | null): boolean {
  if (comment === null) return false;
  const author = (comment.authorLogin ?? "").toLowerCase();
  const body = comment.body.toLowerCase();
  return (
    author.includes("bugbot") ||
    (author === "cursor" &&
      [
        "bugbot",
        "cursor_automation_id",
        "agentic security review",
        "description start",
        "severity",
      ].some((token) => body.includes(token)))
  );
}
function passKey(comment: T.ReviewComment | null): string | null {
  if (comment === null) return null;
  for (const pattern of [
    /RUN_ID:\s*([a-zA-Z0-9_.:-]+)/,
    /CURSOR_AUTOMATION_ID:\s*([a-zA-Z0-9_.:-]+)/,
  ]) {
    const match = pattern.exec(comment.body);
    if (match?.[1]) return match[1];
  }
  return null;
}
export function parseReviewThreadPage(value: unknown): T.ReviewThreadPage {
  const reviewThreads = record(
    at(value, ["data", "repository", "pullRequest", "reviewThreads"]),
    "reviewThreads"
  );
  const nodes = list(reviewThreads.nodes, "reviewThreads.nodes");
  const threads: T.RawReviewThread[] = [];
  for (const node of nodes) {
    const thread = record(node, "review thread");
    if (typeof thread.isResolved !== "boolean")
      missing("review thread.isResolved", thread.isResolved);
    const comments = list(
      at(thread, ["comments", "nodes"]),
      "review thread.comments.nodes"
    );
    threads.push({
      id: string(thread.id, "review thread.id"),
      firstComment: comments.length === 0 ? null : parseComment(comments[0]),
      resolved: thread.isResolved,
      outdated:
        thread.isOutdated === undefined
          ? false
          : typeof thread.isOutdated === "boolean"
            ? thread.isOutdated
            : missing("review thread.isOutdated", thread.isOutdated),
    });
  }
  const page = record(reviewThreads.pageInfo, "reviewThreads.pageInfo");
  if (typeof page.hasNextPage !== "boolean")
    missing("reviewThreads.pageInfo.hasNextPage", page.hasNextPage);
  const cursor = optionalString(
    page.endCursor,
    "reviewThreads.pageInfo.endCursor"
  );
  return { threads, endCursor: page.hasNextPage && cursor ? cursor : null };
}
export function buildReviewThreads(
  threads: readonly T.RawReviewThread[]
): readonly T.ReviewThread[] {
  const keys = new Set<string>();
  let keyless = false;
  for (const thread of threads) {
    if (!isBugbot(thread.firstComment)) continue;
    const key = passKey(thread.firstComment);
    if (key === null) keyless = true;
    else keys.add(key);
  }
  const passes = keys.size > 0 ? keys.size : keyless ? 1 : 0;
  return threads
    .filter((thread) => !thread.resolved)
    .map(({ id, firstComment, outdated }) => ({
      id,
      firstComment,
      outdated: outdated ?? false,
      isCodex: isCodexAuthor(firstComment?.authorLogin ?? null),
      isBugbot: isBugbot(firstComment),
      bugbotReviewPasses: passes,
    }));
}
function parseGraphqlConnection<Item>(
  value: unknown,
  label: string,
  mapNode: (node: unknown, nodeLabel: string) => Item
): { readonly items: readonly Item[]; readonly endCursor: string | null } {
  const connection = record(value, label);
  const nodes = list(connection.nodes, `${label}.nodes`);
  const page = record(connection.pageInfo, `${label}.pageInfo`);
  if (typeof page.hasNextPage !== "boolean")
    missing(`${label}.pageInfo.hasNextPage`, page.hasNextPage);
  const cursor = optionalString(page.endCursor, `${label}.pageInfo.endCursor`);
  return {
    items: nodes.map((node, index) => mapNode(node, `${label}.nodes[${index}]`)),
    endCursor: page.hasNextPage && cursor ? cursor : null,
  };
}
function parseIssueCommentNode(value: unknown, label: string): T.IssueComment {
  const object = record(value, label);
  const author =
    object.author === null ? null : record(object.author, `${label}.author`);
  return {
    authorLogin:
      author === null
        ? null
        : optionalString(author.login, `${label}.author.login`),
    body: string(object.body, `${label}.body`),
    createdAt: string(object.createdAt, `${label}.createdAt`),
    url:
      object.url === undefined
        ? null
        : optionalString(object.url, `${label}.url`),
  };
}
function parseReviewNode(value: unknown, label: string): T.PrReviewRecord {
  const object = record(value, label);
  const author =
    object.author === null ? null : record(object.author, `${label}.author`);
  const commit =
    object.commit === null || object.commit === undefined
      ? null
      : record(object.commit, `${label}.commit`);
  return {
    authorLogin:
      author === null
        ? null
        : optionalString(author.login, `${label}.author.login`),
    commitOid:
      commit === null
        ? null
        : optionalString(commit.oid, `${label}.commit.oid`),
    submittedAt:
      object.submittedAt === undefined
        ? null
        : optionalString(object.submittedAt, `${label}.submittedAt`),
    url:
      object.url === undefined
        ? null
        : optionalString(object.url, `${label}.url`),
  };
}
async function collectConnectionPages<Item>(args: {
  readonly context: T.PrContext;
  readonly initialConnection: unknown;
  readonly query: string;
  readonly field: string;
  readonly mapNode: (node: unknown, label: string) => Item;
}): Promise<readonly Item[]> {
  const label = `pullRequest.${args.field}`;
  const first = parseGraphqlConnection(
    args.initialConnection,
    label,
    args.mapNode
  );
  const items = [...first.items];
  let cursor = first.endCursor;
  while (cursor !== null) {
    const argv = graphqlArgs(args.query, args.context);
    argv.push("-f", `after=${cursor}`);
    const pageValue = await runJson(argv);
    const next = parseGraphqlConnection(
      at(pageValue, ["data", "repository", "pullRequest", args.field]),
      label,
      args.mapNode
    );
    items.push(...next.items);
    cursor = next.endCursor;
  }
  return items;
}
export function matchesCommit(
  headRefOid: string | null,
  candidate: string | null
): boolean {
  if (headRefOid === null || candidate === null) return false;
  const head = headRefOid.trim().toLowerCase();
  const target = candidate.trim().toLowerCase();
  if (head.length < 7 || target.length < 7) return false;
  return (
    head === target || head.startsWith(target) || target.startsWith(head)
  );
}
interface ParsedSummaryStateTag {
  readonly status: "Running" | "Completed" | "Failed";
  readonly commit: string;
  readonly hasAnyFindings: boolean | null;
  readonly hasUnresolvedFindings: boolean | null;
}
function parseSummaryStateTag(body: string): ParsedSummaryStateTag | null {
  const match = /<!--\s*codex-review-state:v1\s+(\{[\s\S]*?\})\s*-->/.exec(
    body
  );
  if (!match?.[1]) return null;
  try {
    const parsed: unknown = JSON.parse(match[1]);
    if (!isRecord(parsed) || !isRecord(parsed.code_review)) return null;
    const codeReview = parsed.code_review;
    if (typeof codeReview.commit_sha !== "string" || !codeReview.commit_sha)
      return null;
    const rawStatus =
      typeof codeReview.status === "string"
        ? codeReview.status.toLowerCase()
        : "";
    const status =
      rawStatus === "completed"
        ? "Completed"
        : rawStatus === "failed"
          ? "Failed"
          : rawStatus === "running"
            ? "Running"
            : null;
    if (status === null) return null;
    return {
      status,
      commit: codeReview.commit_sha,
      hasAnyFindings:
        typeof codeReview.has_any_findings === "boolean"
          ? codeReview.has_any_findings
          : null,
      hasUnresolvedFindings:
        typeof codeReview.has_unresolved_findings === "boolean"
          ? codeReview.has_unresolved_findings
          : null,
    };
  } catch {
    return null;
  }
}
function parseCodexSummaryComment(
  body: string,
  headRefOid: string | null
): T.CodexSummaryRow | null {
  const tag = parseSummaryStateTag(body);
  const rowMatch =
    /Code Review\*\*\s*\|[^|]*\*\*(Running|Completed|Failed)\*\*([^|]*)\|\s*`([0-9a-f]+)`\s*\|\s*([^|]*?)\s*\|/i.exec(
      body
    );
  const tableStatus =
    rowMatch?.[1] === undefined
      ? null
      : rowMatch[1].toLowerCase() === "completed"
        ? ("Completed" as const)
        : rowMatch[1].toLowerCase() === "failed"
          ? ("Failed" as const)
          : ("Running" as const);
  const tableAt = rowMatch?.[2]
    ? (/datetime="([^"]+)"/.exec(rowMatch[2])?.[1] ?? null)
    : null;
  const tableCommit = rowMatch?.[3] ?? null;
  const tableTrigger = rowMatch?.[4]?.trim() || null;
  if (tag === null && (tableStatus === null || tableCommit === null))
    return null;
  const tagMatchesTable =
    tag !== null &&
    (tableCommit === null || matchesCommit(tag.commit, tableCommit));
  const commit = tagMatchesTable
    ? tag.commit
    : (tableCommit ?? tag?.commit ?? "");
  const status =
    tableStatus !== null && !tagMatchesTable
      ? tableStatus
      : (tag?.status ?? tableStatus ?? "Running");
  return {
    status,
    commit,
    trigger: tableTrigger,
    at: tableAt,
    forHead: matchesCommit(headRefOid, commit),
    hasAnyFindings: tagMatchesTable ? tag.hasAnyFindings : null,
    hasUnresolvedFindings: tagMatchesTable ? tag.hasUnresolvedFindings : null,
  };
}
function parseTimestampMs(value: string | null): number | null {
  if (value === null) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}
export function evaluateCodexReview(args: {
  readonly headRefOid: string | null;
  readonly signals: T.CodexSignals;
  readonly observedAt?: string;
  readonly assumedTrigger?: T.AssumedCodexTrigger | null;
}): T.CodexReviewStatus {
  const nowMs =
    (args.observedAt ? parseTimestampMs(args.observedAt) : null) ?? Date.now();
  const codexComments = args.signals.comments.filter((comment) =>
    isCodexAuthor(comment.authorLogin)
  );
  const summaryComment =
    codexComments
      .filter((comment) =>
        comment.body.includes("codex-pull-request-review-summary")
      )
      .at(-1) ?? null;
  const summary =
    summaryComment === null
      ? null
      : parseCodexSummaryComment(summaryComment.body, args.headRefOid);
  const summaryForHead = summary !== null && summary.forHead ? summary : null;
  const cleanPasses: T.CodexReviewResult[] = [];
  for (const comment of codexComments) {
    if (!comment.body.startsWith("Codex Review: Didn")) continue;
    const commit =
      /Reviewed commit:\*\*\s*`([0-9a-f]+)`/i.exec(comment.body)?.[1] ?? null;
    if (commit === null) continue;
    cleanPasses.push({
      kind: "clean",
      at: comment.createdAt,
      url: comment.url,
      commit,
      via: "comment",
    });
  }
  const findingPasses: T.CodexReviewResult[] = [];
  for (const review of args.signals.reviews) {
    if (!isCodexAuthor(review.authorLogin) || review.commitOid === null)
      continue;
    findingPasses.push({
      kind: "findings",
      at: review.submittedAt,
      url: review.url,
      commit: review.commitOid,
      via: "review",
    });
  }
  const explicitPasses = [...cleanPasses, ...findingPasses];
  const postedForHead =
    explicitPasses
      .filter((item) => matchesCommit(args.headRefOid, item.commit))
      .toSorted(
        (left, right) =>
          (parseTimestampMs(left.at) ?? 0) - (parseTimestampMs(right.at) ?? 0)
      )
      .at(-1) ?? null;
  const summaryAtMs = parseTimestampMs(summaryForHead?.at ?? null);
  const postedAtMs = parseTimestampMs(postedForHead?.at ?? null);
  let result: T.CodexReviewResult | null = postedForHead;
  if (
    result === null &&
    summaryForHead !== null &&
    summaryForHead.status === "Completed"
  ) {
    const settledAfterGrace =
      summaryAtMs !== null && nowMs - summaryAtMs > 30_000;
    if (summaryForHead.hasAnyFindings === false || settledAfterGrace) {
      result = {
        kind: "clean",
        at: summaryForHead.at,
        url: summaryComment?.url ?? null,
        commit: summaryForHead.commit,
        via: "summary",
      };
    }
  }
  const summaryCoveredByExplicit =
    summary !== null &&
    explicitPasses.some((item) => matchesCommit(summary.commit, item.commit));
  const silentSummaryRound =
    summary !== null &&
    summary.status === "Completed" &&
    !summaryCoveredByExplicit &&
    (result?.via === "summary" || !summary.forHead)
      ? 1
      : 0;
  const rounds = explicitPasses.length + silentSummaryRound;
  let lastOtherActivityMs: number | null = null;
  const recordOtherActivity = (timestamp: string | null): void => {
    const ms = parseTimestampMs(timestamp);
    if (
      ms !== null &&
      (lastOtherActivityMs === null || ms > lastOtherActivityMs)
    )
      lastOtherActivityMs = ms;
  };
  for (const item of explicitPasses)
    if (!matchesCommit(args.headRefOid, item.commit))
      recordOtherActivity(item.at);
  if (summary !== null && !summary.forHead) recordOtherActivity(summary.at);
  const headCommittedMs = parseTimestampMs(args.signals.headCommittedAt);
  let latestRequestMs: number | null = null;
  for (const comment of args.signals.comments) {
    if (isCodexAuthor(comment.authorLogin)) continue;
    if (!/^\s*@codex\s+review\b/i.test(comment.body)) continue;
    const commentMs = parseTimestampMs(comment.createdAt);
    if (commentMs === null) continue;
    if (headCommittedMs !== null && commentMs < headCommittedMs) continue;
    if (lastOtherActivityMs !== null && commentMs <= lastOtherActivityMs)
      continue;
    if (latestRequestMs === null || commentMs > latestRequestMs)
      latestRequestMs = commentMs;
  }
  let latestHeadOutcomeMs: number | null = postedAtMs;
  if (
    summaryForHead !== null &&
    (summaryForHead.status === "Completed" ||
      summaryForHead.status === "Failed") &&
    summaryAtMs !== null &&
    (latestHeadOutcomeMs === null || summaryAtMs > latestHeadOutcomeMs)
  ) {
    latestHeadOutcomeMs = summaryAtMs;
  }
  const triggerApplies =
    args.assumedTrigger !== undefined &&
    args.assumedTrigger !== null &&
    args.headRefOid === args.assumedTrigger.headOid;
  const supersededFailedSummary =
    triggerApplies &&
    args.assumedTrigger.hadFailedSummary &&
    summaryForHead?.status === "Failed" &&
    summaryForHead.at === args.assumedTrigger.supersededSummaryAt;
  const hasNewerCommentRequest =
    latestRequestMs !== null &&
    (latestHeadOutcomeMs === null || latestRequestMs > latestHeadOutcomeMs);
  const pendingRequest =
    hasNewerCommentRequest ||
    supersededFailedSummary ||
    (triggerApplies &&
      summaryForHead === null &&
      latestHeadOutcomeMs === null);
  const latestRoundFailed =
    summaryForHead?.status === "Failed" &&
    !supersededFailedSummary &&
    (postedAtMs === null ||
      (summaryAtMs !== null && summaryAtMs >= postedAtMs));
  const headState: T.CodexHeadState =
    summaryForHead?.status === "Running"
      ? "running"
      : pendingRequest
        ? "requested"
        : latestRoundFailed
          ? "failed"
          : result !== null
            ? "reviewed"
            : summaryForHead !== null
              ? "running"
              : "not-requested";
  return { headState, result, summary, rounds };
}
export function parsePullRequest(
  value: unknown,
  context: T.PrContext
): T.PullRequestFacts {
  const object = record(value, "pull request");
  if (typeof object.isDraft !== "boolean")
    missing("pull request.isDraft", object.isDraft);
  return {
    context,
    mergeable: enumValue(
      object.mergeable,
      ["MERGEABLE", "CONFLICTING", "UNKNOWN"] as const,
      "pull request.mergeable"
    ),
    mergeStateStatus: enumValue(
      object.mergeStateStatus,
      MERGE_STATES,
      "pull request.mergeStateStatus"
    ),
    reviewDecision: reviewDecision(object.reviewDecision),
    headRefOid: optionalString(object.headRefOid, "pull request.headRefOid"),
    headRefName: string(object.headRefName, "pull request.headRefName"),
    baseRefName: string(object.baseRefName, "pull request.baseRefName"),
    state: enumValue(
      object.state,
      ["OPEN", "CLOSED", "MERGED"] as const,
      "pull request.state"
    ),
    mergedAt: optionalString(object.mergedAt, "pull request.mergedAt"),
    isDraft: object.isDraft,
  };
}
function parseOpenPullRequestNode(
  item: unknown,
  label: string
): T.OpenPullRequest {
  const object = record(item, label);
  if (typeof object.isCrossRepository !== "boolean")
    missing(`${label}.isCrossRepository`, object.isCrossRepository);
  return {
    isCrossRepository: object.isCrossRepository,
    number: parsePrNumber(object.number, `${label}.number`),
    headRefName: string(object.headRefName, `${label}.headRefName`),
    baseRefName: string(object.baseRefName, `${label}.baseRefName`),
  };
}
const GH_OPEN_PR_LIST_LIMIT = 300;
function graphqlArgs(
  query: string,
  context: T.PrContext
): [string, ...string[]] {
  return [
    "gh",
    "api",
    "graphql",
    "-f",
    `query=${query}`,
    "-f",
    `owner=${context.owner}`,
    "-f",
    `repo=${context.repo}`,
    "-F",
    `pr=${context.number}`,
  ];
}

export class GhGitHubReader implements T.GitHubReader {
  async originRepo(): Promise<T.Repository | null> {
    const result = await run(["git", "remote", "get-url", "origin"]);
    return result.code === 0 ? parseRemote(result.stdout) : null;
  }
  async currentPr(
    pr: T.PrNumber | null,
    repository: T.Repository | null = null
  ): Promise<T.PrContext> {
    const argv: [string, ...string[]] = ["gh", "pr", "view"];
    if (pr !== null) argv.push(String(pr));
    if (repository !== null)
      argv.push("--repo", `${repository.owner}/${repository.repo}`);
    argv.push("--json", "number,url");
    const object = record(await runJson(argv), "current PR");
    const parsed = parsePrUrl(string(object.url, "current PR.url"));
    return {
      ...parsed,
      number: pr ?? parsePrNumber(object.number, "current PR.number"),
    };
  }
  async pullRequest(context: T.PrContext): Promise<T.PullRequestFacts> {
    return parsePullRequest(
      await runJson([
        "gh",
        "pr",
        "view",
        String(context.number),
        "--repo",
        `${context.owner}/${context.repo}`,
        "--json",
        "mergeable,mergeStateStatus,reviewDecision,headRefOid,headRefName,baseRefName,state,mergedAt,isDraft",
      ]),
      context
    );
  }
  async openPullRequests(
    repository: T.Repository
  ): Promise<readonly T.OpenPullRequest[]> {
    const value = await runJson([
      "gh",
      "pr",
      "list",
      "--repo",
      `${repository.owner}/${repository.repo}`,
      "--state",
      "open",
      "--limit",
      String(GH_OPEN_PR_LIST_LIMIT),
      "--json",
      "number,headRefName,baseRefName,isCrossRepository",
    ]);
    const direct = list(value, "open PRs").map((item, index) =>
      parseOpenPullRequestNode(item, `open PRs[${index}]`)
    );
    if (direct.length < GH_OPEN_PR_LIST_LIMIT) return direct;
    const all: T.OpenPullRequest[] = [];
    let cursor: string | null = null;
    do {
      const argv: [string, ...string[]] = [
        "gh",
        "api",
        "graphql",
        "-f",
        `query=${OPEN_PULL_REQUESTS_QUERY}`,
        "-f",
        `owner=${repository.owner}`,
        "-f",
        `repo=${repository.repo}`,
      ];
      if (cursor !== null) argv.push("-f", `after=${cursor}`);
      const pageValue = await runJson(argv);
      const page = parseGraphqlConnection(
        at(pageValue, ["data", "repository", "pullRequests"]),
        "repository.pullRequests",
        parseOpenPullRequestNode
      );
      all.push(...page.items);
      cursor = page.endCursor;
    } while (cursor !== null);
    return all;
  }
  async checksFastPath(context: T.PrContext): Promise<T.ChecksFastPath> {
    const result = await run([
      "gh",
      "pr",
      "checks",
      String(context.number),
      "--repo",
      `${context.owner}/${context.repo}`,
      "--json",
      "name,state,description,link,workflow,bucket",
    ]);
    if ([0, 1, 8].includes(result.code) && result.stdout.trim()) {
      try {
        const value = parseJson(result.stdout, "gh pr checks");
        if (Array.isArray(value))
          return { kind: "checks", checks: value.map(parseFastCheck) };
      } catch (error) {
        if (!(error instanceof WatcherQueryError)) throw error;
      }
    }
    return { kind: "unusable", exitCode: result.code, stderr: result.stderr };
  }
  async checkRollupPage(
    context: T.PrContext,
    after: string | null
  ): Promise<T.RollupPage> {
    const argv = graphqlArgs(PR_CHECK_ROLLUP_QUERY, context);
    if (after !== null) argv.push("-f", `after=${after}`);
    const value = await runJson(argv);
    const commits = list(
      at(value, ["data", "repository", "pullRequest", "commits", "nodes"]),
      "commits.nodes"
    );
    if (commits.length === 0) return { checks: [], endCursor: null };
    const commit = record(
      at(commits[commits.length - 1], ["commit"]),
      "commit"
    );
    if (commit.statusCheckRollup === null)
      return { checks: [], endCursor: null };
    const contexts = record(
      at(commit, ["statusCheckRollup", "contexts"]),
      "contexts"
    );
    const checks = list(contexts.nodes, "contexts.nodes")
      .map(mapRollupNode)
      .filter((check): check is T.Check => check !== null);
    const page = record(contexts.pageInfo, "contexts.pageInfo");
    if (typeof page.hasNextPage !== "boolean")
      missing("contexts.pageInfo.hasNextPage", page.hasNextPage);
    const cursor = optionalString(
      page.endCursor,
      "contexts.pageInfo.endCursor"
    );
    return { checks, endCursor: page.hasNextPage && cursor ? cursor : null };
  }
  async reviewThreadPage(
    context: T.PrContext,
    after: string | null
  ): Promise<T.ReviewThreadPage> {
    const argv = graphqlArgs(REVIEW_THREADS_QUERY, context);
    if (after !== null) argv.push("-f", `after=${after}`);
    return parseReviewThreadPage(await runJson(argv));
  }
  async commitRollups(
    context: T.PrContext
  ): Promise<readonly T.CommitRollup[]> {
    const value = await runJson(graphqlArgs(PR_COMMIT_STATUS_QUERY, context));
    const commits = list(
      at(value, ["data", "repository", "pullRequest", "commits", "nodes"]),
      "commits.nodes"
    );
    return commits.map((item, index) => {
      const commit = record(at(item, ["commit"]), `commits[${index}].commit`);
      const rollup = commit.statusCheckRollup;
      return {
        oid: string(commit.oid, `commits[${index}].oid`),
        state:
          rollup === null
            ? null
            : nullableEnum(
                at(rollup, ["state"]),
                ROLLUP_STATES,
                `commits[${index}].statusCheckRollup.state`
              ),
      };
    });
  }
  async codexSignals(context: T.PrContext): Promise<T.CodexSignals> {
    const initial = await runJson(graphqlArgs(PR_CODEX_SIGNALS_QUERY, context));
    const pr = record(
      at(initial, ["data", "repository", "pullRequest"]),
      "pullRequest"
    );
    const commitNodes = list(
      at(pr, ["commits", "nodes"]),
      "pullRequest.commits.nodes"
    );
    let headCommittedAt: string | null = null;
    if (commitNodes.length > 0) {
      const lastCommit = record(
        at(commitNodes[commitNodes.length - 1], ["commit"]),
        "pullRequest.commits.last.commit"
      );
      headCommittedAt = optionalString(
        lastCommit.committedDate,
        "pullRequest.commits.last.commit.committedDate"
      );
    }
    const comments = await collectConnectionPages({
      context,
      initialConnection: pr.comments,
      query: PR_ISSUE_COMMENTS_PAGE_QUERY,
      field: "comments",
      mapNode: parseIssueCommentNode,
    });
    const reviews = await collectConnectionPages({
      context,
      initialConnection: pr.reviews,
      query: PR_REVIEWS_PAGE_QUERY,
      field: "reviews",
      mapNode: parseReviewNode,
    });
    return { headCommittedAt, comments, reviews };
  }
  async postPrComment(context: T.PrContext, body: string): Promise<void> {
    await runJson([
      "gh",
      "api",
      "--method",
      "POST",
      `repos/${context.owner}/${context.repo}/issues/${context.number}/comments`,
      "-f",
      `body=${body}`,
    ]);
  }
}

export async function resolveChecks(
  reader: T.GitHubReader,
  context: T.PrContext
): Promise<T.CheckRead> {
  const fast = await reader.checksFastPath(context);
  const direct = fast.kind === "checks" ? nonEmpty(fast.checks) : null;
  if (direct !== null) return { source: "gh-pr-checks", checks: direct };
  const checks: T.Check[] = [];
  let after: string | null = null;
  do {
    const page = await reader.checkRollupPage(context, after);
    checks.push(...page.checks);
    after = page.endCursor;
  } while (after !== null);
  const fallback = nonEmpty(checks);
  if (fallback !== null) return { source: "graphql-rollup", checks: fallback };
  const suffix =
    fast.kind === "unusable"
      ? `fast path exit=${fast.exitCode}; GraphQL rollup was empty${firstLine(fast.stderr) ? `; ${firstLine(fast.stderr)}` : ""}`
      : "fast path and GraphQL rollup were empty";
  throw new ChecksUnavailable(`could not read PR checks: ${suffix}`);
}
export async function resolveReviewThreads(
  reader: T.GitHubReader,
  context: T.PrContext
): Promise<readonly T.ReviewThread[]> {
  const threads: T.RawReviewThread[] = [];
  let after: string | null = null;
  do {
    const page = await reader.reviewThreadPage(context, after);
    threads.push(...page.threads);
    after = page.endCursor;
  } while (after !== null);
  return buildReviewThreads(threads);
}
export async function resolveContext(args: {
  readonly reader: T.GitHubReader;
  readonly owner: string | null;
  readonly repo: string | null;
  readonly pr: T.PrNumber | null;
}): Promise<T.PrContext> {
  if (args.pr !== null && args.owner !== null && args.repo !== null)
    return { owner: args.owner, repo: args.repo, number: args.pr };
  let targetRepo: T.Repository | null =
    args.owner !== null && args.repo !== null
      ? { owner: args.owner, repo: args.repo }
      : null;
  if (targetRepo === null && (args.owner !== null || args.repo !== null || args.pr !== null)) {
    const origin = await args.reader.originRepo();
    if (origin !== null) {
      targetRepo = {
        owner: args.owner ?? origin.owner,
        repo: args.repo ?? origin.repo,
      };
    } else if (args.owner !== null || args.repo !== null) {
      throw new WatcherQueryError({
        kind: "ambiguous-repository",
        retryable: false,
        detail:
          "pass both --owner and --repo when git remote origin is unavailable",
      });
    }
  }
  if (args.pr !== null && targetRepo !== null)
    return { ...targetRepo, number: args.pr };
  const inferred = await args.reader.currentPr(args.pr, targetRepo);
  return {
    owner: targetRepo?.owner ?? inferred.owner,
    repo: targetRepo?.repo ?? inferred.repo,
    number: args.pr ?? inferred.number,
  };
}
export function orderStack(
  context: T.PrContext,
  open: readonly T.OpenPullRequest[]
): T.NonEmpty<T.PrContext> {
  const byNumber = new Map(open.map((pr) => [pr.number, pr]));
  const byHead = new Map(
    open.filter((pr) => !pr.isCrossRepository).map((pr) => [pr.headRefName, pr])
  );
  const children = new Map<string, T.OpenPullRequest[]>();
  for (const pr of open)
    children.set(pr.baseRefName, [...(children.get(pr.baseRefName) ?? []), pr]);
  for (const values of children.values())
    values.sort((a, b) => a.number - b.number);
  const start = byNumber.get(context.number);
  if (start === undefined) return [context];
  const down: T.OpenPullRequest[] = [];
  const downSeen = new Set<T.PrNumber>([start.number]);
  let current = start;
  while (byHead.has(current.baseRefName)) {
    const parent = byHead.get(current.baseRefName);
    if (parent === undefined) break;
    if (downSeen.has(parent.number)) {
      const chain = [start, ...down, parent]
        .map((pr) => `#${String(pr.number)}`)
        .join(" -> ");
      throw new WatcherQueryError({
        kind: "cyclic-stack",
        retryable: false,
        detail: `open pull requests form a base/head cycle: ${chain}`,
      });
    }
    downSeen.add(parent.number);
    down.push(parent);
    current = parent;
  }
  const seen = new Set<T.PrNumber>(downSeen);
  const activePath = new Set<T.PrNumber>(downSeen);
  const up: T.OpenPullRequest[] = [];
  const visit = (parent: T.OpenPullRequest): void => {
    if (parent.isCrossRepository) return;
    for (const child of children.get(parent.headRefName) ?? []) {
      if (activePath.has(child.number)) {
        throw new WatcherQueryError({
          kind: "cyclic-stack",
          retryable: false,
          detail: `open pull requests form a base/head cycle involving #${String(child.number)}`,
        });
      }
      if (seen.has(child.number)) continue;
      seen.add(child.number);
      activePath.add(child.number);
      up.push(child);
      visit(child);
      activePath.delete(child.number);
    }
  };
  visit(start);
  return (
    nonEmpty(
      [...down.toReversed(), start, ...up].map((pr) => ({
        ...context,
        number: pr.number,
      }))
    ) ?? [context]
  );
}
export async function discoverStack(
  reader: T.GitHubReader,
  context: T.PrContext
): Promise<T.NonEmpty<T.PrContext>> {
  return orderStack(context, await reader.openPullRequests(context));
}
