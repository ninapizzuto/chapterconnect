"use server";

import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function back(path: string, error: string): never {
  redirect(`${path}?error=${encodeURIComponent(error)}`);
}

export async function login(formData: FormData) {
  if (!isSupabaseConfigured()) back("/login", "Supabase isn't configured yet (.env.local).");
  const email = field(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) back("/login", "Enter your email and password.");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) back("/login", error.message);
  redirect("/");
}

export async function signup(formData: FormData) {
  if (!isSupabaseConfigured()) back("/signup", "Supabase isn't configured yet (.env.local).");
  const fullName = field(formData, "full_name");
  const email = field(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const officerCode = field(formData, "officer_code");

  if (!fullName) back("/signup", "Enter your name.");
  if (!email.includes("@")) back("/signup", "Enter a valid email.");
  if (password.length < 6) back("/signup", "Password must be at least 6 characters.");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // The database trigger reads officer_code to decide the role.
    options: { data: { full_name: fullName, officer_code: officerCode || undefined } },
  });
  if (error) back("/signup", error.message);
  if (!data.session) {
    back(
      "/login",
      'Account created, but Supabase is asking for email confirmation. Turn off "Confirm email" in Supabase > Authentication, then log in.'
    );
  }
  redirect("/");
}

export async function logout() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
