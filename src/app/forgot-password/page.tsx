import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import PasswordRecoveryForm from "@/components/PasswordRecoveryForm";
export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }){const expired = (await searchParams).error === "expired"; return <AuthShell title="Get back in." description="We’ll send a link to reset your password.">{expired && <p role="alert" className="mb-4 text-sm text-amber-300">This link has expired or could not be verified. Request a new recovery link.</p>}<PasswordRecoveryForm /><Link href="/login" className="ui-link mt-5 inline-block text-sm">Back to login</Link></AuthShell>;}
