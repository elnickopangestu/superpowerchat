import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Badge, inputCls, PageHeader, Pager, Table } from "@/components/admin/ui";
import { formatRupiah, formatTanggal, KATEGORI_LABEL } from "@/lib/utils";

const PAGE_SIZE = 20;
const FILTERS: Record<string, { label: string; where: Prisma.UserWhereInput }> = {
  all: { label: "Semua", where: {} },
  creator: { label: "Verified", where: { isVerified: true } },
  pro: { label: "PRO", where: { isPro: true } },
  blue: { label: "Biru permanen", where: { blueForever: true } },
  kyc: { label: "KYC menunggu", where: { kycStatus: "PENDING" } },
  banned: { label: "Diblokir", where: { isBanned: true } },
  admin: { label: "Admin", where: { role: "ADMIN" } },
};

export default async function AdminUsersPage({ searchParams }: { searchParams: { q?: string; f?: string; page?: string } }) {
  const q = (searchParams.q ?? "").trim();
  const f = FILTERS[searchParams.f ?? ""] ? searchParams.f! : "all";
  const page = Math.max(1, Number(searchParams.page) || 1);

  const where: Prisma.UserWhereInput = {
    ...FILTERS[f].where,
    ...(q ? { OR: [{ username: { contains: q } }, { name: { contains: q } }, { email: { contains: q } }] } : {}),
  };
  const users = await db.user.findMany({
    where, orderBy: { createdAt: "desc" }, take: PAGE_SIZE + 1, skip: (page - 1) * PAGE_SIZE,
    select: {
      id: true, username: true, name: true, email: true, role: true, category: true, isVerified: true, isPro: true, blueForever: true,
      isBanned: true, kycStatus: true, kreditTersedia: true, kreditTerkunci: true, createdAt: true,
    },
  });
  const hasNext = users.length > PAGE_SIZE;
  const base = `/admin/akun?${new URLSearchParams({ ...(q ? { q } : {}), f }).toString()}`;

  return (
    <>
      <PageHeader title="Pengaturan Akun" desc="Cari, tinjau, verifikasi, blokir, dan kelola semua akun." />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Cari username, nama, atau email" className={inputCls + " max-w-sm"} />
        <input type="hidden" name="f" value={f} />
        <Button type="submit">Cari</Button>
      </form>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {Object.entries(FILTERS).map(([k, v]) => (
          <Link
            key={k}
            href={`/admin/akun?${new URLSearchParams({ ...(q ? { q } : {}), f: k }).toString()}`}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${f === k ? "bg-primary text-on-primary" : "bg-surface-sunken text-ink-muted"}`}
          >
            {v.label}
          </Link>
        ))}
      </div>

      <Table head={["Akun", "Kategori", "Status", "Saldo", "Terdaftar", ""]}>
        {users.slice(0, PAGE_SIZE).length === 0 && (
          <tr><td colSpan={6} className="px-4 py-8 text-center text-ink-muted">Tidak ada akun yang cocok.</td></tr>
        )}
        {users.slice(0, PAGE_SIZE).map((u) => (
          <tr key={u.id} className={u.isBanned ? "bg-danger-soft/40" : ""}>
            <td className="px-4 py-2.5">
              <p className="font-semibold">@{u.username}</p>
              <p className="text-xs text-ink-muted">{u.name} · {u.email}</p>
            </td>
            <td className="px-4 py-2.5">{KATEGORI_LABEL[u.category] ?? u.category}</td>
            <td className="px-4 py-2.5">
              <div className="flex flex-wrap gap-1">
                {u.role === "ADMIN" && <Badge tone="gold">ADMIN</Badge>}
                {u.blueForever ? <Badge tone="blue">Biru permanen</Badge> : u.isVerified && <Badge tone={u.isPro ? "blue" : "slate"}>{u.isPro ? "Biru (PRO)" : "Abu-abu (KYC)"}</Badge>}
                {u.isPro && <Badge tone="gold">PRO</Badge>}
                {u.kycStatus === "PENDING" && <Badge tone="red">KYC menunggu</Badge>}
                {u.isBanned && <Badge tone="red">Diblokir</Badge>}
              </div>
            </td>
            <td className="px-4 py-2.5 tabular-nums">
              {formatRupiah(u.kreditTersedia)}
              {u.kreditTerkunci > 0 && <span className="block text-xs text-ink-muted">terkunci {formatRupiah(u.kreditTerkunci)}</span>}
            </td>
            <td className="whitespace-nowrap px-4 py-2.5 text-ink-muted">{formatTanggal(u.createdAt)}</td>
            <td className="px-4 py-2.5"><Link href={`/admin/akun/${u.id}`} className="font-semibold text-primary-ink hover:underline">Kelola →</Link></td>
          </tr>
        ))}
      </Table>
      <Pager base={base} page={page} hasNext={hasNext} />
    </>
  );
}
