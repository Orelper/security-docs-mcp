const WINDOW_MS = 60_000;

/**
 * Allows `perMinute` requests per address in each one-minute window. It lives in memory, which is
 * enough for one process; several servers would need shared storage.
 */
export function createRateLimit(perMinute: number, now: () => number = Date.now) {
  let counts = new Map<string, number>();
  let windowStart = now();

  return (address: string): boolean => {
    if (now() - windowStart >= WINDOW_MS) {
      counts = new Map();
      windowStart = now();
    }
    const count = (counts.get(address) ?? 0) + 1;
    counts.set(address, count);
    return count <= perMinute;
  };
}
