// Biaya Withdraw yang dibayar Creator = biaya yang ditagih payment gateway ke platform untuk satu payout (termasuk PPN),
// supaya platform tidak menanggung rugi per pencairan. Modul murni (tanpa database) agar dipakai server DAN form di browser,
// sehingga angka yang dilihat Creator sebelum konfirmasi sama persis dengan yang dipotong server.
//
// Xendit (harga publik xendit.co/en-id/pricing, payout Bank/E-Wallet Indonesia, belum termasuk pajak):
//   1% dari nominal (minimal Rp2.500) + biaya proses tetap Rp4.000, lalu PPN.
// Iris (Midtrans): tarif tidak dipublikasikan; admin mengisi biaya tetap sesuai kontrak/dashboard Iris.
// Semua angka bisa diubah admin di /admin/uang.

export type PayoutProviderId = "XENDIT" | "IRIS" | "MOCK";

export type WithdrawFeeConfig = {
  provider: PayoutProviderId;
  isPro: boolean;
  /** Biaya tetap untuk Iris dan mode mock (Rp, sebelum PPN). */
  flat: number;
  /** Xendit: persen dalam basis poin (100 = 1%). */
  pctBps: number;
  /** Xendit: batas bawah bagian persen (Rp). */
  min: number;
  /** Xendit: biaya proses tetap (Rp). */
  fixed: number;
  /** PPN atas biaya gateway (%). */
  vatPercent: number;
};

/** Biaya Withdraw untuk nominal ini, dibulatkan ke atas ke Rp100 terdekat. PRO = gratis. */
export function computeWithdrawFee(amount: number, c: WithdrawFeeConfig): number {
  if (c.isPro) return 0;
  const a = Number.isFinite(amount) && amount > 0 ? amount : 0;
  // Bagian persen dihitung dari nominal kotor (sedikit di atas nominal yang benar-benar dikirim), jadi tidak pernah kurang.
  const base = c.provider === "XENDIT" ? Math.max(c.min, Math.ceil((a * c.pctBps) / 10000)) + c.fixed : c.flat;
  const withVat = (base * (100 + c.vatPercent)) / 100;
  return Math.ceil(withVat / 100) * 100;
}
