import type { Instrumentation } from "next";

// Runs once when a server instance starts. Does nothing until SENTRY_DSN is set.
export async function register() {
  const { initSentry } = await import("@/lib/logger");
  initSentry();
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  const [error, request, context] = args;
  // The database and the push library need Node, so the edge build must not see them
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const { tellAdmins } = await import("@/lib/alarm");
    await tellAdmins(`${request.method} ${context.routePath}`, error);
  }
  if (!process.env.SENTRY_DSN) return;
  const { captureRequestError } = await import("@sentry/nextjs");
  captureRequestError(...args);
};
