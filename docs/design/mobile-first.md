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
