"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, Menu, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const RECENT_KEY = "spc-recent-search";

export function saveRecent(term: string) {
  const t = term.trim().replace(/^@/, "");
  if (t.length < 2) return;
  try {
    const cur: string[] = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    const next = [t, ...cur.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* penyimpanan dimatikan: abaikan */
  }
}

const url = (q: string, category: string) => {
  const p = new URLSearchParams();
  if (q.trim()) p.set("q", q.trim());
  if (category) p.set("category", category);
  const s = p.toString();
  return `/search${s ? `?${s}` : ""}`;
};

/**
 * Bilah cari ala Threads (mobile first): panah kembali, kolom cari bersih, ikon tiga garis untuk kategori.
 * Mengetik langsung mencari (jeda 300ms). Tidak ada autofocus supaya keyboard tidak muncul sendiri.
 */
export function SearchBar({
  q,
  category,
  categories,
  placeholder,
}: {
  q: string;
  category: string;
  categories: { value: string; label: string }[];
  placeholder: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const [sheet, setSheet] = useState(false);
  const [mounted, setMounted] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const first = useRef(true);

  useEffect(() => setMounted(true), []);
  useEffect(() => setValue(q), [q]);

  // Cari otomatis saat berhenti mengetik
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (value.trim() === q.trim()) return;
    const id = setTimeout(() => router.replace(url(value, category)), 300);
    return () => clearTimeout(id);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [sheet]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    saveRecent(value);
    router.replace(url(value, category));
    input.current?.blur(); // tutup keyboard setelah mencari
  }

  function back() {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  const sheetEl = sheet && mounted && (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-overlay md:items-center" onClick={() => setSheet(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Kategori"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-xl border border-border bg-surface-raised px-4 pt-3 shadow-lg pb-[calc(20px+env(safe-area-inset-bottom))] md:rounded-xl md:pb-4"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border-strong md:hidden" />
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-ink">Kategori</h2>
          <button type="button" onClick={() => setSheet(false)} aria-label="Tutup" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-sunken">
            <X size={20} />
          </button>
        </div>
        <ul role="radiogroup" aria-label="Kategori">
          {[{ value: "", label: "Semua" }, ...categories].map((c) => {
            const active = category === c.value;
            return (
              <li key={c.value || "all"}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setSheet(false);
                    router.replace(url(value, c.value));
                  }}
                  className="flex h-14 w-full items-center justify-between rounded-md px-2 text-left text-sm md:text-[15px] font-semibold text-ink hover:bg-surface-sunken"
                >
                  {c.label}
                  {active && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-on-accent">
                      <Check size={14} strokeWidth={3} />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  return (
    <>
      <form onSubmit={submit} role="search" className="flex items-center gap-1.5">
        <button type="button" onClick={back} aria-label="Kembali" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-surface-sunken md:hidden">
          <ChevronLeft size={26} />
        </button>
        <div className="relative min-w-0 flex-1">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            ref={input}
            type="search"
            name="q"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            maxLength={60}
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-11 w-full rounded-full border border-transparent bg-surface-sunken pl-10 pr-11 text-base text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:shadow-focus [&::-webkit-search-cancel-button]:hidden"
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                setValue("");
                router.replace(url("", category));
                input.current?.focus();
              }}
              aria-label="Hapus"
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:text-ink"
            >
              <X size={18} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSheet(true)}
          aria-label="Kategori"
          aria-haspopup="dialog"
          className={cn("relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-surface-sunken", category && "text-primary-ink")}
        >
          <Menu size={24} />
          {category && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-bg" aria-hidden />}
        </button>
      </form>
      {sheetEl ? createPortal(sheetEl, document.body) : null}
    </>
  );
}
