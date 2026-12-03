"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/** Cek status pembayaran ke Midtrans lalu muat ulang saldo. */
export function CheckOrderButton({ orderId, kind = "topup" }: { orderId: string; kind?: "topup" | "payout" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function check() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(kind === "payout" ? `/api/wallet/withdraw/${orderId}` : `/api/wallet/topup/${orderId}`, { cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) setMsg(j.error || "Gagal cek status.");
      else if (j.status === "PENDING") setMsg("Belum dibayar.");
      else if (j.status === "PROCESSING") setMsg("Masih diproses bank.");
      router.refresh();
    } catch {
      setMsg("Jaringan bermasalah.");
    }
    setBusy(false);
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={check} disabled={busy} className="h-11">
        {busy ? "Mengecek…" : "Cek status"}
      </Button>
      {msg && <span className="text-xs text-ink-muted">{msg}</span>}
    </span>
  );
}
