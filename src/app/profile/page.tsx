import ProfileView from "@/components/ProfileView";
export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) { return <ProfileView tab={(await searchParams).tab} />; }
