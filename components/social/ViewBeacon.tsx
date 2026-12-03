"use client";

import { useEffect } from "react";

/** Catat view unik untuk status yang tampil di halaman ini. */
export function ViewBeacon({ ids }: { ids: string[] }) {
  const key = ids.join(",");
  useEffect(() => {
    if (!ids.length) return;
    fetch("/api/views", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids }),
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}
