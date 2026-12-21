#!/usr/bin/env bash
# Release helper for plugins in this marketplace.
#
# Usage:
#   scripts/release.sh prepare <plugin-name> <new-version>
#       Bumps version in plugins/<plugin-name>/.claude-plugin/plugin.json,
#       checks CHANGELOG.md, and runs validation. Does NOT commit.
#
#   scripts/release.sh tag <plugin-name>
#       Run on main after the release PR is merged. Checks the tree is clean
#       and up to date with origin/main, previews the tag, then asks before
#       creating and pushing it. Does NOT commit or push code.
#
# See RELEASING.md for the full process.

set -euo pipefail

usage() {
  sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
  exit "${1:-1}"
}

die() {
  echo "error: $*" >&2
  exit 1
}

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$repo_root"

command -v claude >/dev/null 2>&1 || die "claude CLI not found in PATH"

mode="${1:-}"
[[ -n "$mode" ]] || usage 1
[[ "$mode" == "-h" || "$mode" == "--help" ]] && usage 0

plugin="${2:-}"
[[ -n "$plugin" ]] || die "missing plugin name"
plugin_dir="plugins/$plugin"
manifest="$plugin_dir/.claude-plugin/plugin.json"
changelog="$plugin_dir/CHANGELOG.md"

[[ -d "$plugin_dir" ]] || die "no such plugin directory: $plugin_dir"
[[ -f "$manifest" ]] || die "missing manifest: $manifest"

current_version() {
  python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("version",""))' "$manifest"
}

prepare() {
  local version="${3:-}"
  [[ -n "$version" ]] || die "missing new version (usage: prepare <plugin-name> <new-version>)"
  [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]] \
    || die "version must be semver (e.g. 0.2.0), got: $version"

  local old
  old="$(current_version)"
  if [[ "$old" == "$version" ]]; then
    die "plugin.json already at $version; bump to a new version"
  fi

  # Refuse to bump a version that would not move forward.
  if [[ -n "$old" ]] && [[ "$(printf '%s\n%s\n' "$old" "$version" | sort -V | tail -n1)" != "$version" ]]; then
    die "new version $version is not greater than current $old"
  fi

  # Check the changelog before touching any file, so a failure leaves no partial bump.
  [[ -f "$changelog" ]] || die "missing $changelog; add an entry for $version"
  grep -qE "^## .*\b${version//./\\.}\b" "$changelog" \
    || die "$changelog has no heading containing $version; add the entry first"

  python3 - "$manifest" "$version" <<'PY'
import json, sys
path, version = sys.argv[1], sys.argv[2]
with open(path) as f:
    data = json.load(f)
data["version"] = version
with open(path, "w") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)
    f.write("\n")
PY
  echo "Bumped $manifest: ${old:-<none>} -> $version"

  echo "Validating marketplace..."
  claude plugin validate . --strict
  echo "Validating $plugin_dir..."
  claude plugin validate "$plugin_dir" --strict

  echo
  echo "Prepared $plugin at $version. Next:"
  echo "  1. Review the diff, commit, and open a PR to main."
  echo "  2. After it is merged, run: scripts/release.sh tag $plugin"
}

tag_release() {
  local version
  version="$(current_version)"
  [[ -n "$version" ]] || die "no version in $manifest"

  local branch
  branch="$(git rev-parse --abbrev-ref HEAD)"
  [[ "$branch" == "main" ]] || die "must run on main (current: $branch)"

  [[ -z "$(git status --porcelain)" ]] || die "working tree is not clean; commit or stash first"

  git fetch origin main --quiet
  [[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] \
    || die "local main is not equal to origin/main; pull or push first"

  local tag="${plugin}--v${version}"
  if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
    die "tag $tag already exists; bump the version instead of reusing it"
  fi

  echo "Dry run for $tag:"
  claude plugin tag "$plugin_dir" --dry-run

  echo
  read -r -p "Create and push tag $tag? [y/N] " answer
  case "$answer" in
    y|Y|yes|YES) ;;
    *) echo "Aborted. Nothing pushed."; exit 0 ;;
  esac

  claude plugin tag "$plugin_dir" --push
  echo "Tagged and pushed $tag."
  echo "Users update with: claude plugin update ${plugin}@ryzhakov-ai-marketplace"
}

case "$mode" in
  prepare) prepare "$@" ;;
  tag) tag_release ;;
  *) die "unknown mode: $mode (use prepare or tag)" ;;
esac
