#!/usr/bin/env bash
# Commit and push to main from a (shallow) clone, surviving the usual problems:
#  - another session pushed first  -> fetches and replays only OUR commits on top, then pushes again
#  - "pack too large" (HTTP 413)    -> uses push.negotiate so only new objects are sent
#
#   libs/tools/push.sh "Commit message" [paths...]     paths default to everything changed (git add -A)
#   libs/tools/push.sh --no-commit                     just push commits you already made
#
# Trailers: set CLAUDE_SESSION to the session URL and CLAUDE_MODEL to the model name to add
#   Co-Authored-By / Claude-Session lines (both are added only if set; Co-Authored-By falls back to "Claude").
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
BRANCH="${BRANCH:-main}"

if [[ "${1:-}" != "--no-commit" ]]; then
  MSG="${1:?usage: push.sh \"message\" [paths...]}"; shift || true
  if [[ $# -gt 0 ]]; then git add -- "$@"; else git add -A; fi
  if git diff --cached --quiet; then echo "Nothing staged to commit."; else
    TRAILERS=$'\n\n'"Co-Authored-By: ${CLAUDE_MODEL:-Claude} <noreply@anthropic.com>"
    [[ -n "${CLAUDE_SESSION:-}" ]] && TRAILERS+=$'\n'"Claude-Session: ${CLAUDE_SESSION}"
    git commit -q -m "${MSG}${TRAILERS}"
    git log --oneline -1
  fi
fi

push() { git -c push.negotiate=true push -q origin "HEAD:${BRANCH}" 2>&1 | grep -v "push negotiation failed\|^fatal: the remote end hung up\|warning: " || true; }
remote_has_head() { git fetch -q --depth=50 origin "$BRANCH" && git merge-base --is-ancestor HEAD "origin/$BRANCH"; }

OLD_BASE="$(git rev-parse -q --verify "origin/$BRANCH" || true)"
for attempt in 1 2 3; do
  push
  if remote_has_head; then echo "Pushed to $BRANCH ($(git rev-parse --short HEAD))."; exit 0; fi
  # Remote moved on: replay only the commits made since our last known origin/main.
  if [[ -z "$OLD_BASE" ]]; then echo "Can't tell which commits are ours (no origin/$BRANCH before). Rebase by hand."; exit 1; fi
  echo "Remote has new commits; rebasing ours onto origin/$BRANCH (attempt $attempt)..."
  if ! git rebase -q --onto "origin/$BRANCH" "$OLD_BASE"; then
    echo "Rebase hit a conflict. Fix it, then: git rebase --continue && libs/tools/push.sh --no-commit"; exit 1
  fi
  OLD_BASE="$(git rev-parse "origin/$BRANCH")"
done
echo "Push still not on the remote after 3 tries."; exit 1
