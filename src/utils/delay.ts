export function randomDelay(minMs: number, maxMs: number): Promise<void> {
  const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function exponentialBackoff(attempt: number): Promise<void> {
  const ms = Math.pow(2, attempt) * 1000;
  return new Promise((resolve) => setTimeout(resolve, ms));
}
