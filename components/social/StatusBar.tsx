"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, MessageCircle, Repeat2, Bookmark, Rocket, Send } from "lucide-react";
import { ShareSheet, type ShareInfo } from "@/components/social/ShareSheet";
import { Button } from "@/components/ui/button";
import { cn, formatRupiah } from "@/lib/utils";
import type { Eng } from "@/lib/engage";

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "Gagal.");
  return j;
}

const nf = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(".", ",")}rb` : String(n));

/** Baris aksi ala Threads: like, komentar, repost, simpan, plus Boost untuk status milik sendiri. */
export function StatusBar({
  statusId,
  eng,
  loggedIn,
  isMine,
  canBoost,
  share,
}: {
  statusId: string;
  eng: Eng;
  loggedIn: boolean;
  isMine: boolean;
  canBoost: boolean;
  share: Omit<ShareInfo, "statusId" | "isMine">;
}) {
  const router = useRouter();
  const [st, setSt] = useState(eng);
  const [err, setErr] = useState("");
  const [boostOpen, setBoostOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [per, setPer] = useState(100);
  const [count, setCount] = useState(100);
  const [busy, setBusy] = useState(false);

  async function react(kind: "like" | "save" | "repost") {
    if (!loggedIn) return router.push("/login");
    setErr("");
    const key = kind === "like" ? "liked" : kind === "save" ? "saved" : "reposted";
    const cnt = kind === "like" ? "likes" : kind === "repost" ? "reposts" : null;
    const prev = st;
    // Optimistis: ubah dulu, kembalikan kalau gagal.
    setSt({ ...st, [key]: !st[key], ...(cnt ? { [cnt]: st[cnt] + (st[key] ? -1 : 1) } : {}) });
    try {
      const r = await post(`/api/status/${statusId}/react`, { kind });
      setSt((s) => ({ ...s, [key]: r.on, ...(cnt ? { [cnt]: r.count } : {}) }));
    } catch (e: any) {
      setSt(prev);
      setErr(e.message);
    }
  }

  async function boost() {
    setBusy(true);
    setErr("");
    try {
      await post(`/api/status/${statusId}/boost`, { perClaimAmount: per, targetCount: count });
      setBoostOpen(false);
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  }

  const btn = "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold transition-colors hover:bg-surface-sunken";
  const total = per * count;

  return (
    <div>
      <div className="-ml-2.5 mt-1 flex flex-wrap items-center text-ink-muted">
        <button type="button" onClick={() => react("like")} aria-pressed={st.liked} aria-label="Suka" className={cn(btn, st.liked && "text-danger")}>
          <Heart size={19} fill={st.liked ? "currentColor" : "none"} />
          {st.likes > 0 && <span className="tabular-nums">{nf(st.likes)}</span>}
        </button>
        <Link href={`/status/${statusId}`} aria-label="Komentar" className={btn}>
          <MessageCircle size={19} />
          {st.comments > 0 && <span className="tabular-nums">{nf(st.comments)}</span>}
        </Link>
        <button
          type="button"
          onClick={() => react("repost")}
          aria-pressed={st.reposted}
          aria-label="Repost"
          disabled={isMine}
          className={cn(btn, st.reposted && "text-success", isMine && "opacity-50")}
        >
          <Repeat2 size={20} />
          {st.reposts > 0 && <span className="tabular-nums">{nf(st.reposts)}</span>}
        </button>
        <button type="button" onClick={() => setShareOpen(true)} aria-label="Bagikan" className={btn}>
          <Send size={19} />
        </button>
        <button type="button" onClick={() => react("save")} aria-pressed={st.saved} aria-label="Simpan" className={cn(btn, st.saved && "text-accent-ink")}>
          <Bookmark size={19} fill={st.saved ? "currentColor" : "none"} />
        </button>
        {canBoost && (
          <button type="button" onClick={() => setBoostOpen((v) => !v)} className={cn(btn, "ml-auto text-primary-ink")}>
            <Rocket size={18} /> Boost
          </button>
        )}
      </div>
      {shareOpen && <ShareSheet info={{ statusId, isMine, ...share }} onClose={() => setShareOpen(false)} />}
      {err && <p className="mt-1 text-xs font-semibold text-danger">{err}</p>}
      {boostOpen && (
        <div className="mt-2 flex flex-col gap-2 rounded-lg border border-border p-3">
          <p className="text-xs text-ink-muted">Kirim ulang status ini ke Global. Saldo dipotong di muka, sisa yang tidak di-claim kembali setelah 24 jam.</p>
          <label className="text-xs font-semibold text-ink-muted">
            Per orang (Rp)
            <input type="number" min={100} value={per} onChange={(e) => setPer(Number(e.target.value))} className="mt-1 h-11 w-full rounded-md border border-border-strong bg-surface-sunken px-3 text-sm text-ink" />
          </label>
          <label className="text-xs font-semibold text-ink-muted">
            Jumlah orang
            <input type="number" min={100} value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-1 h-11 w-full rounded-md border border-border-strong bg-surface-sunken px-3 text-sm text-ink" />
          </label>
          <p className="text-sm font-bold text-ink">Total: {formatRupiah(total)}</p>
          <div className="flex gap-2">
            <Button type="button" onClick={boost} disabled={busy || per < 100 || count < 100 || total < 10000} className="flex-1">
              <Rocket size={16} /> Boost sekarang
            </Button>
            <Button type="button" variant="ghost" onClick={() => setBoostOpen(false)}>✕</Button>
          </div>
        </div>
      )}
    </div>
  );
}
