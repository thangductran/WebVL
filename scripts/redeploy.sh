#!/usr/bin/env bash
# Chạy trên máy chủ (do scripts/deploy.ps1 gọi): build bản mới từ /opt/webvl/src.new trong lúc bản cũ vẫn chạy,
# sao lưu CSDL, thay container, kiểm tra website trả lời; nếu bản mới lỗi thì quay lại bản cũ.
# Dữ liệu (/opt/webvl/data) và .env không bị thay đổi.
set -euo pipefail
cd /opt/webvl

run_container() {
  docker run -d --name webvl --restart unless-stopped --env-file .env \
    -v /opt/webvl/data:/data -p 127.0.0.1:3000:3000 "$1" >/dev/null
}

# Rác của lần build trước (image trung gian không tên) – không đụng image đang chạy / bản dự phòng
docker image prune -f >/dev/null

# Build cần chỗ cho thư viện + bản build (~3 GB lúc build, ảnh cuối nhỏ hơn nhiều) – thiếu thì dừng trước khi build dở
free_kb=$(df --output=avail -k /var/lib/docker 2>/dev/null | tail -1 || df --output=avail -k / | tail -1)
if [ "${free_kb:-0}" -lt $((3 * 1024 * 1024)) ]; then
  echo "!! Ổ đĩa chỉ còn $((free_kb / 1024)) MB (cần ~3 GB để build) – website vẫn chạy bản cũ."
  echo "   Giải phóng chỗ rồi chạy lại, ví dụ xoá bản dự phòng cũ: docker image rm webvl:prev"
  docker image ls webvl
  exit 1
fi

echo "==> Build bản mới (bản cũ vẫn đang phục vụ khách)"
docker build -t webvl:new src.new

echo "==> Sao lưu CSDL trước khi đổi"
mkdir -p backups
cp data/dev.db "backups/dev.db.$(date +%Y%m%d-%H%M%S)"
ls -1t backups/dev.db.* | tail -n +11 | xargs -r rm -f   # giữ 10 bản gần nhất

echo "==> Thay container"
docker tag webvl:latest webvl:prev 2>/dev/null || true
docker tag webvl:new webvl:latest
docker rm -f webvl >/dev/null 2>&1 || true
run_container webvl:latest

ok=0
# Máy 1 GB RAM vừa build xong khởi động chậm (đã gặp > 60 s dù bình thường chỉ ~10 s) → chờ tới 3 phút
for _ in $(seq 1 90); do
  if curl -fsS -o /dev/null http://127.0.0.1:3000; then ok=1; break; fi
  sleep 2
done

if [ "$ok" != 1 ]; then
  echo "!! Bản mới không trả lời sau 3 phút – quay lại bản cũ. Log bản mới:"
  docker logs --tail 40 webvl || true
  docker rm -f webvl >/dev/null 2>&1 || true
  if docker image inspect webvl:prev >/dev/null 2>&1; then
    docker tag webvl:prev webvl:latest
    run_container webvl:latest
  fi
  exit 1
fi

rm -rf src && mv src.new src
docker image prune -f >/dev/null
echo "==> Đã cập nhật: $(docker inspect -f '{{.Created}}' webvl:latest)"
