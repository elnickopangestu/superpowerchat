"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/I18nProvider";

export function NewMessageForm({ username, price }: { username: string; price: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [body, setBody] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to: username, body }),
    });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(j.error || "Gagal.");
    router.push(`/messages/${j.conversationId}`);
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 px-4 py-4 md:px-6">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={500}
        rows={5}
        placeholder={t("msg.placeholder")}
        className="w-full resize-none rounded-lg border border-border-strong bg-surface-sunken p-4 text-sm md:text-[15px] text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:shadow-focus"
      />
      <p className="text-xs text-ink-muted">{t("msg.vipHint", { amt: price })} {t("msg.reqHint")}</p>
      {err && <p className="text-sm font-semibold text-danger">{err}</p>}
      <Button type="submit" size="lg" disabled={busy || !body.trim()}>
        {t("msg.send")} · {price}
      </Button>
    </form>
  );
}
