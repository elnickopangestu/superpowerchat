"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/form";
import { formatTanggal } from "@/lib/utils";

// Settings PRO (PRD 5.12): langganan Rp 50.000/bulan via Mock DOKU Recurring.
export function ProActions({
  isPro,
  proUntil,
  color,
  hasBanner,
}: {
  isPro: boolean;
  proUntil: string | null;
  color: string;
  hasBanner: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [newColor, setNewColor] = useState(color);
  const [banner, setBanner] = useState<string>("");

  async function call(action: string, extra?: object) {
    setError(null);
    setSuccess(null);
    setLoading(action);
    try {
      const res = await fetch("/api/settings/pro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Gagal memproses.");
      else {
        if (action === "subscribe") setSuccess(`PRO aktif sampai ${formatTanggal(data.proUntil)} 🎉`);
        if (action === "cancel") setSuccess("PRO dihentikan.");
        if (action === "customize") setSuccess("Kustomisasi Support Page tersimpan.");
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-5">
      {isPro ? (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5">
          <div className="text-lg font-extrabold text-amber-800">★ PRO aktif sampai {proUntil ? formatTanggal(proUntil) : "-"}</div>
          <p className="mt-1 text-sm text-slate-600">Nikmati semua fitur PRO: prioritas pencarian, analytics, auto-reply, withdraw gratis, custom Support Page, dan stiker PRO.</p>
          <Button variant="outline" className="mt-3" onClick={() => call("cancel")} disabled={loading !== null}>
            {loading === "cancel" ? "Memproses..." : "Berhenti PRO"}
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-primary-dark p-6 text-white shadow-md">
          <div className="text-xl font-extrabold">Jadi Creator PRO</div>
          <p className="mt-1 text-sm text-white/80">Tampil paling atas, withdraw gratis. Cuma Rp 50.000 / bulan.</p>
          <ul className="mt-4 grid gap-1.5 text-sm sm:grid-cols-2">
            <li>✨ Prioritas Pencarian</li>
            <li>📊 Analytics</li>
            <li>🤖 Auto-Reply</li>
            <li>💸 Withdraw Gratis</li>
            <li>🎨 Custom Support Page</li>
            <li>⭐ Stiker PRO</li>
          </ul>
          <Button variant="gold" size="lg" className="mt-5 w-full sm:w-auto" onClick={() => call("subscribe")} disabled={loading !== null}>
            {loading === "subscribe" ? "Memproses..." : "Langganan PRO Rp 50.000 / Bulan"}
          </Button>
        </div>
      )}

      {/* Kustomisasi Support Page — khusus PRO */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="text-base font-bold">Kustomisasi Support Page (khusus PRO)</div>
        {isPro ? (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="sp-color">Warna Template</Label>
              <input
                id="sp-color"
                type="color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                className="h-11 w-full cursor-pointer rounded-xl border border-slate-300 p-1"
              />
            </div>
            <div>
              <Label htmlFor="sp-banner">Upload Banner</Label>
              <input
                id="sp-banner"
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (f.size > 400_000) {
                    setError("Ukuran banner maksimal 400KB (MVP).");
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => setBanner(reader.result as string);
                  reader.readAsDataURL(f);
                }}
                className="h-11 w-full rounded-xl border border-slate-300 p-2 text-sm"
              />
              <p className="mt-1 text-xs text-slate-400">{hasBanner || banner ? "Banner baru akan menggantikan yang lama." : "Opsional — tanpa banner pakai template warna."}</p>
            </div>
            <div className="sm:col-span-2">
              <Button onClick={() => call("customize", { color: newColor, banner })} disabled={loading !== null}>
                {loading === "customize" ? "Menyimpan..." : "Simpan Kustomisasi"}
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-500">Langganan PRO untuk membuka kustomisasi warna & banner Support Page.</p>
        )}
      </div>

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{error}</div>}
      {success && <div className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">{success}</div>}
    </div>
  );
}
