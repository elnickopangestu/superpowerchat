// Uji alur Top Up Midtrans TANPA kunci asli: menjalankan server Midtrans tiruan lokal.
// Menguji logika kita (order, tanda tangan, webhook ganda, nominal, kepemilikan), BUKAN Midtrans sungguhan.
//
// Jalankan (dua terminal):
//   1) MIDTRANS_SERVER_KEY=SB-Mid-server-TESTKEY MIDTRANS_SNAP_URL=http://localhost:4010/snap/v1 \
//      MIDTRANS_API_URL=http://localhost:4010/v2 PORT=3100 npm run dev
//   2) node scripts/test-midtrans.mjs            (memakai akun demo lokal andi@demo.id / budi@demo.id)
import http from "node:http";
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";

const APP = process.env.APP_URL || "http://localhost:3100";
const KEY = process.env.MIDTRANS_SERVER_KEY || "SB-Mid-server-TESTKEY";
const db = new PrismaClient();

let pass = 0, fail = 0;
const check = (ok, name, extra = "") => { (ok ? pass++ : fail++); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + extra}`); };

// ---------- Midtrans tiruan ----------
const orders = new Map(); // order_id -> { gross, state }
const mock = http.createServer((req, res) => {
  const send = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  const auth = req.headers.authorization || "";
  if (auth !== "Basic " + Buffer.from(KEY + ":").toString("base64")) return send(401, { status_message: "unauthorized" });
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    if (req.method === "POST" && req.url === "/snap/v1/transactions") {
      const b = JSON.parse(body);
      orders.set(b.transaction_details.order_id, { gross: b.transaction_details.gross_amount, state: null });
      return send(201, { token: "tok_" + b.transaction_details.order_id, redirect_url: "http://localhost:4010/pay/" + b.transaction_details.order_id });
    }
    const m = req.url.match(/^\/v2\/([^/]+)\/status$/);
    if (req.method === "GET" && m) {
      const id = decodeURIComponent(m[1]);
      const o = orders.get(id);
      if (!o || !o.state) return send(200, { status_code: "404", status_message: "Transaction doesn't exist." });
      return send(200, { status_code: "200", order_id: id, transaction_id: "tx-" + id, payment_type: "qris", gross_amount: o.state.gross ?? o.gross.toFixed(2), transaction_status: o.state.status, fraud_status: "accept" });
    }
    send(404, { error: "no route" });
  });
});
await new Promise((r) => mock.listen(4010, r));

// ---------- util ----------
function jar() {
  const c = new Map();
  return {
    set(res) { for (const sc of res.headers.getSetCookie?.() ?? []) { const [kv] = sc.split(";"); const i = kv.indexOf("="); c.set(kv.slice(0, i), kv.slice(i + 1)); } },
    header() { return [...c].map(([k, v]) => `${k}=${v}`).join("; "); },
  };
}
async function login(email, password) {
  const j = jar();
  const r1 = await fetch(`${APP}/api/auth/csrf`); j.set(r1);
  const { csrfToken } = await r1.json();
  const r2 = await fetch(`${APP}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", cookie: j.header() }, body: new URLSearchParams({ csrfToken, email, password, json: "true" }) });
  j.set(r2);
  return j;
}
const api = (j, path, init = {}) => fetch(APP + path, { ...init, headers: { "content-type": "application/json", cookie: j.header(), ...(init.headers || {}) } });
const sig = (order_id, status_code, gross_amount) => crypto.createHash("sha512").update(order_id + status_code + gross_amount + KEY).digest("hex");
const notify = (order_id, gross, { badSig = false, status = "settlement" } = {}) => {
  const status_code = "200";
  return fetch(`${APP}/api/payments/midtrans/notify`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ order_id, status_code, gross_amount: gross, transaction_status: status, signature_key: badSig ? "0".repeat(128) : sig(order_id, status_code, gross) }),
  });
};
const bal = async (email) => (await db.user.findUnique({ where: { email } })).kreditTersedia;
const topups = async (email, ref) => db.ledger.count({ where: { user: { email }, type: "TOPUP", referenceId: ref } });

try {
  const A = "andi@demo.id", B = "budi@demo.id";
  const ja = await login(A, "password123");
  const jb = await login(B, "password123");
  check(!!ja.header().includes("session-token"), "login akun uji A");

  // 1. nominal di bawah minimum
  let r = await api(ja, "/api/wallet/topup", { method: "POST", body: JSON.stringify({ amount: 40000 }) });
  check(r.status === 400, "nominal di bawah minimum ditolak", r.status);

  // 2. buat order
  const b0 = await bal(A);
  r = await api(ja, "/api/wallet/topup", { method: "POST", body: JSON.stringify({ amount: 50000 }) });
  let j = await r.json();
  check(r.ok && j.mode === "midtrans" && String(j.redirectUrl).startsWith("http://localhost:4010/pay/SPC-"), "order dibuat, diarahkan ke halaman bayar", JSON.stringify(j));
  const id1 = j.orderId; const oid1 = "SPC-" + id1;
  check((await db.paymentOrder.findUnique({ where: { id: id1 } }))?.status === "PENDING", "order berstatus PENDING");
  check((await bal(A)) === b0, "saldo belum bertambah sebelum dibayar");

  // 3. tanda tangan palsu
  r = await notify(oid1, "50000.00", { badSig: true });
  check(r.status === 401, "notifikasi dengan tanda tangan palsu ditolak (401)", r.status);

  // 4. notifikasi sah tapi Midtrans belum mencatat transaksi (belum memilih metode)
  r = await notify(oid1, "50000.00");
  check(r.ok && (await bal(A)) === b0, "notifikasi sah saat belum dibayar tidak menambah saldo");

  // 5. dibayar
  orders.get(oid1).state = { status: "settlement" };
  r = await notify(oid1, "50000.00");
  check(r.ok && (await bal(A)) === b0 + 50000, "settlement menambah saldo tepat sekali", `${await bal(A)} vs ${b0 + 50000}`);
  check((await topups(A, id1)) === 1, "tepat satu baris Ledger TOPUP");
  check((await db.paymentOrder.findUnique({ where: { id: id1 } }))?.status === "PAID", "order menjadi PAID");

  // 6. pengiriman ulang
  for (let i = 0; i < 3; i++) await notify(oid1, "50000.00");
  check((await bal(A)) === b0 + 50000 && (await topups(A, id1)) === 1, "notifikasi diulang 3x tidak menggandakan saldo");

  // 7. notifikasi paralel
  r = await api(ja, "/api/wallet/topup", { method: "POST", body: JSON.stringify({ amount: 60000 }) });
  const id2 = (await r.json()).orderId; const oid2 = "SPC-" + id2;
  orders.get(oid2).state = { status: "settlement" };
  const b1 = await bal(A);
  await Promise.all(Array.from({ length: 6 }, () => notify(oid2, "60000.00")));
  check((await bal(A)) === b1 + 60000 && (await topups(A, id2)) === 1, "6 notifikasi bersamaan: saldo bertambah sekali");

  // 8. nominal tidak cocok
  r = await api(ja, "/api/wallet/topup", { method: "POST", body: JSON.stringify({ amount: 70000 }) });
  const id3 = (await r.json()).orderId; const oid3 = "SPC-" + id3;
  orders.get(oid3).state = { status: "settlement", gross: "99999.00" };
  const b2 = await bal(A);
  r = await notify(oid3, "99999.00");
  check(r.status === 500 && (await bal(A)) === b2, "nominal dari gateway tidak cocok: ditolak, saldo tetap", r.status);
  check((await db.paymentOrder.findUnique({ where: { id: id3 } }))?.status === "PENDING", "order nominal-salah tetap PENDING");

  // 9. kedaluwarsa
  r = await api(ja, "/api/wallet/topup", { method: "POST", body: JSON.stringify({ amount: 55000 }) });
  const id4 = (await r.json()).orderId; const oid4 = "SPC-" + id4;
  orders.get(oid4).state = { status: "expire" };
  await notify(oid4, "55000.00", { status: "expire" });
  check((await db.paymentOrder.findUnique({ where: { id: id4 } }))?.status === "EXPIRED" && (await bal(A)) === b2, "expire: order EXPIRED, tanpa saldo");

  // 10. cek status manual + kepemilikan
  r = await api(ja, "/api/wallet/topup", { method: "POST", body: JSON.stringify({ amount: 80000 }) });
  const id5 = (await r.json()).orderId; const oid5 = "SPC-" + id5;
  orders.get(oid5).state = { status: "settlement" };
  const b3 = await bal(A);
  r = await api(jb, `/api/wallet/topup/${id5}`);
  check(r.status === 400 && (await bal(A)) === b3, "akun lain tidak bisa mengecek/memicu order milik orang lain", r.status);
  r = await api(ja, `/api/wallet/topup/${id5}`);
  j = await r.json();
  check(r.ok && j.status === "PAID" && (await bal(A)) === b3 + 80000, "cek status oleh pemilik menerapkan pembayaran", JSON.stringify(j));
  await api(ja, `/api/wallet/topup/${id5}`);
  check((await topups(A, id5)) === 1, "cek status berulang tidak menggandakan");

  // 11. order tak dikenal (tes dari dashboard) tidak error
  r = await notify("TEST-ORDER-XYZ", "10000.00");
  check(r.ok, "order_id asing (tes dashboard) dijawab 200 dan diabaikan", r.status);
} catch (e) {
  console.error("ERROR", e);
  fail++;
} finally {
  mock.close();
  await db.$disconnect();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
}
