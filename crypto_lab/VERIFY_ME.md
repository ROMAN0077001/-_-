# НАБОР РУЧНОЙ ВЕРИФИКАЦИИ — crypto_lab (2026-10-24)

> Проверено 2026-11-27: все пути и команды ниже существуют и выполняются.
> `forge test` — 2/2 PASS; `cast call` — threshold=2; `verify_all.bat` — exit 0.
> `verify_all.bat` намеренно ASCII-only (cmd OEM-кодировка ломает русские `echo`).

Это твоя личная панель проверки. Каждый пункт: что доказывает, команда, ожидаемый вывод.
Всё легально: форк/чтение, **ноль транзакций в mainnet** (полигон поднимает копию цепи локально).

Инструменты: `E:\Tools\foundry\` (forge/cast/anvil), Node 22, папка `E:\Поиск уязвимостей\crypto_lab\`.

---

## ПРОВЕРКА 1 · Эксплойт-сценарии на локальном форке (главное)

**Что это:** два теста на живой копии Monad mainnet. Test A — попытка атаки (подделка
межчейн-сообщения без подписей) и почему она не проходит. Test B — сценарий «оба трансивера
скомпрометированы»: сколько можно наминтить и как ведёт себя rate limit. Это самый близкий к
«эксплойту» артефакт, который можно запускать руками легально.

```bat
cd /d E:\Поиск уязвимостей\crypto_lab\poc
E:\Tools\foundry\forge.exe test --match-contract MonadBridgePoc -vvv
```

**Ожидаемый вывод:**

```
[PASS] test_A_directExecuteMsgIsGated()
[PASS] test_B_rateLimitSemanticsUnder2of2Compromise()
Suite result: ok. 2 passed
```

Как читать B (запусти с `-vvvv` для полной трассы):
1. `mint(attacker, 100e18)` — вторая аттестация → мгновенный минт 100 WETH (внутри лимита).
2. `1,000,000 WETH` → уходит в очередь, баланс не меняется.
3. `vm.warp(+24h)` + `completeInboundQueuedTransfer` → **весь 1M минтится целиком**.
   Вывод: rate limit = 24-часовое окно детекции/паузы, НЕ объёмный кап. By-design NTT.
   Что и написано в ассертах теста.

**Интерпретация для репорта:** эксплойта нет — гейт аттестаций держит (A), конфиг
симметричен (см. проверку 2), а семантика очереди — документированное поведение.
Если захочешь проверить НОВУЮ гипотезу — дописывай `test_C` в
`poc\test\MonadBridge.t.sol` по образцу `_makeMsg`/`_attestBoth`.

---

## ПРОВЕРКА 2 · Живая конфигурация моста Monad Native Bridge (read-only)

**Что доказывает:** порог 2-of-2 в обе стороны + симметричные лимиты + эскроу-инвариант.

```bat
cd /d E:\Поиск уязвимостей\crypto_lab
E:\Tools\foundry\cast.exe call 0x92957b3D0CaB3eA7110fEd1ccc4eF564981a59Fc "getReceiveTransceiversForChain(uint16)(address[],uint8)" 2 --rpc-url https://rpc.monad.xyz
```
Ожидание: `[0x1a0f..., 0x50be...], 2` — два трансивера, порог 2.

```bat
E:\Tools\foundry\cast.exe call 0x36878C6FCa7e0E8a88F90dc410CfBBcA5B695C95 "getInboundLimitParams((uint16,bytes32),uint16)((uint72,uint72,uint64))" "(2,0x000000000000000000000000C02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2)" 2 --rpc-url https://rpc.monad.xyz
```
Ожидание: limit = 53251584000008 (= 2080.14 WETH/24ч в packed uint72). То же значение должно
вернуться для Ethereum-стороны (`0x5567...8075`, rpc `https://ethereum-rpc.publicnode.com`) —
симметрия.

**Эскроу-инвариант (INV-1) для WETH:**

```bat
E:\Tools\foundry\cast.exe call 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2 "balanceOf(address)(uint256)" 0x556790e948b9920A8868bCAFcC87D25e82e8a075 --rpc-url https://ethereum-rpc.publicnode.com
E:\Tools\foundry\cast.exe call 0xEE8c0E9f1BFFb4Eb878d8f15f368A02a35481242 "totalSupply()(uint256)" --rpc-url https://rpc.monad.xyz
```
Ожидание: заблокировано ≥ отминчено (~8007.56 ≥ ~8007.54 на 2026-10-24).

**Важно (урок этой недели):** если `getInboundLimitParams` вернул `(0,0,0)` — сначала проверь
ключ: для иностранных токенов `tokenId = (chainId_оригинала, адрес_оригинала)`, а НЕ
локальный адрес. Нулевая запись ≠ нулевой лимит.

---

## ПРОВЕРКА 3 · Детекторы (мониторинг минтов и обеспечения)

```bat
cd /d E:\Поиск уязвимостей\crypto_lab

:: минты USDC из воздуха за последние 200 блоков Ethereum:
node mint_scan.mjs --chain ethereum --token 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 --blocks 200 --sum

:: минты WETH (бридженный актив) на Monad:
node mint_scan.mjs --chain monad --token 0xEE8c0E9f1BFFb4Eb878d8f15f368A02a35481242 --blocks 500

:: механика D1:
node collateral_gap.mjs --demo

:: XRPL read-only:
node xrpl_probe.mjs
```
Ожидание: списки транзакций минтов (это норма для USDC); для WETH-Monad в спокойном окне —
0 минтов (минт только при входящем мосте). Любой крупный минт WETH вне графика моста = тревога.

---

## ПРОВЕРКА 4 · LayerZero DVN-конфигурация (USDT0/AUSD/USDe/WBTC/weETH/wstETH)

```bat
cd /d E:\Поиск уязвимостей\crypto_lab
node uln_decode.mjs
```
Ожидание: для Ethereum-путей 3-4 required DVN; для Arbitrum-путей — DeadDVN (путь закрыт
by design). Появление `reqCnt=1` с настоящим DVN на крупном пути = кандидатор на репорт
(KelpDAO-паттерн).

---

## ОДНОЙ КОМАНДОЙ

```bat
cd /d E:\Поиск уязвимостей\crypto_lab
verify_all.bat
```

---

## ЕСЛИ НАЙДЁШЬ БАГ (порядок действий)

1. Ничего не выполнять в mainnet. Никогда.
2. Прогнать гипотезу на полигоне (`forge test`, добавить `test_C`).
3. Зафиксировать: команда → трейс → скрин вывода.
4. Подача: [Wormhole bounty](https://immunefi.com/bug-bounty/wormhole/) (до $1M, NTT в скоупе,
   только тегированные релизы, NDA) или [LayerZero bounty](https://immunefi.com/bug-bounty/layerzero/)
   (до $15M). Формат: Title → Severity → Impact → Attack Path → PoC trace → Fix.
5. Не публиковать до закрытия программы.

## ИСТОРИЧЕСКИЙ СТАТУС (2026-10-24; не обновлялся)

- Эксплутируемого бага не найдено. Чисто: ядро MultiTokenNtt, GmpManager, Wormhole-трансивер,
  конфигурация (2/2, 2080.14/24ч симметрично), governance (13/19), INV-1.
- Закрытый код: AxelarTransceiver (impl `0xbed6...`, 9262 байт) — не верифицирован на MonadScan
  и не найден в публичных репо; вход `execute(bytes32,string,string,bytes)` — канонический
  колбэк Axelar Gateway. Аудит невозможен извне; помечено как F3 (прозрачность).
- Ложная тревога F1 («лимит не задан») отменена форк-тестом — конфиг корректен.
- Следующие цели: 1) живой контест **Revert v4lend** (Cantina, $50k, ~до 03.11.2026) — самый
  быстрый путь к платящей находке сейчас; 2) мониторинг bbradar.io/contests на мостовые
  контесты; 3) Hyperlane ISM (mUSD/ezETH) и Unit (unaudited) по плану H2/H4.
