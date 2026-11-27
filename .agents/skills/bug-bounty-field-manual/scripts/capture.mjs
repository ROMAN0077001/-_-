#!/usr/bin/env node
// Run a command, print its output, and save a timestamped evidence log.
// Usage:
//   node capture.mjs --out evidence/2026-10-22_api_http.txt -- curl -sS -D - https://api.steampowered.com/ISteamWebAPIUtil/GetServerInfo/v1/
// Safety: runs exactly the command you provide, without a shell. No hidden actions.

import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const argv = process.argv.slice(2);
let out = null;
let append = false;
let i = 0;
for (; i < argv.length; i++) {
  if (argv[i] === "--out") out = argv[++i];
  else if (argv[i] === "--append") append = true;
  else if (argv[i] === "--") { i++; break; }
  else break;
}
const cmdArgs = argv.slice(i);
if (!out || cmdArgs.length === 0) {
  console.error("Usage: node capture.mjs --out <file> [--append] -- <command> [args...]");
  process.exit(2);
}
if (!/^[a-zA-Z0-9._/-]+$/.test(cmdArgs[0]) && !path.isAbsolute(cmdArgs[0])) {
  // Allow absolute paths and simple command names; reject shell metacharacters.
  console.error("Command name contains unsupported characters. Use a direct executable.");
  process.exit(2);
}

const started = new Date();
const ts = started.toISOString();
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });

const child = spawn(cmdArgs[0], cmdArgs.slice(1), {
  shell: false,
  windowsHide: true,
  stdio: ["ignore", "pipe", "pipe"],
});

let stdout = "";
let stderr = "";
child.stdout.on("data", (d) => { stdout += d.toString(); process.stdout.write(d); });
child.stderr.on("data", (d) => { stderr += d.toString(); process.stderr.write(d); });

const code = await new Promise((resolve) => {
  child.on("error", (e) => {
    console.error(`Failed to start: ${e.message}`);
    resolve(-1);
  });
  child.on("close", (c) => resolve(c ?? -1));
});

const ended = new Date();
const header = [
  "======================================================================",
  `Captured: ${ts} (start) / ${ended.toISOString()} (end)`,
  `Command:  ${cmdArgs.join(" ")}`,
  `Exit:     ${code}`,
  `Duration: ${ended - started} ms`,
  "======================================================================",
  "",
].join("\n");

const body = `${header}${stdout}${stderr ? "\n--- stderr ---\n" + stderr : ""}\n`;
fs.writeFileSync(path.resolve(out), (append ? body.replace(header, "") : body), { flag: append ? "a" : "w", encoding: "utf8" });
// Re-write with header for non-append; append mode keeps the existing header and adds the body.
if (append) {
  fs.appendFileSync(path.resolve(out), `\n[${ts}] ${cmdArgs.join(" ")} (exit ${code})\n`, "utf8");
}
console.log(`\nEvidence saved to: ${path.resolve(out)}`);
process.exit(code === 0 ? 0 : 1);
