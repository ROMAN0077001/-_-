---
id: ZETACHAIN-GW
status: CLOSED
severity: —
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
blocker: негативный результат (verified-clean), повторный аудит не нужен
---

# ВЕРДИКТ: ZetaChain GatewayEVM — verified-clean (P1-резерв #4)

**Объект:** `crypto_lab/contests/zeta-protocol/contracts/evm/GatewayEVM.sol` (637 строк) + хелперы.
**Дата:** 2026-11-27, read-only код-ревью. Источник гипотезы: `crypto_lab/tmp/p1_triage_20261127.md` #4
(«аккаунтинг в onRevert/call при частичном фейле, remaining funds»; Immunefi до $1M).

## Что проверено

| Поверхность | Гейт | Вывод |
|---|---|---|
| `execute` (L160-186) — произвольные target+calldata+value | `TSS_ROLE` + nonReentrant + whenNotPaused | закрыто ролью; spoof-гейт `_revertIfOnCallOrOnRevert` (L555-570) режет первый селектор onCall/onRevert |
| `executeWithERC20` (L196-233), `revertWithERC20` (L242-261) | `ASSET_HANDLER_ROLE` = custody/connector, оба одноразовые `setCustody`/`setConnector` (L445-461) | approval-reset и полный свип остатка токена в custody (L227-230); при реверте onRevert tx откатывается целиком — частичных потерь нет |
| `executeRevert` (L135-152) | `TSS_ROLE` | value уходит целиком, onRevert реверт = полный откат |
| deposit/depositAndCall/call (L268-441) — юзер-поверхность | whenNotPaused | fee-аккаунтинг когерентен: transient action-index (L629-636), первое действие бесплатно, точные валидации `msg.value == amount+fee` (L618-623) и `msg.value ≤ fee` для ERC20 (L607-612), legacy-пути только для первого действия (L272-275) |
| `_transferFromToAssetHandler` (L493-506) | whitelist custody | zetaToken — точное сравнение с immutable, подделка невозможна |

## Остаточные наблюдения (не находки)

1. `_revertIfOnCallOrOnRevert` проверяет только первые 4 байта calldata — спуф onCall через
   multicall/proxy-прокладку технически возможен, но интеграторы обязаны сами проверять
   `msg.sender == gateway` в onCall (документированное требование Zeta); это ответственность
   таргета, не дефект гейтвея.
2. `executeWithERC20` свипает только исполняемый токен; чужие токены, занесённые в гейтвей
   во время произвольного вызова, остаются (пыль, без loss-path).
3. `_resetApproval` трактует реверт zero-approval как успех (L471-475) — осознанная совместимость
   с нестандартными токенами.

## Вердикт

**CLOSED / verified-clean.** Юзер-эксплойтов не найдено; все произвольные вызовы за TSS/ASSET_HANDLER.
Углублять только при: смене TSS-модели, появлении второго asset-handler без одноразовой инициализации,
или ревизии fee-модели. Повторный аудит этого файла — не нужен.
