@echo off
cd /d "%~dp0"
echo.
echo   Upload to GitHub
echo   Repo: %CD%
echo.

set "MSG="
set /p "MSG=Message (Enter = "update"): "
if "%MSG%"=="" set "MSG=update"

git add -A
git commit -m "%MSG%"
git push
if errorlevel 1 goto fail

echo.
echo   Done.  https://github.com/kerryao/video_dressup
echo.
pause
exit /b 0

:fail
echo.
echo   Push failed.
echo   Most likely the GitHub IP pinned in the hosts file is dead:
echo     C:\Windows\System32\drivers\etc\hosts
echo   Try another IP, or remove that line to go back to the default DNS.
echo.
pause
exit /b 1
