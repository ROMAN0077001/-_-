---
id: POLYMARKET
status: NEEDS-MORE
severity: none (дефект не воспроизведён)
updated: 2026-11-28
blocker: не проверено: воспроизведения нет; все торговые входы CTFExchangeV2 — onlyOperator, кандидат «partial-fill/fee rounding в matchOrders» невоспроизводим без операторского ключа; не-привилегированный кандидат (подписи/replay в Signatures.sol) не доведён до рецепта
---

# ВЕРДИКТ POLYMARKET

## TECHNICAL

Цели на Polygon (все live, `eth_getCode`, сырые значения в `crypto_lab/tmp/hunt_20261128/POLYMARKET/`):

| Контракт | Адрес | runtime bytes |
|---|---|---|
| CTFExchange v1 | `0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E` | 17 208 |
| NegRiskCtfExchange v1 | `0xC5d563A36AE78145C45a50134d48A1215220f80a` | 17 274 |
| CTFExchangeV2 | `0xE111180000d2663C0091e4f400237545B87B996B` | 21 037 |
| NegRiskCtfExchangeV2 | `0xe2222d279d744050d28e00520010520000310F59` | 21 037 |
| CollateralToken/pUSD (proxy) | `0xC011a7E12a19f7B1f670d46F03B03f3342E82DFB` | 61 (proxy) |
| CtfCollateralAdapter 1 | `0xADa100874d00e3331D00F2007a9c336a65009718` | 10 736 |
| NegRiskCtfCollateralAdapter 1 | `0xAdA200001000ef00D07553cEE7006808F895c6F1` | 13 367 |

Исходники V2 (Polymarket/ctf-exchange-v2, BUSL-1.1, sol 0.8.34; сохранены: `CTFExchangeV2.sol`, `Trading.sol`, `Fees.sol`, `Assets.sol`, `Auth.sol`, `AssetOperations.sol`, `Signatures.sol`, `Hashing.sol`). Прочитанное:

1. **Поверхность входа**: matchOrders/preapproveOrder — `onlyOperator`; пауза/fee — `onlyAdmin`. Пользовательских торговых entry point'ов нет -> класс «manipulation в matchOrders/fillOrder» доступен только оператору (привилегированный, элиджибельность сомнительна).
2. **Partial-fill учёт** (`Trading.sol`): `OrderStatus{open, filled}` — заполнение инкрементируется по maker-amount, продажа сверх объёма закрыта проверками в `_updateOrderStatus`/`_performOrderChecks`; перепаковки слота/переполнения не увидены.
3. **Fee-валидация** (`Fees.sol`): `require(feeAmount <= (cashValue * maxFeeRate)/BPS_DENOMINATOR)` — округление вниз даёт зазор < 1 wei на сделку; dust, не находка.
4. **Подписи/EIP-712** (`Hashing.sol`, `Signatures.sol`): домен `"Polymarket CTF Exchange"` / version `"2"`, Solady EIP712 включает chainid и address(this) -> cross-chain/cross-version replay структурно закрыт. `_createStructHash` — assembly-сборка (ORDER_TYPEHASH + 11 слов, 0x180 байт) с восстановлением памяти; корректно при текущих 11 value-полях Order, но хрупко при будущих правках структуры (новое слово молча не попадёт в hash). Дефекта сейчас нет.
5. **CTF-интеграция** (`AssetOperations.sol`): mint/merge через Gnosis ConditionalTokens `0x4D97DCd97eC945f40cF65F87097ACe5EA0476045`, partition `[1,2]`; mismatch id/asset не увиден.

## SCOPE

Программа **живая**: Cantina bounty «Polymarket», status `live`, с 2026-04-12, pot **$5,000,000 USDC**, submission fee $5 (raw: `cantina_polymarket.json`). Tier 1 (critical $250k–$5M, high $10k–$250k): ConditionalTokens, NegRiskAdapter `0xd91E80cF…35296`, NegRiskWrappedCollateral, pUSD, CTFExchangeV2, NegRiskCtfExchangeV2, PositionManager, Combinatorial/Binary/NegRiskModule, Perps ExchangeV1, OracleAggregator, **CTFExchange v1 и NegRiskCtfExchange v1 (until hard retirement)**. Tier 3 (Oracle & Resolution): UmaCtfAdapter V2/V3/**V4 (current production `0x65070BE9…2f2A7`)**, NegRiskUmaCtfAdapter V4, NegRiskOperator (current `0x661992ae…2E93` + legacy).
Ссылка: https://cantina.xyz/bounties/ff945ca2-2a6e-4b83-b1b6-7a0cd3b94bea

## DUPLICATE

- Polymarket в `ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md` отсутствует.
- Cantina-соревнований по Polymarket в `/api/v0/competitions` (146 записей) нет; открыт именно bounty — перед отправкой сверять их аудит-отчёты и known issues на странице программы.

## DEMONSTRATED IMPACT

Нет: дефект не воспроизведён. Подтверждённые числа — live-состояние (байткоды выше) и fee-зазор < 1 wei.

## RECOMMENDATION

Не отправлять. Перспективные не-привилегированные классы: (1) `Signatures.sol` POLY_PROXY/POLY_GNOSIS_SAFE/POLY_1271 пути (подмена maker/associated через фабрики); (2) UMA-путь Tier 3: proposePrice/dispute/settle-окна UmaCtfAdapter V4 — проверяется read-only по событиям живых рынков; (3) pUSD wrapper/mint-роли (UUPS, реализация в скоупе). Перед началом выгрузить full program instructions со страницы Cantina (rules, known issues).
