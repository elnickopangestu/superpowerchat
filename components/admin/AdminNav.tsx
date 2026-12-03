"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Wallet, Users, ScrollText, ExternalLink, Zap, Rocket } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Analitik", icon: BarChart3, exact: true },
  { href: "/admin/uang", label: "Pengaturan Uang", icon: Wallet },
  { href: "/admin/akun", label: "Pengaturan Akun", icon: Users },
  { href: "/admin/growth", label: "Growth", icon: Rocket },
  { href: "/admin/audit", label: "Log Aktivitas", icon: ScrollText },
];

export function AdminNav({ adminName }: { adminName: string }) {
  const pathname = usePathname() ?? "";
  const active = (i: (typeof ITEMS)[number]) => (i.exact ? pathname === i.href : pathname.startsWith(i.href));

  return (
    <aside className="border-b border-border bg-surface lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between gap-3 px-4 py-3 lg:flex-col lg:items-stretch lg:gap-6 lg:py-5">
        <Link href="/admin" className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-on-primary">
            <Zap size={18} />
          </span>
          <span className="leading-tight">
            Superpowerchat
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-primary-ink">Panel Admin</span>
          </span>
        </Link>

        <nav className="hidden flex-col gap-1 lg:flex">
          {ITEMS.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition-colors",
                active(i) ? "bg-primary text-on-primary" : "text-ink-muted hover:bg-surface-sunken"
              )}
            >
              <i.icon size={18} />
              {i.label}
            </Link>
          ))}
        </nav>

        <div className="hidden border-t border-border pt-4 text-xs text-ink-muted lg:block">
          <p className="mb-2 truncate">Masuk sebagai <b className="text-ink">{adminName}</b></p>
          <Link href="/" className="inline-flex items-center gap-1 font-semibold text-primary-ink hover:underline">
            <ExternalLink size={13} /> Lihat situs
          </Link>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:hidden">
        {ITEMS.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold",
              active(i) ? "bg-primary text-on-primary" : "bg-surface-sunken text-ink-muted"
            )}
          >
            <i.icon size={16} />
            {i.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
