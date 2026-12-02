#!/usr/bin/env bash
# Checkpoint C14 – kiểm tra cờ WEBVL_TEMPLATE_ENGINE trong Docker, KHÔNG đụng website đang chạy:
#   - MỘT image cho cả hai container (không build lại giữa ON/OFF) → chứng minh bật/tắt chỉ bằng biến môi trường
#   - chạy 2 container tạm trên 127.0.0.1:3101 (ON) và :3102 (OFF) với BẢN SAO dữ liệu (/opt/webvl/data chỉ được đọc để sao chép)
#   - kiểm tra /thiep/<slug>: HTTP 200; ON có layout của engine, OFF không có; tiêu đề trang giống nhau; log server không lỗi
#   - tự dọn container + bản sao khi kết thúc (kể cả khi lỗi). Không đụng container "webvl" đang phục vụ khách.
# Cách dùng:
#   IMAGE=webvl:c14 bash <thư mục mã nguồn>/scripts/docker-engine-check.sh <slug-thiệp-playful-red-đã-xuất-bản>
#   (mặc định IMAGE=webvl:latest – image đang chạy production; HOLD=1 để giữ container kiểm bằng trình duyệt)
set -euo pipefail
SLUG="${1:?Cần slug của một thiệp dùng mẫu playful-red, đã xuất bản}"
IMAGE="${IMAGE:-webvl:latest}"
TMP="$(mktemp -d /tmp/webvl-engine-check.XXXXXX)"

cleanup() {
  docker rm -f webvl-check-on webvl-check-off >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

cp -a /opt/webvl/data/. "$TMP/"   # bản sao – container tạm không ghi vào dữ liệu thật

start() { # $1 = on|off, $2 = cổng
  docker run -d --name "webvl-check-$1" --env-file /opt/webvl/.env -e "WEBVL_TEMPLATE_ENGINE=$1" \
    -v "$TMP":/data -p "127.0.0.1:$2:3000" "$IMAGE" >/dev/null
  for _ in $(seq 1 40); do
    curl -fsS -o /dev/null "http://127.0.0.1:$2/" && return 0
    sleep 2
  done
  echo "!! container $1 không khởi động"; docker logs --tail 30 "webvl-check-$1"; exit 1
}

check() { # $1 = on|off, $2 = cổng
  local html status marker
  status=$(curl -s -o "$TMP/$1.html" -w '%{http_code}' "http://127.0.0.1:$2/thiep/$SLUG")
  marker=$(grep -c '\\"layout\\":{\\"templateId\\":\\"playful-red\\"' "$TMP/$1.html" || true)
  echo "$1: HTTP $status · layout engine trong HTML: $marker · biến trong container: $(docker exec "webvl-check-$1" printenv WEBVL_TEMPLATE_ENGINE)"
  [ "$status" = "200" ] || { echo "!! $1: HTTP $status (thiệp chưa xuất bản hoặc sai slug?)"; return 1; }
  if [ "$1" = "on" ]; then [ "$marker" -ge 1 ]; else [ "$marker" -eq 0 ]; fi
}

echo "==> Image: $IMAGE ($(docker image inspect -f '{{.Id}}' "$IMAGE" | cut -c1-19))"
start on 3101   # khởi động lần lượt để hai tiến trình không cùng lúc chạy prisma db push trên một file SQLite
start off 3102
ok=0
check on 3101 && check off 3102 && ok=1

# Dữ liệu hiển thị: tiêu đề trang (tên cặp đôi) phải giống nhau giữa ON và OFF
title() { grep -o '<title>[^<]*</title>' "$TMP/$1.html" | head -1; }
echo "==> Tiêu đề ON : $(title on)"
echo "==> Tiêu đề OFF: $(title off)"
if [ -z "$(title on)" ] || [ "$(title on)" != "$(title off)" ]; then echo "!! Tiêu đề ON/OFF khác nhau hoặc rỗng"; ok=0; fi

# Lỗi phía server trong log container (không in dữ liệu thiệp – chỉ đếm và in dòng lỗi)
for m in on off; do
  errs=$(docker logs "webvl-check-$m" 2>&1 | grep -ciE '(^|[^a-z])(error|unhandled|⨯)' || true)
  echo "==> Log server $m: $errs dòng lỗi"
  [ "$errs" -eq 0 ] || { docker logs "webvl-check-$m" 2>&1 | grep -iE '(^|[^a-z])(error|unhandled|⨯)' | head -10; ok=0; }
done

echo "==> Cùng một image cho cả hai: $(docker inspect -f '{{.Image}}' webvl-check-on | cut -c1-19) / $(docker inspect -f '{{.Image}}' webvl-check-off | cut -c1-19)"

# HOLD=1: giữ hai container để kiểm hydration bằng trình duyệt qua SSH tunnel, Enter để dọn
if [ "${HOLD:-0}" = 1 ]; then
  echo "==> Đang giữ container: ON 127.0.0.1:3101 · OFF 127.0.0.1:3102 – nhấn Enter để dọn"
  read -r _
fi

if [ "$ok" = 1 ]; then echo "==> PASS: ON có engine, OFF dùng renderer cũ, không cần build lại"; else echo "==> FAIL"; exit 1; fi
