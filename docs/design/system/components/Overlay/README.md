# Overlay

Modal (`spc-modal`, tengah, `radius-xl`), bottom sheet (`spc-sheet`, mobile, sudut atas `radius-xl`, pegangan 40x4), toast, dan banner. Latar belakang memakai `overlay` (`spc-scrim`).

- Bottom sheet untuk alur di mobile (kirim Super Chat, pilih metode bayar); modal untuk konfirmasi singkat di web. Satu tombol `primary` di dalamnya; aksi batal memakai `ghost`.
- Toast: pil `ink` dengan `ink-inverse`, muncul 4 detik di dasar layar (di atas tab bar), tidak membawa aksi penting.
- Banner membawa ikon dan kalimat; `info`, `success`, `warning`, `danger`. Pesan error menjelaskan cara memperbaiki.
- Fokus dikunci di dalam modal dan sheet; Esc menutup. Konsumen menyediakan perangkap fokus dan z-index (`z-modal`, `z-toast`).
