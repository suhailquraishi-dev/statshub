"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/client-api";

/** Minimal sign-in for the popup opened by an embedded poll (prototype sign-in mode). */
export function PopupSignIn() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/api/v1/auth/signin", { body: { email: f.get("email"), displayName: f.get("displayName") } });
      window.location.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign-in failed. Try again.");
      setBusy(false);
    }
  }
  return (
    <form className="fp-stack-sm" onSubmit={submit} noValidate>
      <div className="fp-field">
        <label className="fp-label" htmlFor="ps-email">Email</label>
        <input id="ps-email" name="email" type="email" autoComplete="email" className="fp-input" placeholder="pat@example.com" />
      </div>
      <div className="fp-field">
        <label className="fp-label" htmlFor="ps-name">Display name</label>
        <input id="ps-name" name="displayName" autoComplete="nickname" className="fp-input" placeholder="Pat from Ohio" maxLength={30} />
        <span className="fp-hint">Shown next to your comments. Your email is never shown.</span>
      </div>
      {error && <p className="fp-error" role="alert">{error}</p>}
      <button className="fp-btn fp-btn--primary" type="submit" disabled={busy}>{busy ? "Signing in…" : "Continue"}</button>
      <p className="fp-hint">Prototype sign-in: no email is sent. <a href="/fanpulse/privacy" target="_blank" rel="noreferrer">How we use your data</a>.</p>
    </form>
  );
}
