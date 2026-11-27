#!/bin/bash
# Movement stale-loader-cache experiment.
# Prereq: account 'default' funded on Movement testnet (>= 1 MOVE).
# Steps:
#   1. publish b v1 (g()=7)
#   2. poke -> read: expect 7
#   3. upgrade to b v2 (g()=13, compatible policy)
#   4. poke -> read: 13 = OK (cache invalidated properly)
#                    7  = STALE LOADER CACHE (bug: old code runs after upgrade)
# ВАЖНО: для Movement testnet нужен CLI 7.0.0 (aptos7). CLI 9.6.0 (E:\Tools\aptos)
# не совместим: байткод новее Movement VM + паника "Function attributes not supported".
# См. ВЕРДИКТ_ЭКСПЕРИМЕНТА_2026-11-05.md (исправлено 11.11 при аудите лаборатории).
export PATH="/e/Tools/aptos7:$PATH"
cd "$(dirname "$0")"

echo "== [0] balance check =="
aptos account balance --account default 2>&1 | grep -E '"balance"' | head -1

echo "== [1] publish v1 (g=7) =="
cp sources_v1/b.move sources/b.move
aptos move publish --named-addresses mvlabs=default --assume-yes 2>&1 | tail -4

echo "== [2] poke v1 =="
aptos move run --function-id mvlabs::b::poke --assume-yes 2>&1 | grep -E 'transaction_hash|vm_status|Success|Error' | head -3

echo "== [3] read after v1 poke (expect 7) =="
aptos move view --function-id mvlabs::b::read 2>&1 | tail -8

echo "== [4] upgrade to v2 (g=13) =="
cp sources_v2/b.move sources/b.move
aptos move publish --named-addresses mvlabs=default --assume-yes 2>&1 | tail -4

echo "== [5] poke v2 =="
aptos move run --function-id mvlabs::b::poke --assume-yes 2>&1 | grep -E 'transaction_hash|vm_status|Success|Error' | head -3

echo "== [6] read after v2 poke (13 = OK / 7 = STALE BUG) =="
aptos move view --function-id mvlabs::b::read 2>&1 | tail -8

echo "== [7] read immediately x3 (cache timing) =="
for i in 1 2 3; do
  aptos move view --function-id mvlabs::b::read 2>&1 | grep -E '^\s+[0-9]+' | head -1
done
