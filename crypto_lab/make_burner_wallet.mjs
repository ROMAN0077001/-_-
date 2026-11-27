#!/usr/bin/env node
// Burner wallet generator (TESTNET/RESEARCH ONLY — never fund with real money).
// Creates an encrypted keystore (scrypt) + saves the random password next to it.
// A wallet is just a keypair — no browser/Playwright needed.
//
// Usage:
//   node make_burner_wallet.mjs            # creates wallet/burner-<ts>.json + .password.txt
//   node wallet_info.mjs                   # shows address from the latest keystore

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Wallet } from "ethers";

const dir = path.resolve("wallet");
fs.mkdirSync(dir, { recursive: true });

const wallet = Wallet.createRandom();
const password = crypto.randomBytes(24).toString("base64url");
const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const keystorePath = path.join(dir, `burner-${ts}.json`);
const passPath = path.join(dir, `burner-${ts}.password.txt`);

const keystore = await wallet.encrypt(password);
fs.writeFileSync(keystorePath, keystore, "utf8");
fs.writeFileSync(passPath, password + "\n", "utf8");
fs.writeFileSync(path.join(dir, "current.txt"), `${keystorePath}\n${wallet.address}\n`, "utf8");

// .gitignore so the key never leaves this folder
fs.writeFileSync(path.join(dir, ".gitignore"), "*\n!.gitignore\n!README.md\n");

console.log("BURNER WALLET CREATED (testnet/research only, never fund it with real money)");
console.log("address   :", wallet.address);
console.log("keystore  :", keystorePath);
console.log("password  :", passPath);
