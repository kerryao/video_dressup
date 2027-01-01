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

rem ---- push, retry a few times on transient network drops ----
set ATTEMPT=0
:try
set /a ATTEMPT+=1
echo.
echo   Push attempt %ATTEMPT%...
git push
if not errorlevel 1 goto ok

if %ATTEMPT% lss 3 (
    echo   transient failure, retrying in a few seconds...
    timeout /t 4 /nobreak >nul
    goto try
)

echo.
echo   Push failed 3 times.
echo   Could be the GitHub IP pinned in the hosts file went stale:
echo     %WINDIR%\System32\drivers\etc\hosts
echo   Pick another IP (200 = works) and update that line, or remove it.
pause
exit /b 1

:ok
echo.
echo   Done.  https://github.com/kerryao/video_dressup
echo.
pause
exit /b 0