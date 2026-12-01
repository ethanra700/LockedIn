import ProfileView from "@/components/ProfileView";
export default async function MemberProfilePage({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string }> }) { return <ProfileView username={(await params).username} tab={(await searchParams).tab} />; }
