# jsonl-shard-split

Splits a large JSONL export into shard files that are about the same size in bytes. Whole lines are kept together, so no record is cut in half.

```sh
node --experimental-strip-types src/cli.ts big.jsonl --shards 4 --out parts/
```

This writes `parts/part-0001.jsonl` up to `parts/part-0004.jsonl` and prints the line range and byte count for each shard. Pass `--strict` to fail early when a line is not valid JSON, and `--prefix` to change the file name prefix.

Tests run with `npm test`.
