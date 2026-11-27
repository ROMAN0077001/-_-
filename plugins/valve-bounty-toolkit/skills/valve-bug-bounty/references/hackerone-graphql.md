# HackerOne GraphQL — scope and Hacktivity queries

Endpoint: `POST https://hackerone.com/graphql`
Headers: `Content-Type: application/json`, a normal `User-Agent`.
No authentication is required for the public team/scope/Hacktivity fields used here.

## Notes

- `__schema` introspection is disabled, but `__type(name:"...")` works.
- The Hacktivity index is `CompleteHacktivityReportIndex`.
- Query syntax uses `team_handle:valve` (not `team:valve`). Unknown fields produce helpful errors.
- Search appears to index **titles** for disclosed reports. Undisclosed nodes come back with
  `report: null`; do not try to access private report contents.
- Keep requests few and spaced; this is a public API, not a fuzzing target.
- Scope data is the authoritative source. Re-query before testing; the CSV/PDF snapshots go stale.

## 1. Team + live scope

```graphql
{
  team(handle: "valve") {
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
}
```

## 2. Disclosed reports (calibration / duplicate check)

```graphql
{
  search(
    index: CompleteHacktivityReportIndex
    query_string: "team_handle:valve AND disclosed:true"
    first: 50
  ) {
    total_count
    pageInfo { endCursor hasNextPage }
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
}
```

Paginate with `after: "<endCursor>"` and repeat while `hasNextPage` is true.

## 3. Search by keyword

```graphql
{
  search(
    index: CompleteHacktivityReportIndex
    query_string: "team_handle:valve AND \"cleartext\""
    first: 10
  ) {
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
      }
    }
  }
}
```

Search terms tried during the audit: `cleartext`, `unencrypted`, `HSTS`, `TLS`, `SSL`, `http://`,
`https`, `redirect`, `transport`, `Web API`, `api.steampowered`, `steampowered.com`,
`man-in-the-middle`, `MITM`, `downgrade`. Results: no disclosed Valve report with those title terms
except `http://`/`https` in unrelated titles.

## 4. Node helper

```js
async function gql(query) {
  const r = await fetch("https://hackerone.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
    body: JSON.stringify({ query }),
  });
  return r.json();
}
```

## 5. What not to do

- Do not query `reports(database_id: ...)` for reports you do not own or that are not disclosed.
  That crosses from public metadata into private report data.
- Do not treat `total_awarded_amount: null` as "$0"; it means the amount is not public.
- Do not use the index to infer undisclosed report titles; it does not expose them.
```
