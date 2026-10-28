import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <main>
      <h1>LockedIN Dashboard</h1>
      <p>Welcome to LockedIn, {user.displayName || user.username}!</p>
    </main>
  );
}
