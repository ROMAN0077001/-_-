#!/usr/bin/env node
// Print the live HackerOne scope for a program, or search its Hacktivity titles.
// Usage:
//   node h1_scope.mjs --program valve
//   node h1_scope.mjs --program valve --search "cleartext"
//   node h1_scope.mjs --program valve --json
// Public data only; do not use it to query private reports.

import { fetchTeamScopes, searchHacktivity, printScopeTable, formatScope } from "./lib/h1.mjs";

function usage() {
  console.error('Usage: node h1_scope.mjs --program <handle> [--search "term"] [--first N] [--json]');
  process.exit(2);
}

const argv = process.argv.slice(2);
let program = null;
let search = null;
let first = 20;
let json = false;
for (let i = 0; i < argv.length; i++) {
  switch (argv[i]) {
    case "--program":
      program = argv[++i];
      break;
    case "--search":
      search = argv[++i];
      break;
    case "--first":
      first = Number(argv[++i]);
      break;
    case "--json":
      json = true;
      break;
    case "--help":
    case "-h":
      usage();
      break;
    default:
      console.error(`Unknown argument: ${argv[i]}`);
      usage();
  }
}
if (!program) usage();
if (!/^[a-z0-9_-]{1,64}$/i.test(program)) {
  console.error("Invalid program handle.");
  process.exit(2);
}
if (search !== null && first < 1) {
  console.error("--first must be >= 1");
  process.exit(2);
}

try {
  if (search === null) {
    const team = await fetchTeamScopes(program);
    if (json) {
      console.log(JSON.stringify({
        name: team.name,
        minimum_bounty: team.minimum_bounty,
        top_bounty_upper_amount: team.top_bounty_upper_amount,
        scopes: team.structured_scopes.nodes.map(formatScope),
      }, null, 2));
    } else {
      printScopeTable(team);
    }
  } else {
    const result = await searchHacktivity(program, search, first);
    if (json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`Search: ${search}`);
      console.log(`Matches: ${result.total_count}`);
      for (const n of result.nodes) {
        const title = n.report?.title || "(undisclosed)";
        console.log(`${n._id} | ${n.disclosed ? "disclosed" : "undisclosed"} | ${n.severity_rating || "-"} | $${n.total_awarded_amount ?? "-"} | ${n.cwe || "-"} | ${title}`);
      }
    }
  }
} catch (e) {
  console.error(`Request failed: ${e.message}`);
  process.exit(2);
}
