---
id: FELIX-UBTC
status: FP
severity: Info
updated: 2026-11-28
blocker: HyperEVM официальный RPC не отдаёт архив (историю снял NN1 через publicnode — фид корректен на 24.11, открытый вопрос №1 закрыт); страницы Immunefi-Felix не найдены (404 на felix, felix-fe, felix-finance, felix-markets) → scope не проверен; lastGoodPrice-рассинхрон — отдельная гипотеза на следующий проход
---

# FELIX-UBTC — верификация клейма GLM 5.3 «feUBTC PriceFeed = BTC/256, все 20 тро̀вов ликвидируемы, $450k»

Роль: суб-агент-скептик. Задача — попытаться опровергнуть. Read-only (eth_call/eth_getCode/eth_blockNumber).
Данные: HyperEVM chain 999, `https://rpc.hyperliquid.xyz/evm`, блоки 52 445 549–52 446 050 (2026-11-28).
Скрипты: `crypto_lab/tmp/hunt_20261128/FELIX-UBTC/{probe1,probe2,probe4,final2,gates,hist}.mjs`.

## Итог: REFUTED (FP)

Цена фида **не** BTC/256. `fetchPrice()` возвращает корректную цену BTC; «233.0» — артефакт декодирования: у 64-символьного слова отброшены два последних hex-символа, что даёт ровно ÷256.

```
fetchPrice() @52 446 050 → 0x...0ca66a82daed796a6800  (hexLen 130, 2 word'а)
word1 hex  = 000000000000000000000000000000000000000000000ca66a82daed796a6800
word1 dec  = 59738232248100000000000  = 59738.2322481e18 USD
word2      = 0  (oracleFailureDetected = false)
если отбросить последний байт: 0x0ca66a82daed796a68 = 233.35246971914063e18  ← «233», ровно BTC/256
```

## По пунктам (да/нет)

**1) Live-цена — НЕТ (клейм неверен).**
- `fetchPrice()` = 59 738.2322481e18; `lastGoodPrice()` = 108 081.7083226e18.
- Chainlink BTC/USD `0xF403…E88c` (ethereum) `latestRoundData` @round `0x70000000000006820`: answer 5 985 714 594 615 (8 dec) = **59 857.14594615 USD**, updatedAt 2026-11-28T05:04:59Z.
- Коэффициент: feed/BTC = **0.998** (0.2 % — разный источник/момент). `feed×256 = 15 292 987` ≠ BTC ⇒ сдвига 2⁻⁸ нет.
- Второй фид ветки (из `addresses/999.json`, `0xb9bE…59A8`) тоже корректен: 59 775.85686093. Оба фида — BTC-масштаб.

**2) TM/BO читают fetchPrice — ДА, но адреса в клейме перепутаны.**
- `AddressesRegistry(0xfc4e20bd…).priceFeed()` = `0xf59f3384…58ab`, `.troveManager()` = `0xbbe5f227…4885`, `.borrowerOperations()` = **`0x36b7bd65…672e`** (НЕ `0x82848d8f…`).
- `0xbbe5f2…`, `0x36b7bd…`, `0xf59f…`, feUSD, registry — все за одним **общим прокси 2143 байта** (одинаковый код: `0x608060405236610013…`). Поэтому «в байткоде TM нет lastGoodPrice / есть fetchPrice» на адресе прокси не значит ничего.
- Реализации: TM impl `0x33daea58…caa0` — содержит `0x0fdb11cf`, не содержит `0x0490be83` (совпадает с исходником `src/TroveManager.sol` — цена берётся из `priceFeed.fetchPrice()`); BO impl = **`0x82848d8f…`** — это логика BO (адрес из клейма), содержит `0x0fdb11cf`. Функционально ДА: TM использует этот фид.

**3) Тро̀вы — НЕТ. Ни один не ликвидируем.**
`MultiTroveGetter(0x708809ac…).getMultipleSortedTroves(1,0,100)`, 20 тро̀вов (= счётчик клейма), блок 52 446 036:

| | значение |
|---|---|
| суммарный залог | **13.4656792 feUBTC** (не 13.497 в одном тро̀ве — клейм спутал итог с одним тро̀вом; макс. тро̀в 4.8899) |
| суммарный долг | 354 784.90 feUSD |
| TCR @ feed | **2.267** |
| ICR @ feed | min **1.3726**, max 8.627 (все 20 ≥ 1.25) |
| ICR @ реальной цене | 1.3753 … 8.627 (+0.2 %) |

`getCurrentICR(trove0, feedPrice)` = 1.73229e18 — совпадает с расчётом таблицы (1.7323). MCR = **1.25** (`AddressesRegistry.MCR()` = 1.25e18), CCR = **1.5** (`TM.CCR()` = 1.5e18). Тро̀вов с ICR < MCR: **0 из 20**. При цене 233 все были бы ниже MCR — но такой цены нет.

**4) Гейты — НЕТ (нечего проходить).**
CCR 1.5 < TCR 2.267 ⇒ recovery mode нет; `shutdownTime()` и `paused()` на impl ревертят (геттеров нет — пауза не подтверждена и не опровергнута). Симуляцию `liquidate(id)` не запускал: в этой ветке нет одиночного `liquidate(id)` (только `batchLiquidateTroves`), а арифметический гейт `ICR < MCR` не проходит ни для одного id — ликвидация невозможна по состоянию, а не по правам.

**5) Экономика — НЕТ.** Даже при цене 233 выгода «ликвидатору ~$450k» не следует: в Liquity-v2 ликвидацию оплачивает Stability Pool (1 421 995.82 feUSD депозитов), залог получает SP, вызывающий — только газ-компенсацию (`ETH_GAS_COMPENSATION = 0` в конфиге ветки). Долг 354.8k < депозитов SP; реальная стоимость залога 13.4657 × 59 857 ≈ **$806k**. feUSD supply 7 729 304.

**6) Scope — НЕ ПРОВЕРЕНО: host.** `immunefi.com/bug-bounty/{felix,felix-fe,felix-finance,felix-markets}/information/` → 404. В репо программы нет (см. `ОТЧЁТЫ/ВЕРДИКТ_FELIX_2026-11-28.md`). Наличие chain 999 и PriceFeed в скоупе не подтверждено и не опровергнуто.

## Что осталось непроверенным

1. **Историческое состояние — РАЗРЕШЕНО NN1 (28.11, publicnode archive).** `eth_call` с blockTag на `https://hyperliquid-rpc.publicnode.com` возвращает НАСТОЯЩИЕ исторические значения (официальный RPC — нет): fetchPrice на блоках 52,153,381 / 52,140,000 / 52,100,000 / 52,050,000 / 52,000,000 = 59,612.85 / 59,912.48 / 60,498.26 / 61,721.07 / 61,491.85 — **фид был корректен и в окно клейма 24.11**, никакого «232.86 в цепи» не существовало. Это закрывает двусмысленность «либо декод, либо фид другой»: декод (усечение hex-слова на байт, ровно ÷256) — единственное объяснение, воспроизводимое и на 24.11 (59,612.85/256 = 232.863), и на 28.11 (59,738.23/256 = 233.352).
2. **`lastGoodPrice()` = 108 081.71 ≠ `fetchPrice()` 59 738.23.**Live-реализация фида `0x28c7fe84…2201` (2370 байт) — не та, что в аудит-клоне (`BTCRedStonePriceFeedOracle`: нет геттеров `btcUsdOracle()`, `owner()`, `priceFeedDisabled()`). Рассинхрон `lastGoodPrice` не объяснён (возможно, другой layout/слот после апгрейда). Если существует ветка fallback на `lastGoodPrice`, BTC был бы оценён в 1.81× выше реального — но путь не воспроизведён, impact не доказан. **Отдельная гипотеза для следующего прохода, не находка.**
3. Scope Immunefi (см. п.6).

## Что бы отправило клейм в мусор у триажера

Цена = реальная цена BTC (0.2 % от Chainlink), ICR всех 20 тро̀вов 1.37–8.63 при MCR 1.25, TCR 2.267 при CCR 1.5, «13.497 feUBTC» — это сумма по ветке, а адрес BO из клейма — не BO ветки, а его реализация.

## Repro

```bash
node crypto_lab/tmp/hunt_20261128/FELIX-UBTC/final2.mjs   # цена + таблица ICR/TCR
node crypto_lab/tmp/hunt_20261128/FELIX-UBTC/gates.mjs    # MCR/CCR, SP-депозиты, getCurrentICR
node crypto_lab/tmp/hunt_20261128/FELIX-UBTC/hist.mjs     # цены фидов по blockTag (доказывает отсутствие архива)
node crypto_lab/tmp/hunt_20261128/FELIX-UBTC/probe2.mjs   # прокси-код, impl-адреса через ProxyAdmin.getProxyImplementation
```

Прочее live: `TM.CCR()=1.5e18`, `REG.MCR()=1.25e18`, `SP.getTotalfeUSDDeposits()=1 421 995.82`, `feUSD.totalSupply()=7 729 304.20`, `TM` trove count 20.
