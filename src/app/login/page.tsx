import type { Metadata } from "next";
import LoginForm from "@/components/LoginForm";
import AuthShell from "@/components/AuthShell";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Log in | LockedIN",
  description: "Log in to your LockedIN account.",
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <AuthShell title="Welcome back." description="Your workouts. Your people. All here.">
      <LoginForm />
    </AuthShell>
  );
}
