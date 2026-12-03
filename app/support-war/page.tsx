import { Flame, Gift, Crown } from "lucide-react";
import { WarTable } from "@/components/LeaderboardTable";
import { CountdownTimer } from "@/components/CountdownTimer";
import { getSupportWarStandings } from "@/lib/leaderboard";
import { namaBulan } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

// Support War (PRD 5.8): event bulanan.
// Poin: 1 Support dari 1 orang unik = 10 poin, 1 poin per Rp10.000.
export default async function SupportWarPage() {
  const t = getT();
  const now = new Date();
  const monthLabel = `${namaBulan(now.getMonth())} ${now.getFullYear()}`;
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const standings = await getSupportWarStandings(15);

  return (
    <div className="mx-auto max-w-5xl px-4 md:px-6 py-8">
      {/* Banner */}
      <div className="stage rounded-lg p-6 sm:p-8">
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] opacity-90">
              <Flame size={16} /> {t("war.event")}
            </div>
            <h1 className="mt-1 text-[28px] font-extrabold leading-[34px] tracking-[-0.015em] sm:text-[36px] sm:leading-10">{t("war.title", { month: monthLabel })}</h1>
            <p className="mt-2 max-w-xl text-sm opacity-90">
              {t("war.desc")}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass)] p-4 backdrop-blur-lg">
            <div className="text-xs font-bold uppercase tracking-wide opacity-80">{t("war.ends")}</div>
            <CountdownTimer target={monthEnd.toISOString()} className="font-mono text-lg text-on-splash" />
          </div>
        </div>
      </div>

      {/* Sistem poin + hadiah */}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="card p-5">
          <div className="text-sm font-bold">Sistem Poin</div>
          <ul className="mt-2 space-y-1 text-sm text-ink-muted">
            <li>• 1 Support dari 1 orang unik = <b>10 poin</b></li>
            <li>• 1 poin per <b>Rp10.000</b></li>
            <li>• Support yang tidak dibalas tetap dihitung (kembali 100% ke Supporter)</li>
          </ul>
        </div>
        <div className="rounded-lg border border-warning bg-warning-soft p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Gift size={16} className="text-warning" /> Hadiah Juara 1
          </div>
          <ul className="mt-2 space-y-1 text-sm text-ink">
            <li>• Global Support Gratis <b>Rp5.000.000</b></li>
            <li>• <Crown size={13} className="inline text-warning" /> Badge Juara Support War</li>
          </ul>
        </div>
        <div className="card p-5">
          <div className="text-sm font-bold">Cara Ikut</div>
          <ul className="mt-2 space-y-1 text-sm text-ink-muted">
            <li>• Tidak perlu daftar — semua Creator otomatis ikut.</li>
            <li>• Bagikan Support Page kamu dan kumpulkan Support sepanjang bulan.</li>
          </ul>
        </div>
      </div>

      {/* Leaderboard Support War */}
      <h2 className="mt-8 text-xl font-extrabold">{t("war.standings", { month: monthLabel })}</h2>
      <div className="mt-3">
        <WarTable rows={standings} view="list" />
      </div>
    </div>
  );
}
