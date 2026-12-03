"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function DemoButton({ email }: { email: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    const res = await signIn("demo", { redirect: false, email });
    if (res?.error) {
      setBusy(false);
      return;
    }
    router.push("/");
    router.refresh();
  }
  return (
    <Button type="button" size="sm" onClick={go} disabled={busy}>
      Masuk
    </Button>
  );
}
