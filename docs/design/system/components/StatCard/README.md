# StatCard

Kartu angka untuk dasbor kreator: label `caption`, nilai `amount-lg` atau 28px mono, lalu perubahan.

- Perubahan selalu ditulis dengan kata dan ikon ("Naik 12% dari minggu lalu"); `success` dan `danger` tidak boleh menjadi satu-satunya pembeda.
- Grafik batang memakai `accent` untuk batang yang disorot dan `accent-soft` untuk sisanya; beri `role="img"` dan `aria-label` yang menyebut puncaknya.
- Konsumen menyediakan angka yang sudah diformat (`SuperpowerChat.formatIDR`, `formatCompact`).
