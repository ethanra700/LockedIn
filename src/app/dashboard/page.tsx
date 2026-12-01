import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import DashboardFeed from "@/components/DashboardFeed";
import DailyWorkoutReminder from "@/components/DailyWorkoutReminder";
export const metadata: Metadata = { title: "The Arena | LockedIN" };
export default async function DashboardPage() {
 const user = await getCurrentUser(); if (!user) redirect("/login");
 return <AppShell title="The Arena." description="Your circle, in motion. Newest updates first."><DailyWorkoutReminder userId={user.id} /><DashboardFeed currentUserId={user.id} name={user.displayName || user.username} profileImage={user.profileImage} /></AppShell>;
}
