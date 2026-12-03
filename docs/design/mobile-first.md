# Mobile first — aturan desain Superpowerchat

Status: wajib. Dicatat atas permintaan pemilik produk setelah tampilan mobile sempat berantakan.

## Prinsip
- Lebar acuan: **360px** (terkecil) dan **412px** (umum Android). Desktop adalah perluasan, bukan titik awal.
- Tailwind: gaya dasar = mobile; `md:` (768px) dan `lg:` (1024px) menambah.
- Satu kolom penuh di mobile. Gutter `px-4`. Kolom konten `mx-auto w-full max-w-[640px]` (wajib `w-full` agar tidak menyusut).

## Navigasi
- Mobile: **bottom island glassmorphism** melayang (7 tujuan, tombol `+` di tengah). Token: `--glass`, `--glass-border`, blur 20px, `rounded-full`, jarak `bottom-3` + safe-area.
- Desktop (`md:`): sidebar kiri. Island disembunyikan.
- Header mobile hanya memuat: logo, pencarian, ganti akun, pengaturan. Saldo ada di tab Dompet.

## Daftar periksa sebelum rilis
- [ ] 360px dan 412px: tanpa scroll horizontal, tanpa elemen meluber
- [ ] Target sentuh >= 44px, teks isi >= 15px
- [ ] Konten tidak tertutup island (padding bawah >= tinggi island + safe-area)
- [ ] Tema gelap dan terang
- [ ] Desktop tidak rusak

## Skala teks mobile (ala Threads: kecil dan padat)
Mobile dulu, ukuran lama kembali di `md:` ke atas.

| Elemen | Mobile | `md:` ke atas |
|---|---|---|
| Isi status / komentar / bio | 14px / 20px | 15px / 24px |
| Nama pengguna di kartu | 14px bold | 15px |
| Waktu, meta | 13px / 12px | 14px |
| Judul halaman (PageTitle) | 18px | 20px |
| Judul besar (h1 halaman) | 22px | 28px |
| Nama profil, judul form | 20px | 24px |
| Judul seksi (h2) | 16px | 18px |

Input: 14-15px di Android. Khusus iOS dipaksa 16px lewat `@supports (-webkit-touch-callout: none)` di `globals.css` supaya Safari tidak memperbesar halaman.
Kolom cari memakai `autocomplete="off"`, `autocapitalize="none"`, `autocorrect="off"`, `spellcheck=false`, `enterkeyhint="search"`. Strip saran clipboard di atas keyboard adalah fitur keyboard HP dan tidak bisa dimatikan dari web.
