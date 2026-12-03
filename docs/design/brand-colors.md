# Warna: Ink monokrom + oranye logo

Keputusan pemilik produk: tampilan **monokrom (Ink)**, mengikuti versi logo hitam dan putih. Oranye logo (#FD5D01) hanya dipakai untuk **logo** dan **titik penanda aktif**. Tidak ada warna utama berwarna.

| Peran | Token | Gelap | Terang |
|---|---|---|---|
| Aksi utama (tombol, +, Follow) | `primary` | #F4F4F8 | #14151C |
| Hover / ditekan | `primary-hover` / `-pressed` | #FFFFFF / #D9DAE2 | #2B2D38 / #3D3F4D |
| Latar lembut (badge, item aktif) | `primary-soft` | #2A2C38 | #E4E4EA |
| Teks / ikon penekanan | `primary-ink` | #F4F4F8 | #14151C |
| Teks di atas tombol utama | `on-primary` | #0D0E13 | #FFFFFF |
| Tautan, fokus, info | `accent` | #F4F4F8 | #14151C |
| **Oranye logo (hanya logo + titik aktif)** | `brand` | #FD5D01 | #FD5D01 |
| Bahaya / galat | `danger` | #FF5A66 | #C62828 |
| Latar splash / hero | `splash` | #1B1C24 | #14151C |

Aturan:
- `bg-brand` hanya untuk titik kecil penanda aktif (bilah bawah, filter aktif). Jangan dipakai untuk tombol, teks, atau latar besar.
- Centang biru verifikasi tetap biru #0095F6 (gaya Instagram). Warna tier Super Chat dan avatar tidak diubah.
- Status semantik tetap berwarna: sukses (hijau), peringatan (kuning), bahaya (merah). Ini satu-satunya warna selain Ink dan logo.
- Kontras: teks tombol utama 17:1 atau lebih di kedua tema; semua teks lolos AA.
- Jangan memakai hex langsung di komponen; pakai token Tailwind (`bg-primary`, `text-primary-ink`, `bg-brand`).
- Sumber kebenaran: `app/tokens.css`. `docs/design/system/tokens.json` masih memuat palet koral lama dan belum disinkronkan.
- Riwayat: koral (awal) → oranye logo → Ink monokrom (sekarang).
