"use client";

import { usePathname } from "next/navigation";

/** Sembunyikan Navbar/Footer publik di area /admin (panel punya layout sendiri). */
export function ChromeGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  return <>{children}</>;
}
