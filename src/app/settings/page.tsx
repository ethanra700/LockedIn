import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import SettingsForm from "@/components/SettingsForm";
export default async function SettingsPage() {
  const user = await getCurrentUser(); if (!user) redirect("/login");
  return <AppShell title="Settings" description="Make LockedIN yours."><SettingsForm user={user} /></AppShell>;
}
