#!/usr/bin/env bash
# Publie une version : bash tools/release.sh 1.0.1 "Ce qui change"
# Met la version dans app/package.json, commit et pousse sur main :
# l'Action GitHub « Release » construit l'exe + app.asar et publie la Release vX.Y.Z
# (notes de version = corps du commit).
set -euo pipefail
V="$1"; NOTES="${2:-Limbless $V}"
cd "$(dirname "$0")/.."
node -e "const f='app/package.json',p=require('./'+f);p.version='$V';require('fs').writeFileSync(f,JSON.stringify(p,null,2)+'\n')"
git add -A && git commit -qm "Limbless v$V" -m "$NOTES"
git push -q origin HEAD
echo "v$V poussée : la Release se construit sur GitHub (Actions)."
