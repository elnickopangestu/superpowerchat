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

# Top Up lewat Xendit (QRIS dan metode lain)

Status: **Top Up terpasang, menunggu kunci test Xendit.** Withdraw lewat Xendit BELUM dibangun (field payout bank Indonesia di API v3 dan satuan nominal belum terverifikasi; lihat bawah).

## Pemilihan penyedia
`XENDIT_SECRET_KEY` terisi -> Top Up lewat Xendit. Bila tidak, `MIDTRANS_SERVER_KEY` -> Midtrans. Bila keduanya kosong -> mock. Order lama tetap diproses oleh penyedianya sendiri (kolom `PaymentOrder.provider`).

## Cara kerja (`lib/xendit.ts`, `lib/payments.ts`)
1. Top Up membuat `PaymentOrder` lalu **Payment Session** Xendit (`POST /sessions`, mode `PAYMENT_LINK`, IDR, country ID). Pengguna diarahkan ke `payment_link_url` (halaman bayar Xendit). `reference_id` = `SPC-<orderId>`, id sesi disimpan di `gatewayRef`.
2. Webhook `payment_session.completed/expired` ke `/api/payments/xendit/notify`: header `x-callback-token` harus cocok dengan `XENDIT_WEBHOOK_TOKEN` (tanpa token = tolak 401).
3. Isi webhook **tidak dipercaya**: status diambil ulang lewat `GET /sessions/{id}`; `reference_id` sesi harus cocok dengan order dan nominal sesi harus sama dengan order.
4. `COMPLETED` menambah Kredit tepat sekali (klaim `PENDING -> PAID` atomik), menulis Ledger `TOPUP`. `EXPIRED/CANCELED` menutup order. Status tak dikenal tidak mengubah apa pun.

## Setup (sandbox/test)
1. Dashboard Xendit mode **Test** -> Settings -> API Keys: buat secret key (izin untuk Payment Sessions). Jangan kirim kunci ke chat.
2. Vercel env: `XENDIT_SECRET_KEY`, `XENDIT_WEBHOOK_TOKEN` (token dari Settings -> Webhooks di dashboard), opsional `XENDIT_ALLOWED_CHANNELS` (mis. `QRIS`), `XENDIT_SESSION_MINUTES` (default 120).
3. Dashboard Xendit -> Webhooks: isi URL event Payment Session dengan `https://superpowerchat.com/api/payments/xendit/notify`.
4. Top Up Rp50.000, bayar lewat simulasi di halaman test Xendit, cek saldo dan Ledger.

## Yang BELUM terverifikasi
- Kunci/izin API dan nama kode kanal (`allowed_payment_channels`) di akunmu; bentuk webhook dibaca dari docs, belum dicoba live.
- Apakah Payment Session aktif di akun test tanpa langkah tambahan.
- Mode live butuh verifikasi bisnis Xendit (syarat dokumen belum dicek).
- **Withdraw via Xendit:** `POST /v3/payouts` mewajibkan `recipient` (type, relationship, address), `source_of_fund`, `purpose_code`, `routing_type_1/value_1`; nilai routing untuk bank Indonesia ada di "Dynamic Schema Sheet" (tabel Airtable) dan satuan nominal v3 ("minor units") perlu dipastikan di sandbox sebelum kode payout ditulis.

## Uji lokal
`scripts/test-xendit.mjs` (Xendit tiruan, 23 pemeriksaan: token webhook, webhook palsu, ganda/paralel, nominal, kepemilikan, referensi/id sesi tidak cocok, status asing). Menguji logika kita, bukan Xendit sungguhan.

# Pengaturan API lewat panel admin (/admin/api)

Kunci Xendit, Midtrans, dan Iris bisa diisi di **Panel Admin -> Pengaturan API**, tanpa Vercel.

- **Prioritas:** nilai panel menimpa env; bila kosong dipakai env (env lama tetap berfungsi). Perubahan berlaku dalam ±15 detik (cache per instance).
- **Penyimpanan (`lib/credentials.ts`):** tabel `Setting`, kunci `cred.<penyedia>.<field>`. Nilai rahasia dienkripsi AES-256-GCM dengan kunci turunan dari `CREDENTIALS_ENCRYPTION_KEY` (atau `NEXTAUTH_SECRET` bila tidak ada). **Jangan mengganti kunci enkripsi itu** setelah menyimpan: nilai lama tidak bisa dibaca dan panel menandainya "rusak" (isi ulang). Disarankan menetapkan `CREDENTIALS_ENCRYPTION_KEY` khusus di Vercel sekali saja.
- **Tidak bocor:** nilai rahasia tidak pernah dikirim ke browser (hanya status dan 4 karakter terakhir), tidak masuk URL, dan tidak masuk Log Aktivitas (hanya nama field: `API_KEYS_UPDATE`).
- **Perlindungan perubahan:** setiap simpan wajib password admin (mengganti kunci payout bisa mengalihkan uang). Hanya role ADMIN (dicek ulang ke DB), non-admin mendapat 404.
- **Tes koneksi:** tombol per penyedia memanggil endpoint baca-saja (Xendit `/balance`, Midtrans status order fiktif, Iris daftar bank). Hanya memastikan kunci diterima.
- Opsi yang tetap dari env saja (untuk uji lokal): `MIDTRANS_SNAP_URL`, `MIDTRANS_API_URL`, `IRIS_API_URL`, `XENDIT_API_URL`.
- Tes: `npx --yes tsx scripts/test-credentials.ts` (21 pemeriksaan: enkripsi, GCM, prioritas panel/env, tidak bocor, validasi).

## Withdraw lewat Xendit (belum diverifikasi di sandbox)

- Aktifkan di **Admin → Pengaturan API → Xendit → "Withdraw lewat Xendit" = true** (default mati). Dengan itu Withdraw memakai Xendit; bila mati, Iris (jika ada kuncinya), selain itu mock.
- Format: `POST /v2/payouts` `{reference_id: "SPC-WD-<id>", channel_code: "ID_BCA", channel_properties: {account_holder_name, account_number}, amount (Rupiah utuh), currency: "IDR"}` dengan header `Idempotency-key`. Format ini diambil dari spesifikasi pihak ketiga dan belum dicocokkan dengan sandbox; uji dulu dengan nominal kecil.
- Webhook: pasang `https://<domain>/api/payments/xendit/payout-notify` (event Payout) di dashboard Xendit; token sama dengan webhook Top Up. Status selalu diambil ulang dari `GET /v2/payouts/{id}`.
- Aturan uang sama dengan Iris: hanya penolakan 4xx yang jelas yang me-refund otomatis; respons tak pasti = UNKNOWN (admin memutuskan di `/admin/uang`); REVERSED dan status asing tidak mengubah apa pun; nominal dari Xendit harus sama dengan nominal kita.
- Xendit tidak punya validasi nama rekening: hanya kode bank yang dicek (BCA, BNI, BRI, Mandiri, Permata, CIMB, BSI, BTN, Danamon, Maybank). id payout disimpan di kolom `Payout.irisRef`.
- Uji logika: `scripts/test-xendit-payout.mjs` (Xendit tiruan, port 4013).
