@echo off
setlocal
call "%~dp0start.bat" init
if errorlevel 1 exit /b 1
pause
