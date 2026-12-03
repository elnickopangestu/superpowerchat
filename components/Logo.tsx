import { BOLT_PATH, BRAND_ORANGE } from "@/lib/brand";
import { cn } from "@/lib/utils";

/**
 * Logo Superpowerchat.
 *  - "orange": kotak oranye bersudut membulat + petir putih (default, aman di tema gelap/terang)
 *  - "mono":   petir saja, warna mengikuti teks (putih di gelap, hitam di terang)
 */
export function Logo({
  size = 32,
  variant = "orange",
  className,
}: {
  size?: number;
  variant?: "orange" | "mono";
  className?: string;
}) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="Superpowerchat" className={cn("shrink-0", className)}>
      {variant === "orange" ? (
        <>
          <rect width="100" height="100" rx="22" fill={BRAND_ORANGE} />
          <path transform="translate(50 50) scale(0.62) translate(-50 -50)" fill="#fff" d={BOLT_PATH} />
        </>
      ) : (
        <path transform="translate(50 50) scale(0.92) translate(-50 -50)" fill="currentColor" d={BOLT_PATH} />
      )}
    </svg>
  );
}

/** Logo + nama, untuk sidebar, header, dan halaman masuk. */
export function LogoLockup({ size = 32, className, textClassName }: { size?: number; className?: string; textClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Logo size={size} />
      <span className={cn("font-extrabold tracking-tight", textClassName)}>Superpowerchat</span>
    </span>
  );
}
