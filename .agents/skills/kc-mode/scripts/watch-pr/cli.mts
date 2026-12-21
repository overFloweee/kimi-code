import { setTimeout as delay } from "node:timers/promises";
import { parseArgs as parseNodeArgs } from "node:util";
import {
  GhGitHubReader,
  WatcherQueryError,
  discoverStack,
  evaluateCodexReview,
  resolveContext,
} from "./github.mts";
import {
  runQueued,
  runSimple,
  statusQueryVerdict,
  verdictFactory,
  type WatchClock,
} from "./policy.mts";
import { renderJson, renderPretty } from "./render.mts";
import type * as T from "./types.mts";
import { nonEmpty, parsePrNumber } from "./types.mts";

export interface CliOptions {
  readonly owner: string | null;
  readonly repo: string | null;
  readonly pr: T.PrNumber | null;
  readonly mode: T.WatchMode;
  readonly stackPrs: readonly T.PrNumber[];
  readonly statusOnly: boolean;
  readonly triggerCodex: boolean;
  readonly pretty: boolean;
  readonly polling: T.PollingOptions;
}

class CliExit extends Error {
  readonly exitCode: number;
  constructor(exitCode: number, message = "") {
    super(message);
    this.name = "CliExit";
    this.exitCode = exitCode;
  }
}

const HELP_TEXT = [
  "Usage: watch-pr [options]",
  "",
  "Watch one pull request, a connected stack, or an immutable queued stack.",
  "JSON (NDJSON while polling) is the default; --pretty renders human text.",
  "",
  "Options:",
  "  --owner <owner>             GitHub repository owner",
  "  --repo <repo>               GitHub repository name",
  "  --pr <number>               pull request number",
  "  --stack                     watch the connected open stack",
  "  --queued-stack              watch the captured stack until all PRs merge",
  "  --stack-prs <n,...>         frozen bottom-to-top queue (queued mode only)",
  "  --interval <seconds>        poll interval (default: 60)",
  "  --sweep-interval <seconds>  whole-stack sweep interval (default: 300)",
  "  --timeout <seconds>         deadline; 0 disables it (default: 0)",
  "  --max-query-errors <count>  consecutive query-error budget (default: 5)",
  "  --status-only               print one status table and exit 0",
  "  --trigger-codex             request @codex review if head is unreviewed or failed",
  "  --allow-draft               do not treat a draft as a merge gate",
  "  --pretty                    render human text instead of JSON",
  "  -h, --help                  display help for command",
  "",
].join("\n");

function usageError(
  io: Pick<CliRuntime, "stderr">,
  detail: string
): never {
  const message = detail.startsWith("error:") ? detail : `error: ${detail}`;
  io.stderr(`${message}\n`);
  throw new CliExit(64, message);
}

function invalidOption(
  io: Pick<CliRuntime, "stderr">,
  flag: string,
  value: string,
  reason: string
): never {
  return usageError(
    io,
    `option '${flag}' argument '${value}' is invalid. ${reason}`
  );
}

function positiveNumber(
  io: Pick<CliRuntime, "stderr">,
  flag: string,
  value: string
): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0)
    return invalidOption(io, flag, value, "must be greater than zero");
  return parsed;
}

function nonNegativeNumber(
  io: Pick<CliRuntime, "stderr">,
  flag: string,
  value: string
): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0)
    return invalidOption(io, flag, value, "must be zero or greater");
  return parsed;
}

function positiveInteger(
  io: Pick<CliRuntime, "stderr">,
  flag: string,
  value: string
): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0)
    return invalidOption(io, flag, value, "must be a positive integer");
  return parsed;
}

function prNumber(
  io: Pick<CliRuntime, "stderr">,
  flag: string,
  value: string
): T.PrNumber {
  try {
    return parsePrNumber(Number(value.replace(/^#/, "")));
  } catch {
    return invalidOption(io, flag, value, "must be a positive integer");
  }
}

function stackPrList(
  io: Pick<CliRuntime, "stderr">,
  value: string
): T.NonEmpty<T.PrNumber> {
  const numbers = value
    .split(",")
    .map((part) => prNumber(io, "--stack-prs <n,...>", part.trim()));
  if (new Set(numbers).size !== numbers.length)
    return invalidOption(
      io,
      "--stack-prs <n,...>",
      value,
      "contains a duplicate PR"
    );
  const parsed = nonEmpty(numbers);
  if (parsed === null)
    return invalidOption(io, "--stack-prs <n,...>", value, "cannot be empty");
  return parsed;
}

export function parseArgs(
  argv: readonly string[],
  io: Pick<CliRuntime, "stdout" | "stderr">
): CliOptions {
  let values: {
    help?: boolean;
    owner?: string;
    repo?: string;
    pr?: string;
    stack?: boolean;
    "queued-stack"?: boolean;
    "stack-prs"?: string;
    interval?: string;
    "sweep-interval"?: string;
    timeout?: string;
    "max-query-errors"?: string;
    "status-only"?: boolean;
    "trigger-codex"?: boolean;
    "allow-draft"?: boolean;
    pretty?: boolean;
  };
  let positionals: string[];
  try {
    const parsed = parseNodeArgs({
      args: [...argv],
      strict: true,
      allowPositionals: false,
      options: {
        help: { type: "boolean", short: "h" },
        owner: { type: "string" },
        repo: { type: "string" },
        pr: { type: "string" },
        stack: { type: "boolean" },
        "queued-stack": { type: "boolean" },
        "stack-prs": { type: "string" },
        interval: { type: "string" },
        "sweep-interval": { type: "string" },
        timeout: { type: "string" },
        "max-query-errors": { type: "string" },
        "status-only": { type: "boolean" },
        "trigger-codex": { type: "boolean" },
        "allow-draft": { type: "boolean" },
        pretty: { type: "boolean" },
      },
    });
    values = parsed.values;
    positionals = parsed.positionals;
  } catch (error) {
    return usageError(
      io,
      error instanceof Error ? error.message : String(error)
    );
  }
  if (positionals.length > 0)
    return usageError(io, `too many arguments: ${positionals.join(" ")}`);
  if (values.help) {
    io.stdout(HELP_TEXT);
    throw new CliExit(0);
  }
  const stack = values.stack ?? false;
  const queuedStack = values["queued-stack"] ?? false;
  if (stack && queuedStack)
    return usageError(
      io,
      "option '--stack' cannot be used with option '--queued-stack'"
    );
  const stackPrs =
    values["stack-prs"] === undefined
      ? undefined
      : stackPrList(io, values["stack-prs"]);
  if (stackPrs !== undefined && !queuedStack)
    return usageError(io, "error: --stack-prs requires --queued-stack");
  const triggerCodex = values["trigger-codex"] ?? false;
  if (triggerCodex && (stack || queuedStack))
    return usageError(
      io,
      "option '--trigger-codex' cannot be used with '--stack' or '--queued-stack'"
    );

  return {
    owner: values.owner ?? null,
    repo: values.repo ?? null,
    pr:
      values.pr === undefined
        ? null
        : prNumber(io, "--pr <number>", values.pr),
    mode: queuedStack ? "queued-stack" : stack ? "stack" : "single",
    stackPrs: stackPrs ?? [],
    statusOnly: values["status-only"] ?? false,
    triggerCodex,
    pretty: values.pretty ?? false,
    polling: {
      interval:
        values.interval === undefined
          ? 60
          : positiveNumber(io, "--interval <seconds>", values.interval),
      sweepInterval:
        values["sweep-interval"] === undefined
          ? 300
          : positiveNumber(
              io,
              "--sweep-interval <seconds>",
              values["sweep-interval"]
            ),
      timeout:
        values.timeout === undefined
          ? 0
          : nonNegativeNumber(io, "--timeout <seconds>", values.timeout),
      maxQueryErrors:
        values["max-query-errors"] === undefined
          ? 5
          : positiveInteger(
              io,
              "--max-query-errors <count>",
              values["max-query-errors"]
            ),
      allowDraft: values["allow-draft"] ?? false,
    },
  };
}

export interface CliRuntime {
  readonly reader: T.GitHubReader;
  readonly clock: WatchClock;
  readonly stdout: (value: string) => void;
  readonly stderr: (value: string) => void;
}

function realRuntime(): CliRuntime {
  return {
    reader: new GhGitHubReader(),
    clock: {
      now: () => performance.now() / 1_000,
      observedAt: () => new Date().toISOString(),
      sleep: async (seconds) => {
        await delay(seconds * 1_000);
      },
    },
    stdout: (value) => process.stdout.write(value),
    stderr: (value) => process.stderr.write(value),
  };
}

export async function main(
  argv: readonly string[],
  runtime: CliRuntime = realRuntime()
): Promise<number> {
  let options: CliOptions;
  try {
    options = parseArgs(argv, runtime);
  } catch (error) {
    if (!(error instanceof CliExit)) throw error;
    return error.exitCode === 0 ? 0 : 64;
  }
  const render = options.pretty ? renderPretty : renderJson;
  const emit = (verdict: T.ProgressVerdict): void =>
    runtime.stdout(render(verdict));
  let contexts: T.NonEmpty<T.PrContext>;
  let assumedCodexTrigger: T.AssumedCodexTrigger | null = null;
  try {
    const seed = await resolveContext({
      reader: runtime.reader,
      owner: options.owner,
      repo: options.repo,
      pr: options.pr ?? options.stackPrs[0] ?? null,
    });
    contexts =
      nonEmpty(options.stackPrs.map((number) => ({ ...seed, number }))) ??
      (options.mode === "single"
        ? [seed]
        : await discoverStack(runtime.reader, seed));
    if (options.triggerCodex) {
      const facts = await runtime.reader.pullRequest(seed);
      if (facts.state === "OPEN" && facts.mergedAt === null) {
        const signals = await runtime.reader.codexSignals(seed);
        const codex = evaluateCodexReview({
          headRefOid: facts.headRefOid,
          signals,
          observedAt: runtime.clock.observedAt(),
        });
        if (
          codex.headState === "not-requested" ||
          codex.headState === "failed"
        ) {
          await runtime.reader.postPrComment(seed, "@codex review");
          assumedCodexTrigger = {
            headOid: facts.headRefOid,
            hadFailedSummary: codex.headState === "failed",
            supersededSummaryAt: codex.summary?.forHead
              ? codex.summary.at
              : null,
          };
        }
      }
    }
  } catch (error) {
    if (!(error instanceof WatcherQueryError)) throw error;
    const verdict = statusQueryVerdict(
      verdictFactory(runtime.clock, options.mode),
      1,
      error.failure
    );
    runtime.stdout(render(verdict));
    return verdict.exitCode;
  }
  const dependencies = { reader: runtime.reader, clock: runtime.clock, emit };
  const verdict =
    options.mode === "queued-stack" && !options.statusOnly
      ? await runQueued({ dependencies, contexts, options: options.polling })
      : await runSimple({
          dependencies,
          contexts,
          mode: options.mode,
          statusOnly: options.statusOnly,
          options: options.polling,
          assumedCodexTrigger,
        });
  runtime.stdout(render(verdict));
  return verdict.exitCode;
}
