import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { planShards, totalBytes } from "./plan.ts";
import type { LineSlice } from "./plan.ts";

export interface SplitOptions {
  readonly shards: number;
  readonly outDir: string;
  readonly strict?: boolean;
  readonly prefix?: string;
}

export interface SplitReport {
  readonly files: readonly string[];
  readonly slices: readonly LineSlice[];
  readonly bytes: number;
}

export function toLines(raw: string): string[] {
  if (raw.length === 0) {
    return [];
  }
  const lines: string[] = [];
  let start = 0;
  for (let i = 0; i < raw.length; i += 1) {
    if (raw[i] === "\n") {
      lines.push(raw.slice(start, i + 1));
      start = i + 1;
    }
  }
  if (start < raw.length) {
    lines.push(raw.slice(start));
  }
  return lines;
}

export function lineSizes(lines: readonly string[]): number[] {
  return lines.map((line) => Buffer.byteLength(line, "utf8"));
}

export function badJsonLines(lines: readonly string[]): number[] {
  const bad: number[] = [];
  lines.forEach((line, index) => {
    if (line.trim().length === 0) {
      return;
    }
    try {
      JSON.parse(line);
    } catch {
      bad.push(index + 1);
    }
  });
  return bad;
}

export function shardName(prefix: string, index: number): string {
  const number = String(index + 1).padStart(4, "0");
  return `${prefix}-${number}.jsonl`;
}

export function splitText(raw: string, options: SplitOptions): SplitReport {
  const lines = toLines(raw);
  if (options.strict === true) {
    const bad = badJsonLines(lines);
    if (bad.length > 0) {
      throw new Error(`invalid JSON on line(s): ${bad.slice(0, 5).join(", ")}`);
    }
  }
  const sizes = lineSizes(lines);
  const slices = planShards({ sizes, shards: options.shards });
  const prefix = options.prefix ?? "part";
  mkdirSync(options.outDir, { recursive: true });
  const files: string[] = [];
  slices.forEach((slice, index) => {
    const content = lines.slice(slice.start, slice.end).join("");
    const name = shardName(prefix, index);
    writeFileSync(join(options.outDir, name), content, "utf8");
    files.push(name);
  });
  return { files, slices, bytes: totalBytes(sizes) };
}

export function splitFile(inputPath: string, options: SplitOptions): SplitReport {
  return splitText(readFileSync(inputPath, "utf8"), options);
}
