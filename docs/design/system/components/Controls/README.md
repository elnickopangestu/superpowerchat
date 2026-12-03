# Controls

Switch, checkbox, radio, segmented control, dan tabs. Keadaan aktif selalu `primary` (coral) dengan tanda `on-primary`, bukan hanya perubahan posisi.

- Switch untuk pengaturan yang langsung berlaku (notifikasi, tema). Checkbox untuk pilihan yang dikirim bersama formulir. Radio untuk satu pilihan dari beberapa.
- `spc-seg` untuk 2 sampai 4 filter yang setara; `spc-tabs` (garis bawah coral) untuk berpindah bagian halaman.
- Setiap kontrol dibungkus `label`; area sentuh minimal 44px lewat padding label.
- Konsumen mengatur `aria-selected` atau `aria-pressed` dan logikanya.
