import Link from "next/link";
import { Lock, Wallet, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";

// Wallet Card (PRD 5.3): Saldo, Tersedia, Terkunci (X Support menunggu balasan),
// Tombol [Beli Kredit] [Cairkan Kredit].
export function WalletCard({
  tersedia,
  terkunci,
  waitingCount,
}: {
  tersedia: number;
  terkunci: number;
  waitingCount: number;
}) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-primary-dark p-6 text-white shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-white/70">
            <Wallet size={16} /> Saldo Kredit
          </div>
          <div className="mt-1 text-3xl font-extrabold tracking-tight">
            {formatRupiah(tersedia + terkunci)}
          </div>
        </div>
        <div className="flex gap-2">
          <Link href="/wallet#beli" className={buttonClasses("default", "sm")}>
            <ArrowDownCircle size={16} /> Beli Kredit
          </Link>
          <Link href="/wallet#cairkan" className={buttonClasses("outline", "sm")}>
            <ArrowUpCircle size={16} /> Cairkan Kredit
          </Link>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-white/10 p-3">
          <div className="text-xs font-medium text-white/70">Tersedia</div>
          <div className="text-xl font-bold">{formatRupiah(tersedia)}</div>
        </div>
        <div className="rounded-xl bg-white/10 p-3">
          <div className="flex items-center gap-1 text-xs font-medium text-white/70">
            <Lock size={12} /> Terkunci
          </div>
          <div className="text-xl font-bold">{formatRupiah(terkunci)}</div>
          <div className="mt-0.5 text-xs text-white/60">
            ({waitingCount} Support menunggu balasan)
          </div>
        </div>
      </div>
    </div>
  );
}
