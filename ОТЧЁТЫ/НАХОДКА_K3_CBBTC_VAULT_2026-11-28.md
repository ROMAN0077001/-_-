---
id: K3-CBBTC-VAULT
status: NEEDS-MORE
updated: 2026-11-28
type: finding
protocol: "K3 Capital — K3 cbBTC Vault (k3cbBTC), ERC-7540 epoch vault, Ethereum mainnet"
class: "audit: ERC-7540 epoch mechanics + deployment transparency + trust model"
session: "субагент, 2026-11-28"
---

# НАХОДКА — K3 cbBTC Vault: аудит ERC-7540 вольта с $1.47M (14.03 cbBTC)

## 1. Резюме одной строкой

Код вольта (ERC-7540 epoch-механика, claims, donation-векторы, reentrancy, sBOLD-аналогия) —
**чисто, live-математика сходится до сатоши**; единственная кодовая находка — **KOP-217-регрессия:
новая реализация сняла guard `supply==0 && nav>0`** (тихая конфискация депозитов после полного
выхода холдеров); главный риск — не контракт, а **модель доверия**: весь NAV 14.03 cbBTC —
учётная цифра оператора, физически 0 cbBTC в вольт-контрактах, деньги у сырых EOA и в общих
кассах K3; задокументированный impl ≠ живой impl (доки не обновлены после апгрейда 18.09.2026).

## 2. Шаг 0 — какой коммит соответствует ЖИВОМУ impl (verified-source ≠ deployed: частично)

Метод: локальные билды `forge build` (solc 0.8.30, optimizer 200 — из `foundry.toml` репо) на
коммитах-кандидатах → сравнение runtime-bytecode `SmartAccountWrapper` с `eth_getCode` задеплоенных
impl. Расхождение всегда ровно 256 байт (CBOR ipfs-метаданные), логика до метаданных побайтовая.

| Адрес | Байт | Локальный билд | Совпадение префикса | Вердикт |
|---|---|---|---|---|
| 0xC768529098e20e089Efd28A32c6Afa1D569b831a (задокументированный) | 18,868 | 46abe42 → 18,868 B | 18,612/18,868 | **= коммит 46abe42** (PR#31 reentrancy hardening, 2026-07-14) |
| **0xa1E654a7d819A71F97cA1B3E717b0BE5344cB4d4 (ЖИВОЙ)** | 19,167 | **856de706 → 19,167 B** | **18,911/19,167** | **= коммит 856de706** (PR#36 «KOP-217 virtual accounting», 2026-08-28); head 0dff3752 даёт ту же логику (отличие только в интерфейс-файле → метаданные) |
| bb49d8e1 (контроль, 2026-08-25) | 18,884 | — | 23 B (не совпадает) | не живой |

Апгрейд бикона 0x7b80bdb8…780B8 (OZ `UpgradeableBeacon`): событие `UpgradedTo` в блоках
25,680,513 (→0xC7685290, деплой 2026-08-04) и **26,002,799 → 0xa1E654a7, tx
0xe0f60bc05ef8751bee4fd2290778afc87f145c14f6790a757296e3a21c56a9d0, 2026-09-18 07:10:11 UTC**,
отправитель = owner EOA 0x349bB895dB64f74AB9788693a16Ee03776195504 (тот же ключ владеет и прокси,
и биконом — см. §5).

**Выводы:**
1. Живой impl соответствует публичному коммиту — секретных правок в байткоде НЕТ (добрая новость).
2. `docs.k3.capital`/`deployment.json` до сих пор указывают 0xC7685290 (код до KOP-217) — **документация
   отстаёт от живого кода на один существенный change-set** (изменил формулы settlement и снял guard).
   Транспаренси-пробел: юзер, читающий доки, аудирует не тот код.

## 3. Карта контрактов и ролей

| Компонент | Адрес | Что это |
|---|---|---|
| Vault proxy (BeaconProxy) | 0x009c02a73706a68e0aE0209235408206E4F53709 | ERC-20 шейры k3cbBTC (8 dec) + ERC-4626/7540/7575 API, paused=false |
| Beacon (UpgradeableBeacon) | 0x7b80bdb8F0777F52A6054A0E48AFc15200b780B8 | owner = 0x349bB895…5504 (EOA) |
| Impl (live) | 0xa1E654a7d819A71F97cA1B3E717b0BE5344cB4d4 | SmartAccountWrapper @ 856de706 |
| Staging | 0x21636C226e113d7Dd59dA2987eaA7dAbBE4159c7 | узкий кастоди-хелпер, создан в `initialize` (`new Staging(address(this))`), единственная функция `transferToken` с `onlyVault`; держит staged-депозиты, staged-шейры на redeem, unclaimed-выводы. cbBTC-баланс: 0 |
| asset | 0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf | cbBTC (8 dec) |
| owner | 0x349bB895dB64f74AB9788693a16Ee03776195504 | одиночный EOA: upgrade, pause/unpause, setSmartAccount, rescue, роль DEFAULT_ADMIN; **и владелец бикона** |
| smartAccount (оператор эпох) | 0x034d1E094Efd47d4e738033d0157f31718820470 | **eth_getCode = 0x — сырой EOA** (7702-делегирование на Simple7702Account снято); closeEpoch/settleEpoch/получатель sweep и rescue(asset) |

Сорс (клон `crypto_lab/contests/k3-erc7540-wrapper`, checked out 0dff3752; вольт-контракты идентичны 856de706):
`src/SmartAccountWrapper.sol` (181→182 стр.), `src/EpochStagedERC7540Vault.sol` (~700 стр.), `src/Staging.sol` (27 стр.),
`src/IEpochSettlementPreview.sol` (новое в KOP-217). Библиотеки: OZ upgradeable v5 (ERC7201 namespaced storage).

## 4. Таблица внешних функций | гейтов

| Функция | Гейт | Что делает |
|---|---|---|
| `requestDeposit(assets,controller,owner)` | `whenNotPaused`, `nonReentrant`, auth-матрица (см. ниже) | замеренный дельтой transferFrom(owner→Staging), запись в текущую эпоху, requestId = currentEpochId |
| `requestRedeem(shares,controller,owner)` | `whenNotPaused` (без nonReentrant — только внутренний `_transfer`) | transfer шейров owner→Staging, запись в текущую эпоху; caller≠owner → оператор-аппрув или `_spendAllowance` |
| `closeEpoch()` | `onlySmartAccount`, revert при frozen | заморозка эпохи, currentEpochId+1 |
| `settleEpoch(epochId, navSnapshot)` | `onlySmartAccount`, `nonReentrant`, epochId==frozenEpochId, closed, !settled | pull D из Staging→vault, проверка баланса≥redeemAssets, transfer redeemAssets vault→Staging, burn R из Staging, mint depositShares в Staging, `activeAssets = nav − redeemAssets + D`, sweep ВСЕГО остатка баланса vault → smartAccount |
| `deposit(assets,receiver[,controller])` | `_isAuthorized(caller,controller)` | claim: consume claimable депозитных активов старшей settled-эпохи, transfer шейров Staging→receiver (активы НЕ переводятся) |
| `mint(shares,receiver[,controller])` | то же + guard `SA__PartialClaimConsumesAllInput` | claim по шейрам (assets-потребление = ceil) |
| `withdraw(assets,receiver,controller)` | `_isAuthorized`, guard partial | claim: consume claimable redeem-активов, transfer cbBTC Staging→receiver |
| `redeem(shares,receiver,controller)` | `_isAuthorized`, nonReentrant (обёртка) | claim по шейрам (assets = floor) |
| `setOperator(operator,approved)` | без (caller = controller) | ERC-7540 оператор |
| `pause()` | owner или PAUSER_ROLE | блок только requestDeposit/requestRedeem; claims/close/settle живы |
| `unpause()` | `onlyOwner` | — |
| `setSmartAccount(sa)` | `onlyOwner`, revert при frozenEpochId≠0 | мгновенная смена оператора эпох |
| `rescue(token,amount)` | `onlyOwner`; token==asset → revert при frozen, cap `assetSurplus()` | send в **smartAccount()** (не owner!) |
| `rescueStagedToken(token,amount)` | `onlyOwner`; token≠asset≠share | выемка чужих токенов из Staging |
| `previewDeposit/Mint/Withdraw/Redeem` | всегда revert (SA__AsyncOnly) | async-only маркер (подтверждено live) |
| `previewSettlement(nav,S,D,R)` (новое в KOP-217) | public view | авторитетный расчёт (depositShares, redeemAssets) для оператора; ERC-165 рекламируется (проверено live: true) |
| views (`totalAssets`, `currentEpochId`, `frozenEpochId`, `staging`, `pending*`, `claimable*`, `max*`, `redeemClaimReserves`, `assetSurplus`, `isOperator`, `smartAccount`) | без гейтов (caller-independent) | см. кросс-чек §7 |

Auth-матрица requestDeposit: caller==owner → controller==owner или controller одобрил owner оператором;
caller≠owner → isOperator(owner,caller) И controller==owner (чужой bucket недоступен — «кросс-контроллер
через два независимых approve» закрыт). requestRedeem: controller==owner всегда; caller≠owner →
оператор-аппрув ИЛИ ERC-20 allowance расходуется.

## 5. Роли/апгрейд-путь (управленческие факты, подтверждены live)

- **owner EOA = beacon owner = один ключ** 0x349bB895…5504 (оба `owner()` live). Апгрейд — `beacon.upgradeTo(newImpl)`
  мгновенно, без таймлока/двухфазности; уже применялся 18.09.2026 (§2). Ownable2Step есть только для
  передачи ownership, не для апгрейдов.
- **smartAccount = сырой EOA** (7702-делегирование снято между замерами NN1 и этой сессией; nonce 8→71).
  Т.е. close/settle и весь sweep/приём rescue-переводов — один приватный ключ без единого on-chain ограничения.
- `rescue(asset)` шлёт в smartAccount; `setSmartAccount` мгновенный (guard только на frozen-эпоху).

## 6. Где физически деньги ($1.47M) — трасса

`totalAssets()` = **activeAssets — чистый учётный счётчик**, устанавливаемый оператором при settle
(`EpochStagedERC7540Vault.sol:402`, live: `$.activeAssets = navSnapshot - redeemAssets + epoch.totalDepositAssets`).
Вольт НЕ читает ни одной on-chain позиции. Фактические балансы (замер 2026-11-28, head 26,511,117):
`cbBTC.balanceOf` proxy=0, staging=0, impl=0, beacon=0, smartAccount EOA=0, owner EOA=0. При этом
`assetSurplus()`=0, `redeemClaimReserves()`=0.

Трасса движения (blockscout REST, events + tx-decode):
1. settle → surplus-sweep (`EpochStagedERC7540Vault.sol:407`) → smartAccount 0x034d1E09…
2. EOA → `cbBTC.transfer` → ops-EOA **0xd11A33D9F86b4cd64F65AFE413B8B8D8A5352f7B**:
   12.11 200,000,002 sat (tx 0x0fe1ed79…), 14.11 200,000,000 sat (tx 0xdf0a5d9a…), 17.08 100,000 sat.
3. Из ops-EOA: 12.11 и 14.11 → **0x471686c42792F93528B000beF54bC10E3aa2045f** («Midnight», контракт,
   текущий портфель: **1,453.65 cbBTC**, wstETH 18,970.95, weETH 19,134.77, USDC 6.15M, savUSD 399.9k,
   SIUSD 105.5k, PT-reUSD/PT-USD3/PT-USDat, MORPHO 1.5M — **общая касса K3, фонды вольта смешаны с прочими**).
   05.11 — Aave v3: aEthcbBTC burn 714,947,343 sat (позиция закрыта), variableDebtEthUSDC, свопы
   cbBTC↔USDC↔AUSD (0x78edB268…, 0xBBBBBbbBBb9c…, 0x38B0C12A…, 0x98C23E9d…, 0xaddC26a3…).
4. Августовский поток (~10 cbBTC, epochs 4/6/8) ушёл из SA через роутеры 07.08: CoW 0xAcdDAC6C…,
   Pendle Router 0x88888888888975…, CCTP depositForBurn 0x28b5a0e9…, Aave Pool 0x87870Bca… (USDC supply)
   — в cbBTC не держится.
5. Остаток ops-EOA: USDT 88.43, **PT-sUSDS-26NOV2026 + YT-sUSDS-26NOV2026 по 28,751 (истекли 26.11.2026,
   не отыграны)**, PT-reUSD-10DEC2026, мусорные дропы.

**Смысл:** вольт — IOU-леджер над EOA-стратегией. Единственная защита депонентов — честность navSnapshot
при каждом settle (17 эпох, cadence Sep: 1–2 недели, последние 2 эпохи 12.11 и 14.11; yield в NAV
+124,299 sat (28.09→02.10), +126,728 (02.10→05.10), затем 0 с 05.10).

## 7. Кросс-чек live (deployed = сорс 856de706) — сошлось до сатоши

| Проверка | Live | Ожидание по сорсу | Вердикт |
|---|---|---|---|
| currentEpochId / frozenEpochId | 18 / 0 | 17 settles+17 closes в событиях | совпадает |
| totalSupply() | 1,398,894,251 | post-settle-17 = 1,199,447,135+199,447,116 | совпадает |
| totalAssets() | 1,402,772,100 | nav17 (1,202,772,100) + D17 (200,000,000) | совпадает |
| settle-16 формула (KOP-217) | minted 199,447,116 | floor(D·(S+1)/(A+1)) = 200e6·1,000,000,020/1,002,772,101 | **virtual-mulDiv совпал** |
| settle-17 формула | minted 199,447,116 | floor(200e6·1,199,447,136/1,202,772,101) | совпал |
| claimableDepositRequest(17, C2) | 200,000,000 | полный unclaimed D17 | совпадает |
| claimableDepositRequest(16, C2) | 0 | fully claimed | совпадает |
| balanceOf(Staging) шейры | 199,447,116 | depositSharesMinted(17) − claimed(17) | **сошлось точно** |
| balanceOf(C2) | 1,199,447,135 | claim-история | совпадает; totalSupply = C2 + Staging |
| maxDeposit(C2) / maxWithdraw(C2) | 200,000,000 / 0 | claimable старшей эпохи | совпадает |
| pending* epoch 18 (C1, C2) | 0 | открытая эпоха пуста | совпадает |
| staging() / smartAccount() / owner() | 0x21636C… / 0x034d1E09… / 0x349bB895… | деплой-константы | совпадает |
| previewDeposit(uint256) | REVERT | SA__AsyncOnly | совпадает |
| supportsInterface(IEpochSettlementPreview) | true | добавлено в KOP-217 | совпадает |
| bytecode impl | 19,167 B | 856de706 build (§2) | совпадает (18,911 префикс) |

Селекторных расхождений нет: задеплоен именно коммит 856de706 (head-эквивалент), не 46abe42.

## 8. Разбор по классам (вердикты)

### 8.1 ERC-7540 очереди: double-claim / чужой request / снапшоты — VERIFIED-ЧИСТО
- Claims считаются по `(epochId, controller)`: `depositClaims`/`redeemClaims` (assetsClaimed/sharesClaimed),
  claimable = request − claimed; старшая settled-эпоха first; advance только при полном клейме
  (`EpochStagedERC7540Vault.sol:566-570, 617-621`). Двойной claim невозможен — счётчики монотонны,
  а `claimableDepositRequest`/`claimableRedeemRequest` вычитают claimed (live-проверка §7).
- Чужой request: non-owner caller не может направить запрос в чужой controller bucket (auth-матрица §4);
  claim чужого bucket требует isOperator(controller,caller).
- Exact-output гвэрды: `SA__ExceedsClaimable`, `SA__PartialClaimConsumesAllInput` (mint/withdraw не могут
  «съесть» весь остаток частично — защищает special-case последнего клейманта), zero-output dust-claims
  сохраняются в очереди (документировано в ARCHITECTURE.md §8).
- Спец-кейсы `_remainingDepositShares`/`_remainingRedeemAssets` (`:623-665`): «последний клеймант забирает
  весь остаток minted/reserved» — консистентны: условие remaining==settlement-remaining верно тогда и
  только тогда, когда прочие контроллеры закрыты; живой баланс Staging 199,447,116 это подтверждает.

### 8.2 Share-price / donation — VERIFIED-ЧИСТО (атака на цену невозможна)
- Цена шеры определяется ТОЛЬКО navSnapshot от оператора при settle; `totalAssets()` — учёт, не баланс.
  Донат cbBTC в proxy → sweep в smartAccount при settle (`:399-407`), донат в Staging → заперт навсегда
  (rescue-пути его не достают: `rescueStagedToken` исключает asset, `rescue` берёт только баланс proxy);
  донат шейров в proxy → вечное размытие прочих холдеров, но атакер жертвует собственную стоимость
  (перестаёт быть claimable), самодостаточно невыгодно; донат шейров в Staging → самозаперт.
- Первый депозит: bootstrap при S=0,nav=0 mint 1:1 (`_settlementAmounts:432-443` через `(S+1)/(A+1)`).
- Классическая ERC4626-inflation (раундинг первого депозитора на живом балансе) неприменима: mint
  происходит только при settle по замороженным тоталам, depositShares floor.

### 8.3 НАХОДКА (код-уровень): KOP-217 снял guard `supply==0 && nav>0` — тихая конфискация депозитов после полного выхода
- Локализация: live `src/EpochStagedERC7540Vault.sol:421-430` (`previewSettlement`) проверяет только
  `S!=0 → nav!=0` и `R>S`. Старый код (46abe42, строки 356-359 settleEpoch) дополнительно ревертил
  `SA__InvalidNavSnapshot` при `S==0 && nav!=0`. Дифф 46abe42→856de706 это подтверждает.
- Механика: при S=0 формула depositShares = floor(D·(S+1)/(nav+1)) = floor(D/(nav+1)) ≈ 0 при nav ≥ D.
  setтл проходит успешно: D вынимается Staging→vault, `activeAssets = nav + D`, **остаток баланса sweep'ом
  уходит в smartAccount** — депозитор получает ~0 шейров и не получает активы. Никакого события ошибки,
  депонент даже не поймёт (EpochSettled выглядит штатно).
- Когда достижимо: supply обнуляется только если все шейры выкуплены (R=S в каком-то settle); после
  полного выхода activeAssets ≈ dust. Честный оператор по докам («nav = value of active strategy assets»)
  при пустом shareholder-базисе может репортить nav>0 (например, включая unaccounted стратегию) — и тогда
  следующий депозит конфискуется. Требуется ошибка/выбор оператора, но **старый код в этом состоянии
  ревертил и терять было нечего — новый молча забирает**.
- Repro-рецепт (не исполнялось на mainnet — состояние недостижимо сегодня, supply=1,398,894,251):
  1) дождаться/создать состояние totalSupply()==0 (полный выкуп);
  2) `previewSettlement(nav=X>0, totalSupplySnapshot=0, totalDepositAssets=D, 0)` на live proxy —
     вернёт `(floor(D/(X+1)), 0)` вместо revert — это и есть маркер снятого guard (view, безобиден);
  3) settle эпохи с такими параметрами → `depositShares≈0`, D swept в smartAccount.
- Impact: потеря депозитов на полную сумму D для всех депозиторов пост-полного-выхода; вероятность
  низкая (degenerate state + операторский input), но старая версия была защищена. Severity: medium-low.
- Status: НАХОДКА verified на уровне кода+математики; live-воспроизведение невозможно (состояния нет).

### 8.4 Settle-путь: активы между close и settle, доход/убыток эпохи — VERIFIED (логика чиста, доверие оператора)
- Между close и settle физически ничего не движется: staged-депозиты в Staging, staged-шейры в Staging,
  pending-запросы новой эпохи в ту же Staging (не трогаются settle — `transferToken` только на
  `epoch.totalDepositAssets` замороженной эпохи, `:371-373`).
- Доход/убыток: navSnapshot фиксирует цену эпохи; доход реализуется в nav и распределяется между
  оставшимися холдерами через price-per-share; депозиторы/редимеры эпохи прайсятся одинаково
  (depositShares floor, redeemAssets floor). Живая история NAV: см. §6 (yield ≈ +0.025% за неделю,
  затем 0 с 05.10 — оператор не репортит доходность 7 недель; вопрос к команде, не баг).
- Финансовые гвэрды: `balanceOf(vault) < redeemAssets → SA__InsufficientSettlementAssets` (settle
  реверти, frozen-эпоха блокирует новый close — liveness-risk, документирован); излишек pre-fund
  возвращается Safe'у sweep'ом; `rescue(asset)` и `setSmartAccount` заблокированы при frozen —
  pre-fund нельзя вытащить до settle.

### 8.5 Fee-модель — VERIFIED-ЧИСТО (комиссий on-chain нет)
- Ни одной fee-константы/fee-функции/fee-получателя в сорсе; NAV post-fee по конвенции (ARCHITECTURE.md
  «NAV is post-fee»). Скрытых комиссий в формулах нет (проверены все mulDiv-пути: settlement floor/floor,
  claims floor/ceil согласно ERC-4626-семантике, dust — последнему клейманту, не протоколу).
- Вся «комиссия» возможна только через navSnapshot (операторский input) или через мгновенный upgrade —
  обе плоскости = owner-ключ (§5).

### 8.6 Reentrancy — VERIFIED-ЧИСТО (для cbBTC)
- `requestDeposit`/`settleEpoch`/`withdraw`/`redeem` — nonReentrant (обёртка, `SmartAccountWrapper.sol:86-129`).
  `deposit`/`mint`-claims и `requestRedeem` без него, но не делают внешних вызовов (OZ `_transfer`,
  Staging-transfer — обычные ERC-20; cbBTC без хуков). ERC-777-подобных колбэков у cbBTC нет.
  Hook-токены запрещены докой — для них поле открыто осознанно.

### 8.7 sBOLD-аналогия («unchecked input → дешёвый минт шейров») — VERIFIED: аналога нет
- sBOLD: публичный `swap()` с произвольным calldata/роутером и спотовой ценой из балансов контракта.
  Здесь: нет ни одной пользовательской функции, конвертирующей активы в шейры по живым балансам;
  цена только через settleEpoch (onlySmartAccount); клеймы жёстко капнуты per-controller epoch-таблицами;
  mint/withdraw с exact-output гвэрдами; `previewSettlement` — public VIEW (state-changing нет).
- Единственный «unchecked input» — `navSnapshot` — операторский (§5: один EOA-ключ). Класс sBOLD-уязвимости
  в erc7540-wrapper отсутствует; эквивалентный риск здесь сместился в компрометацию ключа оператора.

## 9. Границы (что не проверено)

1. KOP-217-находка не воспроизводилась на живом состоянии (supply≠0 сегодня) — вердикт код+математика;
   fork-PoC не запускался (вне скоупа шага).
2. Полная позиционная реконструкция стратегии (~10 cbBTC августа через CoW/Pendle/CCTP/Aave) не
   выполнена — перечислены адреса-хранилища (§6), точный по-активный список позиций не собран.
3. ERC-20 семантики cbBTC (blacklist/pausability на стороне Coinbase) не анализировались.
4. blockscout eth-rpc деградировал в сессии (getLogs/архив eth_call → null) — использованы drpc/blastapi
   архив-eth_call, flashbots getLogs, blockscout REST v2; полнота REST-истории событий согласуется с
   flashbots-сканом (4 события в 26,416,000-26,417,999, дальше пусто) и с drpc-окном NN1→head (0 событий).
5. Простая реконструкция Simple7702Account не выполнялась (делегирование снято — оператор теперь сырой EOA).
6. Секретные компрометации ключей owner/operator вне on-chain аудита.

## 10. Рекомендации (если передавать команде K3)

1. Вернуть guard `S==0 && nav!=0 → revert` (или явную 1:1-семантику bootstrap при любом nav при S==0).
2. Обновить deployment.json/docs на живой impl 0xa1E654a7 (сейчас доки врут о коде).
3. Beacon-апгрейды за таймлоком/мультисигом; ops-ключи в контрактную обёртку (сейчас два голых EOA
   держат $1.47M учётных обязательств).
4. Погасить/отыграть истекшие PT-sUSDS-26NOV2026 (28,751 × 2 позиции на ops-EOA).

## 11. Готовая строка для РЕЕСТР_НАХОДОК.md (реестр не редактировался)

| K3-CBBTC-VAULT | K3 Capital cbBTC Vault (ERC-7540 epoch vault, Ethereum 0x009c02a7…3709, $1.47M/14.03 cbBTC, active) | аудит: ERC-7540 механика + верификация сорса + трасса активов | clean по 8 классам (очереди/claims, donation, settle, fee, reentrancy, sBOLD-аналог) + 1 код-находка | NEEDS-MORE | ОТЧЁТЫ/НАХОДКА_K3_CBBTC_VAULT_2026-11-28.md; crypto_lab/tmp/2026-11-28_k3_cbbtc_vault/ (dump/: impl_*.hex, proxy_events.json, claim_checks.json, live_state.json) | Шаг 0: живой impl 0xa1E654a7d819A71F97cA1B3E717b0BE5344cB4d4 = коммит 856de706 (KOP-217 virtual accounting, 2026-08-28; bytecode 18,911/19,167 байт совпадение), задокументированный 0xC7685290 = старый 46abe42 — доки не обновлены после апгрейда бикона 18.09.2026 (block 26,002,799, tx 0xe0f60bc0…); НАХОДКА: KOP-217 снял guard supply==0&&nav>0 (старый 46abe42 ревертил) — при пустом supply settle с nav>0 минтит floor(D/(nav+1))≈0 шейров и sweep'ом забирает депозит в smartAccount (тихая конфискация, live-состояние недостижимо сегодня: supply=1,398,894,251); чисто: double-claim (claimable=request−claimed, live сошлось: Staging-шейры 199,447,116 = unclaimed mint эп.17), donation (донат cbBTC→sweep в smartAccount, не в цену; totalAssets=учёт, не баланс), fee (нет on-chain), reentrancy, sBOLD-класс (нет пользовательского assets→shares по балансам); деньгами вольт не владеет: cbBTC=0 во всех 6 вольт-адресах, totalAssets=учёт оператора, физически: sweep→EOA 0x034d1E09 (7702 снят, сырой EOA)→ops-EOA 0xd11A33D9…2f7B→Aave v3 (закрыто 05.11)/Pendle PT-sUSDS-26NOV2026 (истекли 26.11, не отыграны)/хаб «Midnight» 0x471686c42792F93528B000beF54bC10E3aa2045f (1,453.65 cbBTC, касса K3, смешение фондов); owner=beacon owner=один EOA 0x349bB895…5504, апгрейд мгновенный без таймлока | 2026-11-28 |
