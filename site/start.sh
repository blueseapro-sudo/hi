#!/usr/bin/env bash
# 수학노트 로컬 서버: http://localhost:8000
cd "$(dirname "$0")"
PORT="${1:-8000}"
echo "http://localhost:$PORT"
( sleep 1; (command -v open >/dev/null && open "http://localhost:$PORT") || (command -v xdg-open >/dev/null && xdg-open "http://localhost:$PORT") ) >/dev/null 2>&1 &
exec python3 -m http.server "$PORT"
