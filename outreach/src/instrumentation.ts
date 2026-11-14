export async function register() {
  // Only in the Node.js server runtime, and not during `next build`.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { reschedule } = await import("./lib/scheduler");
    reschedule();
  }
}
