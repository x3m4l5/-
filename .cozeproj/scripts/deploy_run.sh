#!/bin/bash
set -e
cd "$(dirname "$0")/../.."

# 启动后端服务
if [ -f server/dist/main.js ]; then
  export PORT=${PORT:-5000}
  exec node server/dist/main.js
else
  exec pnpm --filter server start:prod
fi
