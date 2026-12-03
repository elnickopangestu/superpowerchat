"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import {
  Home,
  Globe2,
  MessageCircle,
  Plus,
  Heart,
  User,
  Trophy,
  Wallet,
  Settings,
  Search,
  Sun,
  Moon,
  LogOut,
  Languages,
  ShieldCheck,
  Bookmark,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { AccountSwitcher } from "@/components/AccountSwitcher";
import { Logo } from "@/components/Logo";
import { buttonClasses } from "@/components/ui/button";
import { applyTheme } from "@/lib/theme";
import { cn, rupiahSingkat } from "@/lib/utils";
import { useI18n } from "@/components/I18nProvider";
import type { Key } from "@/lib/i18n/dict";

export type NavSession = { username: string; name: string; isVerified: boolean; isPro: boolean; unread?: number; balance?: number; role?: string } | null;

type Dest = { href: string; label: Key; icon: typeof Home; auth?: boolean; match?: (p: string) => boolean };

// Sidebar web: tujuan yang sama dengan bottom nav + Beranda, Leaderboard, Dompet.
const SIDEBAR: Dest[] = [
  { href: "/", label: "t.home", icon: Home, match: (p) => p === "/" },
  { href: "/global", label: "t.global", icon: Globe2 },
  { href: "/messages", label: "t.messages", icon: MessageCircle, auth: true },
  { href: "/create", label: "t.create", icon: Plus, auth: true },
  { href: "/notifications", label: "t.notif", icon: Heart, auth: true },
  { href: "/me", label: "t.profile", icon: User, auth: true, match: (p) => p === "/me" || p.startsWith("/profile/") },
  { href: "/leaderboard", label: "t.leaderboard", icon: Trophy },
  { href: "/wallet", label: "nav.wallet", icon: Wallet, auth: true },
];

// Bottom nav mobile: Global, Messages, (+), Notif, Profil.
const TABS: Dest[] = [
  { href: "/global", label: "t.global", icon: Globe2 },
  { href: "/messages", label: "t.messages", icon: MessageCircle, auth: true },
  { href: "/create", label: "t.create", icon: Plus, auth: true },
  { href: "/notifications", label: "t.notif", icon: Heart, auth: true },
  { href: "/me", label: "t.profile", icon: User, auth: true, match: (p) => p === "/me" || p.startsWith("/profile/") },
];

function isActive(d: Dest, path: string) {
  if (d.match) return d.match(path);
  return path === d.href || path.startsWith(d.href + "/");
}

function ThemeToggle() {
  const { t } = useI18n();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
    const onChange = () => setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
    window.addEventListener("spc-theme-change", onChange);
    return () => window.removeEventListener("spc-theme-change", onChange);
  }, []);
  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? t("theme.toLight") : t("theme.toDark")}
      className="flex h-11 w-11 items-center justify-center rounded-full border border-border-strong text-ink-muted hover:bg-surface-sunken hover:text-ink"
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

function LanguageToggle() {
  const { lang, setLang, t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === "id" ? "en" : "id")}
      aria-label={t("lang.switch")}
      className="flex h-11 items-center gap-1.5 rounded-full border border-border-strong px-3 text-xs font-bold text-ink-muted hover:bg-surface-sunken hover:text-ink"
    >
      <Languages size={16} />
      {lang.toUpperCase()}
    </button>
  );
}

export function AppShell({ session, children }: { session: NavSession; children: React.ReactNode }) {
  const { t } = useI18n();
  const path = usePathname() || "/";
  const router = useRouter();
  const items = SIDEBAR.filter((d) => !d.auth || session);
  const tabs = TABS.filter((d) => !d.auth || session);
  // Tab bar disembunyikan di alur pembayaran / form panjang.
  const hideTabs = path.startsWith("/chat/") || path.startsWith("/login") || path.startsWith("/register");

  const isAdminArea = path.startsWith("/admin"); // panel admin punya layout sendiri

  async function handleLogout() {
    await signOut({ callbackUrl: "/" });
    router.refresh();
  }

  if (isAdminArea) return <>{children}</>;

  return (
    <div className="flex min-h-screen">
      {/* Sidebar: penuh >= lg, ikon saja di md, disembunyikan di mobile */}
      <aside className="sticky top-0 z-30 hidden h-screen shrink-0 flex-col gap-1 border-r border-border bg-surface px-4 py-5 md:flex md:w-20 lg:w-[264px]">
        <Link href="/" className="mb-5 flex items-center gap-2.5 px-3 md:justify-center lg:justify-start" aria-label="Superpowerchat">
          <Logo size={34} />
          <span className="hidden text-xl font-extrabold tracking-tight text-ink lg:inline">Superpowerchat</span>
        </Link>
        <nav className="flex flex-col gap-1" aria-label={t("nav.main")}>
          {items.map((d) => {
            const active = isActive(d, path);
            return (
              <Link
                key={d.href}
                href={d.href}
                aria-current={active ? "page" : undefined}
                aria-label={t(d.label)}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-md px-3 text-sm font-bold transition-colors md:justify-center lg:justify-start",
                  active ? "bg-primary-soft text-primary-ink" : "text-ink-muted hover:bg-surface-sunken hover:text-ink"
                )}
              >
                <d.icon size={20} />
                <span className="hidden lg:inline">{t(d.label)}</span>
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          {session && (
            <Link
              href="/saved"
              aria-label="Tersimpan"
              aria-current={path.startsWith("/saved") ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-md px-3 text-sm font-bold md:justify-center lg:justify-start",
                path.startsWith("/saved") ? "bg-primary-soft text-primary-ink" : "text-ink-muted hover:bg-surface-sunken hover:text-ink"
              )}
            >
              <Bookmark size={20} />
              <span className="hidden lg:inline">Tersimpan</span>
            </Link>
          )}
          {session && <AccountSwitcher me={session} />}
          {session?.role === "ADMIN" && (
            <Link
              href="/admin"
              aria-label="Panel Admin"
              className="flex h-11 items-center gap-3 rounded-md px-3 text-sm font-bold text-ink-muted hover:bg-surface-sunken hover:text-ink md:justify-center lg:justify-start"
            >
              <ShieldCheck size={20} />
              <span className="hidden lg:inline">Panel Admin</span>
            </Link>
          )}
          <Link
            href="/settings/preferences"
            aria-label={t("nav.settings")}
            aria-current={path.startsWith("/settings") ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-md px-3 text-sm font-bold md:justify-center lg:justify-start",
              path.startsWith("/settings")
                ? "bg-primary-soft text-primary-ink"
                : "text-ink-muted hover:bg-surface-sunken hover:text-ink"
            )}
          >
            <Settings size={20} />
            <span className="hidden lg:inline">{t("nav.settings")}</span>
          </Link>
          {session && (
            <button
              onClick={handleLogout}
              aria-label={t("nav.logout")}
              className="flex h-11 items-center gap-3 rounded-md px-3 text-sm font-bold text-ink-muted hover:bg-surface-sunken hover:text-ink md:justify-center lg:justify-start"
            >
              <LogOut size={20} />
              <span className="hidden lg:inline">{t("nav.logout")}</span>
            </button>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-bg px-4 md:px-6">
          <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink md:hidden" aria-label="Superpowerchat">
            <Logo size={30} />
            Superpowerchat
          </Link>
          <form action="/search" method="get" role="search" className="relative ml-auto hidden max-w-[480px] flex-1 md:ml-0 md:block">
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              name="q"
              placeholder={t("nav.search")}
              aria-label={t("nav.search")}
              maxLength={60}
              className="h-11 w-full rounded-full border border-border-strong bg-surface-sunken pl-11 pr-4 text-sm text-ink placeholder:text-ink-subtle hover:border-ink-muted focus:border-accent focus:outline-none focus:shadow-focus"
            />
          </form>
          <div className="ml-auto flex items-center gap-2">
            {session && (
              <Link
                href="/wallet"
                aria-label={t("nav.wallet")}
                className="flex h-11 items-center gap-1.5 rounded-full border border-border-strong px-3 text-sm font-bold text-ink hover:bg-surface-sunken"
              >
                <Wallet size={18} />
                <span className="font-mono text-xs">{rupiahSingkat(session.balance ?? 0)}</span>
              </Link>
            )}
            <Link href="/search" aria-label={t("nav.search")} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-surface-sunken md:hidden">
              <Search size={22} />
            </Link>
            {session && (
              <span className="md:hidden">
                <AccountSwitcher me={session} label={false} className="w-11 justify-center rounded-full px-0 text-ink" />
              </span>
            )}
            <Link href="/settings/preferences" aria-label={t("nav.settings")} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-surface-sunken md:hidden">
              <Settings size={22} />
            </Link>
            <span className="hidden md:contents"><LanguageToggle /></span>
            <span className="hidden md:contents"><ThemeToggle /></span>
            {session ? (
              <Link
                href={`/profile/${session.username}`}
                aria-label={`${t("nav.profile")} @${session.username}`}
                className="hidden h-11 items-center rounded-full md:flex"
              >
                <Avatar name={session.name} username={session.username} size={40} />
              </Link>
            ) : (
              <>
                <Link href="/login" className={cn(buttonClasses("ghost", "sm"), "hidden sm:inline-flex")}>
                  {t("nav.login")}
                </Link>
                <Link href="/register" className={buttonClasses("default", "sm")}>
                  {t("nav.register")}
                </Link>
              </>
            )}
          </div>
        </header>

        <main className={cn("flex-1", !hideTabs && "pb-[calc(64px+16px+env(safe-area-inset-bottom))] md:pb-0")}>
          {children}
        </main>
      </div>

      {/* Bottom nav (mobile) ala Threads: Global, Messages, (+), Notif, Profil */}
      {!hideTabs && (
        <nav
          aria-label={t("nav.bottom")}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <div className="mx-auto flex h-16 max-w-md items-center justify-around px-2">
            {tabs.map((d) => {
              const active = isActive(d, path);
              const plus = d.href === "/create";
              return (
                <Link
                  key={d.href}
                  href={d.href}
                  aria-label={t(d.label)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-12 items-center justify-center rounded-lg",
                    plus ? "w-16 bg-surface-raised text-ink" : "w-14",
                    !plus && (active ? "text-ink" : "text-ink-subtle")
                  )}
                >
                  <d.icon size={plus ? 26 : 25} strokeWidth={active && !plus ? 2.8 : 2} />
                  {d.href === "/notifications" && !!session?.unread && (
                    <span className="absolute right-2 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-on-primary">
                      {session.unread > 9 ? "9+" : session.unread}
                    </span>
                  )}
                </Link>
              );
            })}
            {!session && (
              <Link href="/login" className="flex h-12 items-center rounded-full px-4 text-sm font-bold text-ink">
                {t("nav.login")}
              </Link>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
