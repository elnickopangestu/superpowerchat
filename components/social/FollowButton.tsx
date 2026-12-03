"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/I18nProvider";

export function FollowButton({ username, initial, loggedIn, className, size }: { username: string; initial: boolean; loggedIn: boolean; className?: string; size?: "sm" | "md" }) {
  const { t } = useI18n();
  const router = useRouter();
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function toggle() {
    if (!loggedIn) return router.push("/login");
    setBusy(true);
    const res = await fetch("/api/follow", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username }),
    });
    const j = await res.json().catch(() => ({}));
    if (res.ok) setFollowing(!!j.following);
    setBusy(false);
    router.refresh();
  }
  return (
    <Button type="button" variant={following ? "outline" : "default"} size={size} onClick={toggle} disabled={busy} className={className ?? "flex-1"}>
      {following ? t("p.following") : t("p.follow")}
    </Button>
  );
}
