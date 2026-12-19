#!/usr/bin/env bash
# Prints every npm package in package-lock.json, direct or transitive, dev dependencies
# included, that has a known advisory of any severity: one line per package and advisory,
# sorted. Prints nothing when there are none. Exits non-zero only when the check itself
# fails. Reads the lockfile only, so it needs no `npm ci`. Used by the Vulnerability scan workflow.
#
# Packages that are flagged only because of a vulnerable dependency are left out:
# that dependency has its own line.
set -euo pipefail

report="$(mktemp)"
trap 'rm -f "$report"' EXIT

# npm audit exits 1 when it finds vulnerable packages and also when it fails, so tell
# the two apart by whether it wrote a report.
npm audit --package-lock-only --json > "$report" || true
if ! jq -e '.auditReportVersion == 2' "$report" > /dev/null 2>&1; then
  echo "npm audit did not produce a report:" >&2
  cat "$report" >&2
  exit 1
fi

jq -r --slurpfile lock package-lock.json '
  .vulnerabilities[]
  | . as $pkg
  | ([$pkg.nodes[] | $lock[0].packages[.].version // empty] | unique | join(", ")) as $versions
  | $pkg.via[]
  | objects
  | "\($pkg.name) \($versions) (\(.severity)) \(.title) \(.url)"
' "$report" | sort -u
