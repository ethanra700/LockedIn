import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import ProfileSetupForm from "@/components/ProfileSetupForm";
export default async function OnboardingPage() { const user = await getCurrentUser(); if (!user) redirect("/login"); return <AppShell title="Make it yours." description="Welcome to the circle."><ProfileSetupForm displayName={user.displayName} bio={user.bio} privacy={user.privacy} /></AppShell>; }
