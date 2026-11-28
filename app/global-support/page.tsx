import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { GlobalSupportForm } from "./global-support-form";
import { formatRupiah, formatTanggalWaktu, KATEGORI_LABEL } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function GlobalSupportPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const me = await db.user.findUnique({ where: { id: session.user.id } });
  if (!me) redirect("/login");

  const myGlobalSupports = await db.globalSupport.findMany({
    where: { creatorId: me.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Global Support</h1>
      <p className="mt-1 text-sm text-slate-500">
        Sebar Support ke banyak Creator sekaligus. Satu pesan untuk semua, refund otomatis 24 jam untuk yang tidak
        dibalas.
      </p>

      <div className="mt-6">
        <GlobalSupportForm myBalance={me.kreditTersedia} />
      </div>

      <h2 className="mb-3 mt-8 text-lg font-bold">Global Support Kamu</h2>
      {myGlobalSupports.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-400">
          Belum ada Global Support.
        </p>
      ) : (
        <div className="space-y-3">
          {myGlobalSupports.map((g) => {
            const pending = g.targetCount - g.totalReplied - g.totalExpired;
            return (
              <div key={g.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold">
                    {formatRupiah(g.totalBudget)} → {g.targetCount} Creator ({formatRupiah(g.perCreatorAmount)}/Creator)
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                    {KATEGORI_LABEL[g.targetCategory ?? "ALL"]}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">{g.message}</p>
                <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-emerald-50 p-2">
                    <div className="text-base font-extrabold text-emerald-700">{g.totalReplied}</div>
                    <div className="text-slate-400">dibalas</div>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-2">
                    <div className="text-base font-extrabold text-amber-700">{pending}</div>
                    <div className="text-slate-400">menunggu</div>
                  </div>
                  <div className="rounded-xl bg-red-50 p-2">
                    <div className="text-base font-extrabold text-red-700">{g.totalExpired}</div>
                    <div className="text-slate-400">tidak dibalas</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2">
                    <div className="text-base font-extrabold text-slate-700">{formatRupiah(g.totalRefunded)}</div>
                    <div className="text-slate-400">kembali</div>
                  </div>
                </div>
                <div className="mt-2 text-xs text-slate-400">Dikirim {formatTanggalWaktu(g.createdAt)}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
