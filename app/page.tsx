import Link from "next/link";
import {
  MessageSquare,
  Globe2,
  LayoutGrid,
  Trophy,
  Medal,
  ShieldCheck,
  Clock,
  RefreshCcw,
} from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { CreatorTable, SupporterTable } from "@/components/LeaderboardTable";
import { getTopCreators, getTopSupporters } from "@/lib/leaderboard";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: MessageSquare,
    title: "Personal Chat",
    desc: "Kirim Support ke Creator favoritmu, dapat balasan chat pribadi dalam 24 jam. Harga chat bebas ditentukan Creator sendiri.",
  },
  {
    icon: LayoutGrid,
    title: "Support Page",
    desc: "Halaman Support publik untuk dipasang di bio Instagram kamu. Nominal bebas, dari Rp 1.000 sampai sepuasnya.",
  },
  {
    icon: Globe2,
    title: "Global Support",
    desc: "Sebar Support ke banyak Creator sekaligus sekali kirim. Satu pesan, ratusan Creator, satu klik.",
  },
];

export default async function LandingPage() {
  const [topCreators, topSupporters] = await Promise.all([
    getTopCreators({ limit: 5 }),
    getTopSupporters({ limit: 5 }),
  ]);

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-b from-primary-soft via-slate-50 to-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:py-24">
          <h1 className="mx-auto max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-6xl">
            Chat Siapapun Yang Kamu Mau.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600 sm:text-xl">
            Support Creator favoritmu, dibalas dalam 24 jam atau uang kembali 100%.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/register" className={buttonClasses("default", "lg")}>
              Mulai Support
            </Link>
            <Link href="/register" className={buttonClasses("outline", "lg")}>
              Jadi Creator
            </Link>
          </div>
          <div className="mx-auto mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Clock size={15} className="text-primary" /> Wajib dibalas 24 jam
            </span>
            <span className="inline-flex items-center gap-1.5">
              <RefreshCcw size={15} className="text-primary" /> Tidak dibalas = refund 100%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={15} className="text-primary" /> Creator 80% · Fee platform 20%
            </span>
          </div>
        </div>
      </section>

      {/* 3 Card Fitur */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-4 md:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <f.icon size={22} />
              </span>
              <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Leaderboard Preview: Top 5 Creator + Top 5 Supporter */}
      <section className="mx-auto max-w-6xl px-4 pb-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-extrabold tracking-tight">Top Leaderboard</h2>
          <Link href="/leaderboard" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            <Trophy size={16} /> Lihat semua
          </Link>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-700">
              <Trophy size={16} className="text-gold" /> Top 5 Creator
            </div>
            <CreatorTable rows={topCreators} />
          </div>
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-700">
              <Medal size={16} className="text-primary" /> Top 5 Supporter
            </div>
            <SupporterTable rows={topSupporters} />
          </div>
        </div>
      </section>
    </div>
  );
}
