#!/usr/bin/env node
// Check a host/URL against the LIVE HackerOne program scope.
// Usage:
//   node check_scope.mjs --program valve api.steampowered.com
//   node check_scope.mjs --program valve https://api.steampowered.com/ISteamWebAPIUtil/GetServerInfo/v1/
// Exit code 0 = in scope, 1 = not found, 2 = usage/network error.

import { fetchTeamScopes, matchScopes, formatScope } from "./lib/h1.mjs";

function usage() {
  console.error("Usage: node check_scope.mjs --program <handle> <host-or-url>");
  process.exit(2);
}

const argv = process.argv.slice(2);
let program = null;
const targets = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--program") {
    program = argv[++i];
  } else if (argv[i] === "--help" || argv[i] === "-h") {
    usage();
  } else {
    targets.push(argv[i]);
  }
}
if (!program || targets.length === 0) usage();
if (!/^[a-z0-9_-]{1,64}$/i.test(program)) {
  console.error("Invalid program handle.");
  process.exit(2);
}

try {
  const team = await fetchTeamScopes(program);
  const scopes = team.structured_scopes.nodes;
  let anyOut = false;

  for (const target of targets) {
    const matches = matchScopes(scopes, target);
    console.log(`\nTarget: ${target}`);
    if (matches.length === 0) {
      anyOut = true;
      console.log("NOT FOUND in the live scope.");
      console.log("Do not test. Check the exact host, wildcard rule, and per-asset instructions.");
      continue;
    }
    for (const m of matches) {
      const f = formatScope(m);
      console.log(`  IN SCOPE (${m.match}): ${f.asset}`);
      console.log(`    type=${f.type} bounty=${f.bounty} submission=${f.submission} max=${f.maxSeverity}`);
      if (f.instruction) console.log(`    instruction: ${f.instruction}`);
    }
  }

  // If a bare apex was checked and only a wildcard exists, say so explicitly.
  for (const target of targets) {
    const host = String(target).replace(/^https?:\/\//i, "").split("/")[0].toLowerCase();
    if (matchesApexOnly(scopes, host)) {
      console.log(`\nNote: ${host} matches no wildcard apex rule. A wildcard like *.${host} does not automatically include the apex; verify the program's intent before testing.`);
    }
  }

  process.exit(anyOut ? 1 : 0);
} catch (e) {
  console.error(`Scope check failed: ${e.message}`);
  process.exit(2);
}

function matchesApexOnly(scopes, host) {
  // True when there is a wildcard *.host scope and no exact host scope.
  const hasWildcard = scopes.some((s) => String(s.asset_identifier || "").toLowerCase() === `*.${host}`);
  const hasExact = scopes.some((s) => String(s.asset_identifier || "").toLowerCase() === host);
  return hasWildcard && !hasExact;
}
