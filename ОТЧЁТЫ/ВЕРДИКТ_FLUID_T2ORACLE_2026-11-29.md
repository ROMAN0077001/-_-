---
id: FLUID-T2ORACLE
status: FP
severity: Info
updated: 2026-11-29
blocker: "НЕТ — воспроизведено на 4/4 smart-vault'ах (block 0x1948dcf): oracle resolver'а == JS-addressCalc(DEPLOYER_CONTRACT, idx) == configs.oracle == прямые вызовы oracle, цены совпали до последнего знака. Liquidate-путь T2/T3 использует тот же index→address, что и resolver"
---

# ВЕРДИКТ FLUID-T2ORACLE — Fluid (Instadapp, Ethereum): сходимость oracle у T2/T3 (smart) vault'ов между packed-словом и liquidate-путём

## Гипотеза (класс: oracle)

Из вердикта FLUID-01 §РАУНД 2 остаток: для T2/T3/T4 oracle хранится в `vaultVariables2` как **index в битах 92–121** (resolver декодирует через `getContractForDeployerIndex`), а в T1-коде `liquidate()` читает `uint160(vaultVariables2 >> 96)` (`src2/protocols__vault__vaultT1__coreModule__main.sol:658`). Если бы T2/T3-liquidate тоже читал биты 96–255 как адрес, он бы получил «мусорный» адрес из части index + `lastUpdateTimestamp` (биты 122–154) — рассинхрон resolver↔liquidate, оценка ликвидаций по чужой цене.

## Вердикт: FP. Пути сходятся by construction и подтверждены live

T2/T3/T4 — **отдельные контракты** (`FluidVaultT2`/`FluidVaultT3`, наследуют `FluidVault` из `vaultTypesCommon`), T1-путь к ним не применяется. И operate, и liquidate читают тот же index из тех же битов и вычисляют адрес той же функцией, что и resolver.

## 1. Сорс-доказательство (клон `crypto_lab/tmp/hunt_20261128/FLUID/src2/`, `task025/src3/`, репо `Instadapp/fluid-contracts-public` main)

| Что | Файл:строка | Факт |
|---|---|---|
| **Liquidate T2/T3/T4: oracle = addressCalc(DEPLOYER_CONTRACT, index из битов 92–121)** | `protocols/vault/vaultTypesCommon/coreModule/main.sol:91-93` | `temp_ = IFluidOracle(AddressCalcs.addressCalc(DEPLOYER_CONTRACT, ((memoryVars_.vaultVariables2 >> 92) & X30))).getExchangeRateLiquidate();` — `_liquidate()` общий для T2/T3/T4; вызывается из `vaultT2/coreModule/main.sol:156` и `vaultT3/coreModule/main.sol:172` |
| Operate T2/T3/T4: тот же calc | `vaultTypesCommon/coreModule/mainOperate.sol:403-405` | `AddressCalcs.addressCalc(DEPLOYER_CONTRACT, ((o_.vaultVariables2 >> 92) & X30)).getExchangeRateOperate()` |
| DEPLOYER_CONTRACT — тот же immutable, что отдаёт resolver'у | `vaultTypesCommon/coreModule/main.sol:772` | `constantsView_.deployer = DEPLOYER_CONTRACT;` (поле 6 ConstantViews, `coreModule/structs.sol:102`) |
| Resolver: index→address | `periphery/resolvers/vault/main.sol:191-197` | `getContractForDeployerIndex` = `AddressCalcs.addressCalc(constants_.deployer, index_)`, deployer из `constantsView()` того же vault'а |
| Resolver: decode vaultVariables2 | `periphery/resolvers/vault/main.sol:252-262` | T1 → адрес в битах 96–255; T2/T3/T4 → index в битах 92–121 → `getContractForDeployerIndex`, timestamp в 122–154 |
| Admin пишет oracle в те же биты | `vaultTypesCommon/adminModule/main.sol:167-178` | `updateOracle(nonce)`: маска очищает 92–121, `(newOracleNonce_ << 92)`; сразу валидирует `getExchangeRateOperate()`+`getExchangeRateLiquidate()` на `addressCalc(c_.deployer, nonce)` |
| Формула addressCalc | `libraries/addressCalcs.sol:11-32` | детерминированный CREATE: RLP `[deployer, nonce]` → keccak → младшие 160 бит |

Итого: resolver и liquidate-путь используют **один и тот же immutable DEPLOYER_CONTRACT, одни и те же биты 92–121, одну и ту же функцию addressCalc** — расхождение возможно только при разных значениях, что исключено по построению. T1-стиль `uint160(>>96)` на этих словах дал бы `0x…01a97e993C000010` (мусор: часть index + timestamp) — этот путь в T2/T3-коде отсутствует.

## 2. Live-воспроизведение (read-only eth_call, сеть ethereum, block 0x1948dcf = 26 512 847, 2026-11-28)

Рецепт: resolver `0x6943Ed9E53e3713Bf24a92016984254311772F1A` (deployments/mainnet/VaultResolver.json):
- `getVaultVariables2Raw(address)` = селектор `0xeb1db018` → index `(x>>92)&X30`, ts `(x>>122)&X33`;
- `getContractForDeployerIndex(address,uint256)` = `0x816022b8` → адрес oracle;
- `getVaultsEntireData(address[])` = `0x1ef8986d` → `configs.oracle` + `configs.oraclePriceOperate/Liquidate` (поля 8/9/10 Configs, позиционный decode: задеплоенный resolver отдаёт 11 полей VaultEntireData — старее сорса main, без `accessType`);
- vault `constantsView()` = `0xb7791bf2` → `deployer` (слово 5) — live-значение immutable DEPLOYER_CONTRACT;
- на адресе oracle: `getExchangeRateOperate()` = `0x8e7bfbc0`, `getExchangeRateLiquidate()` = `0xf3190c89`, `infoName()` = `0xabd5f95d`.

Скрипт: `crypto_lab/tmp/hunt_20261128/FLUID/task025/probe.mjs`, сырой дамп `task025/oracle_convergence.json`.

| vault | TYPE | idx (биты 92–121) | ts (биты 122–154) | oracle: resolver == JS-calc == configs | price (resolver == прямой вызов, operate и liquidate) | infoName |
|---|---|---|---|---|---|---|
| `0x1d3FADD621946c104d72bc2D01A79acdf9719EBa` | 30000 (T3) | 264 | 1784653391 | `0xf9c7c6CF9308AB07e5B77860af01eD85930420d0` | `494251925026586873922790373` (~4.94e26) | "USDC/USDT debtSh. per 1 SUSDAI" |
| `0x57EF7CdCdb639742Fcd4FF88Edb00BbDad1929F9` | 20000 (T2) | 211 | 1773258935 | `0xc9C5FFd2Ee5747Ae87FfC121d22e26E06f5F22a4` | `2087473817420251` | "USDT per 1 REUSD/USDT colShare" |
| `0x0FAA99E9662d5b6000f525b830CA2d054cDB8339` | 20000 (T2) | 263 | 1784653391 | `0x260685860f8bc4Feb060583124B930f873dDeC5b` | `2046474737241297` | "USDT per 1 SUSDAI/USDT colSh." |
| `0x7e1874Cdc9195163c23A1bb38B83E136B0b1D8E5` | 20000 (T2) | 262 | 1784653391 | `0x8B19baB5E5c4537f7820E4B8Dd1d16237310a316` | `2051737905935432` | "USDC per 1 SUSDAI/USDC colSh." |

По всем 4 vault'ам: `getContractForDeployerIndex(vault, idx)` **==** моя JS-реализация `addressCalc(deployer, idx)` **==** `configs.oracle` из `getVaultsEntireData`; `configs.oraclePriceOperate` **==** прямой `getExchangeRateOperate()` и `configs.oraclePriceLiquidate` **==** прямой `getExchangeRateLiquidate()` — **0 расхождений**. Oracle-контракты живые (code 5357–5378 байт), все четыре деплоены одним deployer'ом `0x4EC7b668BAF70d4A4b0FC7941a7708A07b6d45Be` (== `constantsView().deployer` каждого vault'а), index'ы 262/263/264 последовательные — это и есть per-vault оракулы из `oracleV2/vaultOracle/vaultTypes/vaultT2Oracle.sol`/`vaultT3Oracle.sol`.

Бонус-проверка админ-консистентности: при `updateOracle` admin сразу валидирует оба геттера на новом адресе (`adminModule/main.sol:176-178`), т.е. «oracle не существует/revert» на liquidate-пути не оставляется в конфиге.

## 3. Замечание по legacy-селекторам

Задание упоминало `getOperatePrice`/`getLiquidatePrice` (legacy `0x0cb51781`/`0x60ee3fc0`): на этих oracle они **ревертятся** — контракты реализуют только интерфейс `IFluidOracle` (`getExchangeRate*`, `oracleV2/interfaces/iFluidOracle.sol`). Сравнение цен сделано по фактическим селекторам resolver↔oracle (совпадение до последнего знака подтверждает, что resolver зовёт те же `getExchangeRate*`).

## 4. Границы (честно)

- `eth_getStorageAt` вне whitelist `crypto_lab/rpc.mjs` — raw-слово получено через официальный view-геттер `getVaultVariables2Raw` resolver'а; его раскладка независимо сверена в раунде 2 (8 vault'ов, 0 расхождений, `round2/raw_cmp.json`).
- Байткод живых vault'/oracle не сверялся побайтово с сорсом (версия компилятора/коммит деплоя не устанавливался); вывод опирается на: (а) точное совпадение адресов и цен resolver vs прямые вызовы на 4/4, (б) `constantsView().deployer` — тот же immutable, что читает `_liquidate` (main.sol:772 vs :92), (в) официальные деплоймент-ABI.
- Проверены 4 запрошенных vault'а (все T2/T3 с ненулевым index в этом наборе; по `round2/final_analysis.json` других smart-vault'ов среди 182 нет — T2×3 + T3×1).
- Отдельно `liquidatePerfect()` — это делегат в тот же `liquidate()` (`vaultT2/coreModule/main.sol:197`), отдельного пути нет.

## EVIDENCE

- `crypto_lab/tmp/hunt_20261128/FLUID/task025/probe.mjs` — воспроизведение (eth_call, block 0x1948dcf).
- `crypto_lab/tmp/hunt_20261128/FLUID/task025/oracle_convergence.json` — сырые ответы (4 vault'а, все сравнения).
- `crypto_lab/tmp/hunt_20261128/FLUID/task025/src3/` — докачанный sorс: `vaultT2|vaultT3/coreModule/main.sol`, `vaultTypesCommon/coreModule/main.sol` (+mainOperate, helpers), `libraries/addressCalcs.sol`, `oracleV2/vaultOracle/base.sol`, `oracleV2/interfaces/iFluidOracle.sol`, `periphery/resolvers/vault/helpers.sol|variables.sol`.
- База: `crypto_lab/tmp/hunt_20261128/FLUID/src2/` (раунд 2) и `ОТЧЁТЫ/ВЕРДИКТ_FLUID_2026-11-28.md` §РАУНД 2.
