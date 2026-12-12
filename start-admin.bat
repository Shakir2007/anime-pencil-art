@echo off
title Anime Pencil Art - Standalone Admin Panel
cd /d "%~dp0admin"
if not exist "node_modules" (
  echo Installing dependencies first time...
  call npm.cmd install
)
echo Starting Standalone Admin Panel at http://localhost:4000 ...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:4000"
node server.js
pause
