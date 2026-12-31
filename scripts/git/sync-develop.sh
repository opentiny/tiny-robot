#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf 'Usage: %s [--verify-only] <source-start-sha> [YYYY-MM-DD]\n' "${0##*/}" >&2
  printf '  --verify-only  Compare committed HEAD with the local gh/sync/YYYY-MM-DD ref without fetching.\n' >&2
}

die() {
  printf 'Error: %s\n' "$*" >&2
  exit 1
}

validate_date() {
  local candidate=$1
  local normalized=''

  [[ "$candidate" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || return 1

  if normalized=$(date -j -f '%Y-%m-%d' "$candidate" '+%Y-%m-%d' 2>/dev/null); then
    :
  elif normalized=$(date -d "$candidate" '+%Y-%m-%d' 2>/dev/null); then
    :
  else
    return 1
  fi

  [[ "$normalized" == "$candidate" ]]
}

print_commit_rows() {
  local range=$1
  # Numstat rows always begin with a number or "-" (binary), never "@@".
  git log --reverse --topo-order --no-color --no-show-signature --date=short \
    --format='@@%H%x09%ad%x09%an%x09%s' --numstat "$range" -- |
    LC_ALL=C awk -F '\t' '
      function emit() {
        if (ordinal) {
          printf "%d\t%s\t%d\t%d\t%d\t%s\n", ordinal, metadata, added, removed, added + removed, subject
        }
      }
      /^@@/ {
        emit()
        ordinal++
        added = removed = 0
        metadata = substr($1, 3) "\t" $2 "\t" $3
        subject = substr($0, length($1 FS $2 FS $3 FS) + 1)
        next
      }
      $1 ~ /^[0-9]+$/ && $2 ~ /^[0-9]+$/ {
        added += $1
        removed += $2
      }
      END { emit() }
    '
}

validate_external_paths() (
  local start_sha=$1
  local source_tip_sha=$2
  local target_sha
  local tmp
  local started=$SECONDS

  target_sha=$(git rev-parse --verify 'HEAD^{commit}') || die 'Cannot resolve HEAD.'
  printf 'Validating external-managed paths against HEAD (%s)...\n' "$target_sha"
  tmp=$(mktemp -d) || die 'Cannot create validation directory.'
  trap 'rm -f "$tmp/start" "$tmp/source" "$tmp/target"; rmdir "$tmp"' EXIT

  # Git quotes embedded tabs/newlines. Keep the mode, object type and full object ID
  # together, and check each read before comparing even an empty tree.
  git -c core.quotePath=false ls-tree --full-tree -r "$start_sha" > "$tmp/start" ||
    die "Cannot read source start tree: $start_sha"
  git -c core.quotePath=false ls-tree --full-tree -r "$source_tip_sha" > "$tmp/source" ||
    die "Cannot read source tip tree: $source_tip_sha"
  git -c core.quotePath=false ls-tree --full-tree -r "$target_sha" > "$tmp/target" ||
    die "Cannot read target tree: $target_sha"

  LC_ALL=C awk -F '\t' '
    FILENAME == ARGV[1] { start[$2] = 1; next }
    FILENAME == ARGV[2] { source[$2] = $1; next }
    FILENAME == ARGV[3] { target[$2] = $1 }
    END {
      for (path in source) {
        files++
        if (!(path in target)) {
          print "missing: " path
          failures++
        } else if (source[path] != target[path]) {
          print "content-or-mode mismatch: " path
          failures++
        }
      }
      for (path in start) {
        if (path in source) continue
        deleted++
        if (path in target) {
          print "should-be-absent: " path
          failures++
        }
      }
      printf "Source files: %d  Deleted paths: %d  Mismatches: %d\n", files, deleted, failures
      if (failures) exit 1
    }
  ' "$tmp/start" "$tmp/source" "$tmp/target" >&2 || die 'External-managed path validation failed.'

  printf 'External-managed paths match the source tip.\n'
  if ((SECONDS == started)); then
    printf 'Validation completed in under 1s.\n'
  else
    printf 'Validation completed in %ds.\n' "$((SECONDS - started))"
  fi
)

main() {
  local verify_only=false
  if [[ ${1:-} == --verify-only ]]; then
    verify_only=true
    shift
  fi
  if (($# < 1 || $# > 2)); then
    usage
    exit 2
  fi

  local source_start_input=$1
  local sync_date=${2:-$(date '+%Y-%m-%d')}
  local compact_date
  local source_branch
  local source_ref
  local target_branch
  local target_base_ref='refs/remotes/origin/develop'
  local target_base_sha
  local source_tip_sha
  local source_start_sha
  local merge_sha
  local confirmation
  local commit_list
  local status
  local sha
  local commit_shas=()

  if ! validate_date "$sync_date"; then
    die "Invalid date: $sync_date"
  fi
  compact_date=${sync_date//-/}
  source_branch="sync/$sync_date"
  source_ref="refs/remotes/gh/$source_branch"
  target_branch="develop-sync-$compact_date"

  [[ "$source_start_input" =~ ^[0-9a-fA-F]{4,40}$ ]] || die 'Source start must be a Git SHA.'
  [[ $(git rev-parse --is-inside-work-tree 2>/dev/null) == true ]] || die 'Run this script inside a Git working tree.'

  if [[ "$verify_only" == false ]]; then
    [[ -t 0 && -t 1 ]] || die 'Interactive terminal required.'
    status=$(git status --porcelain) || die 'Cannot check working tree.'
    [[ -z "$status" ]] || die 'Working tree is not clean.'
    if git show-ref --verify --quiet "refs/heads/$target_branch"; then
      die "Target branch already exists. Refusing to overwrite: $target_branch"
    fi
    git remote get-url origin >/dev/null 2>&1 || die 'Remote origin is not configured.'
    git remote get-url gh >/dev/null 2>&1 || die 'Remote gh is not configured.'

    printf '[1/4] Fetching frozen source and target refs...\n'
    git fetch origin '+refs/heads/develop:refs/remotes/origin/develop'
    git fetch gh "+refs/heads/$source_branch:$source_ref"
    target_base_sha=$(git rev-parse --verify "$target_base_ref^{commit}") || die 'Cannot resolve origin/develop.'
  fi

  source_tip_sha=$(git rev-parse --verify "$source_ref^{commit}" 2>/dev/null) ||
    die "Cannot resolve local gh/$source_branch. Fetch it before verification."
  source_start_sha=$(git rev-parse --verify "$source_start_input^{commit}" 2>/dev/null) ||
    die "Cannot resolve source start SHA: $source_start_input"

  if ! git merge-base --is-ancestor "$source_start_sha" "$source_tip_sha"; then
    die "Source start SHA is not an ancestor of gh/$source_branch."
  fi

  if [[ "$verify_only" == true ]]; then
    printf 'Local source tip: gh/%s (%s)\n' "$source_branch" "$source_tip_sha"
    validate_external_paths "$source_start_sha" "$source_tip_sha"
    return
  fi

  printf '[2/4] Preparing commit preview...\n'
  commit_list=$(git rev-list --reverse --topo-order "$source_start_sha..$source_tip_sha") ||
    die 'Cannot list source commits.'
  [[ -n "$commit_list" ]] || die 'No commits to cherry-pick after the source start SHA.'
  while IFS= read -r sha; do
    commit_shas+=("$sha")
  done <<< "$commit_list"

  merge_sha=$(git rev-list --max-count=1 --min-parents=2 "$source_start_sha..$source_tip_sha")
  if [[ -n "$merge_sha" ]]; then
    die "Source range contains merge commits. First merge: $merge_sha"
  fi

  printf '\nTarget base:   origin/develop (%s)\n' "$target_base_sha"
  printf 'Source tip:    gh/%s (%s)\n' "$source_branch" "$source_tip_sha"
  printf 'Target branch: %s\n' "$target_branch"
  printf 'Pending commits: %d\n\n' "${#commit_shas[@]}"
  printf 'No.\tSHA\tAuthor date\tAuthor\tAdditions\tDeletions\tTotal\tSubject\n'
  print_commit_rows "$source_start_sha..$source_tip_sha"

  printf '\nType PICK to continue: '
  if ! IFS= read -r confirmation; then
    printf '\nCancelled; no target branch was created.\n'
    exit 0
  fi
  if [[ "$confirmation" != PICK ]]; then
    printf 'Cancelled; no target branch was created.\n'
    exit 0
  fi

  printf '[3/4] Cherry-picking %d commits...\n' "${#commit_shas[@]}"
  git switch -c "$target_branch" "$target_base_sha"
  if ! git cherry-pick "${commit_shas[@]}"; then
    printf '\nCherry-pick stopped. The target branch and sequencer were preserved.\n' >&2
    printf 'Resolve conflicts, then run: git cherry-pick --continue\n' >&2
    printf 'After the final pick, verify with: bash %q --verify-only %s %s\n' \
      "$0" "$source_start_sha" "$sync_date" >&2
    return 1
  fi

  printf '[4/4] '
  validate_external_paths "$source_start_sha" "$source_tip_sha"
  printf 'Sync completed successfully on %s.\n' "$target_branch"
}

main "$@"
