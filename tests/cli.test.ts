import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { main, parseArgs, USAGE } from "../src/cli.ts";

test("usage text names the required flags", () => {
  assert.match(USAGE, /--shards/);
  assert.match(USAGE, /--out/);
});

test("help exits cleanly without touching the disk", () => {
  assert.equal(main(["--help"]), 0);
});

test("strict mode reports a broken line as a runtime error", () => {
  const dir = mkdtempSync(join(tmpdir(), "jsplit-cli-"));
  try {
    const input = join(dir, "bad.jsonl");
    writeFileSync(input, "{\"ok\":true}\nnot json\n", "utf8");
    const code = main([input, "--shards", "1", "--out", join(dir, "out"), "--strict"]);
    assert.equal(code, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an unknown flag is a usage error", () => {
  assert.throws(
    () => parseArgs(["a.jsonl", "--shards", "2", "--out", "o", "--fast"]),
    /unknown flag/,
  );
});
