# Aplikasi mobile

Tata letak aplikasi iOS dan Android. Lebar rancangan `phone-w` (390px); semua layar harus tetap rapi sampai 320px.

## Kerangka

- Gutter `space-4`. Hormati safe area atas dan bawah. Judul layar `h2` di kiri dengan aksi ikon di kanan; tombol kembali berupa ikon `back` (44px).
- Navigasi utama: `TabBar` mengambang (Beranda, Jelajah, Dompet, Profil), `tabbar-h` 64px, jarak 14px dari dasar ditambah safe area. Tab bar disembunyikan di ruang live dan di dalam alur pembayaran.
- Isi yang bisa digulir diberi padding bawah setinggi tab bar ditambah `space-4` agar tidak tertutup.

## Layar inti

- **Splash dan onboarding**: latar `splash`, nama dalam `display-md`, satu kalimat, dua tombol di dasar: "Daftar sekarang" (putih berisi, teks `splash`) dan "Masuk" (garis putih). Teks selalu `on-splash`.
- **Ruang live**: stage 16:9 di atas, live chat di bawah dengan baris `spc-line` dan `SuperChat`, composer di dasar dengan tombol "Super Chat" (`primary`, `btn--sm`). Papan ketik menggeser composer, bukan menimpanya.
- **Kirim Super Chat**: bottom sheet (`Overlay`) setinggi isi, berisi `AmountPicker` (label ringkas "Rp50rb" di kisi 3 kolom), kolom pesan, dan satu tombol `primary` lebar penuh dengan nominal penuh ("Kirim Rp50.000"). Setelah berhasil: toast dan Super Chat langsung tampil di chat.
- **Profil dan pengaturan**: kartu saldo (`amount-lg`, tombol "Tarik saldo"), lalu `ListRow` dalam satu daftar. Pengaturan tema memakai segmented Gelap dan Terang.

## Interaksi

- Area sentuh 44px; jarak antartombol kecil (36px) minimal 8px. Gestur geser ke bawah menutup sheet; selalu ada tombol tutup atau area di luar sheet sebagai alternatif.
- Bottom sheet masuk 240ms ease-out; Super Chat baru geser naik. Hormati pengaturan "kurangi gerak" perangkat.
- Haptik ringan saat Super Chat berhasil terkirim; tidak ada getaran untuk pesan biasa.

## Hindari

- Lebih dari empat tab; sheet yang menumpuk sheet; teks di bawah 12px; mengandalkan warna tingkat saja untuk membedakan nominal; ikon tanpa label di tab bar.
