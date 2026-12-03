import { db } from "@/lib/prisma";
import { Badge, PageHeader, Pager, Table } from "@/components/admin/ui";
import { formatTanggalWaktu } from "@/lib/utils";

const PAGE_SIZE = 30;

export default async function AdminAuditPage({ searchParams }: { searchParams: { page?: string } }) {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: PAGE_SIZE + 1, skip: (page - 1) * PAGE_SIZE });
  const admins = await db.user.findMany({
    where: { id: { in: [...new Set(logs.map((l) => l.adminId))] } },
    select: { id: true, username: true },
  });
  const name = new Map(admins.map((a) => [a.id, a.username]));

  return (
    <>
      <PageHeader title="Log Aktivitas" desc="Jejak semua tindakan admin pada uang, akun, dan pengaturan. Tidak bisa diubah dari panel." />
      <Table head={["Waktu", "Admin", "Aksi", "Detail"]}>
        {logs.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">Belum ada aktivitas.</td></tr>}
        {logs.slice(0, PAGE_SIZE).map((l) => (
          <tr key={l.id}>
            <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">{formatTanggalWaktu(l.createdAt)}</td>
            <td className="px-4 py-2.5">@{name.get(l.adminId) ?? "?"}</td>
            <td className="px-4 py-2.5"><Badge tone={l.action.includes("BAN") || l.action.includes("REFUND") || l.action.includes("ADJUST") ? "red" : "blue"}>{l.action}</Badge></td>
            <td className="px-4 py-2.5 text-slate-600">{l.detail.replace(/Password sementara.*/i, "")}</td>
          </tr>
        ))}
      </Table>
      <Pager base="/admin/audit" page={page} hasNext={logs.length > PAGE_SIZE} />
    </>
  );
}
