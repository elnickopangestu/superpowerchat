// Uji bayar PRO dari Kredit (DB lokal; data uji dibersihkan).  npx --yes tsx scripts/test-pro.ts
import { db } from "../lib/prisma";
import { subscribePro, expirePro } from "../lib/pro-server";
import { PRO_PRICE } from "../lib/pro";
let fail = 0;
const ok = (c: unknown, n: string) => { console.log(c ? "  PASS" : "  FAIL", n); if (!c) fail++; };
const mk = (k: string, kredit: number) => db.user.create({ data: { email: `${k}@pro.test`, username: k, name: k, kreditTersedia: kredit } });
async function main() {
  const rich = await mk("protest1", PRO_PRICE * 3), poor = await mk("protest2", PRO_PRICE - 1);
  const plat0 = (await db.user.findUnique({ where: { email: "platform@superpowerchat.local" } }))?.kreditTersedia ?? 0;
  const r = await Promise.allSettled([subscribePro(rich.id), subscribePro(rich.id), subscribePro(rich.id)]);
  ok(r.filter((x) => x.status === "fulfilled").length === 1, "tiga klik bersamaan: hanya satu yang membayar");
  const u = await db.user.findUniqueOrThrow({ where: { id: rich.id } });
  ok(u.isPro && u.kreditTersedia === PRO_PRICE * 2 && !!u.proUntil, "saldo terpotong sekali, PRO aktif");
  ok((await db.ledger.count({ where: { userId: rich.id, type: "PRO_PAYMENT" } })) === 1, "satu baris Ledger PRO_PAYMENT");
  const plat = await db.user.findUniqueOrThrow({ where: { email: "platform@superpowerchat.local" } });
  ok(plat.kreditTersedia === plat0 + PRO_PRICE, "platform menerima harga PRO (uang tidak hilang)");
  ok((await subscribePro(rich.id).then(() => false, (e) => /masih aktif/.test(e.message))), "bayar ulang saat masih aktif ditolak");
  ok((await subscribePro(poor.id).then(() => false, (e) => /tidak cukup/.test(e.message))), "Kredit kurang ditolak");
  const p = await db.user.findUniqueOrThrow({ where: { id: poor.id } });
  ok(!p.isPro && p.kreditTersedia === PRO_PRICE - 1 && (await db.ledger.count({ where: { userId: poor.id } })) === 0, "gagal bayar membatalkan semuanya (tidak jadi PRO, saldo utuh)");
  await db.user.update({ where: { id: rich.id }, data: { proUntil: new Date(Date.now() - 1000) } });
  await expirePro();
  ok(!(await db.user.findUniqueOrThrow({ where: { id: rich.id } })).isPro, "PRO kedaluwarsa dicabut");
  ok((await subscribePro(rich.id).then(() => true, () => false)), "bisa berlangganan lagi setelah kedaluwarsa");
}
main().catch((e) => { console.error(e); fail++; }).finally(async () => {
  const ids = (await db.user.findMany({ where: { email: { endsWith: "@pro.test" } }, select: { id: true } })).map((x) => x.id);
  await db.ledger.deleteMany({ where: { OR: [{ userId: { in: ids } }, { description: { startsWith: "Langganan PRO @protest" } }] } });
  await db.proSubscription.deleteMany({ where: { userId: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect(); console.log(fail ? `\n${fail} GAGAL` : "\nSemua lulus"); process.exit(fail ? 1 : 0);
});
