import { pathToFileURL } from "node:url";
import { splitFile } from "./split.ts";
import type { SplitReport } from "./split.ts";

export interface CliOptions {
  readonly input: string;
  readonly shards: number;
  readonly outDir: string;
  readonly strict: boolean;
  readonly prefix: string;
}

export const USAGE =
  "usage: jsplit <file.jsonl> --shards <n> --out <dir> [--strict] [--prefix <name>]";

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UsageError";
  }
}

export function parseArgs(argv: readonly string[]): CliOptions {
  let input = "";
  let shards = 0;
  let outDir = "";
  let strict = false;
  let prefix = "part";
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--strict") {
      strict = true;
      continue;
    }
    if (arg === "--shards" || arg === "--out" || arg === "--prefix") {
      const value = argv[i + 1];
      if (value === undefined) {
        throw new UsageError(`${arg} needs a value`);
      }
      if (arg === "--shards") {
        const parsed = Number.parseInt(value, 10);
        if (!Number.isInteger(parsed) || parsed < 1) {
          throw new UsageError(`--shards must be a positive integer, got ${value}`);
        }
        shards = parsed;
      } else if (arg === "--out") {
        outDir = value;
      } else {
        prefix = value;
      }
      i += 1;
      continue;
    }
    if (arg.startsWith("-")) {
      throw new UsageError(`unknown flag ${arg}`);
    }
    if (input.length > 0) {
      throw new UsageError("only one input file is supported");
    }
    input = arg;
  }
  if (input.length === 0) {
    throw new UsageError("missing input file");
  }
  if (shards < 1) {
    throw new UsageError("missing --shards");
  }
  if (outDir.length === 0) {
    throw new UsageError("missing --out");
  }
  return { input, shards, outDir, strict, prefix };
}

export function describe(report: SplitReport): string[] {
  const lines = [`${report.files.length} shard(s), ${report.bytes} bytes total`];
  for (const slice of report.slices) {
    lines.push(`  lines ${slice.start + 1}-${slice.end}: ${slice.bytes} bytes`);
  }
  return lines;
}

export function main(argv: readonly string[]): number {
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(USAGE);
    return 0;
  }
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(error.message);
      console.error(USAGE);
      return 2;
    }
    throw error;
  }
  try {
    const report = splitFile(options.input, options);
    for (const line of describe(report)) {
      console.log(line);
    }
    return 0;
  } catch (error) {
    console.error(`jsplit: ${(error as Error).message}`);
    return 1;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = main(process.argv.slice(2));
}
