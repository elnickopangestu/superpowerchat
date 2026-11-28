"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/form";
import { formatRupiah } from "@/lib/utils";

// Form Kirim Support (PRD 5.4 / 5.5).
// - type PERSONAL_CHAT: harga = chatPrice creator.
// - type SUPPORT_PAGE: nominal bebas (min 1.000) + tombol cepat.
// Kalau Kredit tidak cukup, tombol jadi [Beli Kredit Dulu] → /wallet.
export function SupportForm({
  receiverUsername,
  type,
  price,
  myBalance,
  isLoggedIn,
  isSelf,
}: {
  receiverUsername: string;
  type: "PERSONAL_CHAT" | "SUPPORT_PAGE";
  price: number;
  myBalance: number | null;
  isLoggedIn: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [amount, setAmount] = useState(type === "SUPPORT_PAGE" ? 10000 : price);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const sisa = 500 - message.length;
  const insufficient = myBalance !== null && myBalance < amount;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (message.trim().length === 0) {
      setError("Pesan tidak boleh kosong.");
      return;
    }
    if (message.length > 500) {
      setError("Pesan maksimal 500 karakter.");
      return;
    }
    if (type === "SUPPORT_PAGE" && (!Number.isInteger(amount) || amount < 1000)) {
      setError("Minimal Support Rp 1.000.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverUsername,
          amount,
          message: message.trim(),
          type,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal kirim Support.");
      } else {
        setSuccess(true);
        setMessage("");
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }

  if (isSelf) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
        Ini akun kamu sendiri. Atur harga chat kamu di{" "}
        <a href="/settings/price" className="font-semibold text-primary hover:underline">
          Settings Harga
        </a>
        .
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm text-slate-600">Masuk dulu untuk mengirim Support ke @{receiverUsername}.</p>
        <a href="/login" className={buttonClasses("default", "md") + " mt-3 w-full"}>
          Masuk untuk Kirim Support
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      {type === "SUPPORT_PAGE" && (
        <div className="mb-3">
          <div className="flex flex-wrap gap-2">
            {[5000, 10000, 25000, 50000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setAmount(v)}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                  amount === v
                    ? "border-primary bg-primary text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Rp {v.toLocaleString("id-ID")}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <Label htmlFor={`amount-${receiverUsername}`}>Nominal bebas (minimal Rp 1.000)</Label>
            <input
              id={`amount-${receiverUsername}`}
              type="number"
              min={1000}
              step={500}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-slate-300 px-3 text-base font-bold focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
        </div>
      )}

      <div>
        <Textarea
          placeholder={`Tulis pesan Support untuk @${receiverUsername}...`}
          value={message}
          maxLength={500}
          onChange={(e) => setMessage(e.target.value)}
          className="min-h-[110px]"
        />
        <div className="mt-1 text-right text-xs text-slate-400">{sisa} karakter tersisa</div>
      </div>

      <div className="mt-2 rounded-xl bg-primary-soft p-3 text-sm">
        <div className="font-bold text-slate-900">Kamu akan bayar {formatRupiah(amount)}</div>
        <div className="mt-0.5 text-xs text-slate-500">
          Dibalas dalam 24 jam atau uang kembali 100%
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{error}</div>
      )}
      {success && (
        <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
          Support terkirim! Menunggu balasan Creator dalam 24 jam. Cek status di{" "}
          <a href="/dashboard?tab=terkirim" className="underline">
            Support Terkirim
          </a>
          .
        </div>
      )}

      {insufficient ? (
        <a href="/wallet#beli" className={buttonClasses("gold", "lg") + " mt-3 w-full"}>
          Beli Kredit Dulu
        </a>
      ) : (
        <Button type="submit" size="lg" className="mt-3 w-full" disabled={loading}>
          {loading ? "Mengirim..." : `Kirim Support ${formatRupiah(amount)}`}
        </Button>
      )}
    </form>
  );
}
