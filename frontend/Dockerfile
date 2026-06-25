# ── Tahap build ──
FROM node:20-slim AS build
WORKDIR /app

# Variabel NEXT_PUBLIC_* di-inline Next.js saat build, jadi harus tersedia
# di tahap ini. Railway meneruskan service variables sebagai build args.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ── Tahap runtime ──
FROM node:20-slim
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/package.json ./
COPY --from=build /app/next.config.ts ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public

EXPOSE 3000

# PORT diinjeksi Railway.
CMD ["sh", "-c", "npx next start -p ${PORT:-3000}"]
