// Klien Midtrans (Snap + Status API). Aktif hanya bila MIDTRANS_SERVER_KEY diisi.
// Tanpa kunci, aplikasi memakai mock top up lama (langsung berhasil) supaya pengembangan lokal tetap jalan.
import crypto from "crypto";
import { getCreds } from "@/lib/credentials";

// Kunci dibaca dari panel admin (/admin/api), cadangannya env. URL dasar boleh diganti lewat env (uji lokal).
export const midtransEnabled = async () => (await getCreds()).has("midtrans.serverKey");
const isProd = (c: { get: (id: string) => string }) => c.get("midtrans.isProduction") === "true";

// URL dasar bisa diganti lewat env (dipakai uji lokal dengan server Midtrans tiruan).
const snapBase = (prod: boolean) =>
  process.env.MIDTRANS_SNAP_URL || (prod ? "https://app.midtrans.com/snap/v1" : "https://app.sandbox.midtrans.com/snap/v1");
const apiBase = (prod: boolean) =>
  process.env.MIDTRANS_API_URL || (prod ? "https://api.midtrans.com/v2" : "https://api.sandbox.midtrans.com/v2");
const authHeader = (key: string) => "Basic " + Buffer.from(key + ":").toString("base64");

/** order_id yang dikirim ke Midtrans = "SPC-" + id PaymentOrder. */
export const orderIdFor = (id: string) => `SPC-${id}`;
export const idFromOrderId = (orderId: string) => (orderId.startsWith("SPC-") ? orderId.slice(4) : null);

export type MidtransStatus = {
  order_id?: string;
  status_code?: string;
  transaction_status?: string;
  fraud_status?: string;
  gross_amount?: string;
  payment_type?: string;
  transaction_id?: string;
  signature_key?: string;
};

async function call(url: (prod: boolean) => string, init: RequestInit) {
  const c = await getCreds();
  const res = await fetch(url(isProd(c)), {
    ...init,
    headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: authHeader(c.get("midtrans.serverKey")), ...(init.headers || {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, json };
}

/** Buat transaksi Snap; pengguna diarahkan ke redirectUrl untuk memilih metode dan membayar. */
export async function createSnap(p: { orderId: string; amount: number; finishUrl: string }) {
  const enabled = ((await getCreds()).get("midtrans.enabledPayments") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const r = await call((prod) => `${snapBase(prod)}/transactions`, {
    method: "POST",
    body: JSON.stringify({
      transaction_details: { order_id: p.orderId, gross_amount: p.amount },
      item_details: [{ id: "KREDIT", price: p.amount, quantity: 1, name: "Top Up Kredit Superpowerchat" }],
      credit_card: { secure: true },
      callbacks: { finish: p.finishUrl },
      expiry: { unit: "hours", duration: 24 },
      // Kosong = metode yang diaktifkan di dashboard Midtrans. Bisa dibatasi lewat env, mis. "other_qris,bca_va,gopay".
      ...(enabled.length ? { enabled_payments: enabled } : {}),
    }),
  });
  if (!r.ok || !r.json?.token || !r.json?.redirect_url) {
    throw new Error(`Midtrans menolak pembuatan transaksi (HTTP ${r.status})`);
  }
  return { token: String(r.json.token), redirectUrl: String(r.json.redirect_url) };
}

/** Ambil status transaksi langsung dari Midtrans (sumber kebenaran, bukan isi notifikasi). */
export async function getStatus(orderId: string): Promise<MidtransStatus | null> {
  const r = await call((prod) => `${apiBase(prod)}/${encodeURIComponent(orderId)}/status`, { method: "GET" });
  if (!r.ok) throw new Error(`Midtrans status HTTP ${r.status}`);
  // Midtrans membalas HTTP 200 dengan status_code "404" bila order belum punya transaksi (belum memilih metode).
  if (String(r.json?.status_code) === "404") return null;
  return r.json as MidtransStatus;
}

/** signature_key = SHA512(order_id + status_code + gross_amount + serverKey). */
export async function verifySignature(n: MidtransStatus): Promise<boolean> {
  if (!n.order_id || !n.status_code || !n.gross_amount || !n.signature_key) return false;
  const expected = crypto.createHash("sha512").update(n.order_id + n.status_code + n.gross_amount + (await getCreds()).get("midtrans.serverKey")).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(n.signature_key));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Petakan status Midtrans ke status kita. PENDING berarti belum final. */
export function mapStatus(s: MidtransStatus): "PAID" | "PENDING" | "FAILED" | "EXPIRED" | "IGNORE" {
  const t = s.transaction_status;
  if (t === "settlement") return "PAID";
  if (t === "capture") return s.fraud_status === "accept" || !s.fraud_status ? "PAID" : "PENDING";
  if (t === "pending" || t === "authorize") return "PENDING";
  if (t === "deny" || t === "cancel" || t === "failure") return "FAILED";
  if (t === "expire") return "EXPIRED";
  return "IGNORE"; // refund, partial_refund, chargeback: ditangani manual oleh admin
}

/** Tes koneksi (hanya baca): status order fiktif. 404 = kunci diterima, 401 = kunci salah. */
export async function ping(): Promise<{ ok: boolean; message: string }> {
  if (!(await midtransEnabled())) return { ok: false, message: "Server key Midtrans belum diisi." };
  try {
    const r = await call((prod) => `${apiBase(prod)}/SPC-CONNECTION-TEST/status`, { method: "GET" });
    const code = String(r.json?.status_code ?? r.status);
    if (r.status === 401 || code === "401") return { ok: false, message: "Ditolak: server key Midtrans salah (atau mode sandbox/produksi tidak cocok)." };
    if (r.status === 404 || code === "404" || r.ok) return { ok: true, message: "Kunci Midtrans diterima." };
    return { ok: false, message: `Midtrans membalas HTTP ${r.status}.` };
  } catch (e) {
    return { ok: false, message: `Midtrans tidak terjangkau: ${e instanceof Error ? e.message : "error"}` };
  }
}
