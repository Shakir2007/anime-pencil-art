@echo off
cd /d "%~dp0admin"
echo Starting Standalone Anime Pencil Art Admin Panel on http://localhost:4000 ...
start "" http://localhost:4000
node server.js
pause
