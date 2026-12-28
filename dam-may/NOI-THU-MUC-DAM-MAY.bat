@echo off
setlocal
cd /d "%~dp0"
echo ============================================================
echo   NOI THU MUC DAM MAY - Giao Su Cui Bap
echo   Cho thu muc HoSo (noi Cui Bap tai bao cao danh gia ve)
echo   tu len iCloud Drive / OneDrive, de mo duoc tren iPad.
echo   Khong xoa tep nao. Go: GO-NOI-THU-MUC-DAM-MAY.bat
echo ============================================================
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0noi-thu-muc-dam-may.ps1" %*
echo.
pause
