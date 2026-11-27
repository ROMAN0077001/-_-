const pages = [
  "https://www.valvesoftware.com/en/",
  "https://store.steampowered.com/",
  "https://steamcommunity.com/",
  "https://www.dota2.com/home",
  "https://www.counter-strike.net/",
  "https://www.teamfortress.com/"
];
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36";
const pats = [
  ["google_api", /AIza[0-9A-Za-z_\-]{35}/g],
  ["aws_key", /AKIA[0-9A-Z]{16}/g],
  ["stripe", /sk_live_[0-9A-Za-z]{20,}/g],
  ["slack", /xox[baprs]-[0-9A-Za-z\-]{10,}/g],
  ["private_key", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g],
  ["api_key_assign", /(?:api[_-]?key|apikey|api_secret|client_secret|access_token|secret_key)\s*[:=]\s*["'][^"']{8,}["']/gi],
  ["bearer", /Bearer\s+[A-Za-z0-9\-._~+\/]{20,}/g],
  ["steam_key", /(?:key|token)\s*=\s*[0-9A-F]{32}/g]
];
function scan(name, text, url){
  for(const [label, re] of pats){
    re.lastIndex = 0;
    let m;
    let n = 0;
    while((m = re.exec(text)) && n < 5){
      n++;
      const i = Math.max(0, m.index - 60);
      console.log(`[${label}] ${name} <${url}> :: ${text.slice(i, m.index + m[0].length + 60).replace(/\s+/g, " ").slice(0, 220)}`);
    }
  }
}
async function fetchCap(u, cap = 3_000_000){
  const r = await fetch(u, {headers: {"User-Agent": UA}, redirect: "follow"});
  const ab = await r.arrayBuffer();
  return {status: r.status, ct: r.headers.get("content-type") || "", text: Buffer.from(ab.slice(0, cap)).toString("utf8")};
}
for(const page of pages){
  try{
    const p = await fetchCap(page);
    const scripts = [];
    const re = /<script[^>]+src=["']([^"']+)["']/gi;
    let m;
    while((m = re.exec(p.text)) && scripts.length < 25){
      try{ scripts.push(new URL(m[1], page).href); }catch{}
    }
    console.log(`### PAGE ${page} status=${p.status} scripts=${scripts.length}`);
    for(const s of [...new Set(scripts)]){
      try{
        const r = await fetchCap(s);
        if(!r.text) continue;
        scan(s.includes("steamstatic") ? "steamstatic" : "site", r.text, s);
        const sm = /sourceMappingURL=([^\s*]+)/.exec(r.text);
        if(sm){
          let mu; try{ mu = new URL(sm[1], s).href; }catch{}
          if(mu){
            try{
              const mr = await fetchCap(mu);
              if(mr.status === 200){ console.log(`[sourcemap] ${mu} (${mr.text.length}b)`); scan("sourcemap", mr.text, mu); }
            }catch(e){ console.log(`[sourcemap-fail] ${mu} ${String(e).slice(0,80)}`); }
          }
        }
      }catch(e){ console.log(`[script-fail] ${s} ${String(e).slice(0,100)}`); }
    }
  }catch(e){ console.log(`[page-fail] ${page} ${String(e).slice(0,120)}`); }
}
