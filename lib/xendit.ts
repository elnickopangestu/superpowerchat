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

async function call(path: string, init: RequestInit & { body?: string }) {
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

// ---------- Payout (Withdraw ke rekening bank) ----------
// Aktif hanya bila xendit.payoutEnabled = "true" (default mati, supaya kunci Top Up tidak otomatis bisa mengirim uang).
// Format domestik Rupiah: POST /v2/payouts {reference_id, channel_code "ID_BCA", channel_properties, amount (Rupiah utuh), currency "IDR"}.
// Format ini belum diverifikasi di sandbox: uji dulu dengan nominal kecil. Respons tak dikenal TIDAK pernah me-refund.
export const xenditPayoutEnabled = async () => (await xenditEnabled()) && (await getCreds()).get("xendit.payoutEnabled") === "true";

export class XenditError extends Error {
  constructor(message: string, public definitive: boolean, public httpStatus?: number) {
    super(message);
  }
}

const BANK_CODES: Record<string, string> = {
  bca: "ID_BCA", bankcentralasia: "ID_BCA", bni: "ID_BNI", banknegaraindonesia: "ID_BNI", bri: "ID_BRI", bankrakyatindonesia: "ID_BRI",
  mandiri: "ID_MANDIRI", bankmandiri: "ID_MANDIRI", permata: "ID_PERMATA", permatabank: "ID_PERMATA", cimb: "ID_CIMB", cimbniaga: "ID_CIMB",
  bsi: "ID_BSI", banksyariahindonesia: "ID_BSI", btn: "ID_BTN", banktabungannegara: "ID_BTN", danamon: "ID_DANAMON", bankdanamon: "ID_DANAMON",
  maybank: "ID_MAYBANK",
};
/** Nama bank dari KYC (teks bebas) -> kode kanal Xendit. Tidak dikenal = error jelas sebelum uang bergerak. */
export function resolveXenditBank(input: string): string {
  const q = input.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^bank(?=[a-z])/, "");
  const code = BANK_CODES[q] ?? BANK_CODES["bank" + q];
  if (!code) throw new Error("Bank tidak didukung untuk Withdraw. Perbarui nama bank di Verifikasi KTP (BCA, BNI, BRI, Mandiri, Permata, CIMB, BSI, BTN, Danamon, Maybank).");
  return code;
}

export type XenditPayout = { id?: string; reference_id?: string; status?: string; amount?: number; failure_code?: string };

export async function createXenditPayout(p: { id: string; name: string; account: string; channel: string; amount: number }) {
  let r;
  try {
    r = await call("/v2/payouts", {
      method: "POST",
      headers: { "Idempotency-key": `spc-wd-${p.id}` },
      body: JSON.stringify({
        reference_id: `SPC-WD-${p.id}`,
        channel_code: p.channel,
        channel_properties: { account_holder_name: p.name, account_number: p.account },
        amount: p.amount,
        currency: "IDR",
        description: "Withdraw Superpowerchat",
      }),
    });
  } catch (e) {
    throw new XenditError(`Xendit tidak terjangkau: ${e instanceof Error ? e.message : "error"}`, false);
  }
  if (r.status >= 400 && r.status < 500 && r.status !== 409 && r.status !== 429) {
    throw new XenditError(`Xendit menolak payout (HTTP ${r.status} ${r.json?.error_code ?? ""}): ${r.json?.message ?? "tanpa pesan"}`, true, r.status);
  }
  if (!r.ok) throw new XenditError(`Xendit error (HTTP ${r.status})`, false, r.status);
  const id = r.json?.id;
  if (!id) throw new XenditError("Xendit membalas sukses tanpa id payout", false, r.status);
  return { payoutId: String(id), status: String(r.json.status ?? "ACCEPTED") };
}

export async function getXenditPayout(id: string): Promise<XenditPayout | null> {
  const r = await call(`/v2/payouts/${encodeURIComponent(id)}`, { method: "GET" });
  if (r.status === 404) return null;
  if (!r.ok) throw new XenditError(`Xendit status payout HTTP ${r.status}`, false, r.status);
  return r.json as XenditPayout;
}

/** SUCCEEDED selesai; FAILED/CANCELLED pasti gagal. REVERSED dan status asing tidak mengubah apa pun (diputuskan admin). */
export function mapXenditPayoutStatus(s?: string): "COMPLETED" | "FAILED" | "PROCESSING" | "UNRECOGNIZED" {
  if (s === "SUCCEEDED") return "COMPLETED";
  if (s === "FAILED" || s === "CANCELLED") return "FAILED";
  if (["ACCEPTED", "REQUESTED", "LOCKED", "PENDING"].includes(s ?? "")) return "PROCESSING";
  return "UNRECOGNIZED";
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
