import { avatarTier, cn, initials } from "@/lib/utils";
import { Logo } from "@/components/Logo";

// Foto belum tersedia: inisial di atas warna tier-N (desain sistem).
export function Avatar({
  name,
  username,
  size = 40,
  live,
  className,
}: {
  name: string;
  username: string;
  size?: number;
  live?: boolean;
  className?: string;
}) {
  // Akun resmi memakai logo sebagai foto profil.
  if (username === "superpowerchat") return <Logo size={size} className={cn("rounded-full", className)} />;
  const t = avatarTier(username);
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-extrabold uppercase leading-none",
        live && "shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--primary)]",
        className
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: `var(--tier-${t})`,
        color: `var(--on-tier-${t})`,
        fontSize: Math.max(11, size * 0.38),
      }}
      aria-hidden
    >
      {initials(name)}
    </div>
  );
}
