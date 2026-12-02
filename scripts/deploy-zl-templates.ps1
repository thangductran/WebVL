# Đưa mẫu thiệp ZenLove đã nhập (STORAGE_DIR/zl-templates – scripts/zl-import.mjs) lên máy chủ: /opt/webvl/data/storage/zl-templates.
# Thay cả thư mục mẫu (~320 MB); thiệp đã tạo, ảnh, nhạc, CSDL không đổi. Website đọc mẫu mới ngay, không cần build lại.
# File nén được chép theo từng phần 16 MB (mỗi phần thử lại tối đa 4 lần) – mạng tới VPS hay ngắt khi chép một file lớn;
# chạy lại script thì các phần đã lên đủ được bỏ qua. Cách dùng (PowerShell, trong thư mục dự án):
#   node --env-file=.env scripts/zl-import.mjs
#   .\scripts\deploy-zl-templates.ps1
#   .\scripts\deploy-zl-templates.ps1 -Server root@may-chu-khac -Port 2222
param(
  [string]$Server = "root@103.179.190.74",
  [int]$Port = 22,
  [string]$Source = "storage/zl-templates"
)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

if (-not (Test-Path "$Source/index.json")) { throw "Chưa có mẫu ở $Source – chạy: node --env-file=.env scripts/zl-import.mjs" }

$archive = "zl-templates.tar.gz"
$partsDir = Join-Path $env:TEMP "webvl-zl-parts"
$remoteParts = "/opt/webvl/zl-upload"
$sshOpts = @("-o", "ServerAliveInterval=15", "-o", "ServerAliveCountMax=4")

Write-Host "==> Đóng gói $Source"
Remove-Item $archive -ErrorAction SilentlyContinue
tar -czf $archive -C (Split-Path -Parent $Source) (Split-Path -Leaf $Source)
if ($LASTEXITCODE) { throw "Đóng gói thất bại" }
$hash = (Get-FileHash $archive -Algorithm SHA256).Hash.ToLower()

Write-Host "==> Chia thành phần 16 MB"
Remove-Item $partsDir -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory $partsDir | Out-Null
$stream = [IO.File]::OpenRead((Resolve-Path $archive))
$buffer = New-Object byte[] (16MB)
$index = 0
try {
  while (($read = $stream.Read($buffer, 0, $buffer.Length)) -gt 0) {
    $out = [IO.File]::Create((Join-Path $partsDir ("part{0:D3}" -f $index)))
    $out.Write($buffer, 0, $read)
    $out.Close()
    $index++
  }
} finally { $stream.Close() }
$parts = Get-ChildItem $partsDir | Sort-Object Name

# Phần đã có trên máy chủ với đúng kích thước → bỏ qua (chạy lại sau khi mất mạng)
ssh -p $Port @sshOpts $Server "mkdir -p $remoteParts"
if ($LASTEXITCODE) { throw "Không kết nối được $Server" }
$existing = @{}
foreach ($line in (ssh -p $Port @sshOpts $Server "cd $remoteParts && stat -c '%n %s' part* 2>/dev/null || true")) {
  $name, $size = "$line".Split(" ")
  if ($name) { $existing[$name] = [long]$size }
}

Write-Host "==> Chép $($parts.Count) phần lên $Server ($([math]::Round((Get-Item $archive).Length / 1MB)) MB)"
foreach ($part in $parts) {
  if ($existing[$part.Name] -eq $part.Length) { continue }
  for ($attempt = 1; ; $attempt++) {
    scp -P $Port @sshOpts $part.FullName "${Server}:$remoteParts/$($part.Name)"
    if (-not $LASTEXITCODE) { break }
    if ($attempt -ge 4) { throw "Chép $($part.Name) thất bại sau 4 lần – chạy lại script để chép tiếp" }
    Write-Host "   $($part.Name): lỗi mạng, thử lại ($attempt)…"
    Start-Sleep -Seconds (5 * $attempt)
  }
  Write-Host "   $($part.Name) ✓"
}

# Ghép + kiểm tra SHA-256, giải nén ra thư mục mới rồi mới đổi tên → khách đang mở thiệp không gặp lúc thư mục còn dở
Write-Host "==> Kiểm tra và thay thư mục mẫu trên máy chủ"
$remote = @"
set -e
cd $remoteParts
actual=`$(cat part* | sha256sum | cut -d' ' -f1)
if [ "`$actual" != "$hash" ]; then echo 'SHA-256 mismatch - run the script again'; rm -f part*; exit 1; fi
mkdir -p /opt/webvl/data/storage
cd /opt/webvl/data/storage
rm -rf zl-templates.new zl-templates.old
mkdir zl-templates.new
cat $remoteParts/part* | tar -xz -C zl-templates.new --strip-components=1
if [ -d zl-templates ]; then mv zl-templates zl-templates.old; fi
mv zl-templates.new zl-templates
rm -rf zl-templates.old $remoteParts /opt/webvl/$archive
echo "templates on server: `$(ls zl-templates | wc -l) entries, `$(du -sh zl-templates | cut -f1)"
"@
# Truyền dạng base64: không có dấu nháy (PowerShell 5.1 không làm hỏng), không bị chèn BOM như khi đẩy qua stdin
$encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($remote.Replace("`r", "")))
ssh -p $Port @sshOpts $Server "echo $encoded | base64 -d | bash"
if ($LASTEXITCODE) { throw "Cập nhật mẫu trên máy chủ thất bại – xem log ở trên" }

Remove-Item $archive
Remove-Item $partsDir -Recurse -Force
Write-Host "==> Xong"
