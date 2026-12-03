// Klien Xendit untuk Top Up (Payment Session = halaman bayar yang dihosting Xendit, termasuk QRIS).
// Aktif hanya bila XENDIT_SECRET_KEY diisi. Webhook hanya pemicu: status selalu diambil ulang lewat GET /sessions/{id}.
import crypto from "crypto";
import { getCreds } from "@/lib/credentials";

// Kunci dibaca dari panel admin (/admin/api), cadangannya env.
export const xenditEnabled = async () => (await getCreds()).has("xendit.secretKey");
// Kunci test (xnd_development_...) dan live memakai host yang sama; kunci yang menentukan mode.
const apiBase = () => (process.env.XENDIT_API_URL || "https://api.xendit.co").replace(/\/$/, "");
const authHeader = (key: string) => "Basic " + Buffer.from(key + ":").toString("base64");

/** reference_id yang dikirim ke Xendit = "SPC-" + id PaymentOrder (sama dengan pola Midtrans). */
export const refFor = (id: string) => `SPC-${id}`;
export const idFromRef = (ref: string) => (ref.startsWith("SPC-") ? ref.slice(4) : null);

export type XenditSession = {
  payment_session_id?: string;
  reference_id?: string;
  status?: string; // ACTIVE | COMPLETED | EXPIRED | CANCELED
  amount?: number;
  currency?: string;
  payment_link_url?: string | null;
  payment_id?: string | null;
};

async function call(path: string, init: RequestInit) {
  const key = (await getCreds()).get("xendit.secretKey");
  const res = await fetch(apiBase() + path, {
    ...init,
    headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: authHeader(key), ...(init.headers || {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, json };
}

/** Buat Payment Session; pengguna diarahkan ke payment_link_url untuk memilih metode (mis. QRIS) dan membayar. */
export async function createSession(p: { referenceId: string; amount: number; returnUrl: string }) {
  const channels = ((await getCreds()).get("xendit.allowedChannels") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const minutes = Math.min(Math.max(parseInt(process.env.XENDIT_SESSION_MINUTES || "120", 10) || 120, 10), 2880);
  const r = await call("/sessions", {
    method: "POST",
    body: JSON.stringify({
      reference_id: p.referenceId,
      session_type: "PAY",
      mode: "PAYMENT_LINK",
      amount: p.amount,
      currency: "IDR",
      country: "ID",
      description: "Top Up Kredit Superpowerchat",
      expires_at: new Date(Date.now() + minutes * 60_000).toISOString(),
      success_return_url: p.returnUrl,
      cancel_return_url: p.returnUrl,
      // Kosong = semua metode yang aktif di akun. Bisa dibatasi, mis. "QRIS" atau "QRIS,GOPAY" (kode kanal sesuai dashboard).
      ...(channels.length ? { allowed_payment_channels: channels } : {}),
    }),
  });
  if (!r.ok || !r.json?.payment_session_id || !r.json?.payment_link_url) {
    throw new Error(`Xendit menolak pembuatan sesi (HTTP ${r.status}${r.json?.error_code ? " " + r.json.error_code : ""})`);
  }
  return { sessionId: String(r.json.payment_session_id), redirectUrl: String(r.json.payment_link_url) };
}

/** Ambil sesi langsung dari Xendit (sumber kebenaran). null bila tidak ditemukan. */
export async function getSession(sessionId: string): Promise<XenditSession | null> {
  const r = await call(`/sessions/${encodeURIComponent(sessionId)}`, { method: "GET" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Xendit status HTTP ${r.status}`);
  return r.json as XenditSession;
}

/** Header x-callback-token harus sama dengan token webhook di dashboard (XENDIT_WEBHOOK_TOKEN). Tanpa token = tolak. */
export async function verifyCallbackToken(received: string | null): Promise<boolean> {
  const expected = (await getCreds()).get("xendit.webhookToken");
  if (!expected || !received) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Petakan status sesi ke status kita. Status tak dikenal tidak mengubah apa pun. */
export function mapSessionStatus(s: string | undefined): "PAID" | "PENDING" | "FAILED" | "EXPIRED" | "IGNORE" {
  if (s === "COMPLETED") return "PAID";
  if (s === "ACTIVE") return "PENDING";
  if (s === "EXPIRED") return "EXPIRED";
  if (s === "CANCELED") return "FAILED";
  return "IGNORE";
}

/** Tes koneksi (hanya baca): GET /balance. Dipakai tombol "Tes koneksi" di panel admin. */
export async function ping(): Promise<{ ok: boolean; message: string }> {
  if (!(await xenditEnabled())) return { ok: false, message: "Secret key Xendit belum diisi." };
  try {
    const r = await call("/balance", { method: "GET" });
    if (r.ok) return { ok: true, message: "Kunci Xendit diterima." };
    if (r.status === 401) return { ok: false, message: "Ditolak: secret key Xendit salah." };
    if (r.status === 403) return { ok: true, message: "Kunci valid, tetapi tidak punya izin membaca saldo (HTTP 403). Pastikan izin Payment Sessions aktif." };
    return { ok: false, message: `Xendit membalas HTTP ${r.status}.` };
  } catch (e) {
    return { ok: false, message: `Xendit tidak terjangkau: ${e instanceof Error ? e.message : "error"}` };
  }
}
