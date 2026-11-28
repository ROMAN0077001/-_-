---
id: EIGENLAYER
status: FP
severity: Info
updated: 2026-11-28
blocker: EigenPod beacon-chain accounting (podOwnerShares / activateRestakedBalance) не проверено: не найден живой pod-адрес + beacon block root за бюджет; на Immunefi живой программы нет
---

# EIGENLAYER — share accounting (Ethereum mainnet), 2026-11-28

## TECHNICAL

**Гипотеза (класс: share inflation / mint):** `StrategyManager.depositIntoStrategy` + `StrategyBase`
можно надуть обменный курс (first-depositor / donate-to-inflate), получив долю чужого стейка.

**Код (github Layr-Labs/eigenlayer-contracts, main; локальные копии `crypto_lab/tmp/hunt_20261128/EIGENLAYER/src/`):**
- `StrategyManager.sol:304-327` — `_depositIntoStrategy`: `token.safeTransferFrom(msg.sender, strategy, amount)`,
  затем `shares = strategy.deposit(token, amount)` — шары минтит **стратегия**, не менеджер.
- `StrategyBase.sol:99-120` — `deposit()`: 
  `newShares = (amount * (priorTotalShares + SHARES_OFFSET)) / (_tokenBalance() + BALANCE_OFFSET - amount)`
  — **виртуальные оффсеты** Shares/Balance устраняют first-depositor inflation
  (комментарий `StrategyBase.sol:119`: «extra check for correctness / against edge case where share rate
  can be massively inflated as a 'griefing' sort of attack», плюс `require(newShares != 0, NewSharesZero())`).
  Донат до первого депозита даёт донатору 0 шар: числитель/знаменатель учитывают уже зачисленный баланс.
- Обратный курс: `StrategyBase.sol:218-224` `sharesToUnderlyingView = (totalShares+OFF) и (balance+OFF)` —
  мультипликативно перед делением.

**Live-проверка (Ethereum, block при `eth_blockNumber` в `crypto_lab/tmp/hunt_20261128/EIGENLAYER/live_eigen.json`):**
```
StrategyManager      0x858646372CC42E1A627fcE94aa7A7033e7CF075A   code 2151 bytes (proxy)
EigenPodManager      0x91E677b07F7AF907ec9a428aafA9fc14a0d3A338   code 2151 bytes (proxy)
DelegationManager    0x39053D51B77DC0d36036Fc1fCc8Cb819df8Ef37A   code 2151 bytes (proxy)
stETH Strategy       0x93c4b944D05dfe6df7645A86cd2206016c51564D   whitelistedForDeposit = true
underlyingToken()    0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84 (stETH)
totalShares()        156 268.457153764889784134
stETH.balanceOf(strat) 173 151.546382746813054942
избыток              +16 883.089 stETH (10.80%) ≈ $27.95M @ 1655.76
beaconChainETHStrategy() 0xbeaC0eeEeeeeEEeEeEEEEeeEEeEeeeEeeEEBEaC0
minWithdrawalDelayBlocks  100800
```
**Разбор избытка:** шары НЕ 1:1, а по обменному курсу (`newShares = amount*virtualShares/virtualPriorBalance`,
StrategyBase.sol:113-116). stETH — rebasing: `balanceOf` стратегии растёт ежедневно, `totalShares` не меняется →
курс шара = 1.108 stETH. Избыток $27.95M — **принадлежит депозиторам пропорционально** (при выводе
`sharesToUnderlyingView` вернёт им курс с учётом ребейза), это задокументированное поведение, а не потеря/кража.
Возможность «раздуть» курс донатом даёт донатору ровно 0 новых шар (формула выше) → griefing-атаки
по донатам тоже закрыты (`NewSharesZero` + оффсеты).

## SCOPE
- **Программа на Immunefi не найдена:** `/bug-bounty/eigenlayer/` → 404 (также `layr-labs`, `eigen-labs`,
  `eigen`, `eigencloud`, `eigen_layer` → все 404); в `immunefi.com/sitemap-dynamic.xml` (740 URL, проверено
  2026-11-28) упоминаний eigen*/layr* — 0; на `eigenlayer.xyz`/`eigencloud.xyz` ссылок на bounty/Immunefi — 0.
- Вывод: активного баг-баунти EigenLayer на Immunefi на дату проверки нет → отправлять некуда, scope
  подтверждать нечем. ВАЖНО: это не «программа закрыта навсегда» — перед любой охотой перепроверить
  актуальную страницу программы.

## DUPLICATE
`grep -i "gmx\|eigen" ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md` — 0 совпадений; EigenLayer в реестре не встречался.

## DEMONSTRATED IMPACT
Заявленный класс (share inflation) не воспроизводится: 
- донат → 0 шар (StrategyBase.sol:113-116,119);
- первый депозит после доната защищён оффсетами;
- избыток $27.95M (10.80%) — ребейз-начисление депозиторам, читается любым через `sharesToUnderlyingView`;
- депозиты whitelisted-only (`onlyStrategiesWhitelistedForDeposit`, StrategyManager.sol:308).

## RECOMMENDATION
Не отправлять (нет живой программы + дефект не воспроизводится). Остаток для будущей охоты (не проверено):
- EigenPod beacon accounting: `podOwnerShares`, `activateRestakedBalance`, двойной учёт beacon-баланса
  между pod и стратегией `0xbeaC0eeE...` — нужен живой pod-адрес и beacon block root;
- slashing-доли: `slashOperatorShares`/withdrawal queue (нужен оператор с историей срезов).
