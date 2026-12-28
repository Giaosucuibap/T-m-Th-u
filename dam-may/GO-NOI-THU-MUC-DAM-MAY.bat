@echo off
setlocal
cd /d "%~dp0"
echo ============================================================
echo   GO NOI THU MUC DAM MAY - Giao Su Cui Bap
echo   Go loi tat. Thu muc HoSo tro lai la thu muc thuong;
echo   cac tep da tai van nam trong thu muc dam may.
echo ============================================================
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0noi-thu-muc-dam-may.ps1" -Go %*
echo.
pause
