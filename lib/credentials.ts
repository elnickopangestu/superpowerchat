// Kunci API gateway yang diisi admin lewat /admin/api. Disimpan di tabel Setting dengan awalan "cred.".
//  - nilai rahasia dienkripsi AES-256-GCM (kunci turunan dari CREDENTIALS_ENCRYPTION_KEY, atau NEXTAUTH_SECRET bila tidak ada)
//  - nilai panel MENIMPA env; bila kosong dipakai env (jadi pengaturan lama di Vercel tetap jalan)
//  - nilai rahasia tidak pernah dikirim balik ke browser (hanya status + 4 karakter terakhir)
import crypto from "crypto";
import { db } from "@/lib/prisma";

export type Provider = "xendit" | "midtrans" | "iris";

export type CredField = {
  id: string; // contoh: "xendit.secretKey"
  provider: Provider;
  label: string;
  hint: string;
  secret: boolean;
  env: string; // nama env cadangan
  placeholder?: string;
};

export const CRED_FIELDS: CredField[] = [
  { id: "xendit.secretKey", provider: "xendit", label: "Secret key", hint: "Xendit → Settings → API Keys (mode Test: xnd_development_…)", secret: true, env: "XENDIT_SECRET_KEY" },
  { id: "xendit.webhookToken", provider: "xendit", label: "Token webhook", hint: "Xendit → Settings → Webhooks (callback token)", secret: true, env: "XENDIT_WEBHOOK_TOKEN" },
  { id: "xendit.allowedChannels", provider: "xendit", label: "Metode bayar (opsional)", hint: "Kosong = semua yang aktif. Contoh: QRIS", secret: false, env: "XENDIT_ALLOWED_CHANNELS", placeholder: "QRIS" },
  { id: "xendit.payoutEnabled", provider: "xendit", label: "Withdraw lewat Xendit", hint: "true = kirim Withdraw lewat Xendit (uji di mode test dulu). Kosong/false = mati", secret: false, env: "XENDIT_PAYOUT_ENABLED", placeholder: "false" },
  { id: "midtrans.serverKey", provider: "midtrans", label: "Server key", hint: "Midtrans → Settings → Access Keys", secret: true, env: "MIDTRANS_SERVER_KEY" },
  { id: "midtrans.isProduction", provider: "midtrans", label: "Mode produksi", hint: "true = live, kosong/false = sandbox", secret: false, env: "MIDTRANS_IS_PRODUCTION", placeholder: "false" },
  { id: "midtrans.enabledPayments", provider: "midtrans", label: "Metode bayar (opsional)", hint: "Contoh: gopay atau other_qris,gopay", secret: false, env: "MIDTRANS_ENABLED_PAYMENTS", placeholder: "gopay" },
  { id: "iris.creatorKey", provider: "iris", label: "Creator key", hint: "Kunci Iris (terpisah dari Server Key Snap)", secret: true, env: "IRIS_CREATOR_KEY" },
  { id: "iris.approverKey", provider: "iris", label: "Approver key (opsional)", hint: "Kosong = setujui payout manual di dashboard Iris", secret: true, env: "IRIS_APPROVER_KEY" },
  { id: "iris.webhookToken", provider: "iris", label: "Token webhook (opsional)", hint: "String acak panjang; pasang di Notification URL Iris (?token=)", secret: true, env: "IRIS_WEBHOOK_TOKEN" },
  { id: "iris.isProduction", provider: "iris", label: "Mode produksi", hint: "true = live, kosong/false = sandbox", secret: false, env: "IRIS_IS_PRODUCTION", placeholder: "false" },
];

const BY_ID = new Map(CRED_FIELDS.map((f) => [f.id, f]));
const PREFIX = "cred.";
export const MAX_LEN = 500;

// ---------- enkripsi ----------
function encKey(): Buffer {
  const secret = process.env.CREDENTIALS_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Atur CREDENTIALS_ENCRYPTION_KEY (atau NEXTAUTH_SECRET) di server sebelum menyimpan kunci.");
  return crypto.createHash("sha256").update("spc-credentials-v1:" + secret).digest();
}

export function encryptValue(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", encKey(), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `enc:v1:${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${ct.toString("base64")}`;
}

/** null bila format salah atau kunci enkripsi berubah (jangan crash: perlakukan sebagai tidak ada). */
export function decryptValue(stored: string): string | null {
  const p = stored.split(":");
  if (p.length !== 5 || p[0] !== "enc" || p[1] !== "v1") return null;
  try {
    const d = crypto.createDecipheriv("aes-256-gcm", encKey(), Buffer.from(p[2], "base64"));
    d.setAuthTag(Buffer.from(p[3], "base64"));
    return Buffer.concat([d.update(Buffer.from(p[4], "base64")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// ---------- baca ----------
export type CredSource = "panel" | "env" | "none";
type Loaded = { values: Map<string, string>; sources: Map<string, CredSource>; broken: Set<string> };

let cache: { at: number; data: Loaded } | null = null;
const TTL_MS = 15_000;

async function load(): Promise<Loaded> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;
  const rows = await db.setting.findMany({ where: { key: { startsWith: PREFIX } } });
  const stored = new Map(rows.map((r) => [r.key.slice(PREFIX.length), r.value]));
  const values = new Map<string, string>();
  const sources = new Map<string, CredSource>();
  const broken = new Set<string>();
  for (const f of CRED_FIELDS) {
    const raw = stored.get(f.id);
    let v: string | null = null;
    if (raw) {
      v = f.secret ? decryptValue(raw) : raw;
      if (v === null) broken.add(f.id); // tidak bisa didekripsi: jatuh ke env, tampilkan peringatan di panel
    }
    if (v) {
      values.set(f.id, v);
      sources.set(f.id, "panel");
    } else if (process.env[f.env]) {
      values.set(f.id, process.env[f.env]!);
      sources.set(f.id, "env");
    } else {
      sources.set(f.id, "none");
    }
  }
  const data = { values, sources, broken };
  cache = { at: Date.now(), data };
  return data;
}

export type Creds = { get: (id: string) => string; has: (id: string) => boolean };

/** Nilai efektif (panel, lalu env). Di-cache 15 detik per instance server. */
export async function getCreds(): Promise<Creds> {
  const { values } = await load();
  return { get: (id) => values.get(id) ?? "", has: (id) => !!values.get(id) };
}

/** Status untuk halaman admin: tanpa nilai rahasia (hanya jejak 4 karakter terakhir). */
export async function credStatus() {
  cache = null; // halaman admin selalu baca terbaru
  const { values, sources, broken } = await load();
  return CRED_FIELDS.map((f) => {
    const v = values.get(f.id) ?? "";
    return {
      field: f,
      source: sources.get(f.id) ?? ("none" as CredSource),
      broken: broken.has(f.id),
      // rahasia: jangan tampilkan nilainya; non-rahasia boleh ditampilkan utuh
      value: f.secret ? "" : v,
      hint: f.secret && v ? (v.length >= 16 ? `••••${v.slice(-4)}` : `•••• (${v.length} karakter)`) : "",
    };
  });
}

// ---------- tulis ----------
export function validateCredValue(id: string, value: string): string | null {
  if (!BY_ID.has(id)) return "Field tidak dikenal.";
  if (!value) return "Nilai kosong.";
  if (value.length > MAX_LEN) return `Terlalu panjang (maks ${MAX_LEN} karakter).`;
  if (/\s/.test(value)) return "Tidak boleh mengandung spasi atau baris baru.";
  if (/(isProduction|payoutEnabled)$/.test(id) && !["true", "false"].includes(value)) return "Isi true atau false.";
  return null;
}

export async function setCred(id: string, value: string) {
  const f = BY_ID.get(id);
  if (!f) throw new Error("Field tidak dikenal.");
  const err = validateCredValue(id, value);
  if (err) throw new Error(`${f.label}: ${err}`);
  const stored = f.secret ? encryptValue(value) : value;
  await db.setting.upsert({ where: { key: PREFIX + id }, update: { value: stored }, create: { key: PREFIX + id, value: stored } });
  cache = null;
}

export async function clearCred(id: string) {
  if (!BY_ID.has(id)) throw new Error("Field tidak dikenal.");
  await db.setting.deleteMany({ where: { key: PREFIX + id } });
  cache = null;
}
