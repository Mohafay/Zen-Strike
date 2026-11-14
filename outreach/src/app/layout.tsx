import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { SyncNow } from "@/components/SyncNow";

export const metadata: Metadata = {
  title: "Outreach Funnel · Zen Strike",
  description: "LinkedIn and Upwork outreach funnel",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="font-semibold tracking-tight">
              Zen Strike <span className="text-muted font-normal">· Outreach</span>
            </Link>
            <nav className="flex gap-4 text-sm text-ink-2">
              <Link href="/" className="hover:text-ink">Overview</Link>
              <Link href="/conversations" className="hover:text-ink">Conversations</Link>
              <Link href="/settings" className="hover:text-ink">Settings</Link>
            </nav>
            <div className="ml-auto">
              <SyncNow />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
