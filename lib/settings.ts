// Pengaturan platform yang bisa diubah admin lewat /admin/uang.
// Nilai default = aturan PRD V1.3. Tabel Setting hanya menyimpan nilai yang diubah.

import { db } from "@/lib/prisma";
import type { PayoutProviderId, WithdrawFeeConfig } from "@/lib/withdraw-fee";

export const SETTING_DEFAULTS = {
  feePercent: 20, // fee platform (%), sisanya untuk Creator
  withdrawFee: 6500, // biaya Withdraw tetap untuk Iris/mock (non-PRO), sebelum PPN; isi sesuai tarif Iris
  xenditPayoutBps: 100, // Xendit: 1% dari nominal (basis poin)
  xenditPayoutMin: 2500, // Xendit: minimal bagian persen
  xenditPayoutFixed: 4000, // Xendit: biaya proses tetap
  payoutVatPercent: 11, // PPN atas biaya gateway
  minWithdraw: 100000,
  minTopup: 50000, // sengaja besar: biaya VA Rp4.000 = 40% dari Rp10.000
  minSupport: 1000,
  highAmountThreshold: 500000, // di atas ini receiver wajib Verified
  expiryHours: 24, // batas balas sebelum refund otomatis
} as const;

export type Settings = { -readonly [K in keyof typeof SETTING_DEFAULTS]: number };
export type SettingKey = keyof Settings;

export const SETTING_META: Record<
  SettingKey,
  { label: string; hint: string; min: number; max: number; unit: "Rp" | "%" | "jam" | "bps" }
> = {
  feePercent: { label: "Fee platform", hint: "Potongan dari tiap Support yang dibalas", min: 0, max: 50, unit: "%" },
  withdrawFee: { label: "Biaya Withdraw Iris", hint: "Biaya tetap per payout Iris (sebelum PPN), ditanggung Creator. Gratis untuk PRO", min: 0, max: 100000, unit: "Rp" },
  xenditPayoutBps: { label: "Biaya % payout Xendit", hint: "100 = 1% dari nominal Withdraw, ditanggung Creator", min: 0, max: 1000, unit: "bps" },
  xenditPayoutMin: { label: "Minimal biaya % Xendit", hint: "Batas bawah bagian persen Xendit", min: 0, max: 100000, unit: "Rp" },
  xenditPayoutFixed: { label: "Biaya proses Xendit", hint: "Biaya tetap per payout Xendit", min: 0, max: 100000, unit: "Rp" },
  payoutVatPercent: { label: "PPN biaya payout", hint: "Ditambahkan ke biaya gateway sebelum dipotong dari Creator", min: 0, max: 20, unit: "%" },
  minWithdraw: { label: "Minimal Withdraw", hint: "Nominal terkecil untuk withdraw", min: 1000, max: 100000000, unit: "Rp" },
  minTopup: { label: "Minimal Top Up", hint: "Nominal terkecil untuk top up", min: 1000, max: 100000000, unit: "Rp" },
  minSupport: { label: "Minimal Support", hint: "Harga terendah satu Support", min: 100, max: 10000000, unit: "Rp" },
  highAmountThreshold: {
    label: "Batas nominal besar",
    hint: "Di atas ini Creator wajib Verified (KYC)",
    min: 10000,
    max: 1000000000,
    unit: "Rp",
  },
  expiryHours: { label: "Batas waktu balas", hint: "Lewat waktu ini Support direfund 100%", min: 1, max: 168, unit: "jam" },
};

const KEYS = Object.keys(SETTING_DEFAULTS) as SettingKey[];

/** Konfigurasi biaya Withdraw untuk satu Creator dan penyedia payout yang aktif. */
export function withdrawFeeConfig(cfg: Settings, provider: PayoutProviderId, isPro: boolean): WithdrawFeeConfig {
  return {
    provider, isPro, flat: cfg.withdrawFee, pctBps: cfg.xenditPayoutBps, min: cfg.xenditPayoutMin,
    fixed: cfg.xenditPayoutFixed, vatPercent: cfg.payoutVatPercent,
  };
}

type SettingClient = { setting: typeof db.setting };

export async function getSettings(client: SettingClient = db): Promise<Settings> {
  const out: Settings = { ...SETTING_DEFAULTS };
  const rows = await client.setting.findMany();
  for (const r of rows) {
    const k = r.key as SettingKey;
    const n = Number(r.value);
    if (KEYS.includes(k) && Number.isFinite(n)) out[k] = n;
  }
  return out;
}

/** Validasi input form; kembalikan error atau nilai bersih. */
export function parseSettings(input: Record<string, unknown>): { ok: true; values: Settings } | { ok: false; error: string } {
  const values = { ...SETTING_DEFAULTS } as Settings;
  for (const k of KEYS) {
    const n = Number(input[k]);
    const m = SETTING_META[k];
    if (!Number.isInteger(n) || n < m.min || n > m.max) {
      return { ok: false, error: `${m.label} harus bilangan bulat ${m.min}–${m.max}.` };
    }
    values[k] = n;
  }
  return { ok: true, values };
}

export async function saveSettings(values: Settings) {
  await db.$transaction(
    KEYS.map((k) =>
      db.setting.upsert({
        where: { key: k },
        update: { value: String(values[k]) },
        create: { key: k, value: String(values[k]) },
      })
    )
  );
}
