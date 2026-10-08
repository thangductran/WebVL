# Đưa code mới lên máy chủ: đóng gói mã nguồn → chép lên → máy chủ build và thay container (scripts/redeploy.sh).
# Dữ liệu trên máy chủ (CSDL, ảnh, nhạc, .env) giữ nguyên. Cách dùng (PowerShell, trong thư mục dự án):
#   .\scripts\deploy.ps1
#   .\scripts\deploy.ps1 -Server root@may-chu-khac -Port 22
param(
  [string]$Server = "root@vn-hn.cloudcode.io.vn",
  [int]$Port = 30474
)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

$archive = "webvl-src.tar.gz"
Write-Host "==> Đóng gói mã nguồn"
Remove-Item $archive -ErrorAction SilentlyContinue
tar -czf $archive --exclude=node_modules --exclude=.next --exclude=.env --exclude=storage --exclude=prisma/dev.db `
  --exclude="Ngọc Xinh Studio" --exclude=*.mp4 --exclude=*.tar.gz --exclude=tsconfig.tsbuildinfo --exclude=.idea .
if ($LASTEXITCODE) { throw "Đóng gói thất bại" }

Write-Host "==> Chép lên $Server"
scp -P $Port $archive "${Server}:/opt/webvl/$archive"
if ($LASTEXITCODE) { throw "Chép file thất bại" }

Write-Host "==> Build và cập nhật trên máy chủ (vài phút)"
ssh -p $Port $Server "cd /opt/webvl && rm -rf src.new && mkdir src.new && tar -xzf $archive -C src.new && bash src.new/scripts/redeploy.sh"
if ($LASTEXITCODE) { throw "Cập nhật trên máy chủ thất bại – xem log ở trên (website vẫn chạy bản cũ)" }

Remove-Item $archive
Write-Host "==> Xong"
