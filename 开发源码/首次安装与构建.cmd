@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto no_node
where npm.cmd >nul 2>nul
if errorlevel 1 goto no_node
echo Installing locked dependencies...
call npm.cmd ci
if errorlevel 1 goto failed
call npm.cmd run build
if errorlevel 1 goto failed
echo Build complete. Run the other CMD file to start localhost service.
pause
exit /b 0
:no_node
echo Node.js and npm are required. Verified with Node 24.14.0.
pause
exit /b 1
:failed
echo Installation or build failed. Review errors above before retrying.
pause
exit /b 1
