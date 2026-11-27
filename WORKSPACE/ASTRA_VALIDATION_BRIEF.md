# ASTRA VALIDATION BRIEF — HypurrFi / Morpho / L1Read bug bounty package

**Цель:** независимая валидация трёх bug bounty репортов перед отправкой юзером.
**Твои лимиты:** если не хватает контекста на все три — приоритет: HypurrFi > Morpho > L1Read.

---

## ФАЙЛЫ ДЛЯ ВАЛИДАЦИИ (приоритетный порядок)

### 1. [P0] `E:\Поиск уязвимостей\WORKSPACE\REPORT_HYPURRFI_SUBMISSION_EN.md`
**Target:** HypurrFi (HyperEVM chain 999, lending Aave V3.0.2 fork)
**Находка:** Pyth oracle feed HYPE/USD заморожен 30+ часов (publishTime 1795263694, не меняется), при этом главный коллатерал-рынок АКТИВЕН (frozen=false, LTV=68%, LT=80%), supply 37,995 WHYPE / debt 26,865 WHYPE. Цена занижена на 5.1-5.7% относительно рынка. Конкурсная программа: Discord-тикет (нет публичного баунти).
**Проверь:** (а) каждый адрес 40-hex полный; (б) арифметика worked example (1,000 WHYPE / $48,500 debt → debt ratio 0.814 > 0.80 LT); (в) dead-feed таблица (6 резервов, стейл 2.7-88.2д); (г) dual-oracle секция (L1Read $62.83 vs Pyth frozen $59.62); (д) severity High обоснована.

### 2. [P1] `E:\Поиск уязвимостей\WORKSPACE\REPORT_MORPHO_SUBMISSION_EN.md`
**Target:** Morpho Blue (HyperEVM chain 999, официально listed на docs.morpho.org)
**Находка:** MorphoChainlinkOracleV2 (официальный контракт morpho-blue-oracles) не проверяет updatedAt (ChainlinkDataFeedLib L17); фид "Price Feed USD+" заморожен 57.96h (single round ever, roundId=1), на рынке с $599k коллатерала и LLTV 91.5%. Плюс Pendle-фид с updatedAt=0 (static 22M+ блоков).
**Проверь:** (а) census-таблица (4 non-fresh + 25 fresh = 29); (б) LLTV secondary = 77% (не 49.7%); (в) Pendle-константа 0.972204561590335475; (г) impact-механика depeg simulation (HF = collateral/debt, −10% → 0.984); (д) канал сабмита = Cantina (не Immunefi).

### 3. [P2] `E:\Поиск уязвимостей\WORKSPACE\REPORT_L1READ_DEADPAIRS_EN.md`
**Target:** Hyperliquid Foundation (L1Read precompile 0x0808, системный оракул HyperEVM)
**Находка:** 150/355 spot-пар заморожены (dayNtlVlm=0, markPx==prevDayPx); макс дивергенция +26.2% (UBTC/USDH frozen 76,644 vs live 60,751); протоколы-потребители: HyperLend, Pear Protocol, Felix. 3 production-потребителя.
**Проверь:** (а) census числа; (б) главный контр-аргумент «L1Read просто отражает HyperCore state» — парирован ли?; (в) severity Medium обоснована.

---

## EVIDENCE BASE (для проверки чисел)
```
E:\Поиск уязвимостей\crypto_lab\tmp\hevm_pyth_adapters_map.json       — карта 16 адаптеров/18 фидов
E:\Поиск уязвимостей\crypto_lab\tmp\morpho_full_map.json              — 36 рынков/34 оракулов Morpho
E:\Поиск уязвимостей\crypto_lab\tmp\dead_feeds_fresh_remeasure.json   — свежий перезамер всех фидов
E:\Поиск уязвимостей\crypto_lab\tmp\report_verify_battery.json        — верификационная батарея
E:\Поиск уязвимостей\crypto_lab\tmp\hypurrfi_adapter_verified_facts.md — verified source факты адаптера
E:\Поиск уязвимостей\crypto_lab\contests\morpho-oracle-50c9-source\   — source MorphoChainlinkOracleV2 (10 файлов)
E:\Поиск уязвимостей\crypto_lab\contests\whype-system-source\         — source WHYPE системного контракта
```

## ВЕРИФИКАЦИОННЫЕ КОМАНДЫ (каждое число воспроизводится одной командой)
```bash
export PATH="/e/Tools/foundry:$PATH"
RPC=https://rpc.hyperliquid.xyz/evm
PID=0x4279e31cc369bbcc2faf022b382b080e32a8e689ff20fbc530d2a603eb6cd98b

# HypurrFi: frozen price (unsafe path)
cast call 0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc "getPriceUnsafe(bytes32)(int64,uint64,int32,uint)" $PID --rpc-url $RPC

# Safe path reverts StalePrice:
cast call 0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc "getPriceNoOlderThan(bytes32,uint256)(int64,uint64,int32,uint)" $PID 300 --rpc-url $RPC

# L1Read (native HyperCore oracle — live):
cast call 0x0000000000000000000000000000000000000807 0x000000000000000000000000000000000000000000000000000000000000009f --rpc-url $RPC

# Morpho feed staleness:
cast call 0xBE2DdA7150a972B03f5685cb0C0BE9A5F8Ca2D04 "latestRoundData()(uint80,int256,uint256,uint256,uint80)" --rpc-url $RPC
```

## ИСТОРИЯ ВЕРИФИКАЦИЙ (8+ слоёв)
| Слой | Проверка | Результат |
|---|---|---|
| 1 | NN1 батарея | hex-парсинг баг исправлен |
| 2 | NN1 перезапись | консистентность секций |
| 3 | NN2 (Квен) | isFrozen пропущен → исправлен |
| 4 | Субагент on-chain | HYPE/USD лейбл, batch-freeze, маскировка |
| 5 | Quality-gate субагент | мат-ошибка Summary, 2 класса impact, provenance |
| 6 | TECHNICAL-агент | ALL-CONFIRMED (0 ошибок фактов) |
| 7 | IMPACT-аудитор | подпись worked example, census противоречия |
| 8 | Adversarial-gate | dead-feed диапазон, базис цен, setReservePause |
