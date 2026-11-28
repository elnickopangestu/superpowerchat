#!/usr/bin/env bash
# ============================================================
# Deploy Superpowerchat ke Vercel TANPA login interaktif (mode token).
# Bisa dijalankan dari sandbox z.ai — cukup token + DB URL.
# Pakai:
#   bash scripts/deploy-vercel-ci.sh <vercel_token> "postgresql://...?sslmode=require" [seed]
# Token  : vercel.com → Account Settings → Tokens → Create Token
# DB URL : neon.tech (gratis) atau supabase.com connection string
# ============================================================
set -euo pipefail

TOKEN="${1:-}"
DB_URL="${2:-}"
SEED="${3:-}"

if [ -z "$TOKEN" ] || [ -z "$DB_URL" ]; then
  echo "Pemakaian: bash scripts/deploy-vercel-ci.sh <vercel_token> \"postgresql://...\" [seed]"
  exit 1
fi
case "$DB_URL" in
  postgresql://*) ;;
  *) echo "ERROR: DB URL harus diawali postgresql://"; exit 1 ;;
esac

cd "$(dirname "$0")/.."
V="npx --yes vercel@latest"

echo "==> [1/6] Link proyek (token mode)"
$V link --yes --token "$TOKEN"

echo "==> [2/6] Skema PostgreSQL: generate client + db push + seed opsional"
cp prisma/schema.prisma .schema-sqlite-backup.prisma
cp prisma/schema.postgres.prisma prisma/schema.prisma
export DATABASE_URL="$DB_URL"
npx prisma generate
npx prisma db push
if [ "$SEED" = "seed" ]; then npm run db:seed; fi
cp .schema-sqlite-backup.prisma prisma/schema.prisma
rm .schema-sqlite-backup.prisma
npx prisma generate # kembalikan client SQLite untuk dev lokal

echo "==> [3/6] Set environment variables di Vercel"
NEXTAUTH_SECRET_VALUE="$(openssl rand -base64 32)"
CRON_SECRET_VALUE="$(openssl rand -hex 16)"
add_env() {
  printf '%s' "$2" | $V env add "$1" production --token "$TOKEN" 2>/dev/null \
    || echo "    ($1 sudah ada — dilewati)"
}
add_env DATABASE_URL "$DB_URL"
add_env NEXTAUTH_SECRET "$NEXTAUTH_SECRET_VALUE"
add_env CRON_SECRET "$CRON_SECRET_VALUE"
echo "    CRON_SECRET = $CRON_SECRET_VALUE (simpan di password manager)"

echo "==> [4/6] Deploy produksi (tahap 1)"
$V deploy --prod --yes --token "$TOKEN" > /tmp/vercel-deploy-1.log 2>&1 || { cat /tmp/vercel-deploy-1.log; exit 1; }
APP_URL="$(grep -oE 'https://[a-zA-Z0-9.-]*\.vercel\.app' /tmp/vercel-deploy-1.log | head -1)"
if [ -z "$APP_URL" ]; then
  echo "    URL tidak ketemu, akhir log:"; tail -5 /tmp/vercel-deploy-1.log; exit 1
fi
echo "    URL: $APP_URL"

echo "==> [5/6] Set NEXTAUTH_URL + deploy ulang"
add_env NEXTAUTH_URL "$APP_URL"
$V deploy --prod --yes --token "$TOKEN"

echo "==> [6/6] Verifikasi"
sleep 5
CODE="$(curl -s -o /dev/null -w '%{http_code}' "$APP_URL/")"
echo "    GET $APP_URL/ → HTTP $CODE"

echo ""
echo "SELESAI ✅  Aplikasi live di: $APP_URL"
echo "Uji cron  : curl $APP_URL/api/cron/expired -H \"Authorization: Bearer $CRON_SECRET_VALUE\""
echo "Keamanan  : revoke token Vercel tadi di dashboard setelah deploy."
