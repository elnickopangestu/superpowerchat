import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Centang Biru: lingkaran accent + ikon check (bukan emoji). */
export function VerifiedBadge({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <span
      title="Terverifikasi"
      role="img"
      aria-label="Centang Biru"
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-accent text-on-accent", className)}
      style={{ width: size, height: size }}
    >
      <Check size={Math.round(size * 0.65)} strokeWidth={3} />
    </span>
  );
}
