#!/usr/bin/env bash
# Merge the latest upstream release into a branch and open a pull request.
# Run by .github/workflows/upstream-release-check.yml from a full clone of main.
#
# RELEASE=<tag or branch>  use this upstream ref instead of the latest release
# DRY_RUN=1                merge locally and print the pull request, push nothing
set -euo pipefail

UPSTREAM=Oak-and-Sprout/sprout-track
EN_GB=src/localization/translations/en-gb.json
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}

say() { echo "$*" | tee -a "$SUMMARY"; }

release=${RELEASE:-$(gh api "repos/$UPSTREAM/releases/latest" --jq .tag_name)}
git fetch --quiet --no-tags "https://github.com/$UPSTREAM.git" "$release"
commit=$(git rev-parse 'FETCH_HEAD^{commit}')

if git merge-base --is-ancestor "$commit" HEAD; then
  say "Up to date: main already contains Sprout Track $release."
  exit 0
fi

branch="upstream/$release"
if [ -z "${DRY_RUN:-}" ]; then
  # Any state: a pull request that was closed unmerged is not opened again.
  existing=$(gh pr list -R "$GITHUB_REPOSITORY" --head "$branch" --state all --json url --jq '.[0].url // empty')
  if [ -n "$existing" ]; then
    say "Sprout Track $release already has a pull request: $existing"
    exit 0
  fi
fi

git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git checkout --quiet -B "$branch"

body=$(mktemp)
notes="Release notes: https://github.com/$UPSTREAM/releases/tag/$release"

if git merge --no-edit -m "Merge Sprout Track $release" "$commit"; then
  generator_log=$(node scripts/generate-en-gb.js 2>&1)
  if ! git diff --quiet -- "$EN_GB"; then
    git add "$EN_GB"
    git commit --quiet -m 'Regenerate UK English text'
  fi
  title="Update to Sprout Track $release"
  cat > "$body" <<BODY
Merges Sprout Track $release into this fork. The merge had no clashes, and the UK English text has been regenerated.

$notes

**Before merging:** click **Approve workflows to run** below, then wait for the tests and the image check to pass. GitHub holds them because this pull request was opened automatically.

Use **Create a merge commit**, not squash or rebase, or the next update will clash with this one.

UK English generator output:

\`\`\`
$generator_log
\`\`\`
BODY
else
  clashes=$(git diff --name-only --diff-filter=U)
  git merge --abort
  if [ -z "$clashes" ]; then
    say "The merge of Sprout Track $release failed for a reason other than a clash. See the log."
    exit 1
  fi
  en_gb_note=
  if grep -qxF "$EN_GB" <<< "$clashes"; then
    en_gb_note="
**UK English:** Sprout Track now has its own \`en-gb.json\`. Decide whether to keep its version or this fork's before running the generator, because the generator overwrites that file."
  fi
  # Offer the untouched release, so that GitHub shows the clash and blocks merging.
  git reset --quiet --hard "$commit"
  title="Sprout Track $release clashes with this fork"
  cat > "$body" <<BODY
Sprout Track $release changes some of the same lines as this fork, so it can't be merged automatically. This branch is the untouched release.

$notes

Files that clash:

$(sed 's/^/- `/; s/$/`/' <<< "$clashes")

**To fix:** merge \`main\` into this branch, resolve these files, run \`node scripts/generate-en-gb.js\`, and push. The tests and image check run after that.
$en_gb_note
BODY
fi

if [ -n "${DRY_RUN:-}" ]; then
  echo "--- $title"
  cat "$body"
  exit 0
fi

# Forced: a branch without a pull request is only left over from a failed run.
if ! git push --force origin "HEAD:refs/heads/$branch"; then
  say "Sprout Track $release is available, but its branch could not be pushed. If the log mentions workflows, the release changes files in .github/workflows, which this check is not allowed to push. Merge it by hand."
  exit 1
fi

if ! url=$(gh pr create -R "$GITHUB_REPOSITORY" --base main --head "$branch" --title "$title" --body-file "$body"); then
  say "Sprout Track $release is on the branch $branch, but the pull request could not be opened. Check that Settings > Actions > General > Workflow permissions allows GitHub Actions to create pull requests, then run this again."
  exit 1
fi
say "Opened $url"
