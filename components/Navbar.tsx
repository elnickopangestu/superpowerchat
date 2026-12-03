"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { Menu, Search, X, Zap } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type NavSession = { username: string; name: string; isVerified: boolean; isPro: boolean; role?: string } | null;

const LINKS = [
  { href: "/global-support", label: "Global Support" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/support-war", label: "Support War" },
];

export function Navbar({ session }: { session: NavSession }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  async function handleLogout() {
    await signOut({ callbackUrl: "/" });
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-extrabold text-lg text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-white">
            <Zap size={18} />
          </span>
          Superpowerchat
        </Link>

        {/* Desktop */}
        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          {/* Search: kotak input di layar lebar, ikon di tablet */}
          <form action="/search" method="get" role="search" className="relative hidden lg:block">
            <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              name="q"
              placeholder="Cari creator…"
              aria-label="Cari creator"
              maxLength={60}
              className="h-9 w-44 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2 text-sm text-slate-900 placeholder:text-slate-400 focus:w-56 focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
            />
          </form>
          <Link
            href="/search"
            aria-label="Cari creator"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <Search size={18} />
          </Link>
          {session ? (
            <>
              {session.role === "ADMIN" && (<Link href="/admin" className={buttonClasses("secondary", "sm")}>Admin</Link>)}
              <Link href="/wallet" className={buttonClasses("outline", "sm")}>
                Wallet
              </Link>
              <Link href="/dashboard" className={buttonClasses("default", "sm")}>
                Dashboard
              </Link>
              <Link
                href={`/profile/${session.username}`}
                className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-3 hover:bg-slate-50"
              >
                <Avatar name={session.name} username={session.username} size={26} />
                <span className="text-sm font-semibold text-slate-700">@{session.username}</span>
                {session.isPro && <span className="text-xs font-bold text-gold">PRO</span>}
              </Link>
              <button onClick={handleLogout} className={buttonClasses("ghost", "sm")}>
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonClasses("ghost", "sm")}>
                Masuk
              </Link>
              <Link href="/register" className={buttonClasses("default", "sm")}>
                Daftar
              </Link>
            </>
          )}
        </div>

        {/* Mobile: search + toggle */}
        <div className="flex items-center gap-1 md:hidden">
          <Link href="/search" aria-label="Cari creator" className="rounded-lg p-2 hover:bg-slate-100">
            <Search size={20} />
          </Link>
          <button
            className="rounded-lg p-2 hover:bg-slate-100"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      <div className={cn("border-t border-slate-200 bg-white px-4 py-3 md:hidden", open ? "block" : "hidden")}>
        <div className="flex flex-col gap-1">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {l.label}
            </Link>
          ))}
          {session ? (
            <>
              <Link href="/dashboard" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                Dashboard
              </Link>
              <Link href="/wallet" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                Wallet
              </Link>
              <Link href={`/profile/${session.username}`} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                Profil @{session.username}
              </Link>
              <button onClick={handleLogout} className="rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50">
                Keluar
              </button>
            </>
          ) : (
            <div className="mt-2 flex gap-2">
              <Link href="/login" onClick={() => setOpen(false)} className={cn(buttonClasses("outline", "sm"), "flex-1")}>
                Masuk
              </Link>
              <Link href="/register" onClick={() => setOpen(false)} className={cn(buttonClasses("default", "sm"), "flex-1")}>
                Daftar
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
