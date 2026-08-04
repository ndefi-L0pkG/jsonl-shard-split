import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { planShards, totalBytes } from "../src/plan.ts";
import { badJsonLines, shardName, splitFile, splitText, toLines } from "../src/split.ts";
import { describe, main, parseArgs, UsageError } from "../src/cli.ts";

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "jsplit-"));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function sampleLines(count: number): string {
  const rows: string[] = [];
  for (let i = 0; i < count; i += 1) {
    rows.push(JSON.stringify({ id: i, note: "row " + i }) + "\n");
  }
  return rows.join("");
}

test("toLines keeps the newline on every complete line", () => {
  assert.deepEqual(toLines("a\nb\n"), ["a\n", "b\n"]);
});

test("toLines keeps a final line without a newline", () => {
  assert.deepEqual(toLines("a\nb"), ["a\n", "b"]);
});

test("toLines returns nothing for an empty file", () => {
  assert.deepEqual(toLines(""), []);
});

test("planShards splits eight equal lines into four shards", () => {
  const slices = planShards({ sizes: [4, 4, 4, 4, 4, 4, 4, 4], shards: 4 });
  assert.equal(slices.length, 4);
  assert.equal(totalBytes(slices.map((slice) => slice.bytes)), 32);
  assert.deepEqual(slices[0], { start: 0, end: 2, bytes: 8 });
});

test("planShards never returns more shards than lines", () => {
  const slices = planShards({ sizes: [7, 7], shards: 9 });
  assert.equal(slices.length, 2);
});

test("planShards rejects a shard count below one", () => {
  assert.throws(() => planShards({ sizes: [1], shards: 0 }), RangeError);
});

test("badJsonLines reports one-based line numbers", () => {
  const lines = ["{\"a\":1}\n", "oops\n", "\n", "{\"b\":2}\n"];
  assert.deepEqual(badJsonLines(lines), [2]);
});

test("shardName pads the shard index", () => {
  assert.equal(shardName("part", 0), "part-0001.jsonl");
  assert.equal(shardName("chunk", 11), "chunk-0012.jsonl");
});

test("splitText writes every line to exactly one shard", () => {
  withTempDir((dir) => {
    const raw = sampleLines(10);
    const report = splitText(raw, { shards: 3, outDir: dir });
    assert.equal(report.files.length, 3);
    assert.equal(report.bytes, Buffer.byteLength(raw, "utf8"));
    const rebuilt = report.files
      .map((name) => readFileSync(join(dir, name), "utf8"))
      .join("");
    assert.equal(rebuilt, raw);
  });
});

test("splitText strict mode stops on broken json", () => {
  withTempDir((dir) => {
    assert.throws(
      () => splitText("{\"a\":1}\nnope\n", { shards: 2, outDir: dir, strict: true }),
      /invalid JSON/,
    );
  });
});

test("splitFile reads from disk and honours the prefix", () => {
  withTempDir((dir) => {
    const input = join(dir, "big.jsonl");
    writeFileSync(input, sampleLines(6), "utf8");
    const report = splitFile(input, { shards: 2, outDir: join(dir, "parts"), prefix: "chunk" });
    assert.deepEqual(report.files, ["chunk-0001.jsonl", "chunk-0002.jsonl"]);
  });
});

test("parseArgs fills in the defaults", () => {
  const options = parseArgs(["big.jsonl", "--shards", "4", "--out", "parts"]);
  assert.equal(options.shards, 4);
  assert.equal(options.strict, false);
  assert.equal(options.prefix, "part");
});

test("parseArgs rejects a missing output directory", () => {
  assert.throws(() => parseArgs(["big.jsonl", "--shards", "4"]), UsageError);
});

test("describe renders a summary and one line per shard", () => {
  const text = describe({
    files: ["part-0001.jsonl", "part-0002.jsonl"],
    slices: [{ start: 0, end: 2, bytes: 10 }],
    bytes: 10,
  });
  assert.deepEqual(text, ["2 shard(s), 10 bytes total", "  lines 1-2: 10 bytes"]);
});

test("main returns 2 when the flags are wrong", () => {
  assert.equal(main(["--shards", "2"]), 2);
});

test("main splits a file and returns zero", () => {
  withTempDir((dir) => {
    const input = join(dir, "big.jsonl");
    writeFileSync(input, sampleLines(4), "utf8");
    assert.equal(main([input, "--shards", "2", "--out", join(dir, "out")]), 0);
  });
});
