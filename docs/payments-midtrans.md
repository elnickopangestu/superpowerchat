# Top Up lewat Midtrans

Status: **terpasang, menunggu kunci sandbox**. Tanpa `MIDTRANS_SERVER_KEY`, aplikasi memakai top up tiruan lama (langsung berhasil). Withdraw masih tiruan (belum ada payout Midtrans/Iris).

## Cara kerja
1. Pengguna menekan Top Up → `POST /api/wallet/topup` membuat `PaymentOrder` (PENDING) dan transaksi Snap, lalu mengalihkan ke halaman bayar Midtrans (QRIS, VA, e-wallet, dll.).
2. Midtrans memanggil `POST /api/payments/midtrans/notify`. Server memeriksa tanda tangan SHA512, **menanyakan ulang status ke Midtrans**, lalu menerapkannya.
3. Saldo hanya bertambah saat status `settlement`/`capture`, tepat sekali: order diklaim lewat `updateMany(PENDING → PAID)` dalam satu transaksi database yang juga menulis baris Ledger `TOPUP`.
4. Kembali dari Midtrans (`/wallet?order=...`) dan tombol "Cek status" memanggil `syncOrder` (idempotent) kalau notifikasi terlambat.

## Setup sandbox
1. Daftar di dashboard.sandbox.midtrans.com (akun perorangan bisa: KTP + NPWP).
2. Settings → Access Keys: salin **Server Key** dan **Client Key** (sandbox).
3. Vercel → Project → Settings → Environment Variables (Production dan Preview):
   - `MIDTRANS_SERVER_KEY` = `SB-Mid-server-...`
   - `MIDTRANS_CLIENT_KEY` = `SB-Mid-client-...` (disimpan, belum dipakai)
   - `MIDTRANS_IS_PRODUCTION` = `false`
   - `NEXTAUTH_URL` harus berisi domain yang benar (dipakai untuk URL kembali).
4. Dashboard Midtrans → Settings → Configuration → **Payment Notification URL**: `https://superpowerchat.com/api/payments/midtrans/notify`
5. Dashboard → Settings → Snap Preferences: aktifkan QRIS, VA, GoPay; **matikan kartu kredit** (biaya 2,9% + Rp2.000).
6. Redeploy, lalu coba Top Up Rp25.000 dengan simulator sandbox (docs.midtrans.com → simulator).

## Sebelum produksi sungguhan
- Daftarkan akun produksi, ganti kunci ke `Mid-server-...`, `MIDTRANS_IS_PRODUCTION=true`.
- **Matikan mode mock di produksi.** Selama kunci kosong, Top Up memberi saldo gratis dan Withdraw palsu. Jangan buka ke publik tanpa kunci.
- Minimum top up bawaan sekarang **Rp50.000** (biaya VA Rp4.000 = 8%; di Rp10.000 jadi 40%). Bisa diubah di `/admin/uang`.
- Pastikan kategori bisnis ("pembayaran jasa balasan chat") disetujui Midtrans, dan konsultasikan status Kredit (uang di muka) ke konsultan hukum pembayaran: PBI 20/6/PBI/2018 tentang uang elektronik.
- Refund/chargeback dari Midtrans diabaikan otomatis (status `IGNORE`); admin harus mengoreksi saldo manual lewat `/admin/uang`.
- Withdraw nyata butuh produk Payouts (Iris) dan alur status serupa. Belum dibangun.

## Uji lokal tanpa kunci
Lihat kepala `scripts/test-midtrans.mjs` (server Midtrans tiruan, 19 pemeriksaan). Skrip ini menguji logika kita, bukan Midtrans sungguhan.
