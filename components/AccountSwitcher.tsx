"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Repeat, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Acc = { id: string; username: string; name: string; isVerified: boolean };

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "Gagal.");
  return j;
}

/** Ganti akun ala Instagram/Threads: lembar daftar akun tertaut + tambah akun. */
export function AccountSwitcher({
  me,
  className,
  label = true,
}: {
  me: { username: string; name: string; isVerified?: boolean };
  className?: string;
  label?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [accounts, setAccounts] = useState<Acc[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErr("");
    api("/api/accounts", "GET")
      .then((j) => setAccounts(j.accounts))
      .catch((e) => setErr(e.message));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function switchTo(a: Acc) {
    setBusy(true);
    setErr("");
    try {
      await api("/api/accounts/switch", "POST", { userId: a.id });
      window.location.assign("/"); // muat ulang penuh agar seluruh layout memakai sesi baru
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

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ganti akun"
        className={cn(
          "flex h-11 items-center gap-3 rounded-md px-3 text-sm font-bold text-ink-muted hover:bg-surface-sunken hover:text-ink md:justify-center lg:justify-start",
          className
        )}
      >
        <Repeat size={20} />
        {label && <span className="hidden lg:inline">Ganti akun</span>}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-overlay md:items-center" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ganti akun"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-xl border border-border bg-surface-raised p-4 shadow-lg md:rounded-xl"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border-strong md:hidden" />
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-ink">Ganti akun</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-sunken">
                <X size={18} />
              </button>
            </div>

            <ul className="rounded-lg border border-border">
              <li className="flex items-center gap-3 border-b border-border px-3 py-3">
                <Avatar name={me.name} username={me.username} size={44} />
                <span className="flex min-w-0 flex-1 items-center gap-1.5 font-bold text-ink">
                  <span className="truncate">{me.username}</span>
                  {me.isVerified && <VerifiedBadge size={14} />}
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-on-accent" aria-label="Akun aktif">
                  <Check size={14} strokeWidth={3} />
                </span>
              </li>
              {(accounts ?? []).map((a) => (
                <li key={a.id} className="flex items-center gap-3 border-b border-border px-3 py-3 last:border-b-0">
                  <button type="button" disabled={busy} onClick={() => switchTo(a)} className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-50">
                    <Avatar name={a.name} username={a.username} size={44} />
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold text-ink">
                      <span className="truncate">{a.username}</span>
                      {a.isVerified && <VerifiedBadge size={14} />}
                    </span>
                  </button>
                  <button type="button" onClick={() => unlink(a)} className="text-xs font-semibold text-ink-subtle hover:text-danger">
                    Lepas
                  </button>
                </li>
              ))}
              {accounts && accounts.length === 0 && <li className="px-3 py-4 text-sm text-ink-muted">Belum ada akun tertaut.</li>}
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
                  className="h-11 rounded-md border border-border-strong bg-surface-sunken px-3 text-sm text-ink"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password akun itu"
                  autoComplete="off"
                  className="h-11 rounded-md border border-border-strong bg-surface-sunken px-3 text-sm text-ink"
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
                className="mt-3 flex h-12 w-full items-center gap-3 rounded-lg px-3 text-sm font-bold text-ink hover:bg-surface-sunken"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-sunken">
                  <Plus size={20} />
                </span>
                Tambah akun
              </button>
            )}
            {err && <p className="mt-2 text-xs font-semibold text-danger">{err}</p>}
          </div>
        </div>
      )}
    </>
  );
}
