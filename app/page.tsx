import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export default async function Home() {
  const { user, profile } = await getSession();
  if (user) redirect(profile.role === "officer" ? "/officer" : "/dashboard");

  return (
    <div className="hero">
      {!isSupabaseConfigured() && (
        <div className="alert info">
          Setup needed: copy <code>.env.local.example</code> to <code>.env.local</code> and add your Supabase URL and key.
        </div>
      )}
      <h1>
        Chapter<span style={{ color: "var(--crimson)" }}>Connect</span>
      </h1>
      <p>
        Service hours for WSU sorority and fraternity chapters, alongside GivePulse. Officers upload the
        GivePulse export; members see how close they are to the semester requirement.
      </p>
      <Link href="/signup" className="btn">Create an account</Link>
      <Link href="/login" className="btn ghost">Log in</Link>
    </div>
  );
}
