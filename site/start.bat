@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 수학노트 로컬 서버를 시작합니다: http://localhost:8000
echo 끄려면 이 창을 닫거나 Ctrl+C 를 누르세요.
start "" http://localhost:8000
where py >nul 2>nul && (py -m http.server 8000 & goto :eof)
where python >nul 2>nul && (python -m http.server 8000 & goto :eof)
echo 파이썬이 없습니다. https://www.python.org 에서 설치하거나 index.html 을 더블클릭해서 여세요.
pause
