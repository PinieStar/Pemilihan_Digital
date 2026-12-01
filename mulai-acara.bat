@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title E-Voting - Mulai Acara

where php >nul 2>&1
if errorlevel 1 (
    echo [GAGAL] PHP tidak ditemukan di PATH.
    echo Buka Laragon atau tambahkan folder PHP ke PATH, lalu coba lagi.
    pause
    exit /b 1
)

php artisan migrate:status >nul 2>&1
if errorlevel 1 (
    echo [GAGAL] Database MySQL belum siap.
    echo Buka Laragon, klik Start All, tunggu MySQL berwarna hijau,
    echo lalu jalankan file ini lagi.
    pause
    exit /b 1
)

if not exist "public\build\manifest.json" (
    echo [GAGAL] Aset frontend belum dibangun.
    echo Jalankan: npm run build
    pause
    exit /b 1
)

if exist "public\hot" (
    echo [INFO] Menghapus public\hot agar memakai aset build...
    del /q "public\hot"
)

set "IP="
for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "$c=Get-NetIPConfiguration; foreach ($x in $c) { if ($x.IPv4DefaultGateway -ne $null -and $x.NetAdapter.Status -eq 'Up') { $x.IPv4Address.IPAddress; break } }"`) do set "IP=%%i"
if not defined IP set "IP=127.0.0.1"

echo ============================================================
echo   E-VOTING - SERVER LOKAL
echo   Pemilih membuka: http://%IP%:8000
echo ============================================================
echo.

netstat -ano | findstr ":8000" | findstr "LISTENING" >nul
if not errorlevel 1 (
    echo [INFO] Port 8000 sudah dipakai. Server mungkin sudah berjalan.
    start "" "http://%IP%:8000"
    pause
    exit /b 0
)

netsh advfirewall firewall show rule name="E-Voting 8000" >nul 2>&1
if errorlevel 1 (
    echo [INFO] Jika HP tidak bisa membuka alamat di atas, jalankan
    echo izinkan-firewall.bat dengan klik kanan - Run as administrator.
    echo.
)

echo Membuka server, queue worker, dan scheduler...
start "E-Voting - Server" cmd /k php artisan serve --host=0.0.0.0 --port=8000
start "E-Voting - Queue" cmd /k php artisan queue:listen --tries=1 --timeout=600
start "E-Voting - Scheduler" cmd /k php artisan schedule:work

timeout /t 3 /nobreak >nul
start "" "http://%IP%:8000"

echo.
echo Server berjalan. Jangan tutup jendela Server/Queue/Scheduler selama acara.
echo Tekan tombol apa saja untuk menutup jendela ini.
pause >nul
endlocal
