@echo off
rem Abre PagaYa en http://localhost:5173 (necesita Node.js instalado)
start "" http://localhost:5173
npx --yes serve -l 5173 .
