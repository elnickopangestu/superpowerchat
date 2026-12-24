import { PageHeader } from "@/components/PageHeader";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { ChevronRight } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { PreferencesForm } from "./preferences-form";
import { SignOut } from "./sign-out";

export const dynamic = "force-dynamic";

export default async function PreferencesPage() {
  const t = getT();
  const session = await getServerSession(authOptions);
  // Di HP, tujuan yang tidak ada di bottom nav (5 tab) bisa dicapai dari sini.
  const links = [
    { href: "/settings/profile", label: t("p.edit") },
    { href: "/wallet", label: t("nav.wallet") },
    { href: "/dashboard", label: t("nav.dashboard") },
    { href: "/saved", label: "Tersimpan" },
    { href: "/leaderboard", label: t("t.leaderboard") },
    { href: "/global-support", label: t("nav.global") },
    { href: "/support-war", label: t("nav.war") },
    ...(session?.user?.role === "ADMIN" ? [{ href: "/admin", label: "Panel Admin" }] : []),
    { href: "/settings/price", label: t("pref.price") },
    { href: "/settings/kyc", label: t("pref.kyc") },
    { href: "/settings/pro", label: t("pref.pro") },
  ];
  return (
    <>
      <PageHeader title={t("pref.title")} fallback="/" />
      <div className="mx-auto max-w-[640px] px-4 py-8 md:px-6">
      <p className="mb-6 mt-1 text-sm text-ink-muted">{t("pref.sub")}</p>
      <PreferencesForm />
      <section className="mt-8">
        <h2 className="mb-3 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">{t("pref.legal")}</h2>
        <div className="card divide-y divide-border overflow-hidden">
          {[
            { href: "/terms", label: t("pref.terms") },
            { href: "/privacy", label: t("pref.privacy") },
          ].map((l) => (
            <Link key={l.href} href={l.href} className="flex h-14 items-center justify-between px-4 text-sm font-bold hover:bg-surface-sunken">
              {l.label}
              <ChevronRight size={18} className="text-ink-muted" />
            </Link>
          ))}
        </div>
      </section>
      {session && (
        <section className="mt-8">
          <h2 className="mb-3 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">{t("pref.account")}</h2>
          <div className="card divide-y divide-border overflow-hidden">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="flex h-14 items-center justify-between px-4 text-sm font-bold hover:bg-surface-sunken"
              >
                {l.label}
                <ChevronRight size={18} className="text-ink-muted" />
              </Link>
            ))}
          </div>
          <SignOut />
        </section>
      )}
      </div>
    </>
  );
}
