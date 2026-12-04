"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/I18nProvider";

export function MessageForm({ conversationId, hint }: { conversationId: string; hint: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [body, setBody] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const res = await fetch(`/api/messages/${conversationId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body }),
    });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(j.error || "Gagal.");
    setBody("");
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="sticky bottom-0 z-20 flex flex-col gap-2 border-t border-border bg-bg px-4 py-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
      {err && <p className="text-xs font-semibold text-danger">{err}</p>}
      <div className="flex gap-2">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={500}
          name="chat-message"
          type="text"
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="send"
          data-lpignore="true"
          data-form-type="other"
          aria-label={t("msg.placeholder")}
          placeholder={t("msg.placeholder")}
          className="h-11 min-w-0 flex-1 rounded-full border border-border-strong bg-surface-sunken px-4 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:shadow-focus"
        />
        <Button type="submit" disabled={busy || !body.trim()}>
          {t("msg.send")}
        </Button>
      </div>
    </form>
  );
}
