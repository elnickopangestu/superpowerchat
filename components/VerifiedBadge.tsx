import { cn } from "@/lib/utils";

// Lencana bergelombang 8 sisi (gaya centang biru Instagram), dihitung sekali saat modul dimuat.
const SEAL_PATH = (() => {
  const N = 120; // jumlah titik, cukup halus untuk ukuran kecil
  const pts: string[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 9.9 + 1.45 * Math.abs(Math.cos(4 * a)); // 8 tonjolan membulat, lekukan di antaranya
    pts.push(`${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
})();

/** Lencana bergelombang dengan tanda centang putih. Biru (#0095F6) = creator PRO terverifikasi; abu-abu = KYC terverifikasi. Warna tetap di kedua tema. */
export function VerifiedBadge({ size = 16, className, pro = false }: { size?: number; className?: string; pro?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      role="img"
      aria-label={pro ? "Centang Biru (PRO terverifikasi)" : "Centang Abu-abu (KYC terverifikasi)"}
      className={cn("inline-block shrink-0", className)}
    >
      <title>{pro ? "PRO terverifikasi" : "KYC terverifikasi"}</title>
      <path d={SEAL_PATH} fill={pro ? "#0095F6" : "#8E959E"} />
      <path d="M7.4 12.4l3.1 3.1 6.1-6.6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
