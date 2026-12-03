# Top Up lewat Midtrans

Status: **Top Up dan Withdraw terpasang, menunggu kunci sandbox**. Tanpa `MIDTRANS_SERVER_KEY`, Top Up memakai mode mock (langsung berhasil). Tanpa `IRIS_CREATOR_KEY`, Withdraw memakai mode mock (langsung dianggap terkirim).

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

# Withdraw (payout) lewat Midtrans Iris

## Cara kerja (`lib/payouts.ts`)
1. Pengguna menekan Withdraw. Server memeriksa KYC, rekening, minimum, lalu (mode Iris) **memvalidasi rekening** dan mencocokkan nama pemilik dengan data KYC.
2. Saldo dipotong **lebih dulu** dalam satu transaksi dengan syarat "saldo cukup" (klik ganda atau permintaan paralel tidak bisa menarik melebihi saldo). Dibuat baris `Payout` + Ledger `WITHDRAW`.
3. Payout dikirim ke Iris (status awal `queued`). Dengan `IRIS_APPROVER_KEY`, persetujuan dicoba otomatis; tanpa itu, **setujui manual di dashboard Iris** (kontrol manusia atas uang keluar).
4. Status berubah lewat notifikasi Iris (`/api/payments/iris/notify`, status selalu diambil ulang dari Iris), tombol "Cek status", dan cron harian `/api/cron/payouts`.

## Aturan uang
- **Refund hanya bila payout pasti gagal** (Iris menolak dengan 4xx, atau status `failed/rejected/error/cancelled`). Refund tepat sekali (`updateMany`) dan menulis Ledger `WITHDRAW_REFUND`.
- **Hasil tidak pasti** (timeout, 5xx, balasan tanpa `reference_no`) = status `UNKNOWN`: saldo tetap terpotong, **tidak ada refund otomatis**. Admin memeriksa dashboard Iris (cari catatan `SPC-WD-<id>`) lalu memilih "Gagal + refund" atau "Tandai selesai" di `/admin/uang`.
- Status Iris yang tidak dikenal, atau nominal yang tidak cocok, tidak mengubah apa pun dan hanya dicatat.
- Status final (`COMPLETED`/`FAILED`) tidak bisa berubah lagi. Maksimal 3 Withdraw aktif per pengguna.

## Setup sandbox Iris
1. Akun Iris sandbox dari Midtrans (kunci Iris terpisah dari Server Key Snap): kunci **Creator** dan, opsional, **Approver**.
2. Vercel env: `IRIS_CREATOR_KEY`, `IRIS_APPROVER_KEY` (opsional), `IRIS_IS_PRODUCTION=false`, `IRIS_WEBHOOK_TOKEN=<acak panjang>`.
3. Dashboard Iris: Notification URL = `https://superpowerchat.com/api/payments/iris/notify?token=<IRIS_WEBHOOK_TOKEN>`.
4. Isi saldo Iris (di sandbox ada simulator top up) supaya payout bisa diproses.
5. Siapkan satu akun KYC terverifikasi dengan rekening uji, lalu Withdraw Rp100.000.

## Yang BELUM terverifikasi (cek di sandbox pertama)
- Daftar status Iris dan bentuk notifikasinya: kode mengasumsikan `queued/approved/processed/completed/failed/rejected`; status lain dianggap tidak dikenal (aman, tapi payout akan menggantung sampai dicek manual).
- Apakah persetujuan via API butuh OTP. Bila ya, persetujuan otomatis gagal dan payout tetap `queued` sampai disetujui manual.
- Header `X-Idempotency-Key` dikirim, tetapi dukungan Iris untuk header itu belum dikonfirmasi. Pencegahan ganda yang utama ada di sisi kita (satu Payout per permintaan, tanpa retry otomatis).
- Biaya payout Iris ditanggung akun merchant; tidak dibebankan ke pengguna selain biaya Withdraw kita.

## Uji lokal
`scripts/test-iris.mjs` (Iris tiruan, 28 pemeriksaan: balapan saldo, refund sekali, UNKNOWN, status asing). Menguji logika kita, bukan Iris sungguhan.
