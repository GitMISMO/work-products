#!/usr/bin/env bash
# Save step of the Work Products workflow: commit this run's changes and push them to main.
# If main moved while this run was building (e.g. two runs seconds apart), catalog.json and checks.json are
# rebuilt from the newest main plus this run's changes before pushing, so the list never stays stale (CN-206).
set -u
git config user.name "MMS Work Products"; git config user.email "workrequests@mismo.org"
git add -A
if git diff --cached --quiet; then echo "Nothing to save"; exit 0; fi
git commit -q -m "Work products: catalog.json rebuilt"
for i in 1 2 3; do
  git fetch -q origin main || { sleep 5; continue; }
  if ! git rebase -q origin/main; then
    other=$(git diff --name-only --diff-filter=U | grep -vx -e catalog.json -e checks.json -e releases.json || true)
    if [ -n "$other" ]; then echo "Conflict in $other (not a rebuilt list); stopping"; git rebase --abort; exit 1; fi
    # Only the rebuilt lists conflict: start from main's copies; they are rebuilt below.
    git checkout -q --ours catalog.json checks.json 2>/dev/null || true
    # releases.json (CN-297): this run's copy, read from the releases after main's (releases are only added to)
    if git diff --name-only --diff-filter=U | grep -qx releases.json; then git checkout -q --theirs releases.json; git add releases.json; fi
    git add catalog.json checks.json
    if git diff --cached --quiet; then GIT_EDITOR=true git rebase --skip >/dev/null
    else GIT_EDITOR=true git rebase --continue >/dev/null; fi
    if [ -d .git/rebase-merge ] || [ -d .git/rebase-apply ]; then echo "Rebase did not finish"; git rebase --abort; exit 1; fi
  fi
  # Rebuild from the combined data so the lists match the newest data/products.json.
  node .github/wp/build-catalog.mjs || exit 1
  git add catalog.json checks.json
  git diff --cached --quiet || git commit -q -m "Work products: catalog.json rebuilt"
  if [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ]; then echo "Main already up to date"; exit 0; fi
  git push -q origin HEAD:main && exit 0
  sleep 5
done
exit 1
