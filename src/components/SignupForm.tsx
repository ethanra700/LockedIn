"use client";

import { authInputClass, authLabelClass, authButtonClass, authErrorClass, authToggleClass } from "@/components/auth-styles";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

const inputClass = authInputClass;
const labelClass = authLabelClass;

export default function SignupForm() {
  const router = useRouter();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const password = String(form.get("password") ?? "");
    if (password !== form.get("confirmPassword")) {
      setError("Your passwords don’t match.");
      return;
    }
    if (password.length < 8 || !/[^A-Za-z0-9]/.test(password)) {
      setError("Use at least 8 characters and include a symbol.");
      return;
    }
    const email = String(form.get("email") ?? "").trim();
    const username = String(form.get("username") ?? "").trim();
    if (!email || !username) {
      setError("Enter your email and username.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, username, password, displayName: String(form.get("displayName") ?? "").trim() || undefined }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(typeof data?.error === "string" ? data.error : "Unable to create your account. Please try again.");
        return;
      }
      if (data?.needsEmailConfirmation) {
        formElement.reset();
        setConfirmation(true);
      } else {
        router.replace("/onboarding");
        router.refresh();
      }
    } catch {
      setError("Unable to connect. Check your connection and try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (confirmation) {
    return (
      <div role="status" className="rounded-sm border border-[#00c8ff]/30 bg-[#00c8ff]/10 p-6 text-cyan-100">
        <h2 className="text-lg font-semibold">Check your inbox</h2>
        <p className="mt-2 text-sm leading-6">Your account is created. Confirm your email using the link we sent you, then come back to log in. Check your spam folder if you don’t see it.</p>
        <Link href="/login" className="mt-4 inline-block rounded font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">Continue to login</Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={busy} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        <legend className="sr-only">Create your LockedIN account</legend>
        <div><label htmlFor="displayName" className={labelClass}>Display name <span className="font-normal normal-case tracking-normal text-zinc-500">(optional)</span></label><input id="displayName" placeholder="Display name (optional)" name="displayName" autoComplete="nickname" maxLength={80} className={inputClass} /></div>
        <div><label htmlFor="username" className={labelClass}>Username</label><input id="username" placeholder="Username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={20} pattern="[a-z0-9_]+" title="3–20 lowercase letters, numbers, or underscores" className={inputClass} /></div>
        <div><label htmlFor="email" className={labelClass}>Email</label><input id="email" placeholder="Email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required className={inputClass} /></div>
        <div>
          <label htmlFor="password" className={labelClass}>Password</label>
          <div className="relative">
            <input id="password" placeholder="Password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={8} aria-describedby="password-help" className={`${inputClass} pr-20`} />
            <button type="button" aria-controls="password confirmPassword" aria-pressed={showPassword} aria-label={showPassword ? "Hide passwords" : "Show passwords"} onClick={() => setShowPassword(!showPassword)} className={authToggleClass}>{showPassword ? "Hide" : "Show"}</button>
          </div>
          <p id="password-help" className="mt-2 text-xs text-zinc-400">At least 8 characters, including a symbol (like ! @ #).</p>
        </div>
        <div><label htmlFor="confirmPassword" className={labelClass}>Confirm password</label><input id="confirmPassword" placeholder="Confirm password" name="confirmPassword" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={8} className={inputClass} /></div>
      </fieldset>
      {error && <p role="alert" className={authErrorClass}>{error}</p>}
      <button disabled={busy} type="submit" className={authButtonClass}>{busy ? "Creating your account…" : "Sign up"}</button>
    </form>
  );
}
