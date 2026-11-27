import { gql, searchHacktivity } from "../.agents/skills/bug-bounty-field-manual/scripts/lib/h1.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { disclosed: [], terms: {} };

// 1) All disclosed Valve reports, paginated.
let after = null;
for (let page = 0; page < 3; page++) {
  const q = `{
    search(index: CompleteHacktivityReportIndex,
      query_string: "team_handle:valve AND disclosed:true",
      first: 50${after ? `, after: ${JSON.stringify(after)}` : ""}) {
      total_count
      pageInfo { endCursor hasNextPage }
      nodes { __typename ... on HacktivityDocument {
        _id disclosed severity_rating total_awarded_amount cwe report { title } team { handle }
      } }
    }
  }`;
  const d = await gql(q);
  const s = d.search;
  out.disclosed.push(...s.nodes);
  console.log(`page ${page}: +${s.nodes.length}, total ${s.total_count}, next=${s.pageInfo.hasNextPage}`);
  if (!s.pageInfo.hasNextPage) break;
  after = s.pageInfo.endCursor;
  await sleep(1200);
}

// 2) Keyword searches for surface areas.
const terms = [
  "Steam Client", "steamservice", "mobile", "trade", "inventory",
  "workshop", "wishlist", "market", "partner", "API key",
  "account takeover", "SteamGuard", "community", "remote play", "Steam Deck"
];
for (const t of terms) {
  try {
    const s = await searchHacktivity("valve", t, 10);
    out.terms[t] = {
      total: s.total_count,
      items: s.nodes.map((n) => ({
        id: n._id, sev: n.severity_rating, award: n.total_awarded_amount,
        cwe: n.cwe, title: n.report?.title || null, disclosed: n.disclosed,
      })),
    };
    console.log(`== ${t}: total=${s.total_count}`);
    for (const n of s.nodes) console.log(`   ${n._id} ${n.severity_rating || "-"} $${n.total_awarded_amount ?? "-"} | ${n.report?.title || "(undisclosed)"}`);
  } catch (e) {
    out.terms[t] = { error: String(e).slice(0, 200) };
    console.log(`== ${t}: ERROR ${String(e).slice(0, 120)}`);
  }
  await sleep(1200);
}

const fs = await import("node:fs");
fs.writeFileSync("h1_analysis.json", JSON.stringify(out, null, 2));
console.log(`saved ${out.disclosed.length} disclosed reports`);
