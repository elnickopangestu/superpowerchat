# Superpowerchat — catatan untuk pengembang & asisten

## Aturan desain: MOBILE FIRST (wajib untuk setiap perubahan UI)

Pengguna utama memakai HP. Setiap perubahan desain dikerjakan mobile first:

1. **Rancang di 360–412px dulu**, lalu lebarkan. Kelas Tailwind tanpa prefix = mobile; `md:` / `lg:` = layar besar. Jangan menulis desktop dulu lalu "menambal" mobile.
2. **Uji sebelum selesai** di lebar 360 dan 412px (dan sekali di desktop). Pastikan:
   - tidak ada scroll horizontal (`document.documentElement.scrollWidth <= window.innerWidth`);
   - tidak ada elemen meluber dari kontainer; kolom konten memakai seluruh lebar layar;
   - target sentuh minimal 44×44px; teks isi minimal 15px;
   - bilah bawah tidak menutupi konten (padding bawah) dan menghormati `env(safe-area-inset-bottom)`.
3. Satu kolom di mobile; layout multi-kolom hanya mulai dari `md:`.
4. Tema gelap dan terang sama-sama dicek (token warna di `app/tokens.css`, jangan hex langsung).
5. Catat keputusan desain di `docs/design/` bila mengubah pola (nav, kartu, header).

Detail: `docs/design/mobile-first.md`.

## Teknis singkat
- Lokal: SQLite (`prisma/schema.prisma`); produksi: Postgres (`schema.postgres.prisma`). Ubah keduanya bersamaan.
- JANGAN `prisma db push` ke produksi; pakai migrasi tambahan (IF NOT EXISTS).
- Logo: `components/Logo.tsx` (`lib/brand.ts`); jangan ubah bentuk petir.

## Warna
Tampilan **monokrom (Ink)**; oranye logo (#FD5D01) hanya untuk logo dan titik aktif (`bg-brand`). Pakai token (`bg-primary`, `text-primary-ink`); lihat `docs/design/brand-colors.md`. Teks di atas tombol utama memakai `on-primary` (kebalikan warna tombol).

## Pembayaran
Top Up memakai Xendit (`XENDIT_SECRET_KEY`) atau Midtrans (`MIDTRANS_SERVER_KEY`) dan Withdraw memakai Iris (`IRIS_CREATOR_KEY`); tanpa kunci = mode mock. Lihat `docs/payments-midtrans.md`. Saldo hanya boleh bertambah lewat `applyGatewayStatus` dan `failPayout`/`requestWithdraw` (atomik, idempotent), selalu menulis Ledger. Jangan refund payout yang hasilnya tidak pasti (UNKNOWN) secara otomatis. Kunci gateway dibaca lewat `getCreds()` (`lib/credentials.ts`: panel admin /admin/api, cadangan env); nilainya dienkripsi, tidak boleh di-log, masuk audit, atau dikirim ke browser.
