"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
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

export type NavSession = { username: string; name: string; isVerified: boolean; isPro: boolean; blueForever: boolean; unread?: number; balance?: number; role?: string; otherUnread?: number; avatarUrl?: string | null } | null;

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

// Bottom nav mobile (island kaca, gaya Threads/Instagram): 2 kiri, (+) di tengah, 2 kanan = 5 tujuan.
// Pesan dan Dompet pindah ke top bar; Leaderboard ada di header Global.
const TABS_LEFT: Dest[] = [
  { href: "/", label: "t.home", icon: Home, match: (p) => p === "/" },
  { href: "/global", label: "t.global", icon: Globe2 },
];
// Untuk pengunjung yang belum masuk.
const TABS_GUEST: Dest[] = [
  { href: "/", label: "t.home", icon: Home, match: (p) => p === "/" },
  { href: "/global", label: "t.global", icon: Globe2 },
  { href: "/leaderboard", label: "t.leaderboard", icon: Trophy },
];
const TAB_CREATE: Dest = { href: "/create", label: "t.create", icon: Plus, auth: true };
const TABS_RIGHT: Dest[] = [
  { href: "/notifications", label: "t.notif", icon: Heart, auth: true },
  { href: "/me", label: "t.profile", icon: User, auth: true, match: (p) => p === "/me" || p.startsWith("/profile/") },
];

/** Satu tujuan di island: ikon saja (>= 44px), titik kecil menandai halaman aktif. */
function IslandTab({ d, active, label, badge = 0 }: { d: Dest; active: boolean; label: string; badge?: number }) {
  return (
    <Link
      href={d.href}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative mx-auto flex h-12 w-full min-w-11 max-w-14 items-center justify-center rounded-full transition-colors",
        active ? "text-ink" : "text-ink-muted"
      )}
    >
      <d.icon size={23} strokeWidth={active ? 2.7 : 2} />
      {active && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-brand" aria-hidden />}
      {badge > 0 && (
        <span className="absolute right-1.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-on-primary">
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </Link>
  );
}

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
  // Tab bar disembunyikan di alur pembayaran / form panjang.
  const hideTabs = path.startsWith("/chat/") || /^\/messages\/[^/]+/.test(path) || path.startsWith("/login") || path.startsWith("/register");

  const firstPath = useRef<string | null>(null);
  useEffect(() => {
    // Tombol X di PageHeader memakai "kembali" hanya bila sudah ada perpindahan halaman di dalam aplikasi.
    if (firstPath.current === null) {
      firstPath.current = path;
      return;
    }
    if (path !== firstPath.current) {
      try {
        sessionStorage.setItem("spc-inapp", "1");
      } catch {
        /* abaikan */
      }
    }
  }, [path]);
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
          {session && <AccountSwitcher me={session} variant="row" />}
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
        <header className={cn("sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-bg px-4 md:px-6", path.startsWith("/search") && "max-md:hidden")}>
          <Link href="/" className="flex shrink-0 items-center gap-2 text-base font-extrabold tracking-tight text-ink md:hidden" aria-label="Superpowerchat">
            <Logo size={32} />
            {!session && <span className="hidden min-[390px]:inline">Superpowerchat</span>}
          </Link>
          {/* Mobile: nama pengguna + panah (gaya Instagram) membuka lembar ganti akun */}
          {session && (
            <span className="min-w-0 shrink md:hidden">
              <AccountSwitcher me={session} variant="chip" />
            </span>
          )}
          <form action="/search" method="get" role="search" className={cn("relative ml-auto hidden max-w-[480px] flex-1 md:ml-0", path.startsWith("/search") ? "md:invisible" : "md:block")}>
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
                className="hidden h-11 items-center gap-1.5 rounded-full border border-border-strong px-3 text-sm font-bold text-ink hover:bg-surface-sunken md:flex"
              >
                <Wallet size={18} />
                <span className="font-mono text-xs">{rupiahSingkat(session.balance ?? 0)}</span>
              </Link>
            )}
            {session ? (
              <>
                {/* Mobile: saldo sebagai pil + ikon Pesan (pindahan dari bottom nav) */}
                <Link
                  href="/wallet"
                  aria-label={`${t("nav.wallet")}: ${rupiahSingkat(session.balance ?? 0)}`}
                  className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border-strong px-3 text-[13px] font-bold text-ink md:hidden"
                >
                  <Wallet size={16} />
                  <span className="font-mono text-xs">{rupiahSingkat(session.balance ?? 0)}</span>
                </Link>
                <Link
                  href="/messages"
                  aria-label={t("t.messages")}
                  aria-current={path.startsWith("/messages") ? "page" : undefined}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-surface-sunken md:hidden"
                >
                  <MessageCircle size={23} strokeWidth={path.startsWith("/messages") ? 2.6 : 2} />
                </Link>
              </>
            ) : (
              <>
                <Link href="/search" aria-label={t("nav.search")} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-surface-sunken md:hidden">
                  <Search size={22} />
                </Link>
                <Link href="/settings/preferences" aria-label={t("nav.settings")} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-surface-sunken md:hidden">
                  <Settings size={22} />
                </Link>
              </>
            )}
            <span className="hidden md:contents"><LanguageToggle /></span>
            <span className="hidden md:contents"><ThemeToggle /></span>
            {session ? (
              <Link
                href={`/profile/${session.username}`}
                aria-label={`${t("nav.profile")} @${session.username}`}
                className="hidden h-11 items-center rounded-full md:flex"
              >
                <Avatar name={session.name} username={session.username} src={session.avatarUrl} size={40} />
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

        <main className={cn("flex-1", !hideTabs && "pb-[calc(92px+env(safe-area-inset-bottom))] md:pb-0")}>
          {children}
        </main>
      </div>

      {/* Bottom nav (mobile first): island kaca melayang, 7 tujuan, (+) di tengah. Disembunyikan di md ke atas (sidebar). */}
      {!hideTabs && (
        <nav
          aria-label={t("nav.bottom")}
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(12px+env(safe-area-inset-bottom))] md:hidden"
        >
          <div
            className={cn(
              "pointer-events-auto mx-auto h-16 w-full max-w-[420px] rounded-full border border-[var(--glass-border)] px-1.5 shadow-lg",
              "bg-[var(--glass)] backdrop-blur-xl backdrop-saturate-150",
              "supports-[not(backdrop-filter:blur(1px))]:bg-surface",
              session ? "grid grid-cols-5 items-center" : "flex items-center justify-around"
            )}
          >
            {session ? (
              <>
                {TABS_LEFT.map((d) => (
                  <IslandTab key={d.href} d={d} active={isActive(d, path)} label={t(d.label)} />
                ))}
                <Link
                  href={TAB_CREATE.href}
                  aria-label={t(TAB_CREATE.label)}
                  className="group mx-auto flex h-12 w-12 items-center justify-center rounded-full"
                >
                  {/* Area sentuh 48px; lingkaran yang terlihat lebih kecil (36px) */}
                  <span className="flex h-9 w-11 items-center justify-center rounded-[14px] bg-primary text-on-primary shadow-sm transition-transform group-active:scale-95">
                    <Plus size={20} strokeWidth={2.8} />
                  </span>
                </Link>
                {TABS_RIGHT.map((d) => (
                  <IslandTab
                    key={d.href}
                    d={d}
                    active={isActive(d, path)}
                    label={t(d.label)}
                    badge={d.href === "/notifications" ? session.unread : 0}
                  />
                ))}
              </>
            ) : (
              <>
                {TABS_GUEST.map((d) => (
                  <IslandTab key={d.href} d={d} active={isActive(d, path)} label={t(d.label)} />
                ))}
                <Link href="/login" className={cn(buttonClasses("default", "sm"), "h-11 px-5")}>
                  {t("nav.login")}
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
