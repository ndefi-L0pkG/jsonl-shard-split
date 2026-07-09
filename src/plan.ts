export interface LineSlice {
  readonly start: number;
  readonly end: number;
  readonly bytes: number;
}

export interface PlanInput {
  readonly sizes: readonly number[];
  readonly shards: number;
}

export function totalBytes(sizes: readonly number[]): number {
  let total = 0;
  for (const size of sizes) {
    total += size;
  }
  return total;
}

export function planShards(input: PlanInput): LineSlice[] {
  const sizes = input.sizes;
  const shards = input.shards;
  if (!Number.isInteger(shards) || shards < 1) {
    throw new RangeError(`shards must be a positive integer, got ${shards}`);
  }
  if (sizes.length === 0) {
    return [];
  }
  const wanted = Math.min(shards, sizes.length);
  const target = Math.ceil(totalBytes(sizes) / wanted);
  const slices: LineSlice[] = [];
  let start = 0;
  let bytes = 0;
  for (let i = 0; i < sizes.length; i += 1) {
    bytes += sizes[i];
    const shardsLeft = wanted - slices.length - 1;
    const linesLeft = sizes.length - (i + 1);
    const isLastLine = i === sizes.length - 1;
    const roomForRest = shardsLeft > 0 && linesLeft >= shardsLeft;
    if ((shardsLeft === 0 && isLastLine) || (bytes >= target && roomForRest)) {
      slices.push({ start, end: i + 1, bytes });
      start = i + 1;
      bytes = 0;
    }
  }
  if (start < sizes.length) {
    slices.push({ start, end: sizes.length, bytes });
  }
  return slices;
}
