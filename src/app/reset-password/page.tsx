import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import PasswordRecoveryForm from "@/components/PasswordRecoveryForm";
export default function ResetPasswordPage(){return <AuthShell title="Fresh start." description="Choose a new password for your account."><PasswordRecoveryForm reset /><Link href="/forgot-password" className="ui-link mt-5 inline-block text-sm">Request a new recovery link</Link></AuthShell>;}
