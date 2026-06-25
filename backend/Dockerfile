# ── Tahap build: install dependency, generate Prisma Client, compile TS ──
FROM node:20-slim AS build
WORKDIR /app

# openssl dibutuhkan Prisma CLI/engine saat generate
RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json prisma.config.ts ./
COPY prisma ./prisma
COPY src ./src

# prisma.config.ts memuat env DATABASE_URL; generate tidak benar-benar konek,
# cukup beri nilai placeholder agar config valid saat build.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
# tsc tidak menyalin binary engine (*.so.node) dari client hasil generate,
# jadi salin manual agar dist/ mandiri saat runtime.
RUN npx prisma generate \
  && npm run build \
  && cp src/generated/prisma/*.node dist/generated/prisma/

# ── Tahap runtime: jalankan hasil build ──
FROM node:20-slim
ENV NODE_ENV=production
WORKDIR /app

RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# node_modules lengkap dibawa agar `prisma migrate deploy` dan
# `prisma db seed` (tsx) bisa dijalankan di container yang sama.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json prisma.config.ts ./
COPY prisma ./prisma

# Aset contoh dibawa terpisah, lalu disalin ke volume uploads saat start
# (mount volume menutupi isi folder uploads dari image).
COPY uploads ./uploads-default

EXPOSE 5000

# Urutan start: terapkan migrasi → pastikan aset contoh ada di volume →
# jalankan server hasil build. PORT diinjeksi Railway (fallback BACKEND_PORT).
CMD ["sh", "-c", "npx prisma migrate deploy && mkdir -p uploads && cp -rn uploads-default/. uploads/ 2>/dev/null; node dist/server.js"]
