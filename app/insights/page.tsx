import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { PageTitle } from "@/components/social/Tabs";
import { profileStats } from "@/lib/social";
import { getT } from "@/lib/i18n/server";
import { formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const t = getT();
  const me = session.user.id;
  const [stats, statuses, claims] = await Promise.all([
    profileStats(me),
    db.status.count({ where: { authorId: me } }),
    db.claim.count({ where: { status: { authorId: me } } }),
  ]);
  const rows: [string, string][] = [
    [t("p.views"), new Intl.NumberFormat("id-ID").format(stats.views)],
    [t("p.followers"), String(stats.followers)],
    [t("p.earned"), formatRupiah(stats.earned)],
    [t("ins.statuses"), String(statuses)],
    [t("ins.claims"), String(claims)],
  ];
  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle>{t("ins.title")}</PageTitle>
      <dl className="mt-4 grid grid-cols-2 gap-3 px-4 md:px-6">
        {rows.map(([k, v]) => (
          <div key={k} className="card p-4">
            <dd className="font-mono text-xl font-bold text-ink">{v}</dd>
            <dt className="text-xs font-semibold text-ink-muted">{k}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}
