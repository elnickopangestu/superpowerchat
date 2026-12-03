# AmountPicker

Kisi 3 kolom nominal siap pakai plus kolom nominal bebas. Tiap pilihan menampilkan titik warna tingkatnya sehingga penonton melihat seperti apa Super Chat-nya.

- Yang terpilih: `aria-pressed="true"`, garis 2px `primary`, latar `primary-soft`, `shadow-glow`. Hanya satu pilihan aktif; mengetik nominal bebas melepas pilihan.
- Tombol kirim satu lebar penuh, label memuat nominal terformat ("Kirim Rp50.000"). Ini satu-satunya `primary` di sheet.
- Konsumen menyediakan nominal minimal, batas atas, dan metode bayar. Format dengan `SuperpowerChat.formatIDR`.
