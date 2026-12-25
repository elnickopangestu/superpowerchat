# Superpowerchat — MVP (PRD V1.3)

Web app marketplace Support: Supporter mengirim Support ke Creator, wajib dibalas 24 jam atau uang kembali 100%.
Fee platform 20% · Creator 80% · Seluruh UI Bahasa Indonesia.

## Stack

- **Next.js 14 App Router** (TypeScript) + **Tailwind CSS** (komponen UI gaya shadcn/ui di `components/ui/`)
- **Prisma ORM** + database (MVP lokal: **SQLite** siap jalan; produksi: **PostgreSQL** Supabase/Neon — varian skema disediakan)
- **NextAuth.js** — session JWT, login email+password, provider Google aktif otomatis bila env diisi
- **Mock DOKU** — `lib/doku-mock.ts` (`dokuCheckout`, `dokuPayout`, `dokuRecurring`). Tidak ada panggilan API DOKU asli; untuk produksi tinggal ganti 1 file ini.
- State: Server Components untuk data + fetch API routes untuk mutasi.

## Menjalankan di localhost:3000

```bash
npm install          # sekaligus prisma generate
npm run db:push      # buat prisma/dev.db (SQLite)
npm run db:seed      # data demo: 12 creator, 4 supporter, 47 Support, Global Support, PRO
npm run dev          # buka http://localhost:3000
```

Database demo (`prisma/dev.db`) sudah ter-seed di dalam proyek — `npm run dev` langsung jalan tanpa langkah db.

### Akun demo (password semua: `password123`)

| Email | Peran |
| --- | --- |
| `budi@demo.id` | Creator GAMING, Verified ✓, PRO (harga 25rb) |
| `sinta@demo.id` | Creator GAMING Verified ✓ (harga 500rb) |
| `dewi@demo.id` | Creator EDUKASI (belum verified, harga 50rb) |
| `andi@demo.id` | Supporter (saldo 5jt) |
| `rina@demo.id` | Supporter |

## Struktur penting

```
prisma/schema.prisma            # skema aktif (SQLite) — model sesuai PRD + passwordHash & category
prisma/schema.postgres.prisma   # varian produksi PostgreSQL (Supabase/Neon)
lib/ledger.ts                   # OTAK KEUANGAN: topUp, sendSupport, replySupport,
                                #   checkExpiredSupports, withdraw, createGlobalSupport
lib/filter.ts                   # isSpam() + validateMessage() — filter judi/porn/link/no. HP
lib/doku-mock.ts                # mock pembayaran (ganti ke API asli di sini)
lib/leaderboard.ts              # agregasi Top Creator/Supporter + poin Support War
app/api/cron/expired/route.ts   # cron refund 24 jam (Vercel Cron tiap 5 menit, vercel.json)
scripts/test-flows.mjs          # uji end-to-end semua acceptance criteria
```

## Logika keuangan (semua di `lib/ledger.ts`)

- **Beli Kredit** — satu-satunya uang masuk: `dokuCheckout` (mock) → `kreditTersedia += amount` → Ledger `TOPUP`.
- **Kirim Support** — HANYA database: validasi (≥ Rp 1.000, saldo cukup, pesan lolos filter, > Rp 500.000 wajib receiver Verified) → `kreditTersedia -= amount`, `kreditTerkunci += amount` → Ledger `SUPPORT_SENT`.
- **Balas Support** — sender `kreditTerkunci -= amount`; receiver `kreditTersedia += 80%`; fee 20% dicatat di Ledger `FEE` milik akun PLATFORM; Ledger receiver `SUPPORT_RECEIVED`.
- **Expired/Refund** — cron 5 menit: Support `WAITING` lewat 24 jam → `EXPIRED`, kredit kembali 100% → Ledger `REFUND`.
- **Cairkan Kredit** — min Rp 100.000, wajib KYC `VERIFIED`, biaya = biaya gateway termasuk PPN, ditanggung Creator (gratis utk PRO; lihat `lib/withdraw-fee.ts`), `dokuPayout` (mock), Ledger `WITHDRAW`.
- **Global Support** — per Creator ≥ Rp 1.000, total ≥ Rp 10.000; target sesuai kategori (ALL/GAMING/MASAK/EDUKASI/MUSIK/BISNIS/PRO_ONLY/RANDOM), sisa budget tidak habis dibulatkan (`floor(total/per)`).
- Tidak ada tabel DOKU Sub Account. Semua perubahan kredit WAJIB menulis baris Ledger (aturan PRD section 3).

## Testing

```bash
npm run build && npm run start   # terminal 1 (port 3000)
npm run test:flows               # terminal 2 → 55 assertion PASS
```

Mencakup semua acceptance criteria PRD V1.3 section 9: register/login, top up mock, set harga, kirim/balas support (80/20 di Ledger), refund otomatis 24 jam (simulasi `expiresAt` mundur 1 menit), withdraw + KYC, Global Support 10 creator, leaderboard, Support War, KYC → centang biru, PRO Rp 50.000, filter kata terlarang.

## Ganti ke PostgreSQL (Supabase/Neon) & deploy Vercel

> **Panduan lengkap ada di [DEPLOY.md](./DEPLOY.md).** Cara tercepat:
> `bash scripts/deploy-vercel.sh "postgresql://...?sslmode=require"` — login, push DB, seed, env, deploy otomatis.
> Alternatif self-host: `Dockerfile` tersedia (jalur Docker/VPS).

1. `cp prisma/schema.postgres.prisma prisma/schema.prisma` (model identik, hanya provider berubah).
2. Isi `DATABASE_URL` di `.env` dengan connection string Neon/Supabase, lalu `npx prisma db push && npm run db:seed`.
3. Set `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, (opsional) `GOOGLE_CLIENT_ID/SECRET` dan `CRON_SECRET` di Vercel env.
4. Push ke GitHub → import ke Vercel. Cron refund otomatis terpasang via `vercel.json` (`/api/cron/expired`, tiap 5 menit).
5. Saat produksi: ganti `lib/doku-mock.ts` dengan integrasi DOKU asli — signature sama, tidak ada file lain yang berubah.

## Keputusan implementasi (deviasi kecil dari PRD, terdokumentasi)

- `User.passwordHash` & `User.category` ditambahkan (dibutuhkan login credentials & fitur kategori leaderboard/target Global Support). Kategori dipilih saat register.
- PRO withdraw gratis sepenuhnya (implementasi "Withdraw Gratis 1x"); non-PRO membayar biaya gateway (Xendit 1% min Rp2.500 + Rp4.000, + PPN; Iris tetap, diatur di /admin/uang).
- Pembayaran PRO via Mock DOKU Recurring langsung (di luar Kredit) — dicatat di Ledger `PRO_PAYMENT` tanpa mengubah saldo.
- `/admin` (opsional di PRD) tidak dibuat; data fee platform sudah tersedia via Ledger `FEE`.
- Kata "donasi/sumbangan" hanya muncul di kalimat footer wajib PRD section 6 (negasi), daftar filter `lib/filter.ts`, dan skrip uji — tidak ada di UI lain (terverifikasi grep).
- Upload foto KTP/selfie/banner di MVP disimpan sebagai data-URL (maks 400KB) — produksi sebaiknya pakai object storage.
