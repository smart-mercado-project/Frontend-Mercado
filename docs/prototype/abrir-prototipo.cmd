@echo off
rem Abre o protótipo de UX: sobe o servidor e abre o navegador.
rem Pode ser executado com dois cliques.

cd /d "%~dp0"
start "" http://localhost:5500
node serve.mjs
pause
