@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
    echo Node.js nao encontrado. Instale Node.js 22 ou superior em https://nodejs.org/
    pause
    exit /b 1
)
if not exist node_modules (
    echo Preparando as dependencias do aplicativo...
    call npm install
    if errorlevel 1 (
        echo Nao foi possivel instalar as dependencias. Confira sua conexao com a internet.
        pause
        exit /b 1
    )
)
echo A ficha estara disponivel em http://localhost:3000
call npm run dev
if errorlevel 1 pause
