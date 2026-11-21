@echo off
title Simulador de Contas Prop Trading - Web App
echo =========================================================================
echo    INICIALIZANDO SIMULADOR QUANTITATIVO DE CONTAS PROP TRADING
echo =========================================================================
echo.

where python >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    python launch.py
) else (
    py launch.py
)

pause
