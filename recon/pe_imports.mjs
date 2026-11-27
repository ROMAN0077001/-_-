import fs from "node:fs";

function parsePE(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt16LE(0) !== 0x5a4d) throw new Error("not MZ");
  const peOff = b.readUInt32LE(0x3c);
  if (b.toString("ascii", peOff, peOff + 4) !== "PE\0\0") throw new Error("not PE");
  const coff = peOff + 4;
  const machine = b.readUInt16LE(coff);
  const numSections = b.readUInt16LE(coff + 2);
  const optSize = b.readUInt16LE(coff + 16);
  const opt = coff + 20;
  const magic = b.readUInt16LE(opt);
  const is64 = magic === 0x20b;
  const ddOff = opt + (is64 ? 112 : 96);
  const importRva = b.readUInt32LE(ddOff + 8 * 1);
  const delayImportRva = b.readUInt32LE(ddOff + 8 * 13);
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
  const imports = [];
  let d = rvaToOff(importRva);
  if (d >= 0) {
    while (true) {
      const oft = b.readUInt32LE(d);
      const nameRva = b.readUInt32LE(d + 12);
      const ft = b.readUInt32LE(d + 16);
      if (!nameRva) break;
      const dll = readStr(nameRva);
      const funcs = [];
      let thunk = oft || ft;
      let tOff = rvaToOff(thunk);
      if (tOff >= 0) {
        const step = is64 ? 8 : 4;
        for (let i = 0; i < 5000; i++) {
          const val = is64 ? b.readBigUInt64LE(tOff + i * step) : BigInt(b.readUInt32LE(tOff + i * step));
          if (val === 0n) break;
          const ordinalFlag = is64 ? (val & 0x8000000000000000n) !== 0n : (val & 0x80000000n) !== 0n;
          if (ordinalFlag) { funcs.push(`#${val & 0xffffn}`); continue; }
          const hintNameRva = Number(val & 0x7fffffffn);
          const hOff = rvaToOff(hintNameRva);
          if (hOff >= 0) {
            const fn = b.toString("ascii", hOff + 2, (() => { let e = hOff + 2; while (e < b.length && b[e] !== 0) e++; return e; })());
            funcs.push(fn);
          }
        }
      }
      imports.push({ dll, funcs });
      d += 20;
    }
  }
  return { file, machine: "0x" + machine.toString(16), is64, imports };
}

for (const f of process.argv.slice(2)) {
  try {
    const r = parsePE(f);
    console.log(`=== ${f} (${r.is64 ? "x64" : "x86"}) machine=${r.machine}`);
    for (const imp of r.imports) {
      console.log(`${imp.dll}: ${imp.funcs.join(", ")}`);
    }
  } catch (e) {
    console.log(`=== ${f} ERROR ${e.message}`);
  }
}
