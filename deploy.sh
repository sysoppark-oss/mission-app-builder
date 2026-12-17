#!/usr/bin/env bash
# 선교팀 앱 메이커 — GitHub Pages 배포 (저장소가 이미 있어도 안전하게 동작)
set -euo pipefail
REPO="sysoppark-oss/mission-app-builder"
cd "$(dirname "$0")"

if ! gh repo view "$REPO" >/dev/null 2>&1; then
  gh repo create "$REPO" --public \
    --description "선교팀 앱 메이커 — 우리 팀만의 아웃리치 앱을 링크 하나로 (무료·서버비 없음)"
fi

git init -b main >/dev/null 2>&1 || true
git remote remove origin >/dev/null 2>&1 || true
git remote add origin "https://github.com/$REPO.git"

# 원격에 이미 커밋이 있으면(README 등) 합쳐서 올린다
if [ "$(git ls-remote --heads origin main | wc -l)" -gt 0 ]; then
  git fetch origin main
  git merge --allow-unrelated-histories --no-edit FETCH_HEAD || true
fi

git add -A
git -c user.name="sysoppark-oss" -c user.email="sysoppark@gmail.com" \
  commit -m "선교팀 앱 메이커 v1 (빌더 + 팀 앱 뷰어)" >/dev/null || echo "변경 없음"
git push -u origin main

# GitHub Pages 켜기 (이미 켜져 있으면 그대로)
gh api -X POST "repos/$REPO/pages" --input - >/dev/null 2>&1 <<'JSON' || true
{"source":{"branch":"main","path":"/"}}
JSON

echo "--- Pages 상태 ---"
for i in $(seq 1 30); do
  st=$(gh api "repos/$REPO/pages" --jq '.status + " " + .html_url' 2>/dev/null || echo "pending")
  echo "$st"
  case "$st" in built*) break;; esac
  sleep 8
done
