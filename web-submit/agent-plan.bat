@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 goto usepython
py -3 -X utf8 tools\agent_plan.py %*
goto done
:usepython
where python >nul 2>nul
if errorlevel 1 (
 echo 请先安装 Python 3.11 或以上版本。
 pause
 exit /b 1
)
python -X utf8 tools\agent_plan.py %*
:done
set "rc=%errorlevel%"
if "%~1"=="" pause
exit /b %rc%
