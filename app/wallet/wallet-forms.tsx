"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/form";
import { formatRupiah } from "@/lib/utils";
import { computeWithdrawFee, type WithdrawFeeConfig } from "@/lib/withdraw-fee";

// Nominal sebagai teks supaya kolom bisa dikosongkan (Number("") = 0 membuat "0" tidak bisa dihapus).
function useAmount(initial: number) {
  const [text, setText] = useState(String(initial));
  const amount = text === "" ? 0 : Number(text);
  return {
    amount,
    text,
    setAmount: (n: number) => setText(String(n)),
    onText: (v: string) => setText(v.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 12)),
  };
}

// Form Beli Kredit (PRD 5.9): minimal Rp10.000, metode QRIS/VA/E-Wallet/Minimarket/Kartu (Mock).
export function TopUpForm({ live = false, min = 50000 }: { live?: boolean; min?: number }) {
  const router = useRouter();
  const { amount, text, setAmount, onText } = useAmount(100000);
  const [method, setMethod] = useState("QRIS");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
  const QUICK = [50000, 100000, 500000].filter((v) => v >= min);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!Number.isInteger(amount) || amount < min) {
      setError(`Top Up minimal ${rp(min)}.`);
      return;
    }
    setLoading(true);
    // Mode mock (tanpa kunci gateway): sedikit jeda supaya terasa seperti pembayaran.
    if (!live) await new Promise((r) => setTimeout(r, 1200));
    try {
      const res = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Gagal Top Up.");
      else if (data.redirectUrl) {
        setSuccess("Mengalihkan ke halaman pembayaran…");
        window.location.assign(data.redirectUrl); // halaman bayar gateway: pilih QRIS atau metode lain di sana
        return;
      } else {
        setSuccess(`Pembayaran ${method} berhasil! +${formatRupiah(amount)} masuk ke Kredit kamu. (Transaksi: ${data.transactionId})`);
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} id="beli" className="card p-5 shadow-sm">
      <h2 className="text-base font-bold md:text-lg">Top Up</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {QUICK.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setAmount(v)}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
              amount === v ? "border-primary bg-primary text-on-primary" : "border-border-strong bg-surface text-ink hover:bg-surface-sunken"
            }`}
          >
            Rp{v.toLocaleString("id-ID")}
          </button>
        ))}
      </div>
      <div className="mt-3 max-w-xs">
        <Label htmlFor="topup-amount">Nominal (minimal {rp(min)})</Label>
        <input
          id="topup-amount"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(e) => onText(e.target.value)}
          className="h-11 w-full rounded-md border border-border-strong px-3 font-bold focus:border-accent focus:outline-none focus:shadow-focus"
        />
      </div>
      {live ? (
        <p className="mt-3 text-xs text-ink-muted">Kamu akan memilih metode (QRIS, Virtual Account, atau e-wallet) di halaman pembayaran Midtrans.</p>
      ) : (
        <div className="mt-3 max-w-xs">
          <Label htmlFor="topup-method">Metode Pembayaran</Label>
          <Select id="topup-method" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="QRIS">QRIS</option>
            <option value="Virtual Account">Virtual Account (VA)</option>
            <option value="E-Wallet">E-Wallet</option>
            <option value="Minimarket">Minimarket</option>
            <option value="Kartu">Kartu Kredit/Debit</option>
          </Select>
          <p className="mt-1 text-xs text-ink-muted">Mode uji: semua metode memakai pembayaran tiruan, langsung berhasil.</p>
        </div>
      )}
      {error && <div className="mt-3 rounded-md bg-danger-soft p-3 text-sm font-medium text-danger">{error}</div>}
      {success && <div className="mt-3 rounded-md bg-success-soft p-3 text-sm font-medium text-success">{success}</div>}
      <Button type="submit" size="lg" className="mt-4 w-full sm:w-auto" disabled={loading}>
        {loading ? (live ? "Menyiapkan pembayaran…" : "Memproses pembayaran...") : `Top Up ${formatRupiah(amount)}`}
      </Button>
    </form>
  );
}

// Form Withdraw: potong saldo, kirim ke rekening terdaftar di KYC (minimum dan biaya dari pengaturan admin).
export function WithdrawForm({
  tersedia, isVerified, isPro, minWithdraw = 100000, feeConfig, bank, live = false,
}: {
  tersedia: number; isVerified: boolean; isPro: boolean; minWithdraw?: number; feeConfig: WithdrawFeeConfig;
  bank?: { name: string; masked: string; holder: string } | null; live?: boolean;
}) {
  const router = useRouter();
  const { amount, text, setAmount, onText } = useAmount(Math.max(minWithdraw, 100000));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const nominal = Number.isInteger(amount) ? amount : 0;
  // Rumus sama dengan server (lib/withdraw-fee.ts): yang terlihat di sini = yang dipotong.
  const fee = computeWithdrawFee(nominal, feeConfig);
  const received = Math.max(0, nominal - fee);

  if (!isVerified) {
    return (
      <div id="cairkan" className="card p-5 shadow-sm">
        <h2 className="text-base font-bold md:text-lg">Withdraw</h2>
        <div className="mt-3 rounded-md bg-warning-soft p-4 text-sm font-medium text-warning">
          Verifikasi KTP dulu untuk Withdraw.{" "}
          <a href="/settings/kyc" className="underline">
            Verifikasi sekarang →
          </a>
        </div>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!Number.isInteger(amount) || amount < minWithdraw) {
      setError(`Minimal Withdraw ${formatRupiah(minWithdraw)}.`);
      return;
    }
    if (amount > tersedia) {
      setError("Kredit tersedia tidak cukup.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Gagal Withdraw.");
      else {
        if (data.status === "COMPLETED") setSuccess(`Berhasil! ${formatRupiah(data.received)} dikirim ke rekening kamu.`);
        else if (data.status === "PROCESSING") setSuccess(`Withdraw diproses. ${formatRupiah(data.received)} akan masuk ke rekening kamu, biasanya dalam 1 hari kerja.`);
        else setSuccess("Permintaan diterima, tetapi status pengiriman belum pasti. Saldo sudah dipotong dan admin akan memeriksanya. Jangan kirim ulang.");
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} id="cairkan" className="card p-5 shadow-sm">
      <h2 className="text-base font-bold md:text-lg">Withdraw</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Minimal {formatRupiah(minWithdraw)} · biaya {isPro ? "gratis (PRO)" : "pencairan bank ditanggung kamu"}
        {bank ? "" : " · masuk ke rekening terdaftar di KYC."}
      </p>
      {bank && (
        <p className="mt-2 rounded-md bg-surface-sunken px-3 py-2 text-sm text-ink">
          Ke <b>{bank.name}</b> {bank.masked} a.n. {bank.holder}
        </p>
      )}
      <div className="mt-3 max-w-xs">
        <Label htmlFor="withdraw-amount">Nominal</Label>
        <input
          id="withdraw-amount"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(e) => onText(e.target.value)}
          className="h-11 w-full rounded-md border border-border-strong px-3 font-bold focus:border-accent focus:outline-none focus:shadow-focus"
        />
      </div>
      <dl className="mt-3 space-y-1.5 rounded-md bg-primary-soft p-3 text-[15px]" aria-live="polite">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-ink-muted">Nominal</dt>
          <dd className="shrink-0 tabular-nums">{formatRupiah(nominal)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="min-w-0 text-ink-muted">Biaya pencairan{isPro ? " (PRO)" : ""}</dt>
          <dd className="shrink-0 tabular-nums">{fee > 0 ? `−${formatRupiah(fee)}` : "Gratis"}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t border-border pt-1.5">
          <dt className="font-semibold text-ink">Kamu terima</dt>
          <dd className="shrink-0 font-bold tabular-nums">{formatRupiah(received)}</dd>
        </div>
        {!isPro && <p className="pt-1 text-xs text-ink-muted">Biaya bank dan payment gateway (termasuk PPN), dipotong dari nominal.</p>}
      </dl>
      {error && <div className="mt-3 rounded-md bg-danger-soft p-3 text-sm font-medium text-danger">{error}</div>}
      {success && <div className="mt-3 rounded-md bg-success-soft p-3 text-sm font-medium text-success">{success}</div>}
      <Button type="submit" size="lg" className="mt-4 w-full sm:w-auto" disabled={loading}>
        {loading ? (live ? "Mengirim ke bank…" : "Memproses payout...") : `Withdraw · terima ${formatRupiah(received)}`}
      </Button>
    </form>
  );
}
