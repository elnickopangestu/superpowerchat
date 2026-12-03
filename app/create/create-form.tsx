"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/I18nProvider";
import { formatRupiah } from "@/lib/utils";

export function CreateForm({ balance }: { balance: number }) {
  const { t } = useI18n();
  const router = useRouter();
  const [body, setBody] = useState("");
  const [toGlobal, setToGlobal] = useState(false);
  const [per, setPer] = useState(100);
  const [count, setCount] = useState(100);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const total = per * count;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const res = await fetch("/api/status", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body, global: toGlobal ? { perClaimAmount: per, targetCount: count } : null }),
    });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(j.error || "Gagal.");
    router.push("/");
    router.refresh();
  }

  const input = "mt-1 h-11 w-full rounded-md border border-border-strong bg-surface-sunken px-3 text-sm text-ink";
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 px-4 py-4 md:px-6">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={500}
        autoFocus
        rows={6}
        placeholder={t("c.placeholder")}
        className="w-full resize-none rounded-lg border border-border-strong bg-surface-sunken p-4 text-sm md:text-[15px] text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:shadow-focus"
      />
      <p className="-mt-2 text-right text-xs text-ink-subtle">{body.length}/500</p>

      <label className="flex items-center gap-3 text-sm font-bold text-ink">
        <input type="checkbox" checked={toGlobal} onChange={(e) => setToGlobal(e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
        {t("c.toGlobal")}
      </label>
      {toGlobal && (
        <div className="grid gap-3 rounded-lg border border-border p-4">
          <label className="text-xs font-semibold text-ink-muted">
            {t("c.perPerson")}
            <input type="number" min={100} value={per} onChange={(e) => setPer(Number(e.target.value))} className={input} />
          </label>
          <label className="text-xs font-semibold text-ink-muted">
            {t("c.people")}
            <input type="number" min={100} value={count} onChange={(e) => setCount(Number(e.target.value))} className={input} />
          </label>
          <p className="text-sm font-bold text-ink">
            {t("c.total")}: {formatRupiah(total)}
            <span className="ml-2 font-medium text-ink-muted">(Saldo {formatRupiah(balance)})</span>
          </p>
          {total > balance && (
            <Link href="/wallet" className="text-xs font-bold text-primary-ink">
              Beli Kredit →
            </Link>
          )}
        </div>
      )}
      <p className="text-xs text-ink-muted">{t("c.hint")}</p>
      {err && <p className="text-sm font-semibold text-danger">{err}</p>}
      <Button type="submit" size="lg" disabled={busy || !body.trim() || (toGlobal && (per < 100 || count < 100 || total < 10000))}>
        {t("c.post")}
      </Button>
    </form>
  );
}
