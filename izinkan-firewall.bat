@echo off
setlocal
title E-Voting - Izinkan Firewall

net session >nul 2>&1
if errorlevel 1 (
    echo File ini harus dijalankan sebagai Administrator.
    echo Klik kanan file ini, lalu pilih "Run as administrator".
    pause
    exit /b 1
)

netsh advfirewall firewall delete rule name="E-Voting 8000" >nul 2>&1
netsh advfirewall firewall add rule name="E-Voting 8000" dir=in action=allow protocol=TCP localport=8000 profile=any

if errorlevel 1 (
    echo [GAGAL] Aturan firewall tidak dapat ditambahkan.
) else (
    echo [OK] Port 8000 diizinkan untuk jaringan lokal.
    echo Aturan ini hanya membuka port aplikasi e-voting, bukan seluruh komputer.
)

echo.
pause
endlocal
