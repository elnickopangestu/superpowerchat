// Jadikan akun yang sudah ada sebagai ADMIN:  node scripts/make-admin.mjs email@contoh.com
// (akun harus punya password; buat dulu lewat /register). Tidak ada password admin bawaan.
import { PrismaClient } from "@prisma/client";

const email = (process.argv[2] || "").toLowerCase().trim();
if (!email) {
  console.error("Pakai: node scripts/make-admin.mjs <email>");
  process.exit(1);
}
const db = new PrismaClient();
const u = await db.user.findUnique({ where: { email } });
if (!u) { console.error("User tidak ditemukan:", email); process.exit(1); }
if (!u.passwordHash) { console.error("Akun ini tidak punya password, tidak bisa jadi admin."); process.exit(1); }
await db.user.update({ where: { email }, data: { role: "ADMIN" } });
console.log(`OK: @${u.username} sekarang ADMIN. Login ulang lalu buka /admin`);
await db.$disconnect();
