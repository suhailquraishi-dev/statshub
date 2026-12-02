"use client";

/** QA only: renders different text on server and client to force a recovered hydration error. */
export function QaMismatch() {
  return <p data-qa="mismatch">{typeof window === "undefined" ? "server render" : "client render"}</p>;
}
