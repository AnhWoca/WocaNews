@echo off
chcp 65001 >nul
title WocaNews
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Chua cai dat. Hay chay cai-dat.bat truoc.
  pause
  exit /b 1
)
echo Dang mo WocaNews tai http://127.0.0.1:5678 ...
echo May khac trong mang noi bo (LAN): dung dia chi + ma truy cap in ben duoi.
echo (Dong cua so nay de tat.)
rem --lan: mo cho ca mang noi bo; may khac can ma truy cap (project\_lan_key.txt). Chi chay tren may nay: bo --lan.
call "%~dp0anhwoca.cmd" ui --lan --https
if errorlevel 1 pause
