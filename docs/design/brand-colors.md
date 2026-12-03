# Warna merek: oranye logo

Warna utama aplikasi = warna logo, **#FD5D01** (`lib/brand.ts` → `BRAND_ORANGE`). Satu warna merek, tanpa koral atau biru sebagai warna utama.

| Peran | Token | Gelap | Terang |
|---|---|---|---|
| Aksi utama (tombol, +, Follow) | `primary` | #FD5D01 | #FD5D01 |
| Hover / ditekan | `primary-hover` / `-pressed` | #FF7426 / #E05200 | #EE5A00 / #E55400 |
| Latar lembut (badge, item aktif) | `primary-soft` | #3A1A08 | #FFE8DA |
| Teks / ikon oranye | `primary-ink` | #FF8A3D | #B83F00 |
| Teks di atas tombol utama | `on-primary` | #1A0A00 | #1A0A00 |
| Tautan, fokus, info | `accent` | #FF8A3D | #C74600 |
| Bahaya / galat (merah, terpisah dari oranye) | `danger` | #FF5A66 | #C62828 |
| Latar splash / hero | `splash` | #C2410C | #C2410C |

Aturan:
- Teks di atas tombol oranye **gelap** (6,2:1). Putih di atas #FD5D01 hanya 3,1:1 sehingga tidak lolos AA untuk teks kecil.
- Centang biru verifikasi tetap biru #0095F6 (sengaja, mengikuti gaya Instagram). Warna tier Super Chat dan avatar tidak diubah.
- Jangan memakai hex langsung di komponen; pakai token Tailwind (`bg-primary`, `text-primary-ink`, dst.).
- Sumber kebenaran sekarang `app/tokens.css`. `docs/design/system/tokens.json` masih memuat palet koral lama dan belum disinkronkan.
- Batas yang diketahui: tombol oranye terhadap latar terang #F2F2F5 hanya 2,8:1 (di bawah 3:1 untuk batas komponen). Tombol tetap terbaca karena teksnya 6,2:1.
