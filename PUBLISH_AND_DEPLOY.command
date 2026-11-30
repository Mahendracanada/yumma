#!/bin/bash
# Yumma: publish this folder to my GitHub repository, on top of what is already there.
# Render then updates the judge link by itself, and GitHub builds the Android app.
cd "$(dirname "$0")" || exit 1
echo "Yumma: publish to GitHub and update the judge link"
echo
if ! command -v gh >/dev/null; then
  if command -v brew >/dev/null; then echo "Installing GitHub CLI..."; brew install gh || exit 1
  else echo "Please install the GitHub CLI from https://cli.github.com, then run me again."; read -r -p "Press Enter to close."; exit 1; fi
fi
gh auth status >/dev/null 2>&1 || gh auth login --web --git-protocol https || exit 1
GH_USER=$(gh api user --jq .login)
NAME=$(gh api user --jq '.name // .login')
REPO="https://github.com/$GH_USER/yumma"
VERSION=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' package.json | head -1)

if gh repo view "$GH_USER/yumma" >/dev/null 2>&1; then
  # Build on top of the repository's history, so GitHub accepts the update.
  [ -d .git ] || git init -q -b main
  git remote get-url origin >/dev/null 2>&1 && git remote set-url origin "$REPO.git" || git remote add origin "$REPO.git"
  echo "Fetching what is on GitHub now..."
  git fetch -q origin main || { echo "Could not reach GitHub. Check the internet connection and run me again."; read -r -p "Press Enter to close."; exit 1; }
  git reset -q --soft origin/main
  git checkout -q -B main 2>/dev/null
  git add -A
  git -c user.name="$NAME" -c user.email="${GH_USER}@users.noreply.github.com" commit -q -m "Yumma v$VERSION" || echo "(nothing new to publish)"
  git push -u origin main || { echo "GitHub did not accept the update. Send Claude a screenshot of this window."; read -r -p "Press Enter to close."; exit 1; }
  echo
  echo "Published Yumma v$VERSION to $REPO"
  echo "Render now rebuilds the judge link by itself (about 3 to 5 minutes)."
  echo "GitHub builds the Android app at the same time (about 5 minutes):"
  echo "  $REPO/releases/latest/download/yumma-android.apk"
  open "$REPO/actions" 2>/dev/null
  echo
  echo "Waiting for the judge link to show v$VERSION..."
  for i in $(seq 1 40); do
    LIVE=$(curl -s https://yumma-judge.onrender.com/api/health | sed -n 's/.*"version":"\([^"]*\)".*/\1/p')
    if [ "$LIVE" = "$VERSION" ]; then echo "The judge link now runs v$VERSION."; break; fi
    sleep 15
  done
  [ "$LIVE" = "$VERSION" ] || echo "The judge link still shows v$LIVE. In Render, open yumma-judge and click Manual Deploy > Deploy latest commit."
  AI=$(curl -s https://yumma-judge.onrender.com/api/health | grep -o '"languageModel":{"configured":true')
  if [ -z "$AI" ]; then
    echo
    echo "The AI step is off. To switch it on: Render > yumma-judge > Environment >"
    echo "ANTHROPIC_API_KEY = your key (with a monthly spend limit set in the Anthropic Console), then Save."
  fi
else
  # First time only: create the repository and open Render's one-click deploy.
  [ -d .git ] || git init -q -b main
  git add -A
  git -c user.name="$NAME" -c user.email="${GH_USER}@users.noreply.github.com" commit -q -m "Yumma v$VERSION" || true
  gh repo create yumma --public --source=. --remote=origin --push --description "Yumma: a pre-commitment AI agent that protects a family the way a mother does"
  echo
  echo "Repository: $REPO"
  echo "Opening Render. Sign in, then enter two values:"
  echo "  JUDGE_ACCESS_CODE  16+ letters and digits that you choose"
  echo "  ANTHROPIC_API_KEY  your key (set a monthly spend limit in the Anthropic Console first)"
  echo "Then click Apply."
  open "https://render.com/deploy?repo=$REPO"
fi
read -r -p "Press Enter to close."
