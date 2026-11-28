---
id: STARGATE-INTENTPOOL
status: DO-NOT-SEND (no-live-deploy)
severity: Critical-класс при живом деплое; фактически Low/Info
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
blocker: живой деплой IntentPoolNative не существует (закрыто вердиктом 27.11); KYC-блокер потерял актуальность вместе с находкой
---

# Stargate IntentPool — scope/submission verdict 2026-11-25

## 1. Scope check (Immunefi Stargate, last updated 24 Nov 2026)

| Контракт | В скоупе? | Источник |
|---|---|---|
| Primacy Of Impact (плейсхолдер активов) | Да — контейнер для всех in-scope активов | immunefi.com/bug-bounty/stargate/scope |
| StargateV2 Deployments (GitHub folder) | Да — in-scope asset (добавлен 29 Oct 2026) | scope page, 5-й актив |
| lzMultiCall (EVM) 0xAcdD…05f1 | Да | scope page |
| TransferDelegate (EVM) 0x72fA…a294 | Да | scope page |
| lzMultiCall (Solana) | Да | scope page |
| IntentPool / IntentPoolNative / RebateCampaign | **Косвенно: через папку StargateV2 Deployments (Primacy of Impact)** — отдельного адреса нет; если задеплоены и перечислены в deployments/, входят | scope page (Primacy of Impact = impact приоритетнее конкретного актива) |

Impacts in scope: Critical = direct theft of user funds (at-rest/in-motion), permanent freezing of funds, protocol insolvency; Medium = griefing.

Out-of-scope, релевантное: «Impacts to assets as a result of their own misconfiguration», «Dependencies & Third Party Code», «Temporary impacts resulting from configuration adjustment race-conditions». Наш баг — код-уровневый (неверный токен для native outflow + игнорируемый return), не мисконфигурация → не попадает под эти исключения.

## 2. Upstream code state (GitHub stargate-protocol/stargate-v2, main)

Баг **жив и не фиксился**: единственный коммит, трогавший `IntentPoolNative.sol` — initial commit (2024-05-29, lzLamps). С тех пор изменений нет.

Корневая причина (IntentPoolNative):
- `IntentBase.token = IStargate(stargate).token()`. Для native пула `StargatePool` создаётся с `_token = address(0)`, но `StargatePoolNative` наследует и `token()` возвращает `address(0)`? Проверка: `StargateBase` хранит `token` = переданный `_token` = `address(0)` для native. Однако `IntentPoolNative` объявляет `weth` и `_intentSendToken()` возвращает `address(weth)`, а `_token` (используемый в redeem) остаётся `address(0)` (native).
- В `IntentPool.redeem`: `IStargatePool(stargate).redeem(amountLD, address(this))` → для native пула `_safeOutflow` делает `Transfer.transferNative(address(this), amountLD, false)` → нативный ETH приходит на IntentPool.
- Затем `Transfer.transferToken(token=address(0), receiver, amountLD)` → `_call(address(0), ...)` → `address(0).call(...)` → возвращает false (или reverts), но **return value игнорируется** → транзакция успешна, LP уже сожжён, ETH застрял в IntentPool навсегда (нет функции вывода произвольного ETH, только `withdrawFee` для fee-токена и `receive()` принимает, но не выводит).
- Для ERC20-пулов бага нет: token = ERC20, redeem доставляет тот же ERC20, transferToken работает.

Итог: **permanent freezing of funds** на любом нативном (ETH) intent-пуле при любом redeem через intent. Баг код-уровневый, воспроизводим.

## 3. Канал / выплата / KYC

- Канал: Immunefi Stargate (LayerZero напрямую платит; fiat USD через wire / USDC / USDT, соотношение на усмотрение команды).
- KYC **обязателен**: инвойс (имя, адрес, инструкции), proof of address, копия паспорта/ID. Сбор — командой проекта. Это блокер для псевдонимного юзера (решение за юзером).
- PoC обязателен для всех severity. Critical = 10% от затронутых средств, минимум $100k, максимум $3.5M. Primacy of Impact. KYC-блокер.

## 4. Severity / impact

- Класс: Permanent freezing of funds → **Critical** по классификации Immunefi, если затронуты реальные средства.
- Feasibility: баг срабатывает при любом owner-initiated redeem на нативном intent-пуле. Не требует флеш-лоана/манипуляции — только штатный вызов redeem.
- **Блокер по impact**: в открытом реестре деплоев репозитория (ethereum-mainnet, base-mainnet и др.) файлов `IntentPool`/`IntentPoolNative` не найдено → intent-пулы либо не задеплоены, либо деплои ведутся вне репо. Если нативный intent-пул не жив — funds-at-risk = 0 → репорт не платит (или Low/Info).
- Необходима on-chain верификация перед отправкой: найти задеплоенный IntentPoolNative (по байткоду/сигнатуре) и проверить, были ли redeem-транзакции и сколько ETH застряло.

## 5. Вердикт + следующие шаги

**Вердикт: NEEDS-MORE (блокер по live-impact), не DO-NOT-SEND.**

Блокеры:
1. Подтвердить on-chain существование живого IntentPoolNative и наличие застрявшего ETH (Etherscan/Blockscout по байткоду; проверка balanceOf и redeem-событий).
2. KYC-решение юзера (LayerZero требует паспорт + proof of address).

Следующие шаги:
- Поиск on-chain: `cast code` по кандидатам из metadata.layerzero / stargate deployments; либо поиск по селектору `redeem(...)` IntentPool в эксплорерах.
- Если живой нативный intent-пул с redeem-ами найден → собрать PoC (fork → redeem → показать stranded ETH в IntentPool) и отправлять как Critical (permanent freeze), 10% от затронутых средств.
- Если нативных intent-пулов нет/не используются → понизить до Low/Informational (код-баг без живого impact) или отложить до деплоя фичи.
- Параллельно: проверить RebateCampaign (sibling из сессии 23) на аналогичный паттерн.

Источники: immunefi.com/bug-bounty/stargate (scope, last updated 24 Nov 2026); github.com/stargate-protocol/stargate-v2 (src/intent/IntentPool.sol, IntentPoolNative.sol, libs/Transfer.sol, StargatePool.sol, StargatePoolNative.sol); commits API (единственный коммит IntentPoolNative — 2024-05-29). Границы: read-only, ноль mainnet-транзакций. Отправка — только юзер.