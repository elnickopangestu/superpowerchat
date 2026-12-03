// Uji penyimpanan kunci API di panel: enkripsi, prioritas panel vs env, tidak bocor, validasi.
// Jalankan: npx --yes tsx scripts/test-credentials.ts   (memakai DB lokal; baris uji dibersihkan di akhir)
import { db } from "../lib/prisma";
import { CRED_FIELDS, clearCred, credStatus, decryptValue, encryptValue, getCreds, setCred, validateCredValue } from "../lib/credentials";

let fail = 0;
const ok = (c: unknown, n: string) => { console.log(c ? "  PASS" : "  FAIL", n); if (!c) fail++; };
const rejects = async (p: Promise<unknown>) => { try { await p; return false; } catch { return true; } };

const SECRET = "xnd_development_SUPERSECRETVALUE1234567890";

async function main() {
  process.env.CREDENTIALS_ENCRYPTION_KEY = "test-key-A";
  delete process.env.XENDIT_SECRET_KEY;

  // enkripsi
  const e1 = encryptValue(SECRET), e2 = encryptValue(SECRET);
  ok(e1 !== e2 && !e1.includes("SUPERSECRET"), "ciphertext acak (IV berbeda) dan tidak memuat teks asli");
  ok(decryptValue(e1) === SECRET, "dekripsi mengembalikan nilai asli");
  const parts = e1.split(":");
  parts[4] = Buffer.from("rusak-rusak-rusak").toString("base64");
  ok(decryptValue(parts.join(":")) === null, "ciphertext yang diubah ditolak (autentikasi GCM)");
  process.env.CREDENTIALS_ENCRYPTION_KEY = "test-key-B";
  ok(decryptValue(e1) === null, "kunci enkripsi berbeda tidak bisa membuka");
  process.env.CREDENTIALS_ENCRYPTION_KEY = "test-key-A";
  ok(decryptValue("bukan-format") === null, "format salah dianggap tidak ada, tidak crash");

  // simpan + baca
  await setCred("xendit.secretKey", SECRET);
  const row = await db.setting.findUnique({ where: { key: "cred.xendit.secretKey" } });
  ok(!!row && row.value.startsWith("enc:v1:") && !row.value.includes("SUPERSECRET"), "di database tersimpan terenkripsi");
  ok((await getCreds()).get("xendit.secretKey") === SECRET && (await getCreds()).has("xendit.secretKey"), "getCreds membaca nilai dari panel");

  // status tidak membocorkan
  const st = (await credStatus()).find((s) => s.field.id === "xendit.secretKey")!;
  ok(st.source === "panel" && st.value === "" && st.hint === "••••7890" && !JSON.stringify(st).includes("SUPERSECRET"), "status hanya menampilkan 4 karakter terakhir, tanpa nilai");

  // prioritas panel vs env
  process.env.XENDIT_SECRET_KEY = "dari-env";
  ok((await credStatus()).find((s) => s.field.id === "xendit.secretKey")!.source === "panel" && (await getCreds()).get("xendit.secretKey") === SECRET, "nilai panel menimpa env");
  await clearCred("xendit.secretKey");
  ok((await getCreds()).get("xendit.secretKey") === "dari-env" && (await credStatus()).find((s) => s.field.id === "xendit.secretKey")!.source === "env", "setelah dihapus dari panel, kembali ke env");
  delete process.env.XENDIT_SECRET_KEY;
  await credStatus(); // reset cache 15 detik (env tidak berubah saat server berjalan; hanya tes ini yang mengubahnya)
  ok(!(await getCreds()).has("xendit.secretKey"), "tanpa panel dan env: dianggap belum diisi");

  // kunci enkripsi berubah -> tidak crash, ditandai rusak
  await setCred("xendit.webhookToken", "tokenrahasia-1234567890");
  process.env.CREDENTIALS_ENCRYPTION_KEY = "test-key-B";
  const broken = (await credStatus()).find((s) => s.field.id === "xendit.webhookToken")!;
  ok(broken.broken && !(await getCreds()).has("xendit.webhookToken"), "kunci enkripsi berubah: ditandai rusak, tidak dipakai, tidak crash");
  process.env.CREDENTIALS_ENCRYPTION_KEY = "test-key-A";

  // non-rahasia disimpan polos
  await setCred("xendit.allowedChannels", "QRIS");
  ok((await db.setting.findUnique({ where: { key: "cred.xendit.allowedChannels" } }))?.value === "QRIS", "field non-rahasia disimpan apa adanya");

  // validasi
  ok(validateCredValue("xendit.secretKey", "ada spasi") !== null, "nilai dengan spasi ditolak");
  ok(validateCredValue("xendit.secretKey", "a\nb") !== null, "nilai dengan baris baru ditolak");
  ok(validateCredValue("xendit.secretKey", "x".repeat(501)) !== null, "nilai terlalu panjang ditolak");
  ok(validateCredValue("iris.isProduction", "mungkin") !== null && validateCredValue("iris.isProduction", "true") === null, "isProduction hanya true/false");
  ok(await rejects(setCred("tidak.dikenal", "x")), "field tidak dikenal ditolak");

  // tanpa kunci enkripsi sama sekali: menolak menyimpan rahasia
  const saved = { a: process.env.CREDENTIALS_ENCRYPTION_KEY, b: process.env.NEXTAUTH_SECRET };
  delete process.env.CREDENTIALS_ENCRYPTION_KEY; delete process.env.NEXTAUTH_SECRET;
  ok(await rejects(setCred("xendit.secretKey", SECRET)), "tanpa kunci enkripsi server: menolak menyimpan rahasia");
  if (saved.a) process.env.CREDENTIALS_ENCRYPTION_KEY = saved.a;
  if (saved.b) process.env.NEXTAUTH_SECRET = saved.b;

  // pengaturan uang tidak terganggu baris cred.*
  const { getSettings } = await import("../lib/settings");
  const s = await getSettings();
  ok(s.feePercent === 20 || Number.isFinite(s.feePercent), "getSettings tetap normal dengan baris cred.* di tabel");
  ok(CRED_FIELDS.every((f) => !f.id.includes(" ")), "daftar field valid");
}

main()
  .catch((e) => { console.error(e); fail++; })
  .finally(async () => {
    await db.setting.deleteMany({ where: { key: { startsWith: "cred." } } });
    await db.$disconnect();
    console.log(fail ? `\n${fail} GAGAL` : "\nSemua lulus");
    process.exit(fail ? 1 : 0);
  });
