@echo off
chcp 65001 >nul
title GringoTell - Parar servidor
color 0C

echo.
echo  Parando processos na porta 3000...
echo.

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') do (
  echo  Encerrando PID %%a...
  taskkill /PID %%a /F >nul 2>&1
)

echo.
echo  Pronto. Se nada apareceu acima, nenhum servidor estava rodando.
echo.
pause
