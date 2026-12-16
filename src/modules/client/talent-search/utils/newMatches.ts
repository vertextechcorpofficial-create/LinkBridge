export function newMatchCount(previous: string[] = [], current: string[]) {
  const seen = new Set(previous);
  return [...new Set(current)].filter((key) => !seen.has(key)).length;
}
