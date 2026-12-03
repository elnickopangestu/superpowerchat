# Button

Tombol berbentuk pil dengan tinggi 44px (`touch-target`), label kata kerja dalam sentence case: "Kirim Super Chat", "Tarik saldo".

- Satu `spc-btn--primary` (coral) per layar atau per kartu. Ini aksi utamanya, biasanya kirim Super Chat atau ikuti.
- `spc-btn--accent` (biru) untuk aksi sistem seperti Masuk. `spc-btn--outline` untuk aksi kedua, `spc-btn--soft` dan `spc-btn--ghost` untuk aksi tersier.
- `spc-btn--danger` hanya untuk aksi merusak, selalu dengan ikon dan kata ("Hapus akun").
- Ukuran: `--sm` 36px (hanya bila jaraknya 8px atau lebih), default 44px, `--lg` 52px untuk CTA satu lebar penuh di mobile (`--block`).
- Tombol ikon wajib punya `aria-label`. Status memuat: `aria-busy="true"`; jangan ganti labelnya.
- Konsumen menyediakan teks label dan ikon; fokus keyboard memakai `shadow-focus`, jangan dimatikan.
