// Klien Midtrans Iris (payout/disbursement). Aktif hanya bila IRIS_CREATOR_KEY diisi.
// Tanpa kunci, Withdraw memakai mode mock lama (langsung dianggap berhasil).
//
// CATATAN: isi notifikasi tidak pernah dipercaya. Status selalu diambil ulang dari GET /payouts/{reference_no}.
// Daftar status Iris yang dipakai di sini belum diverifikasi dari dokumentasi resmi; status yang tidak dikenal
// TIDAK pernah menyelesaikan atau me-refund payout (lihat mapPayoutStatus).

import { getCreds } from "@/lib/credentials";

// Kunci dibaca dari panel admin (/admin/api), cadangannya env.
export const irisEnabled = async () => (await getCreds()).has("iris.creatorKey");
const base = (prod: boolean) =>
  process.env.IRIS_API_URL || (prod ? "https://app.midtrans.com/iris/api/v1" : "https://app.sandbox.midtrans.com/iris/api/v1");
const basic = (key: string) => "Basic " + Buffer.from(key + ":").toString("base64");

/** definitive=true: Iris jelas menolak (tidak ada payout dibuat). false: hasil tidak pasti (timeout, 5xx, jaringan). */
export class IrisError extends Error {
  constructor(message: string, public definitive: boolean, public httpStatus?: number) {
    super(message);
  }
}

async function call(path: string, o: { method?: string; key?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const c = await getCreds();
  let res: Response;
  try {
    res = await fetch(base(c.get("iris.isProduction") === "true") + path, {
      method: o.method ?? "GET",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: basic(o.key ?? c.get("iris.creatorKey")),
        ...(o.headers ?? {}),
      },
      body: o.body === undefined ? undefined : JSON.stringify(o.body),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    throw new IrisError(`Iris tidak terjangkau: ${e instanceof Error ? e.message : "error"}`, false);
  }
  const json: any = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, json };
}

export type IrisBank = { code: string; name: string };
let bankCache: { at: number; list: IrisBank[] } | null = null;

export async function listBanks(): Promise<IrisBank[]> {
  if (bankCache && Date.now() - bankCache.at < 24 * 3600 * 1000) return bankCache.list;
  const r = await call("/beneficiary_banks");
  if (!r.ok) throw new IrisError(`Daftar bank Iris gagal (HTTP ${r.status})`, false, r.status);
  const arr: any[] = r.json?.beneficiary_banks ?? (Array.isArray(r.json) ? r.json : []);
  const list = arr.map((b) => ({ code: String(b.code), name: String(b.name ?? b.code) })).filter((b) => b.code);
  if (!list.length) throw new IrisError("Daftar bank Iris kosong", false);
  bankCache = { at: Date.now(), list };
  return list;
}

const norm = (s: string) => s.toLowerCase().replace(/\bbank\b/g, "").replace(/[^a-z0-9]/g, "");
const ALIASES: Record<string, string> = {
  bankcentralasia: "bca", bankrakyatindonesia: "bri", banknegaraindonesia: "bni", banktabungannegara: "btn",
  banksyariahindonesia: "bsi", cimbniaga: "cimb", permatabank: "permata",
};

/** Cocokkan nama bank dari KYC (teks bebas) ke daftar bank Iris. Ambigu atau tidak ketemu = error jelas. */
export async function resolveBank(input: string): Promise<IrisBank> {
  const list = await listBanks();
  const raw = norm(input);
  const q = ALIASES[raw] ?? raw;
  if (q.length < 2) throw new Error("Nama bank di Verifikasi KTP tidak valid. Perbarui dulu.");
  const exact = list.filter((b) => norm(b.code) === q || norm(b.name) === q);
  if (exact.length === 1) return exact[0];
  const partial = list.filter((b) => q.length >= 3 && (norm(b.name).includes(q) || norm(b.code).includes(q)));
  if (exact.length === 0 && partial.length === 1) return partial[0];
  throw new Error("Bank tidak dikenali oleh sistem pembayaran. Perbarui nama bank di Verifikasi KTP (mis. BCA, BNI, BRI, Mandiri).");
}

/** Cek rekening ada dan ambil nama pemiliknya. */
export async function validateAccount(bankCode: string, account: string): Promise<{ name: string }> {
  const r = await call(`/account_validation?bank=${encodeURIComponent(bankCode)}&account=${encodeURIComponent(account)}`);
  if (!r.ok) {
    if (r.status >= 400 && r.status < 500) throw new Error("Rekening tidak ditemukan. Periksa nomor rekening di Verifikasi KTP.");
    throw new IrisError(`Validasi rekening gagal (HTTP ${r.status})`, false, r.status);
  }
  const name = String(r.json?.account_name ?? "");
  if (!name) throw new IrisError("Validasi rekening tidak mengembalikan nama", false);
  return { name };
}

/** Nama pemilik rekening dari bank vs nama di KYC: cukup sebagian besar kata sama (bank sering memotong nama). */
export function nameMatches(bankName: string, kycName: string): boolean {
  const tok = (s: string) => s.toUpperCase().replace(/[^A-Z ]/g, " ").split(/\s+/).filter((t) => t.length > 1);
  const a = tok(bankName), b = tok(kycName);
  if (!a.length || !b.length) return false;
  const hit = a.filter((t) => b.includes(t) || b.some((x) => x.startsWith(t) || t.startsWith(x))).length;
  return hit / Math.min(a.length, b.length) >= 0.6;
}

/** Buat payout (status awal di Iris: queued, menunggu persetujuan). notes memuat id kita untuk rekonsiliasi manual. */
export async function createPayout(p: { id: string; name: string; account: string; bank: string; amount: number }) {
  const r = await call("/payouts", {
    method: "POST",
    headers: { "X-Idempotency-Key": p.id },
    body: {
      payouts: [
        { beneficiary_name: p.name, beneficiary_account: p.account, beneficiary_bank: p.bank, amount: p.amount.toFixed(2), notes: `SPC-WD-${p.id}` },
      ],
    },
  });
  if (r.status >= 400 && r.status < 500) {
    throw new IrisError(`Iris menolak payout (HTTP ${r.status}): ${r.json?.error_message ?? r.json?.errors ?? r.json?.status_message ?? "tanpa pesan"}`, true, r.status);
  }
  if (!r.ok) throw new IrisError(`Iris error (HTTP ${r.status})`, false, r.status);
  const ref = r.json?.payouts?.[0]?.reference_no;
  if (!ref) throw new IrisError("Iris membalas sukses tanpa reference_no", false, r.status);
  return { referenceNo: String(ref), status: String(r.json.payouts[0].status ?? "queued") };
}

/** Persetujuan otomatis (opsional, butuh IRIS_APPROVER_KEY). Tanpa itu, setujui manual di dashboard Iris. */
export async function approvePayout(referenceNo: string) {
  const key = (await getCreds()).get("iris.approverKey");
  if (!key) return false;
  const r = await call("/payouts/approve", { method: "POST", key, body: { reference_nos: [referenceNo] } });
  return r.ok;
}

export type IrisPayout = { status?: string; reference_no?: string; amount?: string; error_message?: string };
export async function getPayout(referenceNo: string): Promise<IrisPayout | null> {
  const r = await call(`/payouts/${encodeURIComponent(referenceNo)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new IrisError(`Iris status HTTP ${r.status}`, false, r.status);
  return r.json as IrisPayout;
}

/** Petakan status Iris. UNRECOGNIZED tidak mengubah apa pun (jangan menebak soal uang). */
export function mapPayoutStatus(s?: string): "COMPLETED" | "FAILED" | "PROCESSING" | "UNRECOGNIZED" {
  const t = (s ?? "").toLowerCase();
  if (t === "completed") return "COMPLETED";
  if (["failed", "rejected", "error", "cancelled", "canceled"].includes(t)) return "FAILED";
  if (["queued", "approved", "processed", "processing", "pending"].includes(t)) return "PROCESSING";
  return "UNRECOGNIZED";
}

/** Tes koneksi (hanya baca): daftar bank tujuan. Dipakai tombol "Tes koneksi" di panel admin. */
export async function ping(): Promise<{ ok: boolean; message: string }> {
  if (!(await irisEnabled())) return { ok: false, message: "Creator key Iris belum diisi." };
  try {
    const r = await call("/beneficiary_banks");
    if (r.ok) return { ok: true, message: "Kunci Iris diterima." };
    if (r.status === 401) return { ok: false, message: "Ditolak: creator key Iris salah (atau mode sandbox/produksi tidak cocok)." };
    if (r.status === 403) return { ok: false, message: "Ditolak (HTTP 403): Iris belum aktif untuk akun ini atau IP belum di-whitelist." };
    return { ok: false, message: `Iris membalas HTTP ${r.status}.` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Iris tidak terjangkau." };
  }
}
