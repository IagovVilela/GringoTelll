@echo off
chcp 65001 >nul
title GringoTell - Servidor de desenvolvimento
color 0A

set "APP_DIR=%~dp0gringotell-app"

echo.
echo  ========================================
echo   GringoTell - Iniciando servidor...
echo  ========================================
echo.

if not exist "%APP_DIR%\package.json" (
  echo [ERRO] Pasta gringotell-app nao encontrada.
  echo        Execute este arquivo na raiz do projeto GringoTell.
  pause
  exit /b 1
)

cd /d "%APP_DIR%"

where node >nul 2>&1
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale em https://nodejs.org
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    echo [AVISO] Arquivo .env nao existe. Copiando de .env.example...
    copy /Y ".env.example" ".env" >nul
  ) else (
    echo [AVISO] Arquivo .env nao encontrado. O app pode falhar sem DATABASE_URL.
  )
)

if not exist "node_modules" (
  echo [1/3] Instalando dependencias...
  call npm install
  if errorlevel 1 (
    echo [ERRO] Falha ao instalar dependencias.
    pause
    exit /b 1
  )
) else (
  echo [1/3] Dependencias OK
)

if not exist "prisma\dev.db" (
  echo [2/3] Criando banco e dados de demonstracao...
  call npm run db:push
  call npm run db:seed
) else (
  echo [2/3] Banco OK
)

echo [3/3] Subindo servidor em http://localhost:3000
echo.
echo  Contas demo: admin@gringotell.com / password123
echo  Pressione Ctrl+C para parar.
echo.

call npm run dev

echo.
echo Servidor encerrado.
pause
