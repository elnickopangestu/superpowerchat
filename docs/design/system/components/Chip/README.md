# Chip dan Badge

Chip (`spc-chip`) adalah filter yang bisa ditekan; terpilih = isi `ink` dengan teks `ink-inverse`. Badge (`spc-badge`) adalah label status kecil, huruf kapital 11px.

- `spc-badge--live` (coral) hanya untuk siaran yang sedang berlangsung. Badge status (`success`, `warning`, `danger`) selalu membawa ikon dan kata, tidak hanya warna.
- `spc-count` untuk jumlah notifikasi; tampilkan "99+" bila lebih dari 99.
- Konsumen menyediakan teks, ikon, dan `aria-pressed` pada chip.
