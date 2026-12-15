@echo off
title Stop OmniMind Backend
echo Menghentikan server OmniMind Pet di port 8765...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8765" ^| findstr "LISTENING"') do (
  taskkill /F /PID %%a >nul 2>&1
)
echo Selesai! Server OmniMind sudah dimatikan.
timeout /t 2 >nul
exit /b 0
