@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Publicar Ficha-de-Treino no GitHub
where git >nul 2>nul
if errorlevel 1 (
  echo ERRO: Git nao encontrado. Instale Git for Windows e tente novamente.
  echo https://git-scm.com/downloads/win
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo ERRO: Node.js/NPM nao encontrado. Instale Node.js 22 e tente novamente.
  pause
  exit /b 1
)
echo Verificando o projeto ANTES de publicar...
call npm install --no-audit --no-fund
if errorlevel 1 goto failed
call npm run lint
if errorlevel 1 goto failed
call npm run test
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
if not exist .git\HEAD (
  git init -b main
  if errorlevel 1 goto failed
)
git branch --show-current | findstr /i /x "main" >nul
if errorlevel 1 (
  echo A pasta nao esta na branch main. Nenhuma publicacao realizada.
  pause
  exit /b 1
)
git remote get-url origin >nul 2>nul
if errorlevel 1 (
  git remote add origin https://github.com/Mayconxzdev/Ficha-de-Treino.git
  if errorlevel 1 goto failed
)
for /f "delims=" %%i in ('git remote get-url origin') do set CURRENT_REMOTE=%%i
if /i not "%CURRENT_REMOTE%"=="https://github.com/Mayconxzdev/Ficha-de-Treino.git" (
  echo REMOTE diferente do esperado: %CURRENT_REMOTE%
  echo Para sua seguranca, revise o remote manualmente.
  pause
  exit /b 1
)
git add -A
if errorlevel 1 goto failed
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "feat: Google login, private diaries, Supabase and Netlify deployment"
  if errorlevel 1 goto failed
)
echo.
echo Publicando em GitHub. O Git pode pedir login pelo navegador.
git push -u origin main
if errorlevel 1 goto failed
echo.
echo Sucesso: https://github.com/Mayconxzdev/Ficha-de-Treino
echo Netlify: base vazia, npm run build, publish dist.
pause
exit /b 0
:failed
echo.
echo Falha detectada: a publicacao foi interrompida.
echo Veja o erro acima. Nenhum push foi executado se os testes falharam.
pause
exit /b 1
