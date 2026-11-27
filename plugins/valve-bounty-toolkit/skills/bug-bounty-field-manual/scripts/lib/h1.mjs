// Shared HackerOne GraphQL helpers for the bug-bounty toolkit.
// Public, unauthenticated fields only: team, structured scope, Hacktivity titles.
// Do not use this to query private reports.

const ENDPOINT = "https://hackerone.com/graphql";
const USER_AGENT = "Mozilla/5.0 (compatible; ZCode bug-bounty toolkit)";

export async function gql(query, { retries = 3, timeoutMs = 20000 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const r = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": USER_AGENT },
        body: JSON.stringify({ query }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await r.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`Non-JSON response (${r.status}): ${text.slice(0, 200)}`);
      }
      if (data.errors) {
        throw new Error(`GraphQL error: ${JSON.stringify(data.errors).slice(0, 500)}`);
      }
      return data.data;
    } catch (e) {
      lastError = e;
      if (attempt < retries) await new Promise((res) => setTimeout(res, 1500 * attempt));
    }
  }
  throw lastError;
}

export async function fetchTeamScopes(handle) {
  const q = `{
    team(handle: ${JSON.stringify(handle)}) {
      name
      minimum_bounty
      top_bounty_upper_amount
      structured_scopes(first: 100) {
        total_count
        nodes {
          asset_identifier
          asset_type
          eligible_for_bounty
          eligible_for_submission
          max_severity
          instruction
          created_at
          updated_at
        }
      }
    }
  }`;
  const data = await gql(q);
  if (!data.team) throw new Error(`Program not found: ${handle}`);
  return data.team;
}

export async function searchHacktivity(handle, term, first = 20) {
  const queryString = `team_handle:${handle} AND ${JSON.stringify(term)}`;
  const q = `{
    search(index: CompleteHacktivityReportIndex, query_string: ${JSON.stringify(queryString)}, first: ${Number(first)}) {
      total_count
      nodes {
        __typename
        ... on HacktivityDocument {
          _id
          disclosed
          severity_rating
          total_awarded_amount
          cwe
          report { title }
          team { handle }
        }
      }
    }
  }`;
  const data = await gql(q);
  return data.search;
}

function normalizeHost(value) {
  let v = String(value).trim().toLowerCase();
  if (!v) return "";
  if (/^https?:\/\//.test(v)) {
    try {
      v = new URL(v).hostname;
    } catch {
      return "";
    }
  }
  return v.replace(/\.$/, "");
}

function wildcardToRegex(pattern) {
  // *.steamstatic.com -> matches one or more labels before the suffix:
  //   a.steamstatic.com, a.b.steamstatic.com, cdn.cloudflare.steamstatic.com
  // but not the apex steamstatic.com and not evilsteamstatic.com.
  // Each '*' becomes one-or-more non-empty labels joined by dots.
  const escaped = pattern
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, "[^.]+(?:\\.[^.]+)*");
  return new RegExp(`^${escaped}$`, "i");
}

export function matchScopes(scopes, target) {
  const host = normalizeHost(target);
  const inputIsUrl = /^https?:\/\//i.test(String(target).trim());
  let path = "";
  if (inputIsUrl) {
    try {
      path = new URL(String(target).trim()).pathname || "/";
    } catch {}
  }

  const matches = [];
  for (const s of scopes) {
    const id = String(s.asset_identifier || "").trim();
    if (!id) continue;

    // Host / wildcard scopes.
    if (!/^https?:\/\//i.test(id) && !id.startsWith("*.") && !id.includes(" ")) {
      if (normalizeHost(id) === host) matches.push({ ...s, match: "exact" });
      continue;
    }
    if (id.startsWith("*.")) {
      const re = wildcardToRegex(id.toLowerCase());
      if (re.test(host)) matches.push({ ...s, match: "wildcard" });
      continue;
    }
    // Full URL scopes: match host and, when the input is a URL, path prefix.
    if (/^https?:\/\//i.test(id)) {
      try {
        const u = new URL(id);
        if (u.hostname.toLowerCase() !== host) continue;
        if (inputIsUrl) {
          const scopePath = u.pathname.replace(/\/$/, "") || "/";
          const targetPath = path.replace(/\/$/, "") || "/";
          if (scopePath === "/" || targetPath === scopePath || targetPath.startsWith(scopePath + "/")) {
            matches.push({ ...s, match: "url" });
          }
        } else {
          matches.push({ ...s, match: "url-host" });
        }
      } catch {}
    }
  }
  return matches;
}

export function formatScope(s) {
  return {
    asset: s.asset_identifier,
    type: s.asset_type,
    bounty: s.eligible_for_bounty,
    submission: s.eligible_for_submission,
    maxSeverity: s.max_severity,
    instruction: s.instruction || "",
  };
}

export function printScopeTable(team) {
  console.log(`Program: ${team.name}`);
  console.log(`Scopes: ${team.structured_scopes.total_count}`);
  for (const s of team.structured_scopes.nodes) {
    const f = formatScope(s);
    console.log(
      `${f.asset} | ${f.type} | bounty=${f.bounty} | submission=${f.submission} | max=${f.maxSeverity}${f.instruction ? ` | ${f.instruction}` : ""}`
    );
  }
}
