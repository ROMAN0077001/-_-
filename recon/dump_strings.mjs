import fs from "node:fs";
const file = process.argv[2];
const out = process.argv[3];
const b = fs.readFileSync(file);
const set = new Set();
// ASCII
const ascii = b.toString("latin1").match(/[ -~]{4,200}/g) || [];
for (const s of ascii) set.add(s);
// UTF-16LE
for (let i = 0; i + 1 < b.length; i += 2) {
  let s = "";
  let j = i;
  while (j + 1 < b.length) {
    const c = b.readUInt16LE(j);
    if (c >= 0x20 && c <= 0x7e) { s += String.fromCharCode(c); j += 2; }
    else break;
  }
  if (s.length >= 4) { set.add(s); i = j - 2; }
}
const arr = [...set].sort();
fs.writeFileSync(out, arr.join("\n"), "utf8");
console.log(`${file}: ${arr.length} unique strings -> ${out}`);
