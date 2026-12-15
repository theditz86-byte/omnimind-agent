@echo off
title OmniMind Pet Launcher
color 0B
cd /d "%~dp0"

set "ROOT_DIR=%~dp0"
set "EXT_DIR=%ROOT_DIR%extension"
set "VENV_DIR=%ROOT_DIR%.venv"
set "PY_CMD="

echo ============================================================
echo        OMNIMIND PET v7.2.2 - LAUNCHER WINDOWS
echo ============================================================
echo.

:: 1. Cari Python 3
where python >nul 2>&1
if %errorlevel%==0 set "PY_CMD=python"
if defined PY_CMD goto :CHECK_VENV

where py >nul 2>&1
if %errorlevel%==0 set "PY_CMD=py -3"
if defined PY_CMD goto :CHECK_VENV

echo [ERROR] Python 3 belum terpasang di Windows ini.
echo Membuka halaman download Python...
start "" "https://www.python.org/downloads/"
pause
exit /b 1

:CHECK_VENV
if exist "%VENV_DIR%\Scripts\python.exe" goto :INSTALL_DEPS
echo [1/4] Menyiapkan lingkungan Python (.venv)...
%PY_CMD% -m venv "%VENV_DIR%"
if errorlevel 1 (
  echo [ERROR] Gagal membuat virtual environment Python.
  pause
  exit /b 1
)

:INSTALL_DEPS
echo [2/4] Memastikan paket backend terpasang...
"%VENV_DIR%\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r "%ROOT_DIR%backend\requirements.txt"
if errorlevel 1 (
  echo [ERROR] Gagal install requirements. Pastikan koneksi internet aktif.
  pause
  exit /b 1
)

if not exist "%ROOT_DIR%backend\.env" if exist "%ROOT_DIR%backend\.env.example" copy /y "%ROOT_DIR%backend\.env.example" "%ROOT_DIR%backend\.env" >nul

:: 3. Cek apakah server sudah menyala
curl -sf http://127.0.0.1:8765/api/health >nul 2>&1
if %errorlevel%==0 (
  echo [3/4] Server OmniMind Backend sudah berjalan!
  goto :SERVER_READY
)

echo [3/4] Menyalakan Server OmniMind Backend...
start "OmniMind Backend" /min "%VENV_DIR%\Scripts\python.exe" -m uvicorn main:app --app-dir "%ROOT_DIR%backend" --host 127.0.0.1 --port 8765

set /a TRIES=0
:WAIT_LOOP
set /a TRIES+=1
timeout /t 1 /nobreak >nul
curl -sf http://127.0.0.1:8765/api/health >nul 2>&1
if %errorlevel%==0 goto :SERVER_READY
if %TRIES% LSS 20 goto :WAIT_LOOP

echo.
echo [ERROR] Server belum merespons setelah 20 detik.
echo Menjalankan langsung untuk melihat pesan error:
"%VENV_DIR%\Scripts\python.exe" -m uvicorn main:app --app-dir "%ROOT_DIR%backend" --host 127.0.0.1 --port 8765
pause
exit /b 1

:SERVER_READY
echo %EXT_DIR%| clip >nul 2>&1
echo [4/4] Membuka Website & Marketplace OmniMind di browser...
start "" "http://127.0.0.1:8765/"

echo.
echo ============================================================
echo   OMNIMIND PET AKTIF!
echo   - Website & Marketplace : http://127.0.0.1:8765/
echo   - Admin Character Studio: http://127.0.0.1:8765/admin
echo.
echo   Path folder "extension" sudah disalin ke Clipboard.
echo   Jika ekstensi belum terpasang di Chrome:
echo   buka chrome://extensions -^> Load unpacked -^> Ctrl+V.
echo ============================================================
echo.
pause
exit /b 0
