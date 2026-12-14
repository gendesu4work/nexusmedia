#!/usr/bin/env bash
# Publish checkmyparlay-site/ to checkmyparlay.com (GitHub Pages repo gendesu4work/checkmyparlay, branch main).
# The app's source lives here in nexusmedia; this pushes just that folder's history to the site repo.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
git subtree split --prefix=checkmyparlay-site -b cmp-deploy >/dev/null
git push https://github.com/gendesu4work/checkmyparlay.git cmp-deploy:main
git branch -D cmp-deploy >/dev/null
echo "checkmyparlay.com updated (live in about a minute)."
