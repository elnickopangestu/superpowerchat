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
    <div className="mx-auto max-w-3xl px-4 md:px-6 py-8">
      <h1 className="text-[22px] md:text-[28px] font-extrabold leading-7 md:leading-[34px] tracking-[-0.015em]">Global Support</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Sebar Support ke banyak Creator sekaligus. Satu pesan untuk semua, refund otomatis 24 jam untuk yang tidak
        dibalas.
      </p>

      <div className="mt-6">
        <GlobalSupportForm myBalance={me.kreditTersedia} />
      </div>

      <h2 className="mb-3 mt-8 text-base font-bold md:text-lg">Global Support Kamu</h2>
      {myGlobalSupports.length === 0 ? (
        <p className="card p-6 text-center text-sm text-ink-muted">
          Belum ada Global Support.
        </p>
      ) : (
        <div className="space-y-3">
          {myGlobalSupports.map((g) => {
            const pending = g.targetCount - g.totalReplied - g.totalExpired;
            return (
              <div key={g.id} className="card p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold">
                    {formatRupiah(g.totalBudget)} → {g.targetCount} Creator ({formatRupiah(g.perCreatorAmount)}/Creator)
                  </div>
                  <span className="rounded-full bg-surface-sunken px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                    {KATEGORI_LABEL[g.targetCategory ?? "ALL"]}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{g.message}</p>
                <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-md bg-success-soft p-2">
                    <div className="text-base font-extrabold text-success">{g.totalReplied}</div>
                    <div className="text-ink-muted">dibalas</div>
                  </div>
                  <div className="rounded-md bg-warning-soft p-2">
                    <div className="text-base font-extrabold text-warning">{pending}</div>
                    <div className="text-ink-muted">menunggu</div>
                  </div>
                  <div className="rounded-md bg-danger-soft p-2">
                    <div className="text-base font-extrabold text-danger">{g.totalExpired}</div>
                    <div className="text-ink-muted">tidak dibalas</div>
                  </div>
                  <div className="rounded-md bg-surface-sunken p-2">
                    <div className="text-base font-extrabold text-ink">{formatRupiah(g.totalRefunded)}</div>
                    <div className="text-ink-muted">kembali</div>
                  </div>
                </div>
                <div className="mt-2 text-xs text-ink-muted">Dikirim {formatTanggalWaktu(g.createdAt)}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
