# ПРОВЕРКА НАХОДКИ · Stargate V2 IntentPool — инструкция на завтра

## Что проверять (10 минут, пошагово)

### 1. Код (5 мин)
Открой в браузере оригиналы из официального репо:
- https://github.com/stargate-protocol/stargate-v2/blob/main/packages/stg-evm-v2/src/intent/IntentPool.sol
  → строка ~60: `Transfer.transferToken(token, _intentRedeem.receiver, amountLD);`
  → сравни с соседями: ВСЕ остальные трансферы в кодовой базе через `safeTransfer*`
- https://github.com/stargate-protocol/stargate-v2/blob/main/packages/stg-evm-v2/src/libs/Transfer.sol
  → `transferToken` возвращает bool (fail-soft), `safeTransferToken` делает revert
- https://github.com/stargate-protocol/stargate-v2/blob/main/packages/stg-evm-v2/src/intent/IntentPoolNative.sol
  → НЕТ оверрайда redeem → наследует сломанный путь; IntentBase constructor: `token = IStargate(stargate).token()` → address(0) для native

### 2. Логика (2 мин)
Порядок операций в redeem():
1. permit2 выводит LP у юзера → IntentPool
2. pool.redeem() СЖИГАЕТ LP, отправляет underlying → IntentPool
3. intentFee скипается
4. transferToken(...) — результат ИГНОРИРУЕТСЯ
5. emit IntentRedeemed (успех ложно)

Если (4) провалился → LP уже сожжён (2), возврата нет, токены в IntentPool.

### 3. PoC (2 мин)
```
cd E:\Поиск уязвимостей\crypto_lab\poc\zeta_stargate_intent
forge test -vv
```
Ожидается:
```
[PASS] test_finding1_erc20BlacklistedReceiver_LPburned_fundsStranded
[PASS] test_finding2_nativeRedeem_alwaysStrandsETH
```
Intent-контракты в PoC — verbatim-копии из официального репо (сверь хеши файлов),
замоканы только Permit2 (без валидации сигнатуры) и пул.

### 4. Аудит-охват (1 мин)
https://github.com/stargate-protocol/stargate-v2/tree/main/audits — Zellic FINAL
(2024-05-22): intent/ контракты НЕ упомянуты ни разу (0 mentions в тексте) — вне охвата.

### 5. Живые деплои — ❌ ОШИБКА ПРОШЛОЙ СЕССИИ, ИСПРАВЛЕНО 11.11 (проверено RPC)
Адреса ниже — НЕ IntentPool, а токены/пулы. Деплоев IntentPool НЕ найдено (находка pre-deploy):
- ~~Taiko: https://taikoscan.io/address/0x19e26b0638bf63aa9fa4d14c6baf8d52ebe86c5c~~ → это токен «Bridged USDC (Stargate)» (USDC.e)
- ~~Taiko USDT: https://taikoscan.io/address/0x9c2dc7377717603eB92b2655c5f2E7997a4945BD~~ → это токен «Tether USD»
- ~~Sei: https://seiscan.io/address/0x5c386D85b1B82FD9Db681b9176C8a4248bb6345B~~ → это WETH OFT (нет lpToken/stargate/permit2)
Причина ошибки: верифицированные source-бандлы на эксплорерах включают всё дерево intent/ —
адрес токена был принят за деплой IntentPool. Подробности: блок ВЕРИФИКАЦИЯ ниже.

## Канал репорта
- Immunefi Stargate: https://immunefi.com/bug-bounty/stargate/ (до $3.5M) — ТРЕБУЕТ KYC
- Вариант без KYC: публикнуть отчёт публично (GitHub gist + X) → репутация
- Отчёт готов: crypto_lab/poc/zeta_stargate_intent/НАХОДКА_ОТЧЁТ.md (EN-структура: root cause/impact/PoC/fix)

## Оценка выплаты (Immunefi шкала)
- Finding 1 (ERC20, live, условный фейл): Medium — «temporary freezing/loss requiring external condition»
- Finding 2 (Native, 100% breakage): High, если IntentPoolNative в проде — LP уничтожается
  без выдачи underlying. Спорный момент: средстваrecoverable оператором → триажер может
  снизить до Medium. Готовить контраргумент: событие ложно заявляет успех + юзер теряет
  LP немедленно.

---

## ВЕРИФИКАЦИЯ 11.11.2026 (аудит прошлой сессии, независимо)

**Подтверждено:**
- PoC: `forge build --force` + `forge test` = 2 PASS (чистая пересборка, не кэш). Сборка адекватная.
- Verbatim: IntentPool.sol / IntentPoolNative.sol / IntentBase.sol / Transfer.sol —
  побайтово идентичны официальному репо (diff пустой против клона stargate-v2).
- Логика бага подтверждена чтением: transferToken fail-soft (Transfer.sol:46-48),
  результат игнорируется (IntentPool.sol:60), safeTransferToken существует но не используется.
- Native: StargatePoolNative конструктор передаёт address(0) как token (StargatePoolNative.sol:23)
  → transferToken(address(0),...) = low-level call на пустой адрес = «успех» без перевода. 100% breakage.
- Сиблинг RebateCampaign.claimReward: delete scores ДО transfer + игнор результата (строки 58-59) — подтверждён.
  Также addReward игнорирует transferFrom (строка 49).

**ОПРОВЕРГНУТО / ИСПРАВЛЕНО:**
1. ❌ «Живые деплои» — ВСЕ ТРИ адреса НЕ IntentPool (проверено read-only RPC 11.11):
   - Taiko 0x19e26b... = токен «Bridged USDC (Stargate)» (USDC.e), name()/symbol() подтверждены.
   - Taiko 0x9c2dc7... = токен «Tether USD».
   - Sei 0x5c386D... = WETH OFT (token()=WETH, oftVersion() есть; lpToken()/stargate()/permit2() отсутствуют).
   Верифицированные исходники на эксплорерах включают всё дерево intent/ — прошлая сессия
   спутала адрес токена с деплоем IntentPool. Реальных деплоев IntentPool не найдено
   (в репо нет deployment-артефактов Intent*). НАХОДКА = PRE-DEPLOY.
2. ⚠️ Severity HIGH завышена: redeem = onlyOwner (не permissionless), застрявшие средства
   ИЗВЛЕКАЕМЫ владельцем через withdrawFee (IntentBase.sol:51, Transfer.transfer с native).
   Реалистичная оценка: Medium (temporary freezing + ложное событие успеха, ручное восстановление).
   Это признавала и сама прошлая сессия в «ЧЕСТНЫЙ ИТОГ МАРАФОНА 22-26» (СЕССИЯ24), но в
   АКТИВНОЕ_СОСТОЯНИЕ осталось «HIGH».
3. ❌ Отчёт НАХОДКА_ОТЧЁТ.md ОТСУТСТВОВАЛ (все ссылки битые). Восстановлен 11.11 с
   исправленными фактами: crypto_lab/poc/zeta_stargate_intent/НАХОДКА_ОТЧЁТ.md.
