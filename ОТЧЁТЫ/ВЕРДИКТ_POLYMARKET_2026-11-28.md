---
id: POLYMARKET
status: FP
severity: none
updated: 2026-11-28
blocker: closed (раунд 2, Polygon 98 098 762/859): паритет NO дороже выплаты ровно на тик (−0.01 для N=3, −0.004 для N=5 USDC при feeBips=0), chain N == gamma N; конверсия точна по построению (NegRiskAdapter.sol:250-331), двойная выплата и внешний минт заблокированы (MarketDataManager.sol:99-106, WrappedCollateral owner=adapter, live баланс адаптера 0)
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

## РАУНД 2 (2026-11-28, Polygon block 98 098 762 / 98 098 859)

Класс: negRisk `convertPositions` (parity N−1 NO ↔ N−2 USDC + YES) + арб negRisk-наборов против отдельных рынков; попутно — кто финализирует UMA-результат.

1) Живые рынки (NegRiskAdapter `0xd91E80cF2E7be2e162c6513ceD06f1dD0dA35296`, gamma API + CLOB top-of-book):
   - `epl-mun-bre-2026-11-28`, marketId `0x73180f8e2769712761bd22d1756cc30292a9ecc0036ed546ceec43a110a13000`: chain questionCount=3 == gamma N=3, feeBips=0, oracle=0x661992aebf6BecF7BA5abB66f6b0Bf62Aa7a2E93.
     Покупка всех 3 NO по ask: 0.59+0.75+0.67 = **2.01** против гарантированной выплаты N−1 = **2.00** → −0.01 (−0.5%), ровно 1 тик.
     Конверсия (2 NO → 1 USDC + YES_j): cost 1.26–1.42, value 1.25–1.41, edge = NO_bid_j − NO_ask_j = **−0.01** для всех j. Глубина ask $223k–$235k на исход.
   - `fed-decision-in-december-20260729232808632`, marketId `0xa74f5328517db0e030a5e62edc800e37bd36ca6e455571b14e8bb2b0dd38d700`: chain N=5 == gamma 5, feeBips=0.
     Все 5 NO по ask: 0.999+0.999+0.963+0.06+0.983 = **4.004** против N−1 = **4.00** → **−0.004**. Глубина ask $0.71M–$8.69M.
   (полные таблицы: `round2/gamma_markets.json`, `round2/parity_onchain.json`)

2) Почему арб невозможен по конструкции (`round2/src/NegRiskAdapter.sol`):
   - `convertPositions` `:244-359`: индекс-сет ограничен `:250-251` (`_indexSet>>questionCount>0` → `InvalidIndexSet`), `_amount==0` ранний выход `:254`.
   - Точное равенство: NO-токены уходят на сжигание `:318-327`, коллатераль `(k−1)*amountOut` `:341`, YES `amountOut` `:353`; `feeAmount = _amount*feeBips/10000` `:330-331` (floor → округление всегда в пользу протокола). Тождество N−1 NO = (N−2) + YES_j выполняется и до, и после резолюции (оба случая: победитель в NO-наборе и в YES-наборе дают ровно parity), поэтому «конверт после резолюции» ничего не добавляет.
   - `wcol.owner()` = NegRiskAdapter (live) → `mint`/`release` только адаптер (`WrappedCollateral.sol`), внешний минт невозможен.
   - `redeemPositions:218-222` снимает `wcol.balanceOf(adapter)` целиком, но лив-баланс адаптера = **0** (`round2/operator_probe.json`) → красть из пула нечего; в пределах tx остатка не бывает.

3) Резолюция/окно (Tier 3): `NegRiskOperator 0x661992ae...`, live `oracle()=0x69c47De9D4D3Dad79590d61b9e05918E03775f24` (UMA-adapter), `DELAY_PERIOD = 0`.
   - `NegRiskOperator.sol:142-170` `reportPayouts` только `onlyOracle`, один отчёт на вопрос (`QuestionAlreadyReported`), payout строго [1,0]/[0,1].
   - `:180-192` `resolveQuestion` пермишенлесс, но только после DELAY_PERIOD (=0) и не для flagged; `flagQuestion`/`emergencyResolveQuestion` — только admin.
   - `MarketDataManager.sol:99-106`: второй YES невозможен (`MarketAlreadyDetermined`) → двойной выплаты нет.
   Окно спора целиком в UMA-adapter, не в адаптере Polymarket.

4) Побочное наблюдение (не находка): wcol.totalSupply = 26 600 730 912 454 290 (6dp), из них в CTF `0x4D97…6045` — 26 600 717 436 600 685, у адаптера 0, у юзеров $13 475.85; USDC в wcol-контракте $131 303 674.11. Разрыв объясняется «мёртвым» escrow сожжённых NO (`NO_TOKEN_BURN_ADDRESS`, `:54`), который никогда не redeem'ится; не unbacked-долг (юзерских требований всего $13.5k).

Вывод: FP. Лучшая исполняемая «арб»-сделка убыточна на ровно один bid/ask-тик (−0.5% для N=3, −0.1% для N=5) при feeBips=0; конверсия точна по построению, двойная выплата и внешний минт заблокированы.

### Ограничения раунда
Исходники Polymarket — из `Polymarket/neg-risk-ctf-adapter@main`; соответствие деплою подтверждено совпадением immutable-адресов (`wcol/col/vault/ctf` = 0x3A3B…/0x2791…/0x7f67…/0x4D97…) и наличием `getFeeBips/getQuestionCount`, но не побайтовым сравнением (Polygon-эксплорер за Cloudflare).

Артефакты: `crypto_lab/tmp/hunt_20261128/POLYMARKET/round2/`.
