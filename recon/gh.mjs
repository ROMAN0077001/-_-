const u1 = "https://api.github.com/repos/KillaBoi/BrokenPipe";
const u2 = "https://api.github.com/repos/KillaBoi/BrokenPipe/readme";
for (const u of [u1, u2]) {
  const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0", "Accept": "application/vnd.github+json" } });
  const t = await r.text();
  console.log("=== " + u + " [" + r.status + "]");
  if (u.endsWith("readme")) {
    try {
      const j = JSON.parse(t);
      const c = Buffer.from(j.content, "base64").toString("utf8");
      console.log(c.slice(0, 8000));
    } catch (e) { console.log(t.slice(0, 800)); }
  } else {
    try {
      const j = JSON.parse(t);
      console.log(JSON.stringify({ name: j.full_name, desc: j.description, created: j.created_at, updated: j.updated_at, pushed: j.pushed_at, stars: j.stargazers_count, forks: j.forks_count, archived: j.archived, topics: j.topics, license: j.license?.name }, null, 1));
    } catch (e) { console.log(t.slice(0, 800)); }
  }
}
