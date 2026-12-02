"use client";

import { useAuth } from "./AuthProvider";

export function SignInPrompt({ reason, label = "Sign in" }: { reason: string; label?: string }) {
  const { requireAuth } = useAuth();
  return (
    <div className="fp-btn-row" style={{ justifyContent: "space-between" }}>
      <span>{reason}</span>
      <button type="button" className="fp-btn" onClick={() => requireAuth(reason)}>{label}</button>
    </div>
  );
}
