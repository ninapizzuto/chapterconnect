import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export type Role = "officer" | "member";
export type Profile = { id: string; email: string; full_name: string | null; role: Role };

type Session =
  | { supabase: SupabaseClient; user: User; profile: Profile }
  | { supabase: SupabaseClient | null; user: null; profile: null };

export async function getSession(): Promise<Session> {
  if (!isSupabaseConfigured()) return { supabase: null, user: null, profile: null };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };

  const { data } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  // Fallback if the profile row is missing (e.g. user created before the trigger existed).
  const profile: Profile = data ?? {
    id: user.id,
    email: (user.email ?? "").toLowerCase(),
    full_name: (user.user_metadata?.full_name as string | undefined) ?? null,
    role: "member",
  };
  return { supabase, user, profile };
}

export async function requireUser() {
  const session = await getSession();
  if (!session.user) redirect("/login");
  return session;
}

export async function requireOfficer() {
  const session = await requireUser();
  if (session.profile.role !== "officer") redirect("/dashboard");
  return session;
}
