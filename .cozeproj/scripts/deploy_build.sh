#!/bin/bash
set -e
cd "$(dirname "$0")/../.."
pnpm install --frozen-lockfile 2>/dev/null || pnpm install
pnpm build
