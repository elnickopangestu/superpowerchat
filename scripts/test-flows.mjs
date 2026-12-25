// ============================================================
// Uji end-to-end Superpowerchat MVP (PRD V1.3 section 9).
// Jalankan dengan server produksi berjalan di :3000:
//   npm run start            (terminal 1)
//   npm run test:flows       (terminal 2)
// ============================================================
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const db = new PrismaClient();

let pass = 0;
let fail = 0;
const failures = [];

function check(cond, name, extra = "") {
  if (cond) {
    pass++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    fail++;
    failures.push(name + (extra ? ` — ${extra}` : ""));
    console.log(`  ❌ FAIL: ${name} ${extra}`);
  }
}

// Cookie jar sederhana (per client session)
function makeJar() {
  const jar = {};
  return {
    absorb(res) {
      const cookies = res.headers.getSetCookie?.() ?? [];
      for (const c of cookies) {
        const [pair] = c.split(";");
        const idx = pair.indexOf("=");
        jar[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
      }
    },
    header() {
      return Object.entries(jar)
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    },
  };
}

async function GET(jar, path) {
  const res = await fetch(BASE + path, { headers: { cookie: jar.header() }, redirect: "manual" });
  jar.absorb(res);
  return res;
}

async function POSTjson(jar, path, body) {
  const res = await fetch(BASE + path, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: jar.header() },
    body: JSON.stringify(body),
    redirect: "manual",
  });
  jar.absorb(res);
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 200) };
  }
  return { status: res.status, data };
}

async function login(jar, email, password) {
  const csrfRes = await GET(jar, "/api/auth/csrf");
  const { csrfToken } = await csrfRes.json();
  const res = await fetch(BASE + "/api/auth/callback/credentials", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      cookie: jar.header(),
    },
    body: new URLSearchParams({ csrfToken, email, password, json: "true" }),
    redirect: "manual",
  });
  jar.absorb(res);
  return res;
}

const suffix = Date.now().toString(36);
const U1 = { name: "User Test A", username: `testa${suffix}`, email: `testa${suffix}@test.dev`, password: "password123" };
const U2 = { name: "User Test B", username: `testb${suffix}`, email: `testb${suffix}@test.dev`, password: "password123" };

async function main() {
  console.log("\n=== 1. Registrasi (daftar → langsung bisa, tanpa KYC) ===");
  const jar1 = makeJar();
  const r1 = await POSTjson(jar1, "/api/auth/register", U1);
  check(r1.status === 200, "Register User A sukses", JSON.stringify(r1.data));
  const r1b = await POSTjson(makeJar(), "/api/auth/register", { ...U2 });
  check(r1b.status === 200, "Register User B sukses", JSON.stringify(r1b.data));
  const r1c = await POSTjson(makeJar(), "/api/auth/register", { ...U1, username: "test a!" });
  check(r1c.status === 400, "Register username dengan spasi ditolak", JSON.stringify(r1c.data));
  const r1d = await POSTjson(makeJar(), "/api/auth/register", { ...U1 });
  check(r1d.status === 400, "Register email/username duplikat ditolak", JSON.stringify(r1d.data));

  console.log("\n=== 2. Login NextAuth (JWT session) ===");
  const l1 = await login(jar1, U1.email, U1.password);
  check(l1.status >= 200 && l1.status < 400, "Login User A sukses");
  const me1 = await GET(jar1, "/api/me");
  const me1data = await me1.json();
  check(me1.status === 200 && me1data.user?.username === U1.username, "Session /api/me benar", JSON.stringify(me1data));
  const jarBad = makeJar();
  await login(jarBad, U1.email, "salahbanget");
  const meBad = await GET(jarBad, "/api/me");
  check(meBad.status === 401, "Password salah ditolak");

  console.log("\n=== 3. Top Up (Mock DOKU) — saldo nambah ===");
  const t1 = await POSTjson(jar1, "/api/wallet/topup", { amount: 200000 });
  check(t1.status === 200, "Top up Rp 200.000 sukses (mock DOKU)", JSON.stringify(t1.data));
  const t2 = await POSTjson(jar1, "/api/wallet/topup", { amount: 5000 });
  check(t2.status === 400, "Top up di bawah Rp 10.000 ditolak");
  const me2 = (await (await GET(jar1, "/api/me")).json());
  check(me2.user.kreditTersedia === 200000, `Saldo tersedia = 200.000 (dapat ${me2.user.kreditTersedia})`);

  console.log("\n=== 4. Set harga chat ===");
  const p1 = await POSTjson(jar1, "/api/settings/price", { chatPrice: 500 });
  check(p1.status === 400, "Harga di bawah Rp 1.000 ditolak");
  const p2 = await POSTjson(jar1, "/api/settings/price", { chatPrice: 600000 });
  check(p2.status === 400, "Harga > 500rb tanpa KYC ditolak", JSON.stringify(p2.data));
  const p3 = await POSTjson(jar1, "/api/settings/price", { chatPrice: 30000, differentSupportPagePrice: true, supportPagePrice: 7500 });
  check(p3.status === 200, "Set harga Rp 30.000 + Support Page Rp 7.500 sukses");

  console.log("\n=== 5. Kirim Support: kredit A pindah ke Terkunci + filter kata ===");
  const s1 = await POSTjson(jar1, "/api/support", {
    receiverUsername: "budi", amount: 10000, message: "Kak budi, konten streamnya seru! Mau tanya build hero ya.", type: "PERSONAL_CHAT",
  });
  check(s1.status === 200, "Kirim Support Rp 10.000 ke @budi sukses", JSON.stringify(s1.data));
  const me3 = (await (await GET(jar1, "/api/me")).json());
  check(me3.user.kreditTersedia === 190000 && me3.user.kreditTerkunci === 10000, `A: tersedia 190.000 + terkunci 10.000 (dapat ${me3.user.kreditTersedia}/${me3.user.kreditTerkunci})`);
  const s2 = await POSTjson(jar1, "/api/support", { receiverUsername: "budi", amount: 500, message: "test" });
  check(s2.status === 400, "Support di bawah Rp 1.000 ditolak");
  const s3 = await POSTjson(jar1, "/api/support", { receiverUsername: "budi", amount: 5000, message: "ayo main judi slot gacor terus" });
  check(s3.status === 400 && s3.data.error?.includes("kata terlarang"), "Filter kata judi/slot menolak pesan", JSON.stringify(s3.data));
  const s4 = await POSTjson(jar1, "/api/support", { receiverUsername: "budi", amount: 5000, message: "chat di wa.me/081234567890 ya" });
  check(s4.status === 400, "Filter link wa.me / nomor HP menolak pesan", JSON.stringify(s4.data));
  const s5 = await POSTjson(jar1, "/api/support", { receiverUsername: "budi", amount: 5000, message: "http://contoh.com/promo" });
  check(s5.status === 400, "Filter link http menolak pesan");
  const s6 = await POSTjson(jar1, "/api/support", { receiverUsername: U1.username, amount: 5000, message: "halo sendiri" });
  check(s6.status === 400, "Kirim Support ke diri sendiri ditolak");
  const s7 = await POSTjson(jar1, "/api/support", { receiverUsername: "sinta", amount: 600000, message: "coaching dong kak" });
  check(s7.status === 400, "Support > 500rb ke creator belum Verified... (sinta verified, jadi ini harus dites ke yang belum)", JSON.stringify(s7.data));
  // Pengecekan aturan >500rb butuh saldo cukup agar validasi verifikasi yang terpicu (bukan validasi saldo)
  await POSTjson(jar1, "/api/wallet/topup", { amount: 700000 });
  const s7b = await POSTjson(jar1, "/api/support", { receiverUsername: "lina", amount: 600000, message: "coaching dong kak" });
  check(s7b.status === 400 && s7b.data.error?.includes("terverifikasi"), "Support > 500rb ke @lina (belum Verified) ditolak", JSON.stringify(s7b.data));

  console.log("\n=== 6. Balas Support: creator dapat 80%, platform 20% di Ledger ===");
  const jarBudi = makeJar();
  await login(jarBudi, "budi@demo.id", "password123");
  const meBudiBefore = (await (await GET(jarBudi, "/api/me")).json()).user.kreditTersedia;
  const platformBefore = (await db.user.findUnique({ where: { username: "platform" } })).kreditTersedia;
  const rep = await POSTjson(jarBudi, `/api/support/${s1.data.supportId}/reply`, { replyMessage: "Siap! Nanti malam aku bahas di stream ya. Makasih Supportnya!" });
  check(rep.status === 200, "@budi membalas Support sukses", JSON.stringify(rep.data));
  const meBudiAfter = (await (await GET(jarBudi, "/api/me")).json()).user.kreditTersedia;
  check(meBudiAfter - meBudiBefore === 8000, `@budi dapat 80% = +Rp 8.000 (delta ${meBudiAfter - meBudiBefore})`);
  const platformAfter = (await db.user.findUnique({ where: { username: "platform" } })).kreditTersedia;
  check(platformAfter - platformBefore === 2000, `Platform dapat fee 20% = +Rp 2.000 (delta ${platformAfter - platformBefore})`);
  const feeLedger = await db.ledger.findFirst({ where: { userId: platformAfter === platformBefore ? "" : (await db.user.findUnique({ where: { username: "platform" } })).id, type: "FEE", referenceId: s1.data.supportId } });
  check(!!feeLedger, "Baris Ledger FEE tercatat untuk Support ini");
  const senderLedger = await db.ledger.findFirst({ where: { type: "SUPPORT_SENT", referenceId: s1.data.supportId } });
  check(!!senderLedger && senderLedger.amount === -10000, "Baris Ledger SUPPORT_SENT -10.000 tercatat");

  console.log("\n=== 7. Expired 24 jam → refund 100% otomatis (cron) ===");
  const jar2 = makeJar();
  await login(jar2, U2.email, U2.password);
  await POSTjson(jar2, "/api/wallet/topup", { amount: 100000 });
  const s8 = await POSTjson(jar2, "/api/support", { receiverUsername: "lina", amount: 100000, message: "Bantuan build untuk push rank kak... eh maksudnya tips build ya!", type: "SUPPORT_PAGE" });
  check(s8.status === 400, "Filter kata 'bantuan' menolak pesan (aturan kata section 6)", JSON.stringify(s8.data));
  const s8b = await POSTjson(jar2, "/api/support", { receiverUsername: "lina", amount: 100000, message: "Tips build hero kak biar naik rank", type: "SUPPORT_PAGE" });
  check(s8b.status === 200, "B kirim Support Rp 100.000 ke @lina sukses");
  // Simulasi 24 jam lewat: geser expiresAt jadi 1 menit yang lalu (cara testing sesuai PRD)
  await db.support.update({ where: { id: s8b.data.supportId }, data: { expiresAt: new Date(Date.now() - 60000) } });
  const cron = await GET(makeJar(), "/api/cron/expired");
  const cronData = await cron.json();
  check(cron.status === 200 && cronData.expired >= 1, "Cron expired memproses refund", JSON.stringify(cronData));
  const meB = (await (await GET(jar2, "/api/me")).json());
  check(meB.user.kreditTersedia === 100000 && meB.user.kreditTerkunci === 0, `B: uang kembali 100% → tersedia 100.000, terkunci 0 (dapat ${meB.user.kreditTersedia}/${meB.user.kreditTerkunci})`);
  const refundLedger = await db.ledger.findFirst({ where: { type: "REFUND", referenceId: s8b.data.supportId } });
  check(!!refundLedger && refundLedger.amount === 100000, "Baris Ledger REFUND +100.000 tercatat");

  console.log("\n=== 8. Withdraw: wajib KYC, min 100rb, biaya gateway ditanggung Creator ===");
  const w1 = await POSTjson(jar1, "/api/wallet/withdraw", { amount: 100000 });
  check(w1.status === 400 && w1.data.error?.includes("Verifikasi KTP"), "Withdraw sebelum KYC ditolak", JSON.stringify(w1.data));
  const k1 = await POSTjson(jar1, "/api/settings/kyc", {
    ktpNumber: "3271234567890001", ktpName: "User Test A", ktpPhotoUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==", selfieUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==",
    bankName: "BCA", bankAccount: "1234567890", bankHolder: "User Test A",
  });
  check(k1.status === 200 && k1.data.kycStatus === "VERIFIED", "Submit KYC → langsung VERIFIED (Centang Biru)", JSON.stringify(k1.data));
  const w2 = await POSTjson(jar1, "/api/wallet/withdraw", { amount: 50000 });
  check(w2.status === 400, "Withdraw di bawah Rp 100.000 ditolak");
  const w3 = await POSTjson(jar1, "/api/wallet/withdraw", { amount: 100000 });
  check(w3.status === 200 && w3.data.fee > 0 && w3.data.received === 100000 - w3.data.fee, `Withdraw Rp 100.000 sukses, biaya gateway dipotong (terima ${w3.data.received})`, JSON.stringify(w3.data));

  console.log("\n=== 9. Global Support ke 10 Creator sekaligus ===");
  const g1 = await POSTjson(jar1, "/api/global-support", { totalBudget: 20000, perCreatorAmount: 2000, targetCategory: "ALL", message: "Semangat bikin konten para creator! Ini Support kecil dari aku." });
  check(g1.status === 200 && g1.data.sent === 10, `Global Support terkirim ke 10 Creator (sent=${g1.data.sent})`, JSON.stringify(g1.data));
  const g2 = await POSTjson(jar1, "/api/global-support", { totalBudget: 5000, perCreatorAmount: 2000, targetCategory: "ALL", message: "test" });
  check(g2.status === 400, "Total Budget < 10rb ditolak");

  console.log("\n=== 10. Halaman publik & leaderboard ===");
  const pages = [
    ["/", "Landing (hero)"],
    ["/login", "Login"],
    ["/register", "Register"],
    ["/leaderboard", "Leaderboard"],
    ["/leaderboard?tab=supporter&period=month&category=GAMING", "Leaderboard filter supporter/month/GAMING"],
    ["/support-war", "Support War"],
    ["/support/budi", "Support Page @budi"],
    ["/profile/budi", "Profil @budi"],
  ];
  for (const [path, label] of pages) {
    const res = await GET(makeJar(), path);
    check(res.status === 200, `GET ${label} → 200`);
  }
  const landingHtml = await (await GET(makeJar(), "/")).text();
  check(landingHtml.includes("Chat Siapapun Yang Kamu Mau"), "Hero landing benar");
  check(landingHtml.includes("Support bukan donasi"), "Footer definisi Support (kalimat wajib) tampil");
  const warHtml = await (await GET(makeJar(), "/support-war")).text();
  check(warHtml.includes("Poin") || warHtml.includes("poin"), "Support War menampilkan sistem poin");

  console.log("\n=== 11. Dashboard & wallet (autentikasi) ===");
  const dash = await GET(jar1, "/dashboard");
  check(dash.status === 200, "Dashboard User A → 200");
  const dashLedgerHtml = await (await GET(jar1, "/dashboard?tab=kredit")).text();
  check(dashLedgerHtml.includes("Riwayat Kredit"), "Tab Riwayat Kredit tampil");
  const wallet = await GET(jar1, "/wallet");
  check(wallet.status === 200, "Wallet → 200");

  console.log("\n=== 12. PRO Rp 50.000 (Mock DOKU Recurring) ===");
  const pro = await POSTjson(jar2, "/api/settings/pro", { action: "subscribe" });
  check(pro.status === 200, "Langganan PRO sukses", JSON.stringify(pro.data));
  const mePro = (await (await GET(jar2, "/api/me")).json()).user;
  check(mePro.isPro === true, "User B dapat badge PRO");
  const sub = await db.proSubscription.findFirst({ where: { userId: mePro.id, status: "ACTIVE" } });
  check(!!sub && sub.amount === 50000, "ProSubscription Rp 50.000 tercatat");

  console.log("\n========================================");
  console.log(`HASIL: ${pass} PASS, ${fail} FAIL`);
  if (failures.length) {
    console.log("Gagal:");
    failures.forEach((f) => console.log(" - " + f));
  }
  console.log("========================================");

  await db.$disconnect();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error("FATAL:", e);
  process.exit(1);
});
