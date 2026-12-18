@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "PYTHONUTF8=1"
where py >nul 2>nul
if errorlevel 1 goto usepython
if exist "offline\wheels" goto offlinepy
py -3 -X utf8 tools\launch.py %*
goto done
:offlinepy
py -3.11 -X utf8 tools\launch.py %*
goto done
:usepython
where python >nul 2>nul
if errorlevel 1 (
 echo 未找到 Python，请安装 Python 3.11 或以上版本并加入 PATH。
 pause
 exit /b 1
)
python -X utf8 tools\launch.py %*
:done
if errorlevel 1 (
 echo 启动或备份失败，请查看以上错误信息。
 pause
 exit /b 1
)
exit /b 0
