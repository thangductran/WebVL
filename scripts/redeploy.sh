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
for _ in $(seq 1 30); do
  if curl -fsS -o /dev/null http://127.0.0.1:3000; then ok=1; break; fi
  sleep 2
done

if [ "$ok" != 1 ]; then
  echo "!! Bản mới không trả lời sau 60 giây – quay lại bản cũ. Log bản mới:"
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
