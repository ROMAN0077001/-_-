---
id: ASTER-01
status: DO-NOT-SEND
severity: Low
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
blocker: Low не маппится на in-scope impact, EV $0
---

# Aster Bridge (AstherusVault) — отчёт ревью (2026-11-10)

## Объект
Aster Deposit Bridge (asterdex.com — перп-биржа Aster/Astherus). Суммарно **$1.27B** в мостах:
BSC $350M (+staking $332M), Ethereum $186M, Arbitrum $52M, Solana $20M. Аудитов по DefiLlama: 0.

## Контракты (docs.asterdex.com/overview/smart-contracts)
| Сеть | Адрес |
|---|---|
| Ethereum (vault) | `0x604DD02d620633Ae427888d41bfd15e38483736E` → impl `0x2cc878ac49c3bf8b0f2b053af7845ba6590eec4f` (**AstherusVault**, verified) |
| BSC | `0x128463A60784c4D3f46c23Af3f65Ed859Ba87974` |
| Arbitrum | `0x9E36CB86a159d479cEd94Fa05036f235Ac40E1d5` |
| Solana | `EhUtRgu9iEbZXXRpEvDj6n1wnQRjMi2SERDo3c6bmN2c` |
| WithdrawValidator (Ethereum, immutable в конструкторе) | `0x1006511304AAdA32ea80a259dCF140a6ECbd30dc` (**AsterWithdrawValidator**, verified) |
| TimeLock (upgrades) | `0x20F4E8cBf7C0062464E1496164B6847112ec41BF` |

## Архитектура выводов — 2 пути
**Путь 1 (валидаторы):** `withdraw(id, validators[], action, sigs[])` — OPERATE_ROLE + **2/3 мощности** зарегистрированного валидатор-сета (ECDSA, OZ recover — malleability отклонена, дубликаты отсечены курсором). Digest = keccak(id, chainid, vault, token, amount, fee, receiver) — **все поля привязаны**. Анти-реплей: withdrawHistory[id] + withdrawPerHours.
- Live: **1 сет, 3 валидатора, totalPower 90, порог 60 → 2 ключа из 3 = любой вывод**.
**Путь 2 (пользовательский):** user EIP-712 (домен Aster/1/chainid, verifyingContract=0) + BUSINESS_SIGNER + LEDGER_SIGNER (immutable) + OPERATE_ROLE. **Без подписи юзера подделать нельзя** (receiver/amount/fee/nonce в userDigest).
- Анти-реплей: withdrawHistory[withdrawId] + userWithdrawHistory[userDigest] + cancelWithdraw.

## Находки
### 1. [LOW] Truncation amountHash/feeHash — утечка < 1 токена на вывод
`numberToFloatStrHash(value, decimals, scale)` хэширует строку с усечением до `scale` дробных знаков;
`businessInfo.amountScale` **не валидируется** оператором-вызывателем. Все значения, попадающие в один
строковый bucket (напр., 100.000000–100.999999 при scale=0 → "100"), дают одинаковый amountHash →
исполняемая сумма может превышать подписанную на величину < 1 целого токена. Ledger-дайджест
keccak(withdrawId, user, tokenHash, amountHash) не покрывает receiver/fee/nonce (закрыто userDigest'ом).
Эксплуатируемость: масштабирования нет (nonce уникален на вывод) — информационное.

### 2. [LOW] Oracle без проверки свежести в лимите
`_amountUsd` → `latestRoundData()` без staleness/deviation-проверок. Устаревший фид → неверный
USD-эквивалент → часовой лимит ($6M) считается по неверной цене (DoS/обход лимита в пределах устаревания).

### 3. [INFO] checkLimit ставит контракт на паузу при превышении
Один крупный вывод → `_pause()` → все выводы стоят до UNPAUSE_ROLE. DoS-вектор операционного характера (by design).

### 4. [INFO] Централизация
- 2/3 из 3 валидаторов + 1 из 5 операторов (OPERATE_ROLE) = контроль над выводами (в рамках $6M/час).
- BUSINESS_SIGNER / LEDGER_SIGNER — immutable хот-кеи AsterWithdrawValidator.
- ADMIN_ROLE — 1 адрес; upgrades только через TimeLock (UUPS, `_authorizeUpgrade` onlyTimeLock ✓).

## Что проверено и чисто
- initialize (initializer ✓, ре-инициализация закрыта), deposit/depositFor (balance-delta enforcement ✓),
- withdrawFee (cap по fees[token] ✓), _transfer (balance check для ERC20 ✓), fee<amount (underflow revert ✓),
- replay/malleability/дубликаты в валидатор-пути ✓, hourly limit окно (timestamp/1hours) ✓,
- Пауза/pause-unpause роли ✓, UUPS гейт ✓.

## Вердикт
Эксплойт-грейд багов НЕ найдено. Дизайн = стандартный централизованный мост с мультиподписью.
Отчёт отправлять: security@asterdex (в письме — находки 1-2 как Low/Info).

## Артефакты
- aster_source.sol, aster_wv_source.sol, aster_bs.json, aster_wv.json, aster_eth_impl.hex — в crypto_lab/tmp/
- roles: ADMIN 0x1FE3...CEA(+b453), OPERATE ×5 (Ef9C/1Cbb/6348/E60B/1e6b), PAUSE/UNPAUSE 583c..., DEPOSIT 0x0008...69C
- hourlyLimit = 6e14 (= $6M в USD-8), paused=false

---

## ВЕРИФИКАЦИЯ 11.11.2026 (независимый аудит по скачанным исходникам)

**Находка 1 (truncation) — ПОДТВЕРЖДЕНА, оценка LOW корректна:**
- `numberToFloatStrHash` (aster_wv_source.sol:60-82): fraction = value % base / 10^(decimals-scale)
  — усечение до scale знаков, bucket-коллизии реальны.
- Юзер подписывает amountHash (усечённую строку), а исполняемая сумма = operator-supplied
  `userRequestInfo.amount` → оператор может завысить сумму в пределах bucket (<1 целого токена).
  НО: масштабирование невозможно (nonce уникален, withdrawHistory), оператор = OPERATE_ROLE +
  BUSINESS_SIGNER + LEDGER_SIGNER тоже подписывают. Внешний атакующий не может ничего.
  Это precision-weakness дизайна, не эксплойт. LOW/Info — верно.
- «amountScale не валидируется»: подтверждено — есть только границы scale<=decimals и
  decimals==token.currencyDecimals (aster_source.sol:368), конкретный scale выбирает оператор.
- Ledger-дайджест (withdrawId, userAddress, tokenHash, amountHash) — receiver/fee/nonce не
  покрыты, но покрыты userDigest'ом (строки 185-190 vs 127-140) — верно.

**Находка 2 (оракул) — ПОДТВЕРЖДЕНА:**
- `_amountUsd` (aster_source.sol:411-420): `(, int256 price_,,,) = oracle.latestRoundData()` —
  updatedAt игнорируется, staleness-проверки нет. Отрицательная цена отсекается checked-кастом
  uint256(price_) (revert), устаревшая — проходит. LOW — верно (влияет только на часовой лимит).

**Итог:** отчёт точен, завышений severity нет. Вердикт «эксплойт-грейд нет» остаётся в силе.
