import fs from "node:fs";

const IMPLS = {
  MultiTokenNtt: "0xe9eddb05ccb50c3d7935e82709623d2209350221",
  GmpManager: "0x8edba1559aa0d976452db4293142a01be1ae77a4",
  WormholeTransceiver: "0xc31a4ab6fbd82b138449edc48a629fa69983a905",
  AxelarTransceiver: "0xbed6c98351204ac71795e7c923f02c22941db3e0",
};

function unescapeHtml(s) {
  return s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

for (const [name, addr] of Object.entries(IMPLS)) {
  try {
    const r = await fetch(`https://monadscan.com/address/${addr}#code`, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0" },
      signal: AbortSignal.timeout(45000),
    });
    const html = await r.text();
    const re = /data-cname=["']([^"']*)["'][^>]*data-csource=["']([^"']*)["']/g;
    let m, count = 0;
    const dir = `deployed/${name}`;
    fs.mkdirSync(dir, { recursive: true });
    while ((m = re.exec(html))) {
      const path = unescapeHtml(m[1]).replace(/^\.?\//, "").replace(/\//g, "__");
      const src = unescapeHtml(m[2]);
      if (!/pragma solidity/.test(src)) continue;
      fs.writeFileSync(`${dir}/${path}`, src);
      count++;
    }
    console.log(`${name}: ${count} source files -> ${dir}`);
    if (count === 0) console.log(`  (no embedded sources; html ${html.length} bytes, pragma: ${html.includes("pragma solidity")})`);
  } catch (e) { console.log(`${name}: ERR ${String(e).slice(0, 100)}`); }
  await new Promise((r) => setTimeout(r, 1200));
}
