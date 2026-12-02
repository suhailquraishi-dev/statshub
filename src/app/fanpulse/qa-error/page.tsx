import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

/** QA only: renders the error boundary. Disabled in production builds unless FANPULSE_QA_ROUTES=1. */
export default function QaError() {
  if (process.env.NODE_ENV === "production" && process.env.FANPULSE_QA_ROUTES !== "1") notFound();
  throw new Error("QA: intentional error to check the error state");
}
