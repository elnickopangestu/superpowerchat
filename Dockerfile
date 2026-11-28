# Self-host Superpowerchat dalam satu kontainer (SQLite di dalam volume).
# Build : docker build -t superpowerchat .
# Jalur : docker run -d -p 3000:3000 -v spc_data:/app/prisma/data --name spc superpowerchat
#   (DATABASE_URL di bawah menunjuk ke /app/prisma/data/dev.db yang ada di volume,
#    jadi data tetap ada walau kontainer dihapus)
# Seed  : docker exec -it spc node prisma/seed.mjs
# Produksikan dengan Postgres:
#   docker run -d -p 3000:3000 -e DATABASE_URL="postgresql://..." -e NEXTAUTH_URL="https://domain" -e NEXTAUTH_SECRET="..." superpowerchat
#   (pakai skema postgres: cp prisma/schema.postgres.prisma prisma/schema.prisma sebelum build)

FROM node:20-alpine
RUN apk add --no-cache openssl libc6-compat
WORKDIR /app

COPY package.json package-lock.json* ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npx prisma generate && npm run build

ENV NODE_ENV=production \
    DATABASE_URL="file:/app/prisma/data/dev.db" \
    NEXTAUTH_URL="http://localhost:3000" \
    NEXTAUTH_SECRET="ganti-di-produksi"
RUN mkdir -p /app/prisma/data

EXPOSE 3000
# db push saat start supaya tabel selalu sinkron dengan schema, lalu server.
CMD ["sh", "-c", "npx prisma db push --skip-generate && npm run start"]
