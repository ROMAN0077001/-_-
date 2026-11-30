---
id: ETHENA-USDE-OFT
title: Ethena USDe — LayerZero OFT (L2) / OFTAdapter (Ethereum), класс «несанкционированный cross-chain mint»
status: FP
severity: none (гипотеза опровергнута; 2 informational-наблюдения)
date: 2026-11-30
class: mint (cross-chain / OFT unbacked issuance)
chain: arbitrum + base + optimism + ethereum
program: Ethena (Immunefi, maxBounty $3M) — в scope, read-only
evidence:
  - crypto_lab/tmp/hunt_20261130/ETHENA-USDE-OFT/01_live_read.json
  - crypto_lab/tmp/hunt_20261130/ETHENA-USDE-OFT/04_ethereum_side.json
  - crypto_lab/tmp/hunt_20261130/ETHENA-USDE-OFT/05_guards_sim.json
  - crypto_lab/tmp/hunt_20261130/ETHENA-USDE-OFT/06_admin_backing.json
  - crypto_lab/tmp/hunt_20261130/ETHENA-USDE-OFT/08_timelock_delegates.json
  - crypto_lab/tmp/hunt_20261130/ETHENA-USDE-OFT/src_*/ (Sourcify full_match, 41 файлов)
---

# Вердикт: FP — несанкционированный mint через OFT не найден

## Архитектура (проверено live + Sourcify full_match)
- **L2 (Arbitrum/Base/Optimism): `USDeOFT` по одному адресу `0x5d3a1Ff2b6BAb83b63cd9AD0787074081a52ef34` на всех трёх** — сам ERC20 (mint-burn OFT), **не прокси** (Sourcify `isProxy:false`, Blockscout impls=[]), т.е. EIP-1967-админ/делей отсутствуют по построению.
- **Ethereum: `USDeOFTAdapter` по тому же адресу `0x5d3a…ef34`** — обёртка над каноническим USDe `0x4c9EDD5852cd905f086C759E8383e09bff1E68B3`: `token()==0x4c9E…`, `approvalRequired()==true`; `_debit` = `innerToken.safeTransferFrom` (lock), `_credit` = `safeTransfer` (unlock). Ethereum-сторона **не минтит вообще**.
- Символ/имя/десятичные на L2: USDe/USDe/18; supply: arb 1,666,464 / base 59,353,787 / op 18,915 USDe.

## Проверенные guard'ы
1. **`lzReceive` auth** (OAppReceiver): `msg.sender == endpoint` + `origin.sender == peers[origin.srcEid]`. Воспроизведено eth_call-симуляцией (read-only):
   - вызов не от endpoint → revert `0x91ac5e4f` = `OnlyEndpoint(address)` с адресом вызывающего;
   - от endpoint, но `origin.sender != peer` (srcEid=30101, sender=0x…dEaD) → revert `0xc26bebcc` = `OnlyPeer(uint32,bytes32)` с (30101, sender).
2. **Peers**: на всех 3 L2 установлен единственный peer — EID 30101 (Ethereum) → `0x5d3a…ef34` (адаптер). Peers на EID 30110/30111/30184 (L2↔L2) = `bytes32(0)` — прямых L2↔L2 мостов нет.
3. **Лимиты** (`RateLimiter`): применяется **только в `_debit` (исходящий)**: limit 10,000,000 USDe / окно 3600s на dstEid (на L2 для 30101, на адаптере для 30110/30111/30184). Входящий `_credit` (mint на L2) рейт-лимитом не ограничен — по дизайну, защищён peer-проверкой + DVN endpoint'а.
4. **`setPeer`/`setDelegate`/`setRateLimits`**: `onlyOwner` (`setRateLimits` — owner или `rateLimiter`; `rateLimiter()==0x0` на всех L2 → фактически только owner).
5. **Owner/делей**: owner всех 6 контрактов — `TimelockController` c `getMinDelay()==86400` (24h):
   - Ethereum `0xE8Dc0Fab349EA169283C48Ccfd09d797E6DB7c94`;
   - Arbitrum `0x89BAd41D3307072cfd3118B5fD08101E23b2E129`; Base `0xD896F26f76ed089A1711284a00aF497B19D65171`; Optimism `0xBB4db1dD2851a4C06Afbc2c115De874D103090b4`.
   - LZ `delegate()` каждого OFT/адаптера (через endpoint `delegates(address)`) = тот же timelock.

## Invariant обеспеченности (нет unbacked-минта)
- Баланс USDe на адаптере (lock): **1,729,596,162.6 USDe** ≥ сумма L2-supply **79.94M** (в 21 раз).
- Рецепт: `eth_call` `balanceOf(0x5d3a…ef34)` к `0x4c9E…` на Ethereum = `0x1729596162618720471165449406`; сумма `totalSupply()` трёх L2 USDeOFT.

## eth_call-рецепты (whitelisted-методы, read-only)
- peers: `eth_call {to:0x5d3a…ef34(op), data: peers(uint32)=<selector>, args:30101}` → `0x…5d3a…ef34`
- sim wrongPeer: `eth_call {from:0x1a44076050125825900e736c501f859c50fE728c, to:0x5d3a…ef34(op), data:lzReceive((30101,0x…dEaD,1),guid,msg,0x1111…,"0x")}` → revert `0xc26bebcc…7595…`
- rateLimits: `eth_call {to:0x5d3a…ef34(arb), data:rateLimits(uint32), args:30101}` → `(16475812941640111999999, 1795958555, 10000000000000000000000000, 3600)`
- getMinDelay: `eth_call {to:0xE8Dc…7c94, data:getMinDelay()}` → 86400

## Informational (не отправлять)
- `_credit` без рейт-лимита — компенсируется peer/DVN; изменение DVN-конфигураций идёт через timelock-delegate (24h).
- Endpoint `0x1a44076050125825900e736c501f859c50fE728c` — канонический LayerZero V2 на всех сетях; сама DVN-конфигурация endpoint'а (какие DVN подтверждают сообщения) **не проверена** (вне eth_call-доступа за отведённое время) — остаточное доверие LZ-стеку, общее для всех LZ-приложений.
- Дубль-контроль с реестром: строка ETHENA в `РЕЕСТР_НАХОДОК.md` — oracle-класс, пересечения нет.
