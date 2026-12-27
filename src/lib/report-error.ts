/** Tells the server that something broke here. Nothing waits for it, and a failure of the report itself is silent. */
export function reportError(place: string, error: unknown): void {
  const reason = (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 400);
  fetch("/api/errors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ place, reason }), keepalive: true }).catch(() => {});
}

/** The network is gone, or the address did not answer. Every browser says it in words of its own. */
export const isOffline = (error: unknown) => error instanceof TypeError && /fetch|network|load failed/i.test(error.message);
