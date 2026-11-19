# WocaNews - cài đặt trên máy mới (Windows 10/11).
# Chạy qua cai-dat.bat. Không tự chấp nhận điều khoản: thiếu công cụ nào sẽ HỎI trước khi cài bằng winget.
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Step($msg) { Write-Host "`n=== $msg ===" -ForegroundColor Cyan }
function Has($cmd) { return [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
function Ask($q) { $a = Read-Host "$q [y/N]"; return $a -match '^(y|yes|c|co)$' }
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Need($cmd, $name, $wingetId) {
  if (Has $cmd) { Write-Host "  [ok] $name" -ForegroundColor Green; return }
  Write-Host "  [thiếu] $name" -ForegroundColor Yellow
  if (-not (Has 'winget')) { throw "Không có winget. Hãy tự cài $name rồi chạy lại." }
  if (Ask "  Cài $name bằng lệnh: winget install --id $wingetId -e ?") {
    winget install --id $wingetId -e   # winget sẽ tự hỏi bạn đồng ý điều khoản
    Refresh-Path
    if (-not (Has $cmd)) { throw "$name đã cài nhưng chưa thấy trong PATH. Mở lại cửa sổ rồi chạy cai-dat.bat lần nữa." }
  } else { throw "Cần $name để chạy dự án." }
}

Step '1/5 Kiểm tra công cụ'
Need 'py' 'Python 3.12 (trình khởi chạy py)' 'Python.Python.3.12'
Need 'node' 'Node.js LTS' 'OpenJS.NodeJS.LTS'
Need 'ffmpeg' 'FFmpeg (bản full, có rubberband)' 'Gyan.FFmpeg'
if (-not (Has 'claude')) {
  Write-Host '  [tùy chọn] Chưa có Claude Code (lệnh claude) - cần cho "Gửi cho Claude" và chế độ tự động.' -ForegroundColor Yellow
  Write-Host '             Cài theo hướng dẫn: https://docs.claude.com/en/docs/claude-code' -ForegroundColor Yellow
}

Step '2/5 Môi trường Python (.venv)'
if (-not (Test-Path '.venv\Scripts\python.exe')) { py -3.12 -m venv .venv }
& .venv\Scripts\python.exe -m pip install --upgrade pip
& .venv\Scripts\python.exe -m pip install -r requirements.txt

Step '3/5 Gói Node (Remotion + giao diện web)'
Push-Location studio
npm ci
Pop-Location

Step '4/5 Mô hình AI, nhạc, hiệu ứng âm thanh (tải ~3-4 GB lần đầu)'
& .venv\Scripts\python.exe scripts\tai-tai-nguyen.py

Step '5/5 Build giao diện web'
Push-Location studio
npx vite build
Pop-Location

Write-Host "`nXONG. Chạy chay-web.bat để mở WocaNews (http://127.0.0.1:5678)." -ForegroundColor Green
