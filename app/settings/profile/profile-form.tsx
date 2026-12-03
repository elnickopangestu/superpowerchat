"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/I18nProvider";
import { AvatarEditor } from "@/components/AvatarEditor";

export function ProfileForm({ name: n0, bio: b0, username, avatarUrl }: { name: string; bio: string; username: string; avatarUrl: string | null }) {
  const { t } = useI18n();
  const router = useRouter();
  const [name, setName] = useState(n0);
  const [bio, setBio] = useState(b0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const res = await fetch("/api/profile", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, bio }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(j.error || "Gagal.");
    router.push(`/profile/${username}`);
    router.refresh();
  }
  return (
    <div className="flex flex-col gap-4 px-4 py-4 md:px-6">
      <AvatarEditor name={n0} username={username} avatarUrl={avatarUrl} />
    <form onSubmit={submit} className="flex flex-col gap-3">
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} className="h-12 rounded-md border border-border-strong bg-surface-sunken px-4 text-sm md:text-[15px] text-ink focus:border-accent focus:outline-none focus:shadow-focus" />
      <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} rows={6} placeholder={t("p.bioPlaceholder")} className="resize-none rounded-md border border-border-strong bg-surface-sunken p-4 text-sm md:text-[15px] text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:shadow-focus" />
      <p className="text-right text-xs text-ink-subtle">{bio.length}/500</p>
      {err && <p className="text-sm font-semibold text-danger">{err}</p>}
      <Button type="submit" size="lg" disabled={busy || name.trim().length < 2}>{t("p.save")}</Button>
    </form>
    </div>
  );
}
