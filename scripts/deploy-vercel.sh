#!/usr/bin/env bash
# ============================================================
# Deploy Superpowerchat ke Vercel + PostgreSQL (Neon / Supabase)
# Pakai:
#   bash scripts/deploy-vercel.sh "postgresql://user:pass@host/db?sslmode=require"
# Contoh Neon    : postgresql://user:pass@ep-xxx-123.aws.neon.tech/spc?sslmode=require
# Contoh Supabase: postgresql://postgres:pass@db.xxx.supabase.co:5432/postgres
# Prasyarat: Node 18+, sudah `npm install`, akun Vercel gratis.
# ============================================================
set -euo pipefail

DB_URL="${1:-}"
if [ -z "$DB_URL" ]; then
  echo "Pemakaian: bash scripts/deploy-vercel.sh \"postgresql://...\""
  exit 1
fi
case "$DB_URL" in
  postgresql://*) ;;
  *) echo "ERROR: DATABASE_URL harus diawali postgresql://"; exit 1 ;;
esac

cd "$(dirname "$0")/.."
V="npx --yes vercel@latest"

echo "==> [1/6] Pasang Vercel CLI"
$V --version >/dev/null

echo "==> [2/6] Login Vercel (ikuti instruksi di terminal/browser)"
$V login

echo "==> [3/6] Link proyek (nama: superpowerchat)"
$V link --yes

echo "==> [4/6] Skema PostgreSQL: generate client + db push + seed"
cp prisma/schema.prisma .schema-sqlite-backup.prisma
cp prisma/schema.postgres.prisma prisma/schema.prisma
export DATABASE_URL="$DB_URL"
npx prisma generate
npx prisma db push
read -rp "Isi data demo (12 creator, 47 Support)? [y/N] " ISI
if [ "${ISI:-n}" = "y" ]; then
  npm run db:seed
fi
cp .schema-sqlite-backup.prisma prisma/schema.prisma
rm .schema-sqlite-backup.prisma
npx prisma generate # kembalikan client SQLite untuk dev lokal

echo "==> [5/6] Set environment variables di Vercel"
NEXTAUTH_SECRET_VALUE="$(openssl rand -base64 32)"
CRON_SECRET_VALUE="$(openssl rand -hex 16)"
printf '%s' "$DB_URL" | $V env add DATABASE_URL production
printf '%s' "$NEXTAUTH_SECRET_VALUE" | $V env add NEXTAUTH_SECRET production
printf '%s' "$CRON_SECRET_VALUE" | $V env add CRON_SECRET production
echo "NEXTAUTH_SECRET = $NEXTAUTH_SECRET_VALUE  (simpan juga di password manager)"
echo "CRON_SECRET     = $CRON_SECRET_VALUE"
echo "Login Google (opsional): $V env add GOOGLE_CLIENT_ID production / GOOGLE_CLIENT_SECRET production"

echo "==> [6/6] Deploy produksi"
$V deploy --prod --yes

echo ""
echo "SELESAI ✅  Satu langkah manual terakhir (isi domain dari output di atas):"
echo "  https://...vercel.app → jalankan:  printf 'https://appkamu.vercel.app' | $V env add NEXTAUTH_URL production"
echo "  lalu re-deploy:  $V deploy --prod --yes"
echo "Cek cron refund 24 jam: curl https://appkamu.vercel.app/api/cron/expired -H \"Authorization: Bearer $CRON_SECRET_VALUE\""
