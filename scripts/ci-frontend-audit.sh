#!/usr/bin/env bash
set -euo pipefail

mkdir -p .local
cd .local/frontend

# npm audit의 1은 취약점 발견을 뜻할 수 있다. 보고서를 먼저 보관하고 평가한다.
set +e
npm audit --omit=dev --json --package-lock-only > ../frontend-audit-production.json
production_status=$?
npm audit --json --package-lock-only > ../frontend-audit-all.json
all_status=$?
set -e

cd ../..
node scripts/evaluate-frontend-audit.mjs "$production_status" "$all_status"
