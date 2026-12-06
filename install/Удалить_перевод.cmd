@echo off
rem Dark Carnival Russian localization - remove (rollback)
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "install_ru.ps1" -Remove %*
pause
