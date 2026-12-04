"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Plus, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Acc = { id: string; username: string; name: string; isVerified: boolean; isPro?: boolean; blueForever?: boolean; unread?: number; avatarUrl?: string | null };
type Me = { username: string; name: string; isVerified?: boolean; isPro?: boolean; blueForever?: boolean; otherUnread?: number; avatarUrl?: string | null };

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "Gagal.");
  return j;
}

/**
 * Ganti akun ala Instagram: pemicu = nama pengguna + panah bawah (titik merah bila akun lain punya notifikasi),
 * lalu lembar daftar akun. Lembar dirender lewat portal ke <body> supaya tidak tertutup header/bilah bawah.
 *  - variant "chip": di header mobile (mobile first)
 *  - variant "row":  di sidebar (md ke atas)
 */
export function AccountSwitcher({ me, variant = "chip", className }: { me: Me; variant?: "chip" | "row"; className?: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [accounts, setAccounts] = useState<Acc[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    setErr("");
    api("/api/accounts", "GET")
      .then((j) => setAccounts(j.accounts))
      .catch((e) => setErr(e.message));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // kunci gulir latar saat lembar terbuka
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  async function switchTo(a: Acc) {
    setBusy(true);
    setErr("");
    try {
      await api("/api/accounts/switch", "POST", { userId: a.id });
      window.location.assign(`/profile/${a.username}`); // muat ulang penuh, langsung ke profil akun baru
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  }

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const j = await api("/api/accounts", "POST", { email, password });
      setAccounts((prev) => [...(prev ?? []).filter((x) => x.id !== j.account.id), j.account]);
      setAdding(false);
      setEmail("");
      setPassword("");
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  }

  async function unlink(a: Acc) {
    if (!confirm(`Lepas @${a.username} dari daftar ganti akun?`)) return;
    try {
      await api("/api/accounts", "DELETE", { userId: a.id });
      setAccounts((prev) => (prev ?? []).filter((x) => x.id !== a.id));
    } catch (e: any) {
      setErr(e.message);
    }
  }

  const dot = !!me.otherUnread && me.otherUnread > 0;

  const trigger =
    variant === "chip" ? (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ganti akun"
        aria-haspopup="dialog"
        className={cn("relative flex h-11 min-w-0 max-w-full items-center gap-1 rounded-full px-1.5 text-ink hover:bg-surface-sunken", className)}
      >
        <span className="truncate text-[15px] font-extrabold tracking-tight">{me.username}</span>
        {me.isVerified && <VerifiedBadge size={15} className="shrink-0" pro={me.isPro || me.blueForever} />}
        <ChevronDown size={18} strokeWidth={2.4} className="shrink-0" />
        {dot && <span className="absolute right-0 top-2 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-bg" aria-label="Ada notifikasi di akun lain" />}
      </button>
    ) : (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ganti akun"
        aria-haspopup="dialog"
        className={cn(
          "relative flex h-11 items-center gap-3 rounded-md px-3 text-sm font-bold text-ink-muted hover:bg-surface-sunken hover:text-ink md:justify-center lg:justify-start",
          className
        )}
      >
        <Avatar name={me.name} username={me.username} src={me.avatarUrl} size={24} />
        <span className="hidden min-w-0 flex-1 truncate text-left lg:inline">{me.username}</span>
        <ChevronDown size={16} className="hidden shrink-0 lg:block" />
        {dot && <span className="absolute left-7 top-1.5 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-surface" aria-label="Ada notifikasi di akun lain" />}
      </button>
    );

  const sheet = open && mounted && (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-overlay md:items-center" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ganti akun"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-xl border border-border bg-surface-raised px-4 pt-3 shadow-lg pb-[calc(20px+env(safe-area-inset-bottom))] md:rounded-xl md:pb-4"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border-strong md:hidden" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-ink">Ganti akun</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-sunken">
            <X size={20} />
          </button>
        </div>

        <ul className="rounded-lg border border-border">
          <li className="flex items-center gap-3 border-b border-border px-3 py-3">
            <Avatar name={me.name} username={me.username} src={me.avatarUrl} size={44} />
            <span className="flex min-w-0 flex-1 items-center gap-1.5 font-bold text-ink">
              <span className="truncate">{me.username}</span>
              {me.isVerified && <VerifiedBadge size={14} pro={me.isPro || me.blueForever} />}
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-on-accent" aria-label="Akun aktif">
              <Check size={14} strokeWidth={3} />
            </span>
          </li>
          {(accounts ?? []).map((a) => (
            <li key={a.id} className="flex items-center gap-2 border-b border-border px-3 py-1 last:border-b-0">
              <button type="button" disabled={busy} onClick={() => switchTo(a)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left disabled:opacity-50">
                <Avatar name={a.name} username={a.username} src={a.avatarUrl} size={44} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-semibold text-ink">
                    <span className="truncate">{a.username}</span>
                    {a.isVerified && <VerifiedBadge size={14} pro={a.isPro || a.blueForever} />}
                  </span>
                  {!!a.unread && (
                    <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                      <span className="h-2 w-2 rounded-full bg-danger" />
                      {a.unread > 9 ? "9+" : a.unread} notifikasi
                    </span>
                  )}
                </span>
              </button>
              <button type="button" onClick={() => unlink(a)} className="flex h-11 items-center px-2 text-xs font-semibold text-ink-subtle hover:text-danger">
                Lepas
              </button>
            </li>
          ))}
          {accounts && accounts.length === 0 && <li className="px-3 py-4 text-sm text-ink-muted">Belum ada akun tertaut.</li>}
          {!accounts && !err && <li className="px-3 py-4 text-sm text-ink-muted">Memuat…</li>}
        </ul>

        {adding ? (
          <form onSubmit={addAccount} className="mt-3 flex flex-col gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email akun lain"
              autoComplete="off"
              className="h-11 rounded-md border border-border-strong bg-surface-sunken px-3 text-base text-ink md:text-sm"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password akun itu"
              autoComplete="off"
              className="h-11 rounded-md border border-border-strong bg-surface-sunken px-3 text-base text-ink md:text-sm"
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={busy} className="flex-1">Tautkan akun</Button>
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>Batal</Button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="mt-3 flex h-14 w-full items-center gap-3 rounded-lg px-3 text-sm font-bold text-ink hover:bg-surface-sunken"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-sunken">
              <Plus size={22} />
            </span>
            Tambah akun
          </button>
        )}
        {err && <p className="mt-2 text-xs font-semibold text-danger">{err}</p>}
      </div>
    </div>
  );

  return (
    <>
      {trigger}
      {sheet ? createPortal(sheet, document.body) : null}
    </>
  );
}
