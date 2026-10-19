import { prisma } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";

// Returns the profile of whoever is logged in, or null if nobody is.
export async function getCurrentUser() {
  // Ask Supabase to check the login cookie.
  const supabase = await createSupabaseServerClient();
  const result = await supabase.auth.getClaims();

  // No valid login found.
  if (!result.data) {
    return null;
  }

  // "sub" is the Supabase user's id. It's the same id we saved in our own User table.
  const userId = result.data.claims.sub;

  // Look up that user's profile in our database.
  return prisma.user.findUnique({ where: { id: userId } });
}
