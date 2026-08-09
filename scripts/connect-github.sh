#!/usr/bin/env bash
# Run this on a machine where you're logged into GitHub (gh auth login),
# OR export GH_TOKEN / GITHUB_TOKEN with repo create + push scope.
set -euo pipefail

REPO_NAME="${1:-helix-bot-company}"
VISIBILITY="${2:-private}" # private|public
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BRANCH="cursor/bot-company-ops-d905"

cd "$ROOT"

if ! command -v gh >/dev/null 2>&1; then
  echo "Install GitHub CLI: https://cli.github.com/"
  exit 1
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "Not logged in. Run: gh auth login"
  exit 1
fi

USER="$(gh api user -q .login)"
echo "GitHub user: $USER"

if gh repo view "$USER/$REPO_NAME" >/dev/null 2>&1; then
  echo "Repo already exists: https://github.com/$USER/$REPO_NAME"
else
  echo "Creating $VISIBILITY repo $USER/$REPO_NAME ..."
  gh repo create "$REPO_NAME" --"$VISIBILITY" --source=. --remote=origin --description "HELIX — AI company / Autonomy Desk"
fi

git checkout "$BRANCH" 2>/dev/null || git checkout -b "$BRANCH"

if ! git remote get-url origin >/dev/null 2>&1; then
  git remote add origin "https://github.com/$USER/$REPO_NAME.git"
else
  git remote set-url origin "https://github.com/$USER/$REPO_NAME.git"
fi

git push -u origin "$BRANCH"

# Also push main from current branch tip for a default landing branch
if ! git show-ref --verify --quiet refs/heads/main; then
  git branch main "$BRANCH"
fi
git push -u origin main || true

echo ""
echo "Done."
echo "1) Open: https://github.com/$USER/$REPO_NAME"
echo "2) Connect GitHub in Cursor: https://cursor.com/dashboard/integrations"
echo "3) Grant the Cursor GitHub App access to $REPO_NAME"
echo "4) Optional Automations: https://cursor.com/automations"
echo "5) From an issue/PR comment: @cursor"
