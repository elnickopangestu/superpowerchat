# Input

Kolom isian dengan latar `surface-sunken` dan garis `border-strong` (kontras 3:1). Fokus menampilkan garis `accent` plus `shadow-focus`.

- Selalu bungkus dengan `spc-field` agar label di atas, bantuan di bawah. Placeholder bukan pengganti label.
- Error: `aria-invalid="true"`, lalu `spc-field__error` dengan ikon dan kalimat yang bilang apa yang salah dan cara memperbaikinya.
- `spc-input--search` untuk pencarian (pil, ikon di kiri). `spc-amount-input` untuk nominal rupiah: prefiks "Rp", angka dalam `amount-lg` (mono), pemisah ribuan titik.
- Konsumen menyediakan `inputmode`, validasi, dan pemformatan; gunakan `SuperpowerChat.formatIDR`.
