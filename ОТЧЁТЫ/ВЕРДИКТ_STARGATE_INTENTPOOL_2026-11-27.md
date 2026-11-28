---
id: STARGATE-INTENTPOOL-VERDICT2
parent: STARGATE-INTENTPOOL
status: FINDING-NEGATIVE
severity: Low/Info (рекомендация ниже)
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
question: существует ли живой деплой IntentPool/IntentPoolNative (Stargate v2 / LayerZero)
verdict: ЖИВОЙ ДЕПЛОЙ НЕ НАЙДЕН — рекомендация понизить в реестре
---

# Вердикт 2: живой деплой IntentPoolNative — НЕ найден (дополнение к ВЕРДИКТ от 25.11)

Сессия 2026-11-27, read-only (eth_getCode/eth_call/eth_getLogs, публичные RPC/API, ноль транзакций).
Вопрос из вердикта 25.11: есть ли on-chain живой `IntentPoolNative`, чтобы у бага
`redeem()` → `Transfer.transferToken(address(0), …)` (игнор return → навсегда застрявший ETH)
был реальный money-at-risk. Ответ: **нет живого деплоя; фича не введена в эксплуатацию**.

## 1. Кандидаты × цепи × результат eth_getCode

Native-кандидаты получены из официальной таблицы контрактов Stargate (gitbook
`technical-reference/mainnet-contracts`, 170 контрактов на 20+ цепей; связка
«имя файла → адрес» выверена on-chain через `token()` и по эталонам WebSearch
[ETH pool 0x77b2…, USDC pool 0xc026…]). Проверка живости: `eth_getCode` (size>0),
тип пула: `eth_call token()` → `0x…000` = native-пул (цель бага), иначе ERC20-пул (багу не подвержен: `token` не `address(0)`).

| Цепь | StargatePoolNative/ETH | размер кода | `token()` | verdict для бага |
|---|---|---|---|---|
| Ethereum (1) | 0x77b2043768d28E9C9aB44E1aBfC95944bcE57931 | 22628 B | 0x0 — native | native-пул жив, **IntentPool при нём не найден** |
| Arbitrum (42161) | 0xA45B5130f36CDcA45667738e2a258AB09f4A5f7F | 22628 B | 0x0 — native | native-пул жив, **IntentPool не найден** |
| OP Mainnet (10) | 0xe8CDF27AcD73a434D661C84887215F7598e7d0d3 | 22628 B | 0x0 — native | native-пул жив, **IntentPool не найден** |
| Base (8453) | 0xdc181Bd607330aeeBEF6ea62e03e5e1Fb4B6F7C7 | 22628 B | 0x0 — native | native-пул жив, **IntentPool не найден** |
| Linea | 0x81F6138153d473E8c5EcebD3DC8Cd4903506B075 | 22628 B | 0x0 — native | native-пул жив, **IntentPool не найден** |
| Scroll | 0xC2b638Cb5042c1B3c5d5C969361fB50569840583 | 22628 B | 0x0 — native | native-пул жив, **IntentPool не найден** (deep-анализ трафика §5) |
| Metis | 0x36ed193dc7160D3858EC250e69D12B03Ca087D08 («StargatePoolETH») | 22709 B | 0x4200…000a (ERC20) | ERC20-пул, баге не подвержен |
| Mantle | 0x4c1d3Fc3fC3c177c3b633427c2F769276c547463 («StargatePoolETH») | 22709 B | 0xdead…1111 (native-адрес Mantle, ERC20-интерфейс) | не `address(0)` — в класс бага не попадает |
| BSC, Avalanche, Polygon, Kava и др. | — (только USDC/USDT/mETH пулы) | — | — | native-пулов нет |

Во всех секциях gitbook-таблицы **0 контрактов Intent\*/Rebate\*** — при том, что это единственная
официальная витрина задеплоенных адресов Stargate v2 (пулы, OFT, FeeLib, TokenMessaging,
Treasurer, Staking, Rewarder — всё перечислено).

## 2. Деплой-артефакты репозитория (главный реестр команды)

- `packages/stg-evm-v2/deployments/` — **1180 файлов** hardhat-deploy записей по ~50 сетям
  (arbitrum-mainnet, base-mainnet, ethereum-mainnet, bsc-mainnet, …): файлы вида
  `StargatePoolNative.json`, `TokenMessaging.json` и т.д. — **0 файлов Intent\*/Rebate\***
  (перепроверено на свежем дереве main 27.11).
- `packages/stg-evm-v2/deployments-zk/` — 31 json (abstract, cronoszkevm, sophon, zksync):
  **0 Intent\***.
- `deploy/` скрипты 000–020 (token/asset/message/feelib/staking/rewarder/treasurer/oft-wrapper):
  **нет ни одного скрипта деплоя Intent\*** — фича не подключена к деплой-конвейеру вовсе.

## 3. Деплойер native-пулов: полный перечнь его creations + фингерпринт байткода

Создатель пула Ethereum/OP/Scroll (Blockscout v2, `creator_address_hash`) — **один и тот же EOA
`0x4A79AdC4539905376D339C69b6a7092D0598cc24`** (детерминизм адресов по цепям в таблице gitbook
указывает на того же деплойера и на Arbitrum/Base/Linea).

Полная пагинация его транзакций (Blockscout v2 API) и фингерпринт **каждого** созданного
контракта на селекторы IntentPool (`send((IntentSend),bytes,bytes,uint256,address)` 0x88e19535,
`redeem((IntentRedeem),bytes,uint256)` 0x3a6207db, `permit2()` 0x12261ee7, `weth()` 0x3fc8cef3):

| Цепь | creations EOA всего | с фингерпринтом IntentPool | комментарий |
|---|---|---|---|
| Ethereum | 61 (2024-05-23 … 2024-07-16) | **0** | 37 launch-контрактов 27.05.2024 (пулы/пары LP/FeeLib/TokenMessaging/Treasurer/Staking/Rewarder) + 2 мёртвых (selfdestruct) + OFTWrapper (12.07); больше EOA ничего не создавал |
| Optimism | 56 (2024-05-18 … 2024-05-27) | **0** | только launch-батч |
| Scroll | creator = тот же EOA (creation tx 0xc82c…eeb1) | обход creations недоступен (см. §7) | компенсирован deep-анализом трафика пула (§5) |

Распределение фингерпринтов по всем 117 проверенным creations: `lpToken+token+owner` (пулы),
`token+owner` (OFT), `stargate+owner`, `owner` (FeeLib/LP) — ни одного `send_intent+redeem_intent+permit2`.

## 4. Поиск по именам в эксплорерах (верифицированные контракты)

- Blockscout v2 `/api/v2/search?q=IntentPool` и `q=IntentPoolNative`:
  ethereum — **0**, optimism — **0** (свежая проверка 27.11; совпадает с аудитом 25.11).
- base/arbitrum blockscout v2 — HTTP 403 (Cloudflare challenge на datacenter-IP), Linea/Routescan
  v2-поиска не отдали — вошли в §7 «ограничения».

## 5. Эксплуатация: трафик native-пула Scroll (глубокий срез)

Если бы intent-путь был жив, каждые `redeem()`/`send()` через IntentPool появлялись бы в логах
пула с `payer = IntentPool` (контракт-агрегатор с сотнями вызовов — `Redeemed(payer,…)` /
`Deposited(payer,…)`).

Full-range `eth_getLogs` по Scroll-пулу (единственная из шести цепей, где публичный RPC отдал
полную историю): **21 898 Redeemed** (18 508 уникальных payer) и **23 944 Deposited**
(19 265 payer). Топ-15 payer по частоте в обоих событиях — **все EOA**; скан всех payer с
частотой ≥5 (агрегатор обязан иметь больше вызовов): контрактов-агрегаторов с фингерпринтом
IntentPool — **0** [финальные цифры скана count≥5: см. §8-приписка ниже]. Вывод: intent-путь
на самом нагруженном проверенном пуле **не использовался ни разу**.

Для Ethereum/Arbitrum/OP/Base address-scoped full-range `eth_getLogs` заблокирован публичными
RPC (archive-флаг publicnode, Cloudflare на blockscout eth-rpc — см. §7).

## 6. Внешний контекст

Веб-поиск: нативной intents-фичи Stargate не существует в проде — gasless-функциональность
вышла позже как «Fast Swaps» (2025) через другие контракты, «intents»-экспозиция Stargate —
через сторонние интеграции (NEAR Intents) и DAO-пропозалы, не через собственный IntentPool
(поиск «Stargate IntentPool deployed» возвращает только доки и стандартные пулы).

## 7. Ограничения метода (что осталось непроверенным)

1. Списки creations того же EOA на Arbitrum/Base/Linea не обойдены: blockscout v2 этих
   инстансов за Cloudflare-челленджем (403), Routescan/Linea-explorer v2 недоступны.
   Митигация: в команда-реестре `deployments/` для этих сетей тоже 0 Intent-артефактов (§2),
   адресная детерминика указывает на того же деплойера, и его Ethereum/OP списки полны (§3).
2. Chain-wide поиск топиков `IntentSent`/`IntentRedeemed` не выполнен: все бесплатные RPC
   отклоняют full-range `eth_getLogs` без address (publicnode: archive-token required;
   blastapi: 10 блоков; base/bsc: rate limit). Топики посчитаны и сохранены в tmp
   (0xcccecab…, 0x819aadd…) для будущего прогона с платным RPC при реанимации находки.
3. П payer-анализ выполнен на 1 из 6 пулов (Scroll); Ethereum/Arbitrum/OP/Base — упёрлись в
   те же RPC-лимиты; Linea — лимит 10k блоков на запрос (чанкинг ~260 запросов возможен, не потребовался).
4. Компиляторный байткод-фингерпринт (точное совпадение runtime-кода из репо) не строился —
   селекторный фингерпринт достаточно дискриминативен для 117 проверенных адресов; для
   произвольного поиска по цепи он не применялся.

## 8. Вердикт

**Живой деплой IntentPool/IntentPoolNative НЕ найден ни на одной из 6 цепей с native-пулом.**
Баг в upstream-коде реален (подтверждён по исходникам, см. вердикт 25.11), но funds-at-risk = 0:
фича не подключена к деплой-конвейеру, не задеплоена на витрине контрактов, не присутствует в
полных списках creations деплойера на двух ключевых цепях, и intent-путь не использован ни разу
в глубоком трафик-срезе. Репорт не отправляется (нет impact), отправка стала бы дубликатом/Infо.

### Recommendation для ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md

Обновить строку STARGATE-INTENTPOOL (статус и блокер), предложенная формулировка:

```
| STARGATE-INTENTPOOL | Stargate v2 / LayerZero (EVM intent pools) | logic (permanent freezing) | Critical-класс при живом деплое; фактически Low/Info | DO-NOT-SEND (no-live-deploy) | ОТЧЁТЫ/ВЕРДИКТ_STARGATE_INTENTPOOL_2026-11-25.md; ОТЧЁТЫ/ВЕРДИКТ_STARGATE_INTENTPOOL_2026-11-27.md | живой деплой IntentPoolNative не существует: 0 Intent-артефактов в deployments/ (1180 файлов) и deployments-zk/, 0 в gitbook-таблице (170 контрактов), 0 из 117 creations деплойера 0x4A79…cc24 на ETH/OP, 0 контрактных payer в 21.9k redeems Scroll-пула; 6 native пулов (ETH/Arb/OP/Base/Linea/Scroll) живы, но без intent-надстройки; если Stargate задеплоит IntentPool — реанимировать по чек-листу §7 вердикта 27.11 | 2026-11-27 |
```

(сам реестр не правил — правка по решению юзера).

## 9. Артефакты сессии

`crypto_lab/tmp/intentpool_followup_20261127/`: gitbook_mainnet_contracts.html + парсеры,
gitbook_pairs.txt / gitbook_pairs_by_chain.json (внимание: by_chain.json — сдвинутая связка,
см. gitbook_pairs.txt как эталон), pool_probe_results.json, deployer.json,
deployer_creations_eth.json (61), deployer_creations_optimism.json (56),
intent_fp_results.json (фингерпринты), pool_payers.json (Scroll 21.9k/23.9k),
scroll_top_payers_fp.json, скрипты probe_pools/probe_native_pools2/find_deployer/
deployer_creations/getlogs_topics*/search_intent_events/side_checks/analyze_scroll_payers.

## 10. Приписка (финальные цифры скана count≥5, добавлено после завершения фонового скана)

Скан выполнен полностью: 686 payer с частотой ≥5 (из 18.5k/19.3k уникальных) проверены
`eth_getCode` на Scroll. Контрактных среди них — **1**: `0x50e5f27328aa34508734ac34c65ff6c1763579b8`
(23 байта runtime — минимальная заглушка, 6 redeems / 1 deposit), селекторов IntentPool не
содержит. **IntentPool: 0 из 686.** Файл: `scroll_contract_payers5.json`.
Это закрывает §5: на глубочайшем нативном пуле Stargate v2 intent-путь не использовался ни разу,
контракта-агрегатора с фингерпринтом IntentPool не существует.
