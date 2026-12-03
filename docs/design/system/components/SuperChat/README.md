# SuperChat

Pesan berbayar yang tampil menyala di live chat. Warna menunjukkan tingkat nominal, bukan dekorasi: `data-tier="1"` sampai `"7"` memetakan ke `tier-1` sampai `tier-7`, teksnya `on-tier-N`, sama di tema dark dan light.

- Tingkat awal (bisa diubah): 1 mulai Rp5.000, 2 Rp20.000, 3 Rp50.000, 4 Rp100.000, 5 Rp250.000, 6 Rp500.000, 7 Rp1.000.000. `SuperpowerChat.tierFor(nominal)` mengembalikan tingkatnya.
- Susunan: avatar terbalik (lingkaran `on-tier`, inisial warna tingkat), nama `caption`-bold, nominal `amount` mono, lalu pesan `body`. Nominal selalu tertulis; warna tidak boleh menjadi satu-satunya penanda (cyan, hijau, dan oranye punya kecerahan yang mirip).
- `spc-sc--compact` (pil) untuk Super Chat yang disematkan di atas chat atau di daftar ringkas.
- Jangan memakai warna tingkat di luar Super Chat dan penanda nominal.
- Konsumen menyediakan nama, nominal terformat, pesan (sudah dibersihkan), dan inisial atau foto.
