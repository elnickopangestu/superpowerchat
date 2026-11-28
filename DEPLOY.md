# Panduan Deploy — Superpowerchat

MVP ini butuh 3 hal agar live: **hosting Node.js** (Vercel), **database** (Neon/Supabase PostgreSQL gratis), dan **env vars**. Ada dua jalur:

---

## Jalur A — Vercel + Neon/Supabase (rekomendasi, gratis)

Cara tercepat: satu skrip yang melakukan semuanya (login, link, push DB, seed, env, deploy):

```bash
npm install
bash scripts/deploy-vercel.sh "postgresql://user:pass@host/db?sslmode=require"
```

Mendapatkan `DATABASE_URL` gratis:
- **Neon**: buka neon.tech → New Project → salin *Connection string* (akhirnya `?sslmode=require`).
- **Supabase**: buka project → Settings → Database → *Connection string → URI* (ganti `[YOUR-PASSWORD]`).

Skrip melakukan: swap skema ke PostgreSQL → `prisma db push` (+ seed demo bila mau) → kembalikan skema SQLite untuk dev lokal → set env (`DATABASE_URL`, `NEXTAUTH_SECRET`, `CRON_SECRET`) → `vercel deploy --prod`.

**Langkah manual terakhir** (sekali saja, setelah tahu domain-nya):

```bash
printf 'https://nama-app.vercel.app' | npx vercel@latest env add NEXTAUTH_URL production
npx vercel@latest deploy --prod --yes
```

**Cron refund 24 jam** sudah terpasang otomatis via `vercel.json` (`/api/cron/expired` tiap 5 menit). Vercel mengirim header `Authorization: Bearer $CRON_SECRET` secara otomatis karena `CRON_SECRET` diset. Uji manual:

```bash
curl https://nama-app.vercel.app/api/cron/expired -H "Authorization: Bearer <CRON_SECRET>"
```

**Login Google (opsional):** buat OAuth Client di console.cloud.google.com (Redirect URI: `https://nama-app.vercel.app/api/auth/callback/google`), lalu:

```bash
npx vercel@latest env add GOOGLE_CLIENT_ID production
npx vercel@latest env add GOOGLE_CLIENT_SECRET production
```

Setelah env Google diisi, tombol/registrasi Google otomatis aktif di halaman login (provider terdeteksi dari env — tidak perlu ubah kode).

## Jalur B — Self-host Docker (VPS / server sendiri)

```bash
docker build -t superpowerchat .
docker run -d --name spc -p 3000:3000 -v spc_data:/app/prisma/data superpowerchat
docker exec -it spc node prisma/seed.mjs   # data demo (opsional)
# buka http://IP-SERVER:3000 — ganti NEXTAUTH_URL & NEXTAUTH_SECRET via -e untuk produksi
```

Untuk Postgres di produksi: `cp prisma/schema.postgres.prisma prisma/schema.prisma` sebelum build, lalu jalankan dengan `-e DATABASE_URL="postgresql://..."`.

## Jalur C — Deploy via sandbox z.ai (mode token, tanpa install apa pun)

Tombol **Publish** di workspace hanya mendukung halaman statis — aplikasi fullstack ini butuh deploy Node + database sungguhan. Tanpa install apa pun di komputer: tempelkan dua hal ini ke chat agent, lalu minta "deploy sekarang":

1. **Vercel token** — vercel.com → klik avatar → *Account Settings* → *Tokens* → *Create Token*.
2. **DATABASE_URL Postgres gratis** — neon.tech → *New Project* → salin *Connection string*.

Agent menjalankan:

```bash
bash scripts/deploy-vercel-ci.sh <vercel_token> "postgresql://...?sslmode=require" seed
```

Skrip otomatis: link proyek → push skema Postgres (+ seed) → set semua env → deploy produksi → deteksi URL → set `NEXTAUTH_URL` → deploy ulang → verifikasi HTTP. Setelah live, **revoke token** di dashboard Vercel (praktik keamanan yang baik).

## Referensi environment variables

| Variabel | Wajib? | Isi |
| --- | --- | --- |
| `DATABASE_URL` | ✅ | `postgresql://...?sslmode=require` (produksi) atau `file:./dev.db` (lokal) |
| `NEXTAUTH_SECRET` | ✅ | `openssl rand -base64 32` |
| `NEXTAUTH_URL` | ✅ (produksi) | `https://nama-app.vercel.app` |
| `CRON_SECRET` | opsional | `openssl rand -hex 16` — kalau diset, endpoint cron wajib bearer token |
| `PREVIEW_COOKIES` | opsional | `1` hanya bila aplikasi di-embed dalam iframe preview https (mis. preview z.ai) — tanpa ini login di iframe tidak menempel |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | opsional | OAuth Google |

## Checklist setelah live

1. Buka `https://domain` — landing tampil dengan leaderboard terisi.
2. Register → `Beli Kredit` Rp 200.000 → kirim Support ke `@budi` → login `budi@demo.id` (lokal) atau akun baru lain → balas di Dashboard → cek fee 80/20 di Wallet.
3. Biarkan 1 Support tanpa balasan 24 jam → cron refund → cek `Riwayat Kredit` muncul baris `REFUND`.
4. `Settings KYC` → submit → centang biru ✓ → `Cairkan Kredit`.

> Catatan: MVP memakai Mock DOKU — semua pembayaran langsung sukses tanpa uang riil. Saat produksi nyata, ganti `lib/doku-mock.ts` dengan API DOKU asli (signature fungsi sudah disamakan).
