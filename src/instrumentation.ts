import type { Instrumentation } from "next";

// Runs once when a server instance starts. Does nothing until SENTRY_DSN is set.
export async function register() {
  const { initSentry } = await import("@/lib/logger");
  initSentry();
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!process.env.SENTRY_DSN) return;
  const { captureRequestError } = await import("@sentry/nextjs");
  captureRequestError(...args);
};
