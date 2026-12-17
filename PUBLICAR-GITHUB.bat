@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
title Publicar Nero Cine no GitHub

echo ==========================================
echo       NERO CINE - PUBLICAR NO GITHUB
echo ==========================================
echo.
where git >nul 2>nul
if errorlevel 1 (
  echo Git nao encontrado. Instale o Git for Windows:
  echo https://git-scm.com/downloads/win
  echo Depois execute este arquivo novamente.
  pause
  exit /b 1
)

git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 git init
if errorlevel 1 goto erro

git branch -M main
if errorlevel 1 goto erro

git add -A
if errorlevel 1 goto erro

git diff --cached --quiet
if errorlevel 1 (
  git config user.name >nul 2>nul
  if errorlevel 1 (
    echo.
    set /p "GIT_NAME=Nome para o commit: "
    git config user.name "!GIT_NAME!"
  )
  git config user.email >nul 2>nul
  if errorlevel 1 (
    set /p "GIT_EMAIL=Email do GitHub para o commit: "
    git config user.email "!GIT_EMAIL!"
  )
  git commit -m "Deploy inicial do Nero Cine"
  if errorlevel 1 goto erro
) else (
  echo Nenhuma alteracao nova para registrar.
)

git remote get-url origin >nul 2>nul
if errorlevel 1 (
  echo.
  echo Crie um repositorio vazio em https://github.com/new
  echo Sugestao de nome: nero-cine
  echo Nao marque para adicionar README, .gitignore ou license.
  echo.
  set /p "REPO_URL=Cole aqui a URL HTTPS do repositorio: "
  if not defined REPO_URL goto erro
  git remote add origin "!REPO_URL!"
  if errorlevel 1 goto erro
) else (
  echo Repositorio remoto ja configurado:
  git remote get-url origin
)

echo.
echo Enviando arquivos para o GitHub...
git push -u origin main
if errorlevel 1 goto erro

echo.
echo Publicacao no GitHub concluida.
echo Agora entre no Render e crie um Blueprint usando esse repositorio.
pause
exit /b 0

:erro
echo.
echo Nao foi possivel concluir. Confira a mensagem acima e tente novamente.
pause
exit /b 1
