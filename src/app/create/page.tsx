import AppShell from "@/components/AppShell";
import CreatePostForm from "@/components/CreatePostForm";
export default async function CreatePage({ searchParams }: { searchParams: Promise<{ workoutId?: string }> }) { return <AppShell title="Share the work." description="A post is your choice. Your private workouts stay private until you share them."><CreatePostForm initialWorkout={(await searchParams).workoutId} /></AppShell>; }
