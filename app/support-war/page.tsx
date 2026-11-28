import { Flame, Gift, Crown } from "lucide-react";
import { WarTable } from "@/components/LeaderboardTable";
import { CountdownTimer } from "@/components/CountdownTimer";
import { getSupportWarStandings } from "@/lib/leaderboard";
import { namaBulan } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Support War (PRD 5.8): event bulanan.
// Poin: 1 Support dari 1 orang unik = 10 poin, 1 poin per Rp 10.000.
export default async function SupportWarPage() {
  const now = new Date();
  const monthLabel = `${namaBulan(now.getMonth())} ${now.getFullYear()}`;
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const standings = await getSupportWarStandings(15);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      {/* Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-red-600 via-orange-500 to-gold p-8 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest opacity-90">
              <Flame size={16} /> Event Bulanan
            </div>
            <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Support War — Bulan {monthLabel}</h1>
            <p className="mt-2 max-w-xl text-sm opacity-90">
              Kumpulkan poin dari Support yang kamu terima bulan ini. Juara 1 mendapat Global Support Gratis
              Rp 5.000.000 + Badge Juara.
            </p>
          </div>
          <div className="rounded-2xl bg-white/15 p-4 backdrop-blur">
            <div className="text-xs font-bold uppercase tracking-wide opacity-80">Berakhir dalam</div>
            <CountdownTimer target={monthEnd.toISOString()} className="text-lg text-white" />
          </div>
        </div>
      </div>

      {/* Sistem poin + hadiah */}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-sm font-bold">Sistem Poin</div>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">
            <li>• 1 Support dari 1 orang unik = <b>10 poin</b></li>
            <li>• 1 poin per <b>Rp 10.000</b></li>
            <li>• Support yang tidak dibalas tetap dihitung (kembali 100% ke Supporter)</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-gold bg-amber-50 p-5">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Gift size={16} className="text-gold" /> Hadiah Juara 1
          </div>
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            <li>• Global Support Gratis <b>Rp 5.000.000</b></li>
            <li>• <Crown size={13} className="inline text-gold" /> Badge Juara Support War</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-sm font-bold">Cara Ikut</div>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">
            <li>• Tidak perlu daftar — semua Creator otomatis ikut.</li>
            <li>• Bagikan Support Page kamu dan kumpulkan Support sepanjang bulan.</li>
          </ul>
        </div>
      </div>

      {/* Leaderboard Support War */}
      <h2 className="mt-8 text-xl font-extrabold">Peringkat Support War {monthLabel}</h2>
      <div className="mt-3">
        <WarTable rows={standings} />
      </div>
    </div>
  );
}
