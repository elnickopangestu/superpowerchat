// Uji alur Top Up Xendit TANPA kunci asli: menjalankan Xendit tiruan lokal (port 4012).
// Menguji logika kita (sesi, token webhook, webhook ganda, nominal, kepemilikan), BUKAN Xendit sungguhan.
//
// Jalankan (dua terminal):
//   1) XENDIT_SECRET_KEY=xnd_development_TESTKEY XENDIT_WEBHOOK_TOKEN=whtok XENDIT_API_URL=http://localhost:4012 \
//      PORT=3100 NEXTAUTH_URL=http://localhost:3100 npm run dev      (MIDTRANS_SERVER_KEY jangan diisi)
//   2) node scripts/test-xendit.mjs            (memakai akun demo lokal andi@demo.id / budi@demo.id)
import http from "node:http";
import { PrismaClient } from "@prisma/client";

const APP = process.env.APP_URL || "http://localhost:3100";
const KEY = process.env.XENDIT_SECRET_KEY || "xnd_development_TESTKEY";
const TOKEN = process.env.XENDIT_WEBHOOK_TOKEN || "whtok";
const db = new PrismaClient();

let pass = 0, fail = 0;
const check = (ok, name, extra = "") => { (ok ? pass++ : fail++); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + extra}`); };

// ---------- Xendit tiruan ----------
const sessions = new Map(); // payment_session_id -> objek sesi
let seq = 0, lastCreateBody = null;
const mock = http.createServer((req, res) => {
  const send = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  if ((req.headers.authorization || "") !== "Basic " + Buffer.from(KEY + ":").toString("base64")) return send(401, { error_code: "INVALID_API_KEY" });
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    if (req.method === "POST" && req.url === "/sessions") {
      const b = JSON.parse(body);
      lastCreateBody = b;
      const id = "ps-" + String(++seq).padStart(24, "0");
      const s = { payment_session_id: id, reference_id: b.reference_id, status: "ACTIVE", amount: b.amount, currency: b.currency, payment_link_url: "http://localhost:4012/pay/" + id };
      sessions.set(id, s);
      return send(200, s);
    }
    const m = req.url.match(/^\/sessions\/([^/]+)$/);
    if (req.method === "GET" && m) {
      const s = sessions.get(decodeURIComponent(m[1]));
      return s ? send(200, s) : send(404, { error_code: "DATA_NOT_FOUND" });
    }
    send(404, { error: "no route" });
  });
});
await new Promise((r) => mock.listen(4012, r));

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
const hook = (sessionId, ref, { token = TOKEN, event = "payment_session.completed" } = {}) =>
  fetch(`${APP}/api/payments/xendit/notify`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(token === null ? {} : { "x-callback-token": token }) },
    body: JSON.stringify({ event, data: { payment_session_id: sessionId, reference_id: ref, status: "COMPLETED" } }),
  });
const bal = async (email) => (await db.user.findUnique({ where: { email } })).kreditTersedia;
const topups = async (email, ref) => db.ledger.count({ where: { user: { email }, type: "TOPUP", referenceId: ref } });
const orderOf = (id) => db.paymentOrder.findUnique({ where: { id } });
async function newOrder(j, amount) {
  const r = await api(j, "/api/wallet/topup", { method: "POST", body: JSON.stringify({ amount }) });
  const o = await r.json();
  return { r, o, id: o.orderId, ref: "SPC-" + o.orderId, sid: o.orderId ? (await orderOf(o.orderId))?.gatewayRef : null };
}

try {
  const A = "andi@demo.id", B = "budi@demo.id";
  const ja = await login(A, "password123");
  const jb = await login(B, "password123");
  check(!!ja.header().includes("session-token"), "login akun uji A");

  // 1. di bawah minimum
  let r = await api(ja, "/api/wallet/topup", { method: "POST", body: JSON.stringify({ amount: 40000 }) });
  check(r.status === 400, "nominal di bawah minimum ditolak", r.status);

  // 2. buat order
  const b0 = await bal(A);
  const t1 = await newOrder(ja, 50000);
  check(t1.r.ok && t1.o.mode === "xendit" && String(t1.o.redirectUrl).startsWith("http://localhost:4012/pay/ps-"), "order dibuat, diarahkan ke halaman bayar Xendit", JSON.stringify(t1.o));
  const dbo = await orderOf(t1.id);
  check(dbo?.status === "PENDING" && dbo?.provider === "XENDIT" && String(dbo?.gatewayRef).startsWith("ps-"), "order PENDING, provider XENDIT, id sesi tersimpan");
  const q = lastCreateBody || {};
  check(q.reference_id === t1.ref && q.session_type === "PAY" && q.mode === "PAYMENT_LINK" && q.currency === "IDR" && q.country === "ID" && q.amount === 50000 && !!q.expires_at, "isi permintaan sesi benar", JSON.stringify(q));
  check((await bal(A)) === b0, "saldo belum bertambah sebelum dibayar");

  // 3. token webhook salah / tidak ada
  r = await hook(t1.sid, t1.ref, { token: "salah" });
  check(r.status === 401, "webhook dengan token salah ditolak (401)", r.status);
  r = await hook(t1.sid, t1.ref, { token: null });
  check(r.status === 401, "webhook tanpa token ditolak (401)", r.status);

  // 4. webhook sah tapi sesi masih ACTIVE (webhook palsu yang mengaku selesai tidak dipercaya)
  r = await hook(t1.sid, t1.ref);
  check(r.ok && (await bal(A)) === b0, "webhook 'completed' saat sesi di Xendit masih ACTIVE: tidak menambah saldo");

  // 5. dibayar
  sessions.get(t1.sid).status = "COMPLETED";
  r = await hook(t1.sid, t1.ref);
  check(r.ok && (await bal(A)) === b0 + 50000, "COMPLETED menambah saldo tepat sekali", `${await bal(A)} vs ${b0 + 50000}`);
  check((await topups(A, t1.id)) === 1, "tepat satu baris Ledger TOPUP");
  check((await orderOf(t1.id))?.status === "PAID", "order menjadi PAID");

  // 6. pengiriman ulang + paralel
  for (let i = 0; i < 3; i++) await hook(t1.sid, t1.ref);
  check((await bal(A)) === b0 + 50000 && (await topups(A, t1.id)) === 1, "webhook diulang 3x tidak menggandakan saldo");
  const t2 = await newOrder(ja, 60000);
  sessions.get(t2.sid).status = "COMPLETED";
  const b1 = await bal(A);
  await Promise.all(Array.from({ length: 6 }, () => hook(t2.sid, t2.ref)));
  check((await bal(A)) === b1 + 60000 && (await topups(A, t2.id)) === 1, "6 webhook bersamaan: saldo bertambah sekali");

  // 7. nominal sesi tidak cocok
  const t3 = await newOrder(ja, 70000);
  Object.assign(sessions.get(t3.sid), { status: "COMPLETED", amount: 99999 });
  const b2 = await bal(A);
  r = await hook(t3.sid, t3.ref);
  check(r.status === 500 && (await bal(A)) === b2 && (await orderOf(t3.id))?.status === "PENDING", "nominal sesi tidak cocok: ditolak, saldo tetap, order tetap PENDING", r.status);

  // 8. kedaluwarsa
  const t4 = await newOrder(ja, 55000);
  sessions.get(t4.sid).status = "EXPIRED";
  await hook(t4.sid, t4.ref, { event: "payment_session.expired" });
  check((await orderOf(t4.id))?.status === "EXPIRED" && (await bal(A)) === b2, "EXPIRED: order EXPIRED, tanpa saldo");

  // 9. cek status manual + kepemilikan
  const t5 = await newOrder(ja, 80000);
  sessions.get(t5.sid).status = "COMPLETED";
  const b3 = await bal(A);
  r = await api(jb, `/api/wallet/topup/${t5.id}`);
  check(r.status === 400 && (await bal(A)) === b3, "akun lain tidak bisa memicu order milik orang lain", r.status);
  r = await api(ja, `/api/wallet/topup/${t5.id}`);
  const j5 = await r.json();
  check(r.ok && j5.status === "PAID" && (await bal(A)) === b3 + 80000, "cek status oleh pemilik menerapkan pembayaran", JSON.stringify(j5));
  await api(ja, `/api/wallet/topup/${t5.id}`);
  check((await topups(A, t5.id)) === 1, "cek status berulang tidak menggandakan");

  // 10. referensi tak dikenal / id sesi tidak cocok / reference_id sesi tidak cocok
  r = await hook("ps-xxxxxxxxxxxxxxxxxxxxxxxx", "TEST-ORDER");
  check(r.ok, "reference_id asing dijawab 200 dan diabaikan", r.status);
  const t6 = await newOrder(ja, 52000);
  sessions.get(t6.sid).status = "COMPLETED";
  const b4 = await bal(A);
  r = await hook("ps-bukansesikita0000000000", t6.ref);
  check(r.ok && (await bal(A)) === b4, "id sesi tidak cocok dengan order: diabaikan, saldo tetap");
  sessions.get(t6.sid).reference_id = "SPC-lain";
  await hook(t6.sid, t6.ref);
  check((await bal(A)) === b4 && (await orderOf(t6.id))?.status === "PENDING", "reference_id sesi dari Xendit tidak cocok: tidak diterapkan");
  sessions.get(t6.sid).reference_id = t6.ref;

  // 11. status tak dikenal tidak mengubah apa pun
  sessions.get(t6.sid).status = "WEIRD_NEW_STATUS";
  await hook(t6.sid, t6.ref);
  check((await bal(A)) === b4 && (await orderOf(t6.id))?.status === "PENDING", "status Xendit tak dikenal: tidak ada perubahan saldo/order");
} catch (e) {
  console.error("ERROR", e);
  fail++;
} finally {
  mock.close();
  await db.$disconnect();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
}
