import { avatarTier, cn, initials } from "@/lib/utils";
import { Logo } from "@/components/Logo";
import { AvatarImg } from "@/components/AvatarImg";

// Foto belum tersedia: inisial di atas warna tier-N (desain sistem).
export function Avatar({
  name,
  username,
  size = 40,
  live,
  className,
  src,
}: {
  name: string;
  username: string;
  size?: number;
  live?: boolean;
  className?: string;
  /** Foto profil (User.avatarUrl). Kosong = inisial. */
  src?: string | null;
}) {
  // Akun resmi memakai logo sebagai foto profil.
  if (username === "superpowerchat") return <Logo size={size} className={cn("rounded-full", className)} />;
  const t = avatarTier(username);
  const ring = live && "shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--primary)]";
  const initialsEl = (
    <div
      className={cn("flex shrink-0 items-center justify-center rounded-full font-extrabold uppercase leading-none", ring, className)}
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
  if (!src) return initialsEl;
  return <AvatarImg src={src} size={size} alt={name} className={cn(ring, className)} fallback={initialsEl} />;
}
