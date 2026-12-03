"use client";

import { useRouter } from "next/navigation";
import { X } from "lucide-react";

/**
 * Judul halaman dengan tombol tutup (X). Dipakai di halaman Pengaturan dan turunannya.
 * X kembali ke halaman sebelumnya di dalam aplikasi; kalau halaman ini dibuka langsung
 * (tidak ada riwayat aplikasi), X menuju `fallback` supaya pengguna tidak keluar dari situs.
 */
export function PageHeader({ title, fallback = "/" }: { title: string; fallback?: string }) {
  const router = useRouter();

  function close() {
    let inApp = false;
    try {
      inApp = sessionStorage.getItem("spc-inapp") === "1";
    } catch {
      /* penyimpanan dimatikan: pakai fallback */
    }
    if (inApp && window.history.length > 1) router.back();
    else router.push(fallback);
  }

  return (
    <div className="sticky top-16 z-20 flex h-14 items-center justify-between gap-2 border-b border-border bg-bg px-4 md:px-6">
      <h1 className="min-w-0 truncate text-lg font-extrabold tracking-tight text-ink md:text-xl">{title}</h1>
      <button
        type="button"
        onClick={close}
        aria-label="Tutup"
        className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-surface-sunken"
      >
        <X size={22} />
      </button>
    </div>
  );
}
