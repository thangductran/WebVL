# Ảnh chạy website trên máy chủ có Docker (kể cả hệ điều hành cũ như Ubuntu 18.04 – Node chạy trong container Debian).
# Dữ liệu (SQLite + ảnh/nhạc) nằm ngoài container, gắn vào /data – xem docs/deployment.md mục "Docker".
FROM node:20-bookworm-slim

# Prisma cần OpenSSL; tzdata để giờ hiển thị đúng múi giờ Việt Nam
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates tzdata \
  && rm -rf /var/lib/apt/lists/*
ENV TZ=Asia/Ho_Chi_Minh

WORKDIR /app

# Cài thư viện trước (tận dụng cache khi chỉ sửa mã nguồn); postinstall chạy prisma generate nên cần schema
COPY package.json package-lock.json ./
COPY prisma/schema.prisma prisma/schema.prisma
RUN npm ci --no-audit --no-fund

COPY . .
# Máy 1 GB RAM: giới hạn bộ nhớ Node khi build (cần thêm swap trên máy chủ)
RUN NODE_OPTIONS=--max-old-space-size=1536 npm run build

ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_URL=file:/data/dev.db \
    STORAGE_DIR=/data/storage
EXPOSE 3000

# Đồng bộ cấu trúc CSDL (thêm cột/bảng mới, không xoá dữ liệu) rồi chạy website
CMD ["sh", "-c", "npx prisma db push --skip-generate && npm start"]
