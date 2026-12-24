@echo off
title Buena Pata - Sistema de Gestion de Stock
cd /d "%~dp0"

echo ========================================================
echo    INICIANDO SISTEMA DE STOCK - BUENA PATA PET SHOP
echo ========================================================
echo.

:: Crear carpeta de backups y guardar copia automatica de la base de datos SQLite
if not exist "backups" mkdir "backups"
if exist "prisma\petshop.db" (
    copy /Y "prisma\petshop.db" "backups\petshop_ultimo_backup.db" >nul
    echo [OK] Copia de seguridad automatica guardada en carpeta \backups
)

echo.
echo No cierres esta ventana mientras estes usando el sistema.
echo Abriendo el navegador en http://localhost:3000 ...
echo.

start "" "http://localhost:3000"
call npm.cmd run dev
pause
