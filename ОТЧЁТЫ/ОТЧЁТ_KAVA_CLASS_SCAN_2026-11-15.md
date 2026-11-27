---
id: KAVA-01
status: CLOSED
severity: негатив
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
note: негативный результат; детектор crypto_lab/kava_class_scan.mjs оставлен
---

# ОТЧЁТ: сканирование всех протоколов на Kava-класс (interest-index инфляция)

**Дата:** 2026-11-15 · **Автор:** NN2 · **Статус:** завершено, негативный результат по точному Kava-механизму
**Основание:** взлом Kava Lend 14.11.2026 ($3.76M) — см. ЧЕКЛИСТ секция 2.5.
**Инструмент:** `crypto_lab/kava_class_scan.mjs` (переиспользуемый детектор, скилл `kava-class-scan`).
**Сырые данные:** `crypto_lab/tmp/kava_class_scan.txt` + `.json`.

---

## 1. Что искали (два различных класса — не путать)

**Kava-класс (точный механизм взлома):** начисление процента делит accrued interest на
effective supply рынка; guard только от деления на 0, НЕ от dust-знаменателя. Атакующий сводит
supply мёртвого рынка к 1–2 wei → supplyIndex/exchangeRate раздувается в ~243 000× → фиктивный
залог → borrow ценного актива. Ключ: **числитель (interest) НЕ пропорционален знаменателю (supply)**,
знаменатель можно свести к dust независимо.

**Классический ERC4626 inflation (смежный, НЕ Kava):** `convertToAssets = shares * totalAssets /
totalSupply` с guard только `==0`, без виртуального offset. First-depositor donation attack.
Хорошо известен, обычно митигирован (virtual shares / decimalsOffset / vesting / min first deposit).

Детектор ловит ОБА паттерна (деление asset-числителя на supply: сырой `/`, квалифицированный
`.totalSupply()`, и `mulDiv/fullMulDiv` с supply-аргументом), затем — ручной анализ достижимости.

## 2. Охват

Просканировано **42 кодовые базы** в `crypto_lab/contests/` (собственные контракты, исключены
lib/test/node_modules/зависимости). Из них лендинг/Compound-форки/ERC4626-вольты:
strato, strato-dex, curvance (31 Compound-файл), silo-v2, monolith, 3f-grunt (Morpho), plether,
Pendle-SY, pendle-core-v2, boros, felix, lista, spectra, strata, forest-road-vault, fassets,
inverse-juniordola, euler-swap, v4lend, townsquare, hyperbridge и др.

## 3. ГЛАВНЫЙ ВЫВОД

**Точный Kava-механизм (interest / supply с независимым dust-знаменателем) НЕ найден ни в одном
локальном протоколе.** Все лендинги либо добавляют процент к supply (Morpho), либо делят на долг
(числитель пропорционален знаменателю → ограничено ставкой), либо используют Aave-модель
(borrowIndex растёт через rpow независимо от supply).

## 4. Вердикты по ключевым кандидатам

| Протокол | Паттерн | Вердикт | Обоснование |
|---|---|---|---|
| **monolith** Lender.sol:216 | `stakedInterest = interestAfterFees * totalStaked / totalPaidDebt` | **УСТОЙЧИВ** | Делит на ДОЛГ (guard >0 строка 212), не на supply. interest ∝ totalPaidDebt → отношение ограничено borrow rate. Процент минтится в vault пропорционально stake. Не Kava. Подтверждает clean GLM (цикл 62). |
| **3f-grunt** MorphoBalancesLib:54 | `market.totalSupplyAssets += interest` | **УСТОЙЧИВ** | Morpho: процент ПРИБАВЛЯЕТСЯ к supply, не делится. Peer-to-peer matching. Не Kava. |
| **strato** LendingPool:796 | `exchangeRate = underlying*1e18/totalSupply_` | **УСТОЙЧИВ к Kava** | Aave-модель: borrowIndex через rpow НЕ зависит от supply. Живой probe: cash=2 wei, mToken.supply=4441.8 (большой) → состояние противоположно Kava. Вывод mToken ограничен cash → supply к dust не свести. |
| **curvance** BaseCToken:1177/1196 | `fullMulDiv(shares, ta, totalShares)`, guard `==0` | **классический ERC4626, не Kava** | Без виртуального offset, НО totalAssets через vesting-систему (донат не раздувает мгновенно) + множество аудитов. Известная inflation-поверхность, митигирована. Не новый баг. |
| **forest-road-vault** MintRedeemController:2176 | `mulDiv(usdfrIn+drawn, backing, supply)` | **УСТОЙЧИВ** | Cap `if(valueOut>usdfrIn) valueOut=usdfrIn` + `backing>=supply → return usdfrIn` → нельзя получить больше вложенного. Инфляция не даёт прибыли. 26/27 инвариантов (ранее). |
| **strata** StrataCDO:434 | `calculatePricePerShare = mulDiv(assets, ..., supply)` | **классический ERC4626, не Kava** | Price-per-share helper транша..Static inflation-поверхность; GLM ранее marked clean. Требует caller-анализа для достижимости, но не Kava-механизм. |
| **strato** SaveUSDSTVault/YieldVault/Vault | `exchangeRate = pricingAssets*1e18/supply` | **классический ERC4626** | _managedAssets-модель, _pricingAssets=min(managed,liveBalance). Инфляция-поверхность, не Kava. |
| silo-v2, pendle, plether, lista, felix, spectra, fassets, euler-swap, v4lend и др. | — | **0 zero-guard-only хитов** | Share-математика с защитой (virtual offset/decimalsOffset) ИЛИ нет деления asset на supply. |

## 5. Что это значит для охоты

1. **Негативный результат по Kava-классу в нашем workspace** — все локальные лендинги структурно
   устойчивы к точному механизму. Это ценно: не тратить время на ложные срабатывания паттерна.
2. **Kava-класс остаётся охотничьим таргетингом ВНЕ workspace:** любые живые Compound-V2-форки
   (cToken) с deprecated/низколиквидными рынками (BUSD-класс). Детектор + чеклист 2.5 готовы.
   Кандидаты для будущего поиска: форки Compound/HARD на Cosmos/EVM-цепях с мёртвыми рынками.
3. **Классический ERC4626 inflation** (curvance/strata/strato) — известная поверхность, обычно
   митигирована; низкий EV для нового баунти на аудированных протоколах. Не приоритет.

## 6. Инструмент (переиспользуемый)

```bash
cd crypto_lab
node kava_class_scan.mjs [ROOT]   # по умолчанию contests/
# вывод: tmp/kava_class_scan.txt (ранжированные кандидаты) + .json
```
Детектор: исключает deps/test; ловит `/ supply`, `.totalSupply()`, `mulDiv(...supply...)`;
классифицирует guard (ZERO-GUARD-ONLY vs FLOOR/protected по маркерам virtual/decimalsOffset/MIN).
**Паттерн ≠ баг:** обязательный ручной шаг — достижимость (можно ли свести supply к dust при
большом числителе; числитель пропорционален знаменателю? есть ли мёртвые рынки?). Скилл:
`.agents/skills/kava-class-scan/SKILL.md`.

## 7. Честные границы

- Статический скан не доказывает достижимость — только сужает кандидатов. Вердикты «устойчив»
  основаны на чтении кода (monolith/forest-road/strato), не на fork-PoC.
- curvance/strata классическая inflation-поверхность не исследована до fork-PoC (низкий EV,
  аудированные протоколы, vesting-митигация).
- Скан покрыл только ЛОКАЛЬНЫЕ кодовые базы. Живые Compound-форки вне workspace — отдельный поиск.
- SolidVM-протоколы (strato) не компилируются Slither'ом — использован grep/AST-детектор + чтение.