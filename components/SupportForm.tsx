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
    if (type === "SUPPORT_PAGE" && (!Number.isInteger(amount) || amount < 100)) {
      setError("Minimal Support Rp100.");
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
      <div className="rounded-lg border border-border bg-surface-sunken p-4 text-sm text-ink-muted">
        Ini akun kamu sendiri. Atur harga chat kamu di{" "}
        <a href="/settings/price" className="font-semibold text-primary-ink hover:underline">
          Settings Harga
        </a>
        .
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="rounded-lg border border-border bg-surface-sunken p-4">
        <p className="text-sm text-ink-muted">Masuk dulu untuk mengirim Support ke @{receiverUsername}.</p>
        <a href="/login" className={buttonClasses("default", "md") + " mt-3 w-full"}>
          Masuk untuk Kirim Support
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card p-4 shadow-sm">
      {type === "SUPPORT_PAGE" && (
        <div className="mb-3">
          <div className="flex flex-wrap gap-2">
            {[1000, 5000, 10000, 50000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setAmount(v)}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                  amount === v
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-strong bg-surface text-ink hover:bg-surface-sunken"
                }`}
              >
                Rp {v.toLocaleString("id-ID")}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <Label htmlFor={`amount-${receiverUsername}`}>Nominal bebas (minimal Rp100)</Label>
            <input
              id={`amount-${receiverUsername}`}
              type="number"
              min={100}
              step={100}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="h-11 w-full rounded-md border border-border-strong px-3 text-base font-bold focus:border-accent focus:outline-none focus:shadow-focus"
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
        <div className="mt-1 text-right text-xs text-ink-muted">{sisa} karakter tersisa</div>
      </div>

      <div className="mt-2 rounded-md bg-primary-soft p-3 text-sm">
        <div className="font-bold text-ink">Kamu akan bayar {formatRupiah(amount)}</div>
        <div className="mt-0.5 text-xs text-ink-muted">
          {type === "SUPPORT_PAGE"
            ? "Creator klaim dengan membalas minimal 2 kata dalam 24 jam, atau uang kembali 100%"
            : "Dibalas dalam 24 jam atau uang kembali 100%"}
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-md bg-danger-soft p-3 text-sm font-medium text-danger">{error}</div>
      )}
      {success && (
        <div className="mt-3 rounded-md bg-success-soft p-3 text-sm font-medium text-success">
          Support terkirim! @{receiverUsername} diberi tahu lewat notifikasi dan punya 24 jam untuk klaim. Statusmu tampil di feeds profilmu.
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
