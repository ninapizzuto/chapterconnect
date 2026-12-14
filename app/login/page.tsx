import Link from "next/link";
import { login } from "@/app/actions/auth";
import SubmitButton from "@/components/SubmitButton";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="auth card">
      <h1>Log in</h1>
      <p className="muted">Use the email your chapter has on file in GivePulse.</p>
      {error && <div className="alert error">{error}</div>}
      <form action={login}>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <SubmitButton pendingText="Logging in…">Log in</SubmitButton>
      </form>
      <p className="small muted">
        New here? <Link href="/signup">Create an account</Link>
      </p>
    </div>
  );
}
