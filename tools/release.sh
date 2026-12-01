#!/usr/bin/env bash
# Publie une Release GitHub : bash tools/release.sh 1.0.1 "notes"
# Construit le zip Windows + app.asar (l'exe se met à jour avec app.asar).
set -euo pipefail
V="$1"; NOTES="${2:-}"
REPO=Jowran/Limbless
cd "$(dirname "$0")/.."
node -e "const f='app/package.json',p=require('./'+f);p.version='$V';require('fs').writeFileSync(f,JSON.stringify(p,null,2)+'\n')"
rm -rf dist && npx @electron/packager app Limbless --platform=win32 --arch=x64 --out=dist --overwrite
npx @electron/asar pack app dist/app.asar
(cd dist && zip -qr "Limbless-$V-win64.zip" Limbless-win32-x64)
git add -A && { git diff --cached --quiet || git commit -qm "Limbless v$V"; } && git push -q origin HEAD
ID=$(gh api "repos/$REPO/releases" -f tag_name="v$V" -f name="Limbless v$V" -f body="$NOTES" -f target_commitish="$(git rev-parse HEAD)" --jq .id)
for f in dist/app.asar "dist/Limbless-$V-win64.zip"; do
  gh api -X POST "https://uploads.github.com/repos/$REPO/releases/$ID/assets?name=$(basename "$f")" \
    -H "Content-Type: application/octet-stream" --input "$f" --jq .name
done
echo "Release v$V publiée"
