# Ảnh chạy website trên máy chủ có Docker (kể cả hệ điều hành cũ như Ubuntu 18.04 – Node chạy trong container Debian).
# Dữ liệu (SQLite + ảnh/nhạc) nằm ngoài container, gắn vào /data – xem docs/deployment.md mục "Docker".
#
# Hai giai đoạn: "build" cài đủ thư viện + build Next ở chế độ standalone; ảnh chạy chỉ giữ server standalone
# (chỉ các file thư viện thực sự dùng), public/, .next/static và Prisma CLI cho bước "db push" lúc khởi động.
# → ảnh nhỏ hơn nhiều so với giữ cả node_modules (~2,3 GB).

FROM node:20-bookworm-slim AS base
# Prisma cần OpenSSL; tzdata để giờ hiển thị đúng múi giờ Việt Nam
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates tzdata \
  && rm -rf /var/lib/apt/lists/*
ENV TZ=Asia/Ho_Chi_Minh
WORKDIR /app

# ---------- Build ----------
FROM base AS build
# Cài thư viện trước (tận dụng cache khi chỉ sửa mã nguồn); postinstall chạy prisma generate nên cần schema
COPY package.json package-lock.json ./
COPY prisma/schema.prisma prisma/schema.prisma
RUN npm ci --no-audit --no-fund

COPY . .
# Máy 1 GB RAM: giới hạn bộ nhớ Node khi build (cần thêm swap trên máy chủ)
RUN NODE_OPTIONS=--max-old-space-size=1536 npm run build

# Prisma CLI (đúng phiên bản dự án) cho "prisma db push" lúc khởi động – server standalone không kèm CLI
RUN mkdir /prisma-cli \
  && cd /prisma-cli \
  && npm init -y >/dev/null \
  && npm install --no-audit --no-fund --omit=dev "prisma@$(node -p "require('/app/node_modules/prisma/package.json').version")"

# ---------- Ảnh chạy ----------
FROM base AS runner
# HOSTNAME: Docker đặt = id container; server standalone nghe theo HOSTNAME → 0.0.0.0 để nghe mọi địa chỉ
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL=file:/data/dev.db \
    STORAGE_DIR=/data/storage

COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# schema cho "db push"; seed.mjs cho lệnh tạo admin trong docs (docker exec webvl node prisma/seed.mjs)
COPY --from=build /app/prisma/schema.prisma /app/prisma/seed.mjs ./prisma/
COPY --from=build /prisma-cli /prisma-cli

EXPOSE 3000

# Đồng bộ cấu trúc CSDL (thêm cột/bảng mới, không xoá dữ liệu) rồi chạy website
CMD ["sh", "-c", "node /prisma-cli/node_modules/prisma/build/index.js db push --skip-generate --schema prisma/schema.prisma && node server.js"]
