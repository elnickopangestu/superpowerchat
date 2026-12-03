"use client";

import Link from "next/link";
import { saveRecent } from "@/components/search/SearchBar";

/** Link hasil pencarian: menyimpan kata kunci ke "Terakhir" saat dibuka. */
export function ResultLink({ href, term, className, children }: { href: string; term: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={className} onClick={() => saveRecent(term)}>
      {children}
    </Link>
  );
}
