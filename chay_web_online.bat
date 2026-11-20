@echo off
chcp 65001 >nul
title WocaNews - truy cap tu internet
cd /d "%~dp0"
rem ------------------------------------------------------------------------------------------------
rem  Mo WocaNews ra INTERNET qua duong ham Cloudflare (cloudflared) - KHONG can mo cong modem.
rem  - May chu WocaNews van chay tren may nay (cong 5678); duong ham noi ra ngoai bang HTTPS.
rem  - Tu internet phai nhap MA ONLINE rieng (16 ky tu, project\_online_key.txt); sai 5 lan -> khoa 30 phut.
rem  - Ten mien rieng (vd woca.pccuchi.com): ghi ten duong ham vao project\_tunnel.txt (xem huong dan
rem    docs\truy-cap-internet.md). Chua co file do -> dung duong ham nhanh, dia chi ngau nhien *.trycloudflare.com.
rem ------------------------------------------------------------------------------------------------
if not exist ".venv\Scripts\python.exe" (
  echo Chua cai dat. Hay chay cai-dat.bat truoc.
  pause
  exit /b 1
)
where cloudflared >nul 2>nul
if errorlevel 1 (
  echo Chua co cloudflared ^(phan mem duong ham mien phi cua Cloudflare^).
  echo Cai bang lenh:   winget install --id Cloudflare.cloudflared
  echo roi dong cua so nay va chay lai chay_web_online.bat.
  pause
  exit /b 1
)
netstat -ano | findstr /r /c:":5678 .*LISTENING" >nul
if not errorlevel 1 (
  echo Cong 5678 dang duoc dung - co the chay-web.bat dang mo. Dong cua so do truoc
  echo ^(chay_web_online.bat da gom ca LAN + dien thoai^), roi chay lai file nay.
  pause
  exit /b 1
)
echo Dang mo may chu WocaNews (cua so rieng "WocaNews may chu")...
start "WocaNews may chu" cmd /c ""%~dp0anhwoca.cmd" ui --lan --https --online --no-browser & pause"
timeout /t 4 /nobreak >nul
set TUNNEL=
if exist "project\_tunnel.txt" set /p TUNNEL=<"project\_tunnel.txt"
if defined TUNNEL (
  echo Duong ham ten mien rieng: %TUNNEL%  ^(cau hinh trong %USERPROFILE%\.cloudflared\config.yml^)
  cloudflared tunnel run %TUNNEL%
) else (
  echo Duong ham nhanh: tim dong "https://....trycloudflare.com" ben duoi - do la dia chi tu internet.
  echo Ma truy cap online: xem cua so "WocaNews may chu". Dong cua so nay = tat truy cap tu internet.
  cloudflared tunnel --no-autoupdate --url http://127.0.0.1:5678
)
pause
