"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function MarkRead() {
  const router = useRouter();
  useEffect(() => {
    const id = setTimeout(() => {
      fetch("/api/notifications/read", { method: "POST" })
        .then(() => router.refresh())
        .catch(() => {});
    }, 1500);
    return () => clearTimeout(id);
  }, [router]);
  return null;
}
