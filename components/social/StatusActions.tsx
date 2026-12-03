"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/I18nProvider";
import { formatRupiah } from "@/lib/utils";

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "Gagal.");
  return j;
}

export function ClaimBox({ statusId, loggedIn }: { statusId: string; loggedIn: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [reply, setReply] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const words = reply.trim().split(/\s+/).filter(Boolean).length;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!loggedIn) return router.push("/login");
    setBusy(true);
    setErr("");
    try {
      await post(`/api/status/${statusId}/claim`, { reply });
      setReply("");
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="mt-3 flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          maxLength={500}
          placeholder={t("s.replyPlaceholder")}
          className="h-11 min-w-0 flex-1 rounded-full border border-border-strong bg-surface-sunken px-4 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:shadow-focus"
        />
        <Button type="submit" size="md" disabled={busy || words < 2}>
          {t("s.claim")}
        </Button>
      </div>
      {err && <p className="text-xs font-semibold text-danger">{err}</p>}
    </form>
  );
}

export function SendToGlobal({ statusId }: { statusId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [per, setPer] = useState(100);
  const [count, setCount] = useState(100);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const total = per * count;
  async function submit() {
    setBusy(true);
    setErr("");
    try {
      await post(`/api/status/${statusId}/global`, { perClaimAmount: per, targetCount: count });
      setOpen(false);
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  }
  if (!open)
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        {t("s.sendGlobal")}
      </Button>
    );
  return (
    <div className="mt-3 flex flex-col gap-2 rounded-lg border border-border p-3">
      <label className="text-xs font-semibold text-ink-muted">
        {t("c.perPerson")}
        <input type="number" min={100} value={per} onChange={(e) => setPer(Number(e.target.value))} className="mt-1 h-11 w-full rounded-md border border-border-strong bg-surface-sunken px-3 text-sm text-ink" />
      </label>
      <label className="text-xs font-semibold text-ink-muted">
        {t("c.people")}
        <input type="number" min={100} value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-1 h-11 w-full rounded-md border border-border-strong bg-surface-sunken px-3 text-sm text-ink" />
      </label>
      <p className="text-sm font-bold text-ink">
        {t("c.total")}: {formatRupiah(total)}
      </p>
      {err && <p className="text-xs font-semibold text-danger">{err}</p>}
      <div className="flex gap-2">
        <Button type="button" onClick={submit} disabled={busy || per < 100 || count < 100 || total < 10000} className="flex-1">
          {t("s.sendGlobal")}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          ✕
        </Button>
      </div>
    </div>
  );
}
