# ChatBubble

Dua pola chat. **Pesan pribadi**: gelembung `spc-msg` (masuk: `surface-raised` dengan `border`; keluar: `primary` dengan `on-primary`), `radius-lg` dengan sudut ekor `radius-xs`, maksimal 85% lebar, waktu `caption` di bawah. **Live chat**: baris `spc-line` tanpa gelembung agar padat; nama kreator memakai `primary-ink`, penonton `ink-muted`.

- `spc-composer` adalah pil dengan tombol kirim di dalamnya. Di live chat, tombol di composer adalah "Super Chat" (`primary`); mengirim pesan biasa memakai tombol Enter atau ikon kirim.
- Pesan baru masuk dengan geser naik 240ms; hormati `prefers-reduced-motion`.
- Konsumen menyediakan daftar pesan, pembatasan laju, dan moderasi.
