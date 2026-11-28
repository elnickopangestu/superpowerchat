"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/form";
import { formatRupiah } from "@/lib/utils";

// Form Beli Kredit (PRD 5.9): minimal Rp 10.000, metode QRIS/VA/E-Wallet/Minimarket/Kartu (Mock).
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
      setError("Beli Kredit minimal Rp 10.000.");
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
    <form onSubmit={submit} id="beli" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">Beli Kredit</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {QUICK.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setAmount(v)}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
              amount === v ? "border-primary bg-primary text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Rp {v.toLocaleString("id-ID")}
          </button>
        ))}
      </div>
      <div className="mt-3 max-w-xs">
        <Label htmlFor="topup-amount">Nominal (minimal Rp 10.000)</Label>
        <input
          id="topup-amount"
          type="number"
          min={10000}
          step={5000}
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="h-11 w-full rounded-xl border border-slate-300 px-3 font-bold focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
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
        <p className="mt-1 text-xs text-slate-400">MVP: semua metode pakai Mock DOKU, langsung sukses.</p>
      </div>
      {error && <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{error}</div>}
      {success && <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">{success}</div>}
      <Button type="submit" size="lg" className="mt-4 w-full sm:w-auto" disabled={loading}>
        {loading ? "Memproses pembayaran..." : `Beli Kredit ${formatRupiah(amount)}`}
      </Button>
    </form>
  );
}

// Form Cairkan Kredit: minimal Rp 100.000, biaya Rp 1.500, wajib KYC VERIFIED.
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
      <div id="cairkan" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold">Cairkan Kredit</h2>
        <div className="mt-3 rounded-xl bg-amber-50 p-4 text-sm font-medium text-amber-800">
          🔒 Verifikasi KTP dulu untuk Cairkan Kredit.{" "}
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
      setError("Minimal Cairkan Kredit Rp 100.000.");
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
    <form onSubmit={submit} id="cairkan" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">Cairkan Kredit</h2>
      <p className="mt-1 text-sm text-slate-500">
        Minimal Rp 100.000 · biaya {isPro ? "gratis (PRO)" : "Rp 1.500"} · masuk ke rekening terdaftar di KYC.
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
          className="h-11 w-full rounded-xl border border-slate-300 px-3 font-bold focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>
      <div className="mt-3 rounded-xl bg-primary-soft p-3 text-sm">
        Kamu terima <b>{formatRupiah(received)}</b> {fee > 0 && <span className="text-slate-500">(biaya {formatRupiah(fee)})</span>}
      </div>
      {error && <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{error}</div>}
      {success && <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">{success}</div>}
      <Button type="submit" size="lg" className="mt-4 w-full sm:w-auto" disabled={loading}>
        {loading ? "Memproses payout..." : `Cairkan ${formatRupiah(amount)}`}
      </Button>
    </form>
  );
}
