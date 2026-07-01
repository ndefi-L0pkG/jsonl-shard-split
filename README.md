# jsonl-shard-split

Splits a large JSONL export into shard files that are about the same size in bytes. Whole lines stay together, so no record is cut in half.

```sh
node --experimental-strip-types src/cli.ts big.jsonl --shards 4 --out parts/
```

Tests run with `npm test`.
