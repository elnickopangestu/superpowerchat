// Uji alur Withdraw (payout) TANPA kunci asli: server Iris tiruan lokal.
// Menguji logika kita (potong saldo atomik, refund tepat sekali, status tak dikenal, balapan), BUKAN Iris sungguhan.
//
// Jalankan (dua terminal):
//   1) IRIS_CREATOR_KEY=IRIS-CREATOR-TESTKEY IRIS_APPROVER_KEY=IRIS-APPROVER-TESTKEY IRIS_WEBHOOK_TOKEN=tok123 \
//      IRIS_API_URL=http://localhost:4011/iris/api/v1 PORT=3100 NEXTAUTH_URL=http://localhost:3100 npm run dev
//   2) node scripts/test-iris.mjs            (memakai akun demo lokal andi@demo.id / budi@demo.id)
import http from "node:http";
import { PrismaClient } from "@prisma/client";

const APP = process.env.APP_URL || "http://localhost:3100";
const CREATOR = "IRIS-CREATOR-TESTKEY", APPROVER = "IRIS-APPROVER-TESTKEY", TOKEN = "tok123";
const db = new PrismaClient();

let pass = 0, fail = 0;
const check = (ok, name, extra = "") => { (ok ? pass++ : fail++); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + extra}`); };

// ---------- Iris tiruan ----------
const payouts = new Map(); // ref -> { status, amount, notes, idem }
const seen = { creates: [], approves: [] };
const knob = { create: "ok", holderName: "ANDI KURNIA" };
let seq = 0;
const RUN = Date.now().toString(36); // nomor referensi unik per run (DB lokal menyimpan payout dari run sebelumnya)
const mock = http.createServer((req, res) => {
  const send = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  const auth = req.headers.authorization || "";
  const okAuth = (k) => auth === "Basic " + Buffer.from(k + ":").toString("base64");
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const url = new URL(req.url, "http://x");
    const path = url.pathname.replace("/iris/api/v1", "");
    if (path === "/payouts/approve") {
      if (!okAuth(APPROVER)) return send(401, { error: "unauthorized" });
      const b = JSON.parse(body); seen.approves.push(...b.reference_nos);
      return send(202, { status: "ok" });
    }
    if (!okAuth(CREATOR)) return send(401, { error: "unauthorized" });
    if (path === "/beneficiary_banks") return send(200, { beneficiary_banks: [{ code: "bca", name: "Bank Central Asia (BCA)" }, { code: "bni", name: "Bank Negara Indonesia (BNI)" }, { code: "mandiri", name: "Bank Mandiri" }] });
    if (path === "/account_validation") return send(200, { account_no: url.searchParams.get("account"), account_name: knob.holderName });
    if (req.method === "POST" && path === "/payouts") {
      const b = JSON.parse(body); const it = b.payouts[0];
      seen.creates.push({ ...it, idem: req.headers["x-idempotency-key"] });
      if (knob.create === "reject") return send(422, { error_message: "beneficiary account invalid" });
      if (knob.create === "error500") return send(500, { error: "boom" });
      const ref = "ref" + RUN + "-" + ++seq;
      payouts.set(ref, { status: "queued", amount: it.amount, notes: it.notes });
      return send(201, { payouts: [{ status: "queued", reference_no: ref }] });
    }
    const m = path.match(/^\/payouts\/([^/]+)$/);
    if (req.method === "GET" && m) { const p = payouts.get(m[1]); return p ? send(200, { reference_no: m[1], ...p }) : send(404, { error: "not found" }); }
    send(404, { error: "no route" });
  });
});
await new Promise((r) => mock.listen(4011, r));

// ---------- util ----------
function jar() { const c = new Map(); return { set(res) { for (const sc of res.headers.getSetCookie?.() ?? []) { const [kv] = sc.split(";"); const i = kv.indexOf("="); c.set(kv.slice(0, i), kv.slice(i + 1)); } }, header() { return [...c].map(([k, v]) => `${k}=${v}`).join("; "); } }; }
async function login(email, password) {
  const j = jar(); const r1 = await fetch(`${APP}/api/auth/csrf`); j.set(r1); const { csrfToken } = await r1.json();
  const r2 = await fetch(`${APP}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", cookie: j.header() }, body: new URLSearchParams({ csrfToken, email, password, json: "true" }) });
  j.set(r2); return j;
}
const api = (j, path, init = {}) => fetch(APP + path, { ...init, headers: { "content-type": "application/json", cookie: j.header(), ...(init.headers || {}) } });
const withdraw = (j, amount) => api(j, "/api/wallet/withdraw", { method: "POST", body: JSON.stringify({ amount }) });
const notify = (ref, withToken = true) => fetch(`${APP}/api/payments/iris/notify${withToken ? "?token=" + TOKEN : ""}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reference_no: ref, status: "completed" }) });
const A = "andi@demo.id", B = "budi@demo.id";
const user = (email) => db.user.findUnique({ where: { email } });
const bal = async () => (await user(A)).kreditTersedia;
const setBal = (n) => db.user.update({ where: { email: A }, data: { kreditTersedia: n } });
const payout = (id) => db.payout.findUnique({ where: { id } });
const ledgerCount = async (type, ref) => db.ledger.count({ where: { type, referenceId: ref } });
const clearActive = async () => { const u = await user(A); await db.payout.updateMany({ where: { userId: u.id, status: { in: ["REQUESTED", "PROCESSING", "UNKNOWN"] } }, data: { status: "COMPLETED" } }); };

try {
  // data uji: andi terverifikasi KYC dengan rekening BCA, non-PRO
  await db.user.update({ where: { email: A }, data: { kycStatus: "VERIFIED", bankName: "BCA", bankAccount: "1234567890", bankHolder: "Andi Kurnia", isPro: false, isBanned: false } });
  await db.user.update({ where: { email: B }, data: { kycStatus: "NONE" } });
  await clearActive();
  const ja = await login(A, "password123"), jb = await login(B, "password123");
  check(ja.header().includes("session-token"), "login akun uji");

  // validasi dasar
  let r = await withdraw(jb, 200000);
  check(r.status === 400 && (await r.json()).error.includes("Verifikasi KTP"), "tanpa KYC ditolak");
  await setBal(1_000_000);
  r = await withdraw(ja, 50000);
  check(r.status === 400, "di bawah minimum ditolak", r.status);
  knob.holderName = "BUDI HARTONO";
  let b0 = await bal();
  r = await withdraw(ja, 150000);
  check(r.status === 400 && (await bal()) === b0, "nama pemilik rekening tidak cocok: ditolak, saldo tetap", r.status);
  knob.holderName = "ANDI KURNIA";

  // jalur sukses
  b0 = await bal();
  r = await withdraw(ja, 150000);
  let j = await r.json();
  check(r.ok && j.status === "PROCESSING" && j.received === 148500, "withdraw dibuat: PROCESSING, diterima 148.500 (biaya 1.500)", JSON.stringify(j));
  const id1 = j.payoutId; const p1 = await payout(id1);
  check((await bal()) === b0 - 150000, "saldo langsung dipotong penuh");
  check(!!p1?.irisRef && p1.status === "PROCESSING", "payout punya reference_no dan status PROCESSING");
  const c1 = seen.creates.at(-1);
  check(c1.amount === "148500.00" && c1.notes === `SPC-WD-${id1}` && c1.idem === id1 && c1.beneficiary_bank === "bca", "permintaan ke Iris benar (nominal, catatan, idempotency, kode bank)", JSON.stringify(c1));
  check(seen.approves.includes(p1.irisRef), "persetujuan otomatis dipanggil (ada kunci approver)");
  check((await ledgerCount("WITHDRAW", id1)) === 1, "tepat satu baris Ledger WITHDRAW");

  // webhook
  r = await notify("tidak-dikenal");
  check(r.ok, "notifikasi reference_no asing dijawab 200 dan diabaikan");
  r = await notify(p1.irisRef, false);
  check(r.status === 401, "notifikasi tanpa token ditolak (401)");
  payouts.get(p1.irisRef).status = "completed";
  for (let i = 0; i < 3; i++) await notify(p1.irisRef);
  check((await payout(id1)).status === "COMPLETED", "status completed dari Iris -> COMPLETED");
  payouts.get(p1.irisRef).status = "failed";
  await notify(p1.irisRef);
  check((await payout(id1)).status === "COMPLETED" && (await ledgerCount("WITHDRAW_REFUND", id1)) === 0, "status final tidak bisa berubah: tidak ada refund setelah COMPLETED");

  // Iris melaporkan gagal -> refund sekali
  await clearActive();
  b0 = await bal();
  r = await withdraw(ja, 200000); j = await r.json(); const id2 = j.payoutId; const p2 = await payout(id2);
  check((await bal()) === b0 - 200000, "withdraw kedua memotong saldo");
  payouts.get(p2.irisRef).status = "failed";
  await Promise.all(Array.from({ length: 6 }, () => notify(p2.irisRef)));
  check((await payout(id2)).status === "FAILED" && (await bal()) === b0, "gagal dari Iris: saldo kembali penuh");
  check((await ledgerCount("WITHDRAW_REFUND", id2)) === 1, "6 notifikasi bersamaan: refund tepat sekali");
  payouts.get(p2.irisRef).status = "completed";
  await notify(p2.irisRef);
  check((await payout(id2)).status === "FAILED" && (await bal()) === b0, "completed yang datang setelah FAILED diabaikan");

  // Iris menolak tegas (4xx) -> refund otomatis
  b0 = await bal(); knob.create = "reject";
  r = await withdraw(ja, 150000);
  check(r.status === 400 && (await bal()) === b0, "ditolak Iris (422): pengguna dapat pesan, saldo kembali", r.status);
  const rej = await db.payout.findFirst({ where: { user: undefined, status: "FAILED", userId: (await user(A)).id }, orderBy: { createdAt: "desc" } });
  check(rej && (await ledgerCount("WITHDRAW_REFUND", rej.id)) === 1, "penolakan Iris menghasilkan tepat satu refund");

  // Hasil tidak pasti (500) -> UNKNOWN, TANPA refund
  b0 = await bal(); knob.create = "error500";
  r = await withdraw(ja, 150000); j = await r.json();
  check(r.ok && j.status === "UNKNOWN" && (await bal()) === b0 - 150000, "Iris error 500: status UNKNOWN, saldo tetap terpotong (tanpa refund otomatis)", JSON.stringify(j));
  check((await ledgerCount("WITHDRAW_REFUND", j.payoutId)) === 0, "UNKNOWN tidak membuat baris refund");
  knob.create = "ok";
  await clearActive();

  // status tak dikenal dan nominal tak cocok
  r = await withdraw(ja, 150000); j = await r.json(); const id3 = j.payoutId; const p3 = await payout(id3); b0 = await bal();
  payouts.get(p3.irisRef).status = "weird_new_status";
  await notify(p3.irisRef);
  check((await payout(id3)).status === "PROCESSING" && (await bal()) === b0, "status tak dikenal: tidak menyelesaikan dan tidak refund");
  payouts.get(p3.irisRef).status = "completed"; payouts.get(p3.irisRef).amount = "999.00";
  await notify(p3.irisRef);
  check((await payout(id3)).status === "PROCESSING", "nominal dari Iris tidak cocok: tidak diselesaikan");
  const other = await api(jb, `/api/wallet/withdraw/${id3}`);
  check(other.status === 400, "akun lain tidak bisa mengecek payout orang lain", other.status);
  payouts.get(p3.irisRef).amount = "148500.00";
  const own = await api(ja, `/api/wallet/withdraw/${id3}`);
  check(own.ok && (await payout(id3)).status === "COMPLETED", "cek status oleh pemilik menyelesaikan payout");

  // balapan: 6 permintaan bersamaan, saldo hanya cukup untuk 2
  await clearActive(); await setBal(400000);
  const results = await Promise.all(Array.from({ length: 6 }, () => withdraw(ja, 150000)));
  const okCount = results.filter((x) => x.ok).length;
  const after = await bal();
  check(okCount <= 2 && after === 400000 - 150000 * okCount && after >= 0, `balapan 6 permintaan: ${okCount} berhasil, saldo tidak pernah negatif (${after})`);

  // batas payout aktif bersamaan
  await clearActive(); await setBal(2_000_000);
  const seq3 = []; for (let i = 0; i < 4; i++) seq3.push((await withdraw(ja, 150000)).status);
  check(seq3.filter((s) => s === 200).length === 3 && seq3[3] === 400, "maksimal 3 withdraw aktif; yang ke-4 ditolak", seq3.join(","));
} catch (e) {
  console.error("ERROR", e);
  fail++;
} finally {
  await clearActive().catch(() => {});
  mock.close();
  await db.$disconnect();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
}
