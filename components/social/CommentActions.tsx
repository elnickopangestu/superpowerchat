"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "Gagal.");
  return j;
}

/** Kotak tulis komentar; parentId diisi bila ini balasan ke komentar lain. */
export function CommentComposer({
  statusId,
  parentId,
  loggedIn,
  placeholder = "Tulis komentar…",
  onDone,
}: {
  statusId: string;
  parentId?: string;
  loggedIn: boolean;
  placeholder?: string;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!loggedIn) return router.push("/login");
    setBusy(true);
    setErr("");
    try {
      await send(`/api/status/${statusId}/comment`, "POST", { body, parentId });
      setBody("");
      onDone?.();
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <div className="flex gap-2">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={500}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-11 min-w-0 flex-1 rounded-full border border-border-strong bg-surface-sunken px-4 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:shadow-focus"
        />
        <Button type="submit" size="md" disabled={busy || !body.trim()}>
          Kirim
        </Button>
      </div>
      {err && <p className="text-xs font-semibold text-danger">{err}</p>}
    </form>
  );
}

/** Tombol Balas (membuka kotak balasan di bawah komentar) dan Hapus. */
export function CommentActions({
  statusId,
  commentId,
  loggedIn,
  canDelete,
  replyTo,
}: {
  statusId: string;
  commentId: string;
  loggedIn: boolean;
  canDelete: boolean;
  replyTo: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");

  async function del() {
    if (!confirm("Hapus komentar ini?")) return;
    try {
      await send(`/api/comments/${commentId}`, "DELETE");
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <div className="mt-1">
      <div className="flex items-center gap-3 text-xs font-semibold text-ink-muted">
        <button type="button" onClick={() => setOpen((v) => !v)} className="hover:text-ink">
          Balas
        </button>
        {canDelete && (
          <button type="button" onClick={del} className="hover:text-danger">
            Hapus
          </button>
        )}
      </div>
      {err && <p className="text-xs font-semibold text-danger">{err}</p>}
      {open && (
        <div className="mt-2">
          <CommentComposer statusId={statusId} parentId={commentId} loggedIn={loggedIn} placeholder={`Balas @${replyTo}…`} onDone={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
