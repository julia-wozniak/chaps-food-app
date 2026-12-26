import { getRequest } from "@tanstack/react-start/server";

/**
 * Lets work go on after the response is sent. On Vercel the function would stop otherwise;
 * a plain Node.js server simply keeps running. The work still shares the function's time limit.
 */
export function runInBackground(work: Promise<unknown>) {
  const safe = work.catch((error) => {
    console.error("Background work failed", { name: error instanceof Error ? error.name : "unknown" });
  });
  // Nitro's Vercel entry puts waitUntil on the request it passes on.
  const request = getRequest() as Request & { waitUntil?: (work: Promise<unknown>) => void };
  request.waitUntil?.(safe);
}
