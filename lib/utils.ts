import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format angka jadi "Rp40.000" (titik ribuan, tanpa spasi, tanpa desimal). */
export function formatRupiah(n: number): string {
  return "Rp" + new Intl.NumberFormat("id-ID").format(n);
}

/** "+ Rp40.000" / "- Rp50.000" untuk daftar Ledger. */
export function formatLedgerAmount(n: number): string {
  return (n >= 0 ? "+ " : "- ") + formatRupiah(Math.abs(n));
}

/** Ringkas utk statistik profil: 480000 → "Rp480rb", 1250000 → "Rp1,2jt". */
export function rupiahSingkat(n: number): string {
  if (n >= 1_000_000) {
    const juta = (Math.floor(n / 100_000) / 10).toString().replace(".", ",");
    return `Rp${juta}jt`;
  }
  if (n >= 1_000) return `Rp${Math.floor(n / 1_000)}rb`;
  return `Rp${n}`;
}

export function initials(name: string): string {
  const parts = (name || "?").trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0).toUpperCase()).join("") || "?";
}

/** Indeks warna avatar 1..7 (token tier-N) dari username; pengganti foto sementara. */
export function avatarTier(username: string): number {
  let hash = 0;
  for (const c of username) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return (hash % 7) + 1;
}

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function namaBulan(idx: number): string {
  return BULAN[idx] ?? "";
}

export function formatTanggal(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function formatTanggalWaktu(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

export const STATUS_LABEL: Record<string, string> = {
  WAITING: "Menunggu Balasan",
  REPLIED: "Sudah Dibalas",
  EXPIRED: "Kedaluwarsa · Uang Kembali 100%",
  REFUNDED: "Direfund",
};

export const STATUS_COLOR: Record<string, string> = {
  WAITING: "bg-amber-100 text-amber-800",
  REPLIED: "bg-emerald-100 text-emerald-800",
  EXPIRED: "bg-red-100 text-red-700",
  REFUNDED: "bg-red-100 text-red-700",
};

export const KATEGORI_LABEL: Record<string, string> = {
  ALL: "Semua Creator",
  GAMING: "Gaming",
  MASAK: "Masak",
  EDUKASI: "Edukasi",
  MUSIK: "Musik",
  BISNIS: "Bisnis",
  PRO_ONLY: "Hanya PRO",
  RANDOM: "Random",
  LAINNYA: "Lainnya",
};

/** Istilah riwayat lama disamakan dengan istilah baru saat ditampilkan (data di database tidak diubah). */
export function ledgerText(desc: string): string {
  return desc.replace(/^Beli Kredit/, "Top Up").replace(/^Cairkan Kredit/, "Withdraw");
}
