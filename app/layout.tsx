import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getSession } from "@/lib/auth";
import { logout } from "@/app/actions/auth";

// Every page depends on who is logged in, so never prerender pages as static HTML.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ChapterConnect",
  description: "Service-hour tracking for WSU chapters, alongside GivePulse.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user, profile } = await getSession();
  const isOfficer = profile?.role === "officer";

  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <div className="wrap topbar-inner">
            <Link href="/" className="brand">
              Chapter<span>Connect</span>
            </Link>
            <nav>
              {user ? (
                <>
                  {isOfficer && <Link href="/officer">Chapter</Link>}
                  {isOfficer && <Link href="/officer/upload">Upload</Link>}
                  <Link href="/dashboard">My hours</Link>
                  <span className="who">
                    {profile?.full_name || profile?.email}
                    {isOfficer && <em className="pill">Officer</em>}
                  </span>
                  <form action={logout}>
                    <button className="linkish" type="submit">Log out</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login">Log in</Link>
                  <Link href="/signup" className="btn small">Sign up</Link>
                </>
              )}
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="footer">
          <div className="wrap">Made for MIS325</div>
        </footer>
      </body>
    </html>
  );
}
