"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/form";
import { formatRupiah } from "@/lib/utils";

// Form Beli Kredit (PRD 5.9): minimal Rp10.000, metode QRIS/VA/E-Wallet/Minimarket/Kartu (Mock).
export function TopUpForm() {
  const router = useRouter();
  const [amount, setAmount] = useState<number>(100000);
  const [method, setMethod] = useState("QRIS");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const QUICK = [50000, 100000, 500000];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!Number.isInteger(amount) || amount < 10000) {
      setError("Beli Kredit minimal Rp10.000.");
      return;
    }
    setLoading(true);
    // MVP: semua metode pakai Mock DOKU, langsung sukses.
    await new Promise((r) => setTimeout(r, 1200));
    try {
      const res = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Gagal beli Kredit.");
      else {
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
      <h2 className="text-base font-bold md:text-lg">Beli Kredit</h2>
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
        <Label htmlFor="topup-amount">Nominal (minimal Rp10.000)</Label>
        <input
          id="topup-amount"
          type="number"
          min={10000}
          step={5000}
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="h-11 w-full rounded-md border border-border-strong px-3 font-bold focus:border-accent focus:outline-none focus:shadow-focus"
        />
      </div>
      <div className="mt-3 max-w-xs">
        <Label htmlFor="topup-method">Metode Pembayaran</Label>
        <Select id="topup-method" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="QRIS">QRIS</option>
          <option value="Virtual Account">Virtual Account (VA)</option>
          <option value="E-Wallet">E-Wallet</option>
          <option value="Minimarket">Minimarket</option>
          <option value="Kartu">Kartu Kredit/Debit</option>
        </Select>
        <p className="mt-1 text-xs text-ink-muted">MVP: semua metode pakai Mock DOKU, langsung sukses.</p>
      </div>
      {error && <div className="mt-3 rounded-md bg-danger-soft p-3 text-sm font-medium text-danger">{error}</div>}
      {success && <div className="mt-3 rounded-md bg-success-soft p-3 text-sm font-medium text-success">{success}</div>}
      <Button type="submit" size="lg" className="mt-4 w-full sm:w-auto" disabled={loading}>
        {loading ? "Memproses pembayaran..." : `Beli Kredit ${formatRupiah(amount)}`}
      </Button>
    </form>
  );
}

// Form Cairkan Kredit: minimal Rp100.000, biaya Rp1.500, wajib KYC VERIFIED.
export function WithdrawForm({ tersedia, isVerified, isPro }: { tersedia: number; isVerified: boolean; isPro: boolean }) {
  const router = useRouter();
  const [amount, setAmount] = useState<number>(100000);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fee = isPro ? 0 : 1500;
  const received = Math.max(0, (Number.isInteger(amount) ? amount : 0) - fee);

  if (!isVerified) {
    return (
      <div id="cairkan" className="card p-5 shadow-sm">
        <h2 className="text-base font-bold md:text-lg">Cairkan Kredit</h2>
        <div className="mt-3 rounded-md bg-warning-soft p-4 text-sm font-medium text-warning">
          Verifikasi KTP dulu untuk Cairkan Kredit.{" "}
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
    if (!Number.isInteger(amount) || amount < 100000) {
      setError("Minimal Cairkan Kredit Rp100.000.");
      return;
    }
    setLoading(true);
    await new Promise((r) => setTimeout(r, 1200));
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Gagal cairkan Kredit.");
      else {
        setSuccess(`Berhasil! Rp ${data.received.toLocaleString("id-ID")} dikirim ke rekening kamu. (Payout: ${data.payoutId})`);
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
      <h2 className="text-base font-bold md:text-lg">Cairkan Kredit</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Minimal Rp100.000 · biaya {isPro ? "gratis (PRO)" : "Rp1.500"} · masuk ke rekening terdaftar di KYC.
      </p>
      <div className="mt-3 max-w-xs">
        <Label htmlFor="withdraw-amount">Nominal</Label>
        <input
          id="withdraw-amount"
          type="number"
          min={100000}
          step={5000}
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="h-11 w-full rounded-md border border-border-strong px-3 font-bold focus:border-accent focus:outline-none focus:shadow-focus"
        />
      </div>
      <div className="mt-3 rounded-md bg-primary-soft p-3 text-sm">
        Kamu terima <b>{formatRupiah(received)}</b> {fee > 0 && <span className="text-ink-muted">(biaya {formatRupiah(fee)})</span>}
      </div>
      {error && <div className="mt-3 rounded-md bg-danger-soft p-3 text-sm font-medium text-danger">{error}</div>}
      {success && <div className="mt-3 rounded-md bg-success-soft p-3 text-sm font-medium text-success">{success}</div>}
      <Button type="submit" size="lg" className="mt-4 w-full sm:w-auto" disabled={loading}>
        {loading ? "Memproses payout..." : `Cairkan ${formatRupiah(amount)}`}
      </Button>
    </form>
  );
}
