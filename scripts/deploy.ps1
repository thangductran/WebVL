# Đưa code mới lên máy chủ: đóng gói mã nguồn → chép lên → máy chủ build và thay container (scripts/redeploy.sh).
# Dữ liệu trên máy chủ (CSDL, ảnh, nhạc, .env) giữ nguyên. Cách dùng (PowerShell, trong thư mục dự án):
#   .\scripts\deploy.ps1
#   .\scripts\deploy.ps1 -Server root@may-chu-khac -Port 22
param(
  [string]$Server = "root@103.179.190.74",
  [int]$Port = 22
)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

$archive = "webvl-src.tar.gz"
# Chỉ đóng gói những gì cần để build (danh sách cho phép). Mọi thứ khác trong thư mục dự án – dữ liệu,
# bản ghi hình, ảnh gốc, tài liệu tham khảo bên ngoài (vd. chungdoi_templates/) – không bao giờ rời máy.
$include = @(
  "Dockerfile", ".dockerignore", "package.json", "package-lock.json", "next.config.ts", "postcss.config.mjs",
  "tsconfig.json", "next-env.d.ts", "prisma/schema.prisma", "prisma/seed.mjs", "public", "scripts", "src", "templates"
) | Where-Object { Test-Path $_ }

Write-Host "==> Đóng gói mã nguồn: $($include -join ', ')"
Remove-Item $archive -ErrorAction SilentlyContinue
tar -czf $archive @include
if ($LASTEXITCODE) { throw "Đóng gói thất bại" }

Write-Host "==> Chép lên $Server"
scp -P $Port $archive "${Server}:/opt/webvl/$archive"
if ($LASTEXITCODE) { throw "Chép file thất bại" }

Write-Host "==> Build và cập nhật trên máy chủ (vài phút)"
ssh -p $Port $Server "cd /opt/webvl && rm -rf src.new && mkdir src.new && tar -xzf $archive -C src.new && bash src.new/scripts/redeploy.sh"
if ($LASTEXITCODE) { throw "Cập nhật trên máy chủ thất bại – xem log ở trên (website vẫn chạy bản cũ)" }

Remove-Item $archive
Write-Host "==> Xong"
