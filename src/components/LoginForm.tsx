"use client";

import { authInputClass, authLabelClass, authButtonClass, authErrorClass, authToggleClass } from "@/components/auth-styles";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const submitting = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const formData = new FormData(event.currentTarget);
    const identifier = String(formData.get("identifier") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    if (!identifier || !password) {
      setError("Enter your email or username and password.");
      return;
    }

    submitting.current = true;
    setIsSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ identifier, password }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(typeof data?.error === "string" ? data.error : "Unable to log in right now. Please try again.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Unable to connect. Check your connection and try again.");
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  const inputClassName = authInputClass;

  return (
    <form onSubmit={handleSubmit} aria-busy={isSubmitting} className="space-y-5">
      <div>
        <label htmlFor="identifier" className={authLabelClass}>Email or username</label>
        <input id="identifier" placeholder="Email or username" name="identifier" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required disabled={isSubmitting} aria-describedby={error ? "login-error" : undefined} className={inputClassName} />
      </div>
      <div>
        <label htmlFor="password" className={authLabelClass}>Password</label>
        <div className="relative">
          <input id="password" placeholder="Password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required disabled={isSubmitting} aria-describedby={error ? "login-error" : undefined} className={`${inputClassName} pr-20`} />
          <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} aria-controls="password" aria-pressed={showPassword} className={authToggleClass}>{showPassword ? "Hide" : "Show"}</button>
        </div>
      </div>
      <div className="text-right"><Link href="/forgot-password" className="text-xs font-semibold text-cyan-300 hover:underline">Forgot password?</Link></div>
      {error && <p id="login-error" role="alert" className={authErrorClass}>{error}</p>}
      <button type="submit" disabled={isSubmitting} className={authButtonClass}>
        {isSubmitting ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
