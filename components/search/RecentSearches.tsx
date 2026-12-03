"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RECENT_KEY } from "@/components/search/SearchBar";

/** Pencarian terakhir (disimpan di perangkat ini saja). */
export function RecentSearches({ category }: { category: string }) {
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => {
    try {
      setItems(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"));
    } catch {
      setItems([]);
    }
  }, []);
  if (!items.length) return null;

  function clear() {
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      /* abaikan */
    }
    setItems([]);
  }

  return (
    <section aria-label="Pencarian terakhir" className="px-4 pt-4 md:px-6">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm md:text-[15px] font-extrabold text-ink">Terakhir</h2>
        <button type="button" onClick={clear} className="flex h-9 items-center px-1 text-sm font-semibold text-ink-muted hover:text-ink">
          Hapus
        </button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {items.map((t) => (
          <li key={t}>
            <Link
              href={`/search?q=${encodeURIComponent(t)}${category ? `&category=${category}` : ""}`}
              className="flex h-11 items-center rounded-full bg-surface-sunken px-4 text-sm font-semibold text-ink"
            >
              {t}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
