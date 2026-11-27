import fs from "node:fs";

function parsePE(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt16LE(0) !== 0x5a4d) throw new Error("not MZ");
  const peOff = b.readUInt32LE(0x3c);
  if (b.toString("ascii", peOff, peOff + 4) !== "PE\0\0") throw new Error("not PE");
  const coff = peOff + 4;
  const numSections = b.readUInt16LE(coff + 2);
  const optSize = b.readUInt16LE(coff + 16);
  const opt = coff + 20;
  const magic = b.readUInt16LE(opt);
  const is64 = magic === 0x20b;
  const ddOff = opt + (is64 ? 112 : 96);
  const exportRva = b.readUInt32LE(ddOff);
  const sections = [];
  for (let i = 0; i < numSections; i++) {
    const s = opt + optSize + i * 40;
    sections.push({
      name: b.toString("ascii", s, s + 8).replace(/\0+$/, ""),
      vaddr: b.readUInt32LE(s + 12),
      vsize: b.readUInt32LE(s + 8),
      raw: b.readUInt32LE(s + 20),
      rawsize: b.readUInt32LE(s + 16),
    });
  }
  const rvaToOff = (rva) => {
    for (const s of sections) {
      if (rva >= s.vaddr && rva < s.vaddr + Math.max(s.vsize, s.rawsize)) return s.raw + (rva - s.vaddr);
    }
    return -1;
  };
  const readStr = (rva) => {
    const off = rvaToOff(rva);
    if (off < 0) return "";
    let end = off;
    while (end < b.length && b[end] !== 0) end++;
    return b.toString("ascii", off, end);
  };
  const exports = [];
  if (exportRva) {
    const d = rvaToOff(exportRva);
    if (d >= 0) {
      const numNames = b.readUInt32LE(d + 24);
      const namesRva = b.readUInt32LE(d + 32);
      const namesOff = rvaToOff(namesRva);
      if (namesOff >= 0) {
        for (let i = 0; i < numNames; i++) {
          const nRva = b.readUInt32LE(namesOff + i * 4);
          exports.push(readStr(nRva));
        }
      }
    }
  }
  // ASCII + UTF-16LE strings
  const ascii = b.toString("latin1");
  const asciiStrings = ascii.match(/[ -~]{5,}/g) || [];
  const u16 = [];
  for (let i = 0; i + 1 < b.length; i += 2) {
    let s = "";
    let j = i;
    while (j + 1 < b.length) {
      const c = b.readUInt16LE(j);
      if (c >= 0x20 && c <= 0x7e) { s += String.fromCharCode(c); j += 2; }
      else break;
    }
    if (s.length >= 5) { u16.push(s); i = j - 2; }
  }
  return { exports, strings: [...new Set([...asciiStrings, ...u16])] };
}

const patterns = [
  /IClient[A-Za-z0-9_]+/g,
  /ISteam[A-Za-z0-9_]+/g,
  /SteamService[A-Za-z0-9_.]*/g,
  /SharedMem[A-Za-z0-9_]*/g,
  /\.*pipe[A-Za-z0-9_\-]*/gi,
  /InstallScript[A-Za-z0-9_]*/g,
  /RunInstallScript|AddInstallScriptToWhiteList|RunProcess|servicecall_|legacycompat/gi,
  /Global\[A-Za-z0-9_]+/g,
];

for (const f of process.argv.slice(2)) {
  try {
    const r = parsePE(f);
    console.log(`\n=== ${f}`);
    console.log(`exports (${r.exports.length}): ${r.exports.slice(0, 200).join(", ")}`);
    const hits = new Set();
    for (const s of r.strings) {
      for (const re of patterns) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(s))) hits.add(m[0]);
      }
    }
    console.log(`surface strings (${hits.size}):`);
    for (const h of [...hits].sort()) console.log("  " + h);
  } catch (e) {
    console.log(`\n=== ${f} ERROR ${e.message}`);
  }
}
