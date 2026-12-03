# Aplikasi web

Tata letak superpowerchat.com di browser. Semua warna, ukuran, dan jarak memakai token; breakpoint ada di `bp-sm` sampai `bp-2xl`.

## Kerangka

- Sidebar kiri (`WebNav`, lebar `sidebar-w` 264px) dan top bar (`topbar-h` 64px) selalu terlihat. Konten di tengah dengan lebar maksimal `content-max` (1200px), gutter `space-6`, dan berada di tengah pada layar lebih lebar.
- Di bawah `bp-lg` (1024px) sidebar menyusut ke ikon (`sidebar-w-collapsed`); di bawah `bp-md` (768px) menjadi laci yang dibuka dari top bar, dan halaman memakai pola mobile.
- Kisi konten 12 kolom dengan celah `space-6`. Kartu statistik 3 atau 4 kolom, daftar dua kolom (2fr dan 1fr).

## Pola halaman

- **Ruang live**: stage 16:9 di kiri dengan kartu info di bawahnya, panel live chat tetap `chat-w` (400px) di kanan. Di bawah `bp-lg` panel chat pindah ke bawah stage. Tombol "Kirim Super Chat" (`primary`) di baris info kreator; tangga tingkat nominal di bawahnya.
- **Dasbor kreator**: judul `h1` dan segmented rentang waktu, deretan `StatCard`, lalu grafik dan daftar Super Chat terbaru. Satu `primary` saja di halaman (misalnya "Tarik saldo").
- **Jelajah**: baris chip kategori, kisi kartu kreator 3 sampai 4 kolom (`bp-sm` 2 kolom).
- **Pengaturan**: daftar `ListRow` dalam kolom 640px, bagian dipisah `space-8`.

## Interaksi

- Hover menaikkan latar satu langkah (`surface-sunken` untuk ghost dan nav). Seluruh elemen bisa dijangkau dengan Tab; urutan fokus mengikuti urutan baca; `shadow-focus` selalu terlihat.
- Tabel dan daftar panjang memakai baris 56 sampai 64px, kolom nominal rata kanan dengan `amount` (mono).
- Modal untuk konfirmasi singkat (maks 420px), bukan untuk alur panjang. Toast muncul di kanan bawah selama 4 detik.
- Live chat menempel di dasar saat pengguna di posisi bawah; bila pengguna menggulir ke atas, hentikan gulir otomatis dan tampilkan pil "Pesan baru".

## Hindari

- Dua tombol `primary` dalam satu pandangan; sidebar dengan lebih dari 6 tujuan; warna `tier-N` di luar Super Chat; kartu di dalam kartu; teks di atas gambar tanpa `overlay`.
