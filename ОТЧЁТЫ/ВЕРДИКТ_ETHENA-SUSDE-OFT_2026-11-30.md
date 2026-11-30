---
id: ETHENA-SUSDE-OFT
title: Ethena sUSDe — StakedUSDeOFT (L2) / sUSDe OFTAdapter (Ethereum), класс «несанкционированный cross-chain mint»
status: FP
severity: none (гипотеза опровергнута)
date: 2026-11-30
class: mint (cross-chain / OFT unbacked issuance)
chain: arbitrum + base + optimism + ethereum
program: Ethena (Immunefi, maxBounty $3M) — в scope, read-only
evidence:
  - crypto_lab/tmp/hunt_20261130/ETHENA-SUSDE-OFT/01_live_read.json
  - crypto_lab/tmp/hunt_20261130/ETHENA-SUSDE-OFT/05_guards_sim.json
  - crypto_lab/tmp/hunt_20261130/ETHENA-SUSDE-OFT/06_admin_backing.json
  - crypto_lab/tmp/hunt_20261130/ETHENA-SUSDE-OFT/src_optimism_sUSDe/ (Sourcify full_match)
---

# Вердикт: FP — несанкционированный mint через sUSDe OFT не найден

## Архитектура
- OFT существует: **`StakedUSDeOFT` по адресу `0x211Cc4DD073734dA055fbF44a2b4667d5E5fE5d2` на Arbitrum/Base/Optimism** (наследник `USDeOFT`, тот же RateLimiter, не прокси, Sourcify full_match). Ethereum-сторона — **OFTAdapter `0x211C…fE5d2` над каноническим sUSDe `0x9D39A5DE30e57443BfF2A8307A4256c8797A3497`**: `token()==0x9D39…`, `approvalRequired()==true`, `_debit`=lock / `_credit`=unlock (минта на L1 нет).
- Supply на L2: arb 1,553,950 / base 3,539,395 / op 341,354 sUSDe.

## Guard'ы (идентичны USDeOFT — один базовый контракт)
- `lzReceive`: только endpoint `0x1a44076050125825900e736c501f859c50fE728c` + peer. Воспроизведено revert'ами `0x91ac5e4f OnlyEndpoint` и `0xc26bebcc OnlyPeer` (см. `05_guards_sim.json`, все 3 L2).
- Peer единственный: EID 30101 → `0x211C…fE5d2` (адаптер); L2↔L2 peers = 0.
- Rate limit: только `_debit`, 10,000,000 sUSDe / 3600s на 30101; `rateLimiter()==0x0`.
- Owner = TimelockController 24h (`getMinDelay()==86400`): arb `0x89BAd41D…`, base `0xD896F26f…`, op `0xBB4db1dD…`; LZ delegate каждого = тот же timelock. Не прокси → EIP-1967-админа нет.

## Invariant
Баланс sUSDe на адаптере (Ethereum) **126,680,204.5 sUSDe** ≥ суммы L2-supply **5,093,686.3 sUSDe** (в 24 раза). Рецепт: `eth_call balanceOf(0x211C…fE5d2)` к `0x9D39…` → `0x126680204487578000000000000`.

## Отличие от USDeOFT (informational)
`StakedUSDeOFT` добавляет owner-функции `blackList(address)`/`unBlackList(address)` и `redistributeBlackListedFunds(address)` — owner (timelock) может переместить средства заблокированного адреса на получателя. Требует owner-привилегии; прямой атаки нет. Отметить в мониторинге: компрометация timelock'а/оператора = drain заблокированных адресов.

## eth_call-рецепты
- peers: `eth_call {to:0x211C…fE5d2(base), data:peers(uint32), args:30101}` → `0x…211c…fE5d2`
- rateLimits: `eth_call {to:0x211C…fE5d2(op), data:rateLimits(uint32), args:30101}` → `(100000000000000000, 1777275615, 10000000000000000000000000, 3600)`
- sim wrongCaller: `eth_call {from:0x1111…, to:0x211C…fE5d2(arb), data:lzReceive((30101,0x…dEaD,1),guid,msg,0x1111…,"0x")}` → revert `0x91ac5e4f0000…1111`

## Не проверено
- DVN-конфигурация LayerZero endpoint (какие DVN/UXD подтверждают сообщения) — не извлечена за бюджет; доверие LZ-стеку как для USDeOFT.
