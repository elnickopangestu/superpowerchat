// Klien Xendit untuk Top Up (Payment Session = halaman bayar yang dihosting Xendit, termasuk QRIS).
// Aktif hanya bila XENDIT_SECRET_KEY diisi. Webhook hanya pemicu: status selalu diambil ulang lewat GET /sessions/{id}.
import crypto from "crypto";

export const xenditEnabled = () => !!process.env.XENDIT_SECRET_KEY;
const secretKey = () => process.env.XENDIT_SECRET_KEY || "";
// Kunci test (xnd_development_...) dan live memakai host yang sama; kunci yang menentukan mode.
const apiBase = () => (process.env.XENDIT_API_URL || "https://api.xendit.co").replace(/\/$/, "");
const authHeader = () => "Basic " + Buffer.from(secretKey() + ":").toString("base64");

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
  const res = await fetch(apiBase() + path, {
    ...init,
    headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: authHeader(), ...(init.headers || {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, json };
}

/** Buat Payment Session; pengguna diarahkan ke payment_link_url untuk memilih metode (mis. QRIS) dan membayar. */
export async function createSession(p: { referenceId: string; amount: number; returnUrl: string }) {
  const channels = (process.env.XENDIT_ALLOWED_CHANNELS || "").split(",").map((s) => s.trim()).filter(Boolean);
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
export function verifyCallbackToken(received: string | null): boolean {
  const expected = process.env.XENDIT_WEBHOOK_TOKEN || "";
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
