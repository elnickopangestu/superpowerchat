"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Countdown umum: "Sisa 23j 59m 10s", merah kalau sisa < 2 jam, "Kedaluwarsa" kalau habis.
export function CountdownTimer({ target, className }: { target: string; className?: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (now === null) {
    return <span className={cn("text-xs font-medium text-slate-400", className)}>—</span>;
  }

  const diff = new Date(target).getTime() - now;
  if (diff <= 0) {
    return (
      <span className={cn("text-xs font-semibold text-slate-400", className)}>Kedaluwarsa</span>
    );
  }

  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  const urgent = diff < 2 * 3600 * 1000; // merah kalau sisa < 2 jam

  return (
    <span
      className={cn(
        "font-mono text-xs font-semibold",
        urgent ? "text-red-600" : "text-slate-500",
        className
      )}
    >
      ⏳ Sisa {h}j {m}m {String(s).padStart(2, "0")}d
    </span>
  );
}
