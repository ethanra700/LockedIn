"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser-client";
import { authInputClass, authButtonClass, authErrorClass } from "@/components/auth-styles";
export default function PasswordRecoveryForm({ reset = false }: { reset?: boolean }) {
  const [busy,setBusy] = useState(false); const [error,setError] = useState(""); const [message,setMessage] = useState(""); const [recovery,setRecovery] = useState(false); const router = useRouter();
  useEffect(() => {
    if (!reset) return;
    const client = createSupabaseBrowserClient();
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => { if (event === "PASSWORD_RECOVERY" || session) setRecovery(Boolean(session)); });
    return () => subscription.unsubscribe();
  }, [reset]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); setError(""); setMessage("");
    if (reset && form.get("password") !== form.get("confirmPassword")) { setError("Passwords must match."); return; }
    setBusy(true);
    try {
      const client = createSupabaseBrowserClient();
      if (reset) { const { error } = await client.auth.updateUser({ password: String(form.get("password")) }); if (error) throw error; router.replace("/dashboard"); router.refresh(); }
      else { const { error } = await client.auth.resetPasswordForEmail(String(form.get("email")).trim(), { redirectTo: `${window.location.origin}/auth/callback?next=/reset-password` }); if (error) throw error; setMessage("If an account matches this email, a recovery link will arrive shortly. Check your spam folder too."); }
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to continue. Try again."); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-4">{reset ? <><label className="sr-only" htmlFor="new-password">New password</label><input id="new-password" name="password" type="password" autoComplete="new-password" placeholder="New password" minLength={8} pattern=".*[^A-Za-z0-9].*" required className={authInputClass} /><label className="sr-only" htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" placeholder="Confirm password" required className={authInputClass} /><p className="text-xs text-zinc-500">At least 8 characters, including a symbol. Open the link from your recovery email first.</p>{!recovery && <p className="text-xs text-amber-300">Waiting for a valid recovery session. Request a fresh link if this one has expired.</p>}</> : <><label className="sr-only" htmlFor="recovery-email">Email</label><input id="recovery-email" name="email" type="email" autoComplete="email" placeholder="Your email" required className={authInputClass} /></>}{error && <p role="alert" className={authErrorClass}>{error}</p>}{message && <p role="status" className="text-sm leading-6 text-cyan-300">{message}</p>}<button disabled={busy || (reset && !recovery)} className={authButtonClass}>{busy ? "Please wait…" : reset ? "Set new password" : "Send recovery link"}</button></form>;
}
