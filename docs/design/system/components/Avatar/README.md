# Avatar

Lingkaran 24, 32, 40 (default), 56, atau 96px. Foto kreator mengisi lingkaran penuh; bila belum ada foto, tampilkan inisial di atas salah satu warna `tier-N` dengan teks `on-tier-N` (`data-c="1"` sampai `"7"`), dipilih dari id pengguna agar tetap sama.

- `spc-avatar--live` menambah cincin `primary` hanya saat kreator sedang live.
- Tumpukan (`spc-avatars`) maksimal 4 lingkaran; yang terakhir menunjukkan sisa ("+8").
- Konsumen menyediakan foto atau inisial dan `alt` atau `aria-label` berisi nama.
