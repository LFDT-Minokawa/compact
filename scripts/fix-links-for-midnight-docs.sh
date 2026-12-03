#!/usr/bin/env bash
# Rewrites links in a Compact doc file so they resolve in midnight-docs.
#
# usage: fix-links-for-midnight-docs.sh SRC DST          # write fixed SRC to DST
#        fix-links-for-midnight-docs.sh --check SRC DST  # exit 1 if DST differs from fixed SRC
#
# Used both when copying docs into midnight-docs (generate-docs.yml) and when
# checking the two are in sync (check-docs-sync.yml).

set -o errexit
set -o nounset
set -o pipefail

# Substitution list: "compact link|midnight-docs link"
SUBSTITUTIONS=(
  "api/CompactStandardLibrary/exports.md|../standard-library/exports.md"
)

fix() {
  SUBST=$(printf '%s\n' "${SUBSTITUTIONS[@]}") perl -0777 -pe '
    BEGIN { @s = map { [split /\|/, $_, 2] } split /\n/, $ENV{SUBST} }
    for my $p (@s) { my ($f, $t) = @$p; s/\(\Q$f\E\)/($t)/g }
  '
}

check=0
if [ "${1:-}" = "--check" ]; then
  check=1
  shift
fi

if [ $# -ne 2 ]; then
  echo "usage: $0 [--check] SRC DST" >&2
  exit 2
fi

src=$1
dst=$2

if [ "$check" -eq 1 ]; then
  diff <(fix < "$src") "$dst" > /dev/null 2>&1
else
  fix < "$src" > "$dst"
fi
