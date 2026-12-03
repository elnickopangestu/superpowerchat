"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** Foto profil bulat. Bila gagal dimuat, memanggil fallback (inisial) supaya tidak ada gambar rusak. */
export function AvatarImg({
  src,
  size,
  alt,
  className,
  fallback,
}: {
  src: string;
  size: number;
  alt: string;
  className?: string;
  fallback: React.ReactNode;
}) {
  const [bad, setBad] = useState(false);
  if (bad) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setBad(true)}
      className={cn("shrink-0 rounded-full bg-surface-sunken object-cover", className)}
      style={{ width: size, height: size }}
    />
  );
}
