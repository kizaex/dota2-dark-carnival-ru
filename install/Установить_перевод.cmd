@echo off
rem Dark Carnival Russian localization - install
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "install_ru.ps1" %*
pause
