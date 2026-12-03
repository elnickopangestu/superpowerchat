"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/form";
import { formatRupiah } from "@/lib/utils";

const QUICK = [5000, 10000, 25000, 50000, 100000, 250000, 500000];

// Settings Harga (PRD 5.10): "Berapa harga chat kamu?"
export function PriceSetter({
  chatPrice,
  supportPagePrice,
  isVerified,
}: {
  chatPrice: number;
  supportPagePrice: number;
  isVerified: boolean;
}) {
  const router = useRouter();
  const [price, setPrice] = useState<number>(chatPrice);
  const [different, setDifferent] = useState(supportPagePrice !== chatPrice);
  const [pagePrice, setPagePrice] = useState<number>(supportPagePrice);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const harga = price;
  const terima = Math.floor(harga * 0.8);
  const invalid = harga > 500000 && !isVerified;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    if (!Number.isInteger(harga) || harga < 1000) {
      setError("Harga chat minimal Rp1.000.");
      return;
    }
    if (invalid) {
      setError("Verifikasi KTP dulu untuk set harga di atas Rp500.000");
      return;
    }
    if (different && (!Number.isInteger(pagePrice) || pagePrice < 1000)) {
      setError("Harga Support Page minimal Rp1.000.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/settings/price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatPrice: harga, differentSupportPagePrice: different, supportPagePrice: pagePrice }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Gagal simpan harga.");
      else {
        setSuccess(true);
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {QUICK.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setPrice(v)}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
              harga === v ? "border-primary bg-primary text-on-primary" : "border-border-strong bg-surface text-ink hover:bg-surface-sunken"
            }`}
          >
            Rp {v.toLocaleString("id-ID")}
          </button>
        ))}
      </div>

      <div className="max-w-xs">
        <Label htmlFor="chatPrice">Harga chat per balasan</Label>
        <input
          id="chatPrice"
          type="number"
          min={1000}
          step={500}
          value={harga}
          onChange={(e) => setPrice(Number(e.target.value))}
          className="h-12 w-full rounded-md border border-border-strong px-3 text-base font-bold md:text-lg focus:border-accent focus:outline-none focus:shadow-focus"
        />
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-ink">
        <input
          type="checkbox"
          checked={different}
          onChange={(e) => setDifferent(e.target.checked)}
          className="h-4 w-4 accent-[var(--primary)]"
        />
        Saya mau harga berbeda untuk Support Page
      </label>

      {different && (
        <div className="max-w-xs">
          <Label htmlFor="supportPagePrice">Harga Support Page</Label>
          <input
            id="supportPagePrice"
            type="number"
            min={1000}
            step={500}
            value={pagePrice}
            onChange={(e) => setPagePrice(Number(e.target.value))}
            className="h-12 w-full rounded-md border border-border-strong px-3 text-base font-bold md:text-lg focus:border-accent focus:outline-none focus:shadow-focus"
          />
        </div>
      )}

      <div className="rounded-md bg-primary-soft p-4 text-sm">
        <div className="font-semibold text-ink">
          Kalau kamu set {formatRupiah(harga)}, kamu terima{" "}
          <span className="text-primary-ink">{formatRupiah(terima)}</span> per balasan{" "}
          <span className="text-ink-muted">(setelah fee 20%)</span>.
        </div>
        {invalid && (
          <div className="mt-2 font-medium text-danger">
            Verifikasi KTP dulu untuk set harga di atas Rp500.000 —{" "}
            <a href="/settings/kyc" className="underline">
              Verifikasi sekarang
            </a>
          </div>
        )}
      </div>

      {error && <div className="rounded-md bg-danger-soft p-3 text-sm font-medium text-danger">{error}</div>}
      {success && (
        <div className="rounded-md bg-success-soft p-3 text-sm font-medium text-success">
          Harga tersimpan & langsung aktif, tanpa approval admin.
        </div>
      )}

      <Button type="submit" size="lg" disabled={loading}>
        {loading ? "Menyimpan..." : "Simpan Harga"}
      </Button>
    </form>
  );
}
