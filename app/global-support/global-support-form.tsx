"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/form";
import { formatRupiah, KATEGORI_LABEL } from "@/lib/utils";

// Global Support (PRD 5.6): total budget → per creator → jumlah creator auto.
export function GlobalSupportForm({ myBalance }: { myBalance: number }) {
  const router = useRouter();
  const [totalBudget, setTotalBudget] = useState<number>(100000);
  const [perCreator, setPerCreator] = useState<number>(1000);
  const [target, setTarget] = useState("ALL");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<{ sent: number; charge: number } | null>(null);

  const count = Math.floor((Number.isInteger(totalBudget) && perCreator > 0 ? totalBudget : 0) / (perCreator || 1));
  const charge = count * (Number.isInteger(perCreator) ? perCreator : 0);
  const sisa = 500 - message.length;
  const insufficient = charge > 0 && myBalance < charge;

  const TARGETS = ["ALL", "GAMING", "MASAK", "EDUKASI", "MUSIK", "BISNIS", "PRO_ONLY", "RANDOM"];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setReport(null);
    if (!Number.isInteger(totalBudget) || totalBudget < 10000) {
      setError("Total Budget minimal Rp10.000.");
      return;
    }
    if (!Number.isInteger(perCreator) || perCreator < 1000) {
      setError("Per Creator minimal Rp1.000.");
      return;
    }
    if (charge < 10000) {
      setError("Total Budget minimal Rp10.000 setelah dibagi per creator.");
      return;
    }
    if (message.trim().length === 0) {
      setError("Pesan tidak boleh kosong.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/global-support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ totalBudget, perCreatorAmount: perCreator, targetCategory: target, message: message.trim() }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Gagal kirim Global Support.");
      else {
        setReport({ sent: data.sent, charge: data.charge });
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="card p-5 shadow-sm">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="gs-total">Total Budget</Label>
          <input
            id="gs-total"
            type="number"
            min={10000}
            step={1000}
            value={totalBudget}
            onChange={(e) => setTotalBudget(Number(e.target.value))}
            className="h-11 w-full rounded-md border border-border-strong px-3 font-bold focus:border-accent focus:outline-none focus:shadow-focus"
          />
        </div>
        <div>
          <Label htmlFor="gs-per">Per Creator (minimal 1000)</Label>
          <input
            id="gs-per"
            type="number"
            min={1000}
            step={500}
            value={perCreator}
            onChange={(e) => setPerCreator(Number(e.target.value))}
            className="h-11 w-full rounded-md border border-border-strong px-3 font-bold focus:border-accent focus:outline-none focus:shadow-focus"
          />
        </div>
        <div>
          <Label htmlFor="gs-count">Jumlah Creator (auto hitung = Total ÷ Per Creator)</Label>
          <div className="flex h-11 items-center rounded-md border border-dashed border-border-strong bg-surface-sunken px-3 text-lg font-extrabold text-primary-ink">
            {count.toLocaleString("id-ID")} Creator
          </div>
        </div>
        <div>
          <Label htmlFor="gs-target">Target</Label>
          <Select id="gs-target" value={target} onChange={(e) => setTarget(e.target.value)}>
            {TARGETS.map((t) => (
              <option key={t} value={t}>
                {KATEGORI_LABEL[t]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="mt-4">
        <Label htmlFor="gs-message">Pesan (1 pesan untuk semua)</Label>
        <Textarea
          id="gs-message"
          value={message}
          maxLength={500}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Contoh: Halo creator! Teruskan kontennya, ini Support kecil dari aku..."
        />
        <div className="mt-1 text-right text-xs text-ink-muted">{sisa} karakter tersisa</div>
      </div>

      <div className="mt-3 rounded-md bg-primary-soft p-4 text-sm">
        <div className="font-bold text-ink">
          Preview: Kamu akan kirim ke {count.toLocaleString("id-ID")} Creator, {formatRupiah(perCreator)} / Creator
        </div>
        <div className="mt-1 text-ink-muted">
          Total terkunci {formatRupiah(charge)} · dibalas dalam 24 jam, kalau tidak dibalas otomatis kembali ke Kredit kamu.
        </div>
      </div>

      {error && <div className="mt-3 rounded-md bg-danger-soft p-3 text-sm font-medium text-danger">{error}</div>}
      {report && (
        <div className="mt-3 rounded-md bg-success-soft p-3 text-sm font-medium text-success">
          Terkirim ke {report.sent} Creator ({formatRupiah(report.charge)} terkunci). Laporan lengkap ada di daftar
          Global Support kamu di bawah — Creator yang tidak dibalas dalam 24 jam otomatis refund ke Kredit kamu.
        </div>
      )}

      {insufficient ? (
        <a href="/wallet#beli" className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-accent font-bold text-on-accent hover:bg-accent-hover">
          Beli Kredit Dulu
        </a>
      ) : (
        <Button type="submit" size="lg" className="mt-4 w-full" disabled={loading}>
          {loading ? "Mengirim..." : `Kirim Global Support ${formatRupiah(charge)}`}
        </Button>
      )}
    </form>
  );
}
