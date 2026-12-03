"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/I18nProvider";

/** Tombol Keluar dengan konfirmasi singkat, tampil di desktop dan mobile. */
export function SignOut() {
  const { t } = useI18n();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!confirm)
    return (
      <Button type="button" variant="destructive" size="lg" className="mt-6 w-full" onClick={() => setConfirm(true)}>
        <LogOut size={18} /> {t("nav.logout")}
      </Button>
    );
  return (
    <div role="alertdialog" aria-label={t("nav.logout")} className="card mt-6 flex flex-col gap-3 p-4">
      <p className="text-sm font-bold text-ink">{t("so.confirm")}</p>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="destructive"
          className="flex-1"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            signOut({ callbackUrl: "/" });
          }}
        >
          {t("so.yes")}
        </Button>
        <Button type="button" variant="outline" className="flex-1" onClick={() => setConfirm(false)}>
          {t("so.cancel")}
        </Button>
      </div>
    </div>
  );
}
