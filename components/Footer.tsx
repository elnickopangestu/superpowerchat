import Link from "next/link";
import { Zap } from "lucide-react";

// Footer WAJIB (PRD V1.3 section 6): definisi Support wajib ada di footer.
export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex items-center gap-2 font-extrabold text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-white">
            <Zap size={15} />
          </span>
          Superpowerchat
        </div>
        <p className="mt-4 max-w-3xl text-xs leading-relaxed text-slate-500">
          &ldquo;Support di Superpowerchat adalah pembayaran atas jasa balasan chat dari Creator.
          Support bukan donasi, bukan sumbangan, bukan penggalangan dana sosial, dan bukan Pengumpulan
          Uang atau Barang (PUB) UU No. 9 Tahun 1961. Setiap Support wajib dibalas dalam 24 jam. Jika
          tidak dibalas, Support dikembalikan 100%.&rdquo;
        </p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link href="/terms" className="font-medium text-slate-500 hover:text-slate-900">
            Terms
          </Link>
          <Link href="/privacy" className="font-medium text-slate-500 hover:text-slate-900">
            Privacy
          </Link>
          <Link href="/leaderboard" className="font-medium text-slate-500 hover:text-slate-900">
            Leaderboard
          </Link>
          <Link href="/support-war" className="font-medium text-slate-500 hover:text-slate-900">
            Support War
          </Link>
        </div>
        <p className="mt-4 text-xs text-slate-400">
          © {new Date().getFullYear()} Superpowerchat · Fee 20% Platform · Creator 80% · Refund otomatis 24 jam
        </p>
      </div>
    </footer>
  );
}
