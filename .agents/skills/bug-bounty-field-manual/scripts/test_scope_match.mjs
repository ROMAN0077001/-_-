#!/usr/bin/env node
// Regression tests for live-scope matching (exact, wildcard, URL path, case).
// Run: node test_scope_match.mjs
// Exits 0 when all cases pass, 1 otherwise.

import assert from "node:assert/strict";
import { matchScopes } from "./lib/h1.mjs";

const scopes = [
  { asset_identifier: "*.steamstatic.com", asset_type: "WILDCARD", eligible_for_bounty: true, eligible_for_submission: true, max_severity: "critical" },
  { asset_identifier: "api.steampowered.com", asset_type: "URL", eligible_for_bounty: true, eligible_for_submission: true, max_severity: "critical" },
  { asset_identifier: "https://github.com/valvesoftware", asset_type: "SOURCE_CODE", eligible_for_bounty: false, eligible_for_submission: true, max_severity: "critical" },
];

const cases = [
  // [target, shouldMatch, label]
  ["cdn.steamstatic.com", true, "one-label wildcard"],
  ["cdn.cloudflare.steamstatic.com", true, "two-label wildcard"],
  ["a.b.c.steamstatic.com", true, "three-label wildcard"],
  ["API.STEAMPOWERED.COM", true, "case-insensitive exact"],
  ["api.steampowered.com.", true, "trailing dot exact"],
  ["steamstatic.com", false, "wildcard does not include apex"],
  ["evilsteamstatic.com", false, "wildcard does not match suffix-only host"],
  ["beta.api.steampowered.com", false, "exact host does not match subdomain"],
  ["https://github.com/valvesoftware/tools", true, "URL path prefix"],
  ["https://github.com/other", false, "URL different owner"],
];

let failed = 0;
for (const [target, expected, label] of cases) {
  const actual = matchScopes(scopes, target).length > 0;
  try {
    assert.equal(actual, expected);
    console.log(`PASS  ${label}: ${target} -> ${actual}`);
  } catch {
    failed++;
    console.log(`FAIL  ${label}: ${target} -> ${actual}, expected ${expected}`);
  }
}

if (failed) {
  console.log(`\n${failed} test(s) failed.`);
  process.exit(1);
}
console.log("\nAll scope-matching tests passed.");
