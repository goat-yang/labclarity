@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto not_ready
where npm.cmd >nul 2>nul
if errorlevel 1 goto not_ready
if not exist "node_modules\unpdf\package.json" goto not_ready
if not exist "server-dist\standalone.mjs" goto not_ready
if not exist "server-dist\pdf-worker.mjs" goto not_ready
if not exist "dist\index.html" goto not_ready
echo Open http://127.0.0.1:4173/ in your browser.
echo Keep this window open. Press Ctrl+C to stop.
call npm.cmd start
if errorlevel 1 pause
exit /b
:not_ready
echo Node, dependencies or build files are missing.
echo Run the installation CMD first. Read the usage TXT for details.
pause
exit /b 1
