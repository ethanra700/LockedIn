import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import SignupForm from "@/components/SignupForm";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Sign up | LockedIN",
  description: "Join LockedIN to track workouts and share your progress.",
};

export default async function SignupPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <AuthShell signup title="Make your move." description="Create an account. Share the work. Grow together.">
      <SignupForm />
    </AuthShell>
  );
}
