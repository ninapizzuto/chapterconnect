import Link from "next/link";
import { signup } from "@/app/actions/auth";
import SubmitButton from "@/components/SubmitButton";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="auth card">
      <h1>Create your account</h1>
      <p className="muted">
        Sign up with the <strong>same email you use on GivePulse</strong> so your hours match up.
      </p>
      {error && <div className="alert error">{error}</div>}
      <form action={signup}>
        <label>
          Full name
          <input name="full_name" autoComplete="name" required />
        </label>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password <span className="hint">(6+ characters)</span>
          <input name="password" type="password" autoComplete="new-password" minLength={6} required />
        </label>
        <label>
          Officer access code <span className="hint">(officers only, leave blank if you're a member)</span>
          <input name="officer_code" autoComplete="off" />
        </label>
        <SubmitButton pendingText="Creating account…">Sign up</SubmitButton>
      </form>
      <p className="small muted">
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </div>
  );
}
