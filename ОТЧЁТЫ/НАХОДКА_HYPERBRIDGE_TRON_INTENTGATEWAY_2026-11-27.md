---
id: HYPERBRIDGE-TRON-IG2
status: DO-NOT-SEND
severity: Medium-conditional (при mainnet-деплое tron-порта) / Low (evm dust)
updated: 2026-11-29
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
blocker: нет живого mainnet-деплоя (29.11: indexer config-mainnet без tron, README — только Nile); триггер переоткрытия — анонс tron mainnet
---

# НАХОДКА: Hyperbridge Tron-порт IntentGatewayV2 — расхождения аккаунтинга с EVM-портом (pre-mainnet review)

**Объект:** `crypto_lab/contests/hyperbridge/evm/tron/contracts/apps/IntentGatewayV2.sol` (744 строки)
против канона `crypto_lab/contests/hyperbridge/evm/src/apps/IntentGatewayV2.sol` + `apps/intentsv2/*` (537+882).
**Дата:** 2026-11-27, read-only код-ревью + веб-проверка деплоя.
**Класс:** lending/escrow accounting divergence, P1-резерв (novel_class_scan P1-кластер, файл p1_triage_20261127.md #2).

## 1. Деплой-статус (решает EV)

README tron-порта перечисляет контракты **только на Nile TESTNET** (все ссылки `nile.tronscan.org`):
IntentGatewayV2 `TT4CjjHw7QgLbE9wKtYEopid1YqePkbAfb`, TronHost `TNduR7v184pMWv2oTamRxxzsmz7oHrKqJc`,
CallDispatcher `TA9XyBPuXL9ecXcLpcFV1g778fzstke2Eh`. Mainnet-tron деплой в репо не описан.
Следствие: эксплуатация сегодня невозможна; ценность = pre-mainnet security feedback команде,
которая после апрельского инцидента (MMR forged proofs, 13.04.2026) запустила bounty в мае 2026
(тиры ~$200 / $2–5K / $5–15K / ~$50K top).

## 2. Расхождения tron-порта с EVM-каноном (все с точными строками)

| # | Tron (`tron/contracts/apps/IntentGatewayV2.sol`) | EVM-канон (`src/…/IntentGatewayV2.sol`, `intentsv2/*`) | Последствие |
|---|---|---|---|
| 1 | Escrow кредитуется **запрошенной** суммой: `placeOrder` else-ветка L459-463 `safeTransferFrom(…, amount)` → `_orders[commitment][token] += reducedInputs[i].amount`; predispatch-ветка свипает полный баланс диспетчера (L424-449), но кредит — тоже запрошенный | EVM мерит **фактически полученное** (`balanceOf(gateway) − before`, L310-312; predispatch L282-301, полученное > запрошенного = DustCollected) | На fee-on-transfer токене tron-гейтвей кредитует эскроу больше, чем реально получил → общий пул гейтвея коротеет → **чужие выкупы escrow начнут ревертить** (solvency-дефект, self-griefing без профита атакеру, но реальные застрявшие средства юзеров) |
| 2 | `placeOrder` **без `nonReentrant`/`whenNotPaused`** (L338 `function placeOrder(…) public payable {`) | EVM: `whenNotPaused nonReentrant` (L192) | Реентрант-поверхность через `predispatch.call` (исполняется как диспетчер) во время placement; pause-гейт отсутствует |
| 3 | В predispatch-ветке **нет ограничения `inputsLen == 1`** и нет same-token проверки (EVM: L226 `if (inputsLen != 1) revert` + L203-211 все ноги = один токен, низ 160 бит) | EVM принуждает одну ногу: «sweep measures one balance per input token, so it needs a leg to itself» | Мульти-токенный predispatch на tron свипает полный баланс каждого токена из диспетчера — включая пыль/остатки, семантика кредита неясна |
| 4 | Валидация outputs отсутствует: нет `order.output.assets.length != inputsLen` и нет `amount == 0` чека на outputs (placeOrder L338-505) | EVM: L195 длина 1:1, L207 `amount == 0 → revert` («zero-amount output would strand its leg's escrow») | Нога с нулевым/лишним выходом портит партиальный учёт и может застревать эскроу |
| 5 | `order.fees`: `swapETHForExactTokens{value: msgValue}` **без возврата неизрасходованного остатка** (L474-482), `amounts[]` не читается | EVM: L372-375 `uint256[] amounts = …; msgValue -= amounts[0];` + L384-386 рефанд остатка | Юзер, переплативший TRX за fee-свап, теряет остаток (застревает в гейтвее) |
| 6 | Protocol fee **эмитится как DustCollected** (L367-368) и не пишется в `_protocolFees` | EVM: L355-357 `_protocolFees[commitment][i] = {amount, committed}` с возвратной логикой refundProtocolFees (IntentsBase L700-712) | На tron нет пропорционального возврата fee при отмене недозаполненных ордеров — fee юзеров безвозвратно протекает |
| 7 | `withdraw()` (L691-730) **всегда финализирует**: `_filled[body.commitment] = beneficiary` и для `RedeemEscrowPartial` тоже; гейт — только `_orders[commitment][token] == 0 → UnknownOrder` | EVM: `finalize: kind != RedeemEscrowPartial` (onAccept L221-229), партиальный выкуп не финализирует и не блокирует последующие | Партиальный выкуп на tron закрывает ордер → остаток эскроу и fee становятся недоступны/невозвратны |
| 8 | Ключ эскроу — **по токену**: `_orders[commitment][token] +=` (L441, L463), вычитание в withdraw по токену (L710) | EVM: **по индексу ноги**: `_orders[commitment][i]` (L353) | Агрегация по токену ломает партиальную семантику при повторении токена между ногами (withdraw по телу сообщения может вычесть дважды/недокупить — ок только пока тело формируется строго из агрегата) |

## 3. EVM-канон — остаточные замечания (Low/Info)

- **Диспетчерная пыль доступна следующему создателю ордера.** `placeOrder` predispatch (evm L223-301)
  свипает из CallDispatcher только токены `order.inputs` (и native только если input == 0x0); остатки
  predispatch-свопов в других токенах и чужой native остаются в диспетчере, и `order.predispatch.call`
  следующего ордера исполняется как диспетчер → может их вывести на себя. Пыль клиентов, не казна,
  но тайный дрейф состояния. `DustCollected`-выкуп в `_execute` покрывает только output-токены.
- Тело `CallDispatcher.dispatch` ревертит всю пачку при первом фейле (CallDispatcher.sol L59-60) —
  DoS-семантика осознанная, ок.

## 4. Что НЕ проверено

- Реального mainnet-tron деплоя нет в репо — возможно, он есть вне репо (не подтверждено и не опровергнуто; tronscan-поиск по имени контракта не выполнялся).
- Точная семантика TronHost/TVM для `tload/tstore`, `extcodesize`, `call`-стипендов — сравнение с EVM не делалось (tron-порт использует OpenZeppelin-совместимые контракты, но семантика TVM может отличаться).
- Активен ли сейчас скоуп Hyperbridge bounty на **репо/тестнет** (программа мая 2026 описана в прессе тирами, страница Immunefi не найдена — 404; вероятно, собственный канал Polytope Labs).
- EVM-деплой IntentGatewayV2 на mainnet-цепях (адрес/TVL) — не искался: V2 объявлен в 2026, EntryPoint v0.9 — свежий деплой; для dust-замечания живой адрес не требуется.

## 5. Вердикт и EV

- **Tron-порт:** 8 расхождений аккаунтинга с EVM-каноном, из них #1 (FoT-solvency), #6 (fee безвозвратны) и #7 (партиальный выкуп финализирует) — дефекты уровня Medium при появлении mainnet-денег. Сейчас — тестнет → **не баунти-кандидат, а pre-mainnet security feedback**.
- **EVM dust-замечание:** Low/Info, $0–200-тир при удачном скоупе.
- **Рекомендация:** не отправлять сейчас (нет mainnet-таргета); зафиксировать в реестре как NEEDS-MORE с триггером «при анонсе tron mainnet-деплоя Hyperbridge → немедленно оформить репорт по §2». Канал при триггере: Hyperbridge bounty (май 2026) / security@polytope-labs / GitHub security advisory репозитория.

## Sources

- [Hyperbridge April-13 post-mortem (MMR forged proofs)](https://blog.hyperbridge.network/april-13-post-mortem)
- [Hyperbridge security update](https://blog.hyperbridge.network/security-update-forged-proofs)
- [Hyperbridge bounty tiers coverage (Binance Square, 15.05.2026)](https://www.binance.com/en-AE/square/post/05-15-2026-hyperbridge-323376816158802)
- [Intent Gateway V2 announcement](https://blog.hyperbridge.network/intent-gateway-v2)
- Локальные источники: `crypto_lab/contests/hyperbridge/evm/src/apps/intentsv2/*`, `…/evm/tron/contracts/apps/IntentGatewayV2.sol`, `…/tron/README.md` (Nile-адреса)

## ДОДЕЛАНО 2026-11-29 — триггер всё ещё не сработал, статус DO-NOT-SEND

Проверка по ветке `main` репозитория `polytope-labs/hyperbridge` (сегодня, read-only):

- `evm/tron/.env.mainnet.example` **есть** — заготовка деплоя под mainnet (PARA_ID=3367, `NETWORK=mainnet`, fee-token USDT `TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t`, `SOLVER_SELECTION=false`, `PROTOCOL_FEE_BPS=0`). Это только шаблон: `PRIVATE_KEY=`/`ADMIN=`/`CONSENSUS_STATE=` пусты, `UNISWAP_V2=` пуст, каталога с mainnet-адресами деплоя в репозитории нет.
- `sdk/packages/indexer/src/configs/config-mainnet.json` — **ни одного tron-ключа**, строки `728126428` нет. То есть mainnet-порт не заведён даже в индексатор.
- Changelog индексера `2026-10-09-stop-indexing-optimism-gnosis-pharos-tron.md`: из testnet-конфига **удалён `tron-nile`** вместе с Optimism Sepolia и Pharos Atlantic. Индексация Tron вообще прекращена, не только mainnet.
- `evm/tron/README.md` по-прежнему перечисляет контракты только с `nile.tronscan.org`; mainnet-раздел не появился.

Вывод: живого Tron-деплоя IntentGatewayV2 нет, и признаков скорого запуска в коде тоже нет. Medium-условие («при mainnet-деньгах») не наступило → **DO-NOT-SEND**, а не NEEDS-MORE: держать цель в активной очереди нечего. Триггер переоткрытия — анонс mainnet-деплоя Tron у Hyperbridge либо появление `tron-mainnet` в `config-mainnet.json`; тогда §2 этого документа сразу превращается в готовый репорт (канал: Hyperbridge bounty / security@polytope-labs / GitHub advisory).
