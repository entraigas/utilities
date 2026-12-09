/**
 * Requests in flight, by resource: a fetch asked for while the same one is running waits for
 * it instead of sending a second reques.
 */
const inFlight = new Map<string, Promise<unknown>>();
export function shareRequest<T>(key: string, run: () => Promise<T>): Promise<T> {
  const running = inFlight.get(key);
  if (running) return running as Promise<T>;
  const request = run().finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}
