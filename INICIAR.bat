@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js LTS em https://nodejs.org & pause & exit /b)
call npm install || (pause & exit /b)
call npm run dev
pause
