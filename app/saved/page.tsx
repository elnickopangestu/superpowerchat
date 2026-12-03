import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { StatusCard } from "@/components/social/StatusCard";
import { PageTitle } from "@/components/social/Tabs";
import { claimedSet, engagementMap, lazyExpire, statusInclude } from "@/lib/feed";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const me = session.user.id;
  await lazyExpire();
  const saves = await db.statusSave.findMany({ where: { userId: me }, orderBy: { createdAt: "desc" }, take: 100 });
  const rows = await db.status.findMany({ where: { id: { in: saves.map((x) => x.statusId) } }, include: statusInclude });
  const order = new Map(saves.map((x, i) => [x.statusId, i]));
  const statuses = rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  const claimed = await claimedSet(me, statuses.map((x) => x.id));
  const eng = await engagementMap(statuses.map((x) => x.id), me);
  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle>Tersimpan</PageTitle>
      {statuses.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-ink-muted">Belum ada status tersimpan. Ketuk ikon bookmark pada status untuk menyimpannya.</p>
      ) : (
        statuses.map((x) => <StatusCard key={x.id} s={x} viewerId={me} claimed={claimed.has(x.id)} eng={eng.get(x.id)} />)
      )}
    </div>
  );
}
