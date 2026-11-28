"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";

// Form balas Support — hanya tampil untuk Creator penerima (status WAITING).
export function ReplyForm({ supportId }: { supportId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sisa = 500 - message.length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (message.trim().length === 0) {
      setError("Balasan tidak boleh kosong.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/support/${supportId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ replyMessage: message.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal membalas.");
        setLoading(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Terjadi kesalahan jaringan.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <Textarea
        placeholder="Tulis balasan kamu di sini... (Supporter dapat notifikasi status REPLIED)"
        value={message}
        maxLength={500}
        onChange={(e) => setMessage(e.target.value)}
      />
      <div className="mt-1 flex items-center justify-between">
        <span className="text-xs text-slate-400">{sisa} karakter tersisa</span>
        <span className="text-xs text-slate-400">Kamu terima 80% dari Support (fee platform 20%)</span>
      </div>
      {error && <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{error}</div>}
      <Button type="submit" size="lg" className="mt-3 w-full" disabled={loading}>
        {loading ? "Mengirim balasan..." : "Kirim Balasan"}
      </Button>
    </form>
  );
}
