# DERI V4 SUPRA — ревью (приоритет №1 mint + мосты), начато 11.11.2026

## Таргет
- Deri Protocol V4 на Supra, язык **Move**. Клон: contests/deri-v4-supra (github deri-protocol/deriprotocol-v4-supra, upd 07.2026).
- TVL **$6.7M** (DefiLlama, Options), **audits=0** по llama. Supra баунти: security@supra.com, до $50k Critical, без KYC.
- ~4027 строк Move: gateway.move (2739, ядро), ltoken/ptoken/iou (токены), vault, i256/safe_math256, coin_wrapper.
- Supra = мульти-VM (Move + EVM). Deri на Supra — Move-порт.

## Архитектура
Кросс-чейн деривативы, request/finish паттерн:
- Юзер вызывает request_* (add_liquidity/trade/liquidate/add_margin) → эмитит событие → d_chain-движок
  (другая цепь/оффчейн) обрабатывает → подписывает finish-событие → finish_* финализирует на Supra.
- Доверие: `d_chain_event_signer` (адрес, сетится админом). Все finish-функции проверяют
  `recover(signature, event_data) == d_chain_event_signer`.

## Проверено (приоритет №1 + мосты) — ЧИСТО на первом пассе
- **Mint LP (ltoken)**: mint/burn `public(friend)` только gateway. request_add_liquidity_internal:
  LP-NFT минтится, но залог РЕАЛЬНО депозитится (`deposit(b_asset)` — FungibleAsset от юзера),
  b_amount!=0, токен должен быть зарегистрирован, ownership-check для существующего LP.
  Необеспеченного минта нет.
- **Подписи кросс-чейн событий**: secp256k1 ecdsa_recover + eth_signed_message_hash (EIP-191 префикс),
  проверка против d_chain_event_signer во всех finish (update_liquidity/remove_margin/liquidate/protocol_fee).
- **Replay-защита**: check_request_id — СТРОГИЙ монотонный nonce (lower_128_bits(request_id) ==
  d_token_state.request_id, затем +1). Повтор/пропуск невозможен. Сильно.
- **Админ-гейты**: create_vault/add_b_token/set_*/claim_fee — assert_is_admin.
- **Прошлый баг**: fix_liquidation_reward_error_20250425 — разовая админ-коррекция неверной награды
  за ликвидацию (241710333 units, конкретный юзер), уже применена. Не текущая уязвимость.

## Граница траста / остаток для глубины
- Главная граница = d_chain_event_signer (движок подписывает liquidity/PnL/цены). Компрометация ключа
  или баг движка = инфляция значений. Это траст-допущение, не код-баг контракта. Оракул (oracle_id)
  хранится, но цена читается движком оффчейн — на Supra-контракте прямого чтения фида нет.

## ДОЧИТАНО 11.11 (ликвидации + математика) — ЧИСТО
- **finish_liquidate**: replay-защита = сжигание ptoken (позиция ликвидируется ровно раз; повтор абортится
  на ptoken::owner). Подпись проверена. Награда: calculate_reward ограничен max_liquidation_reward,
  process_reward платит из реальных средств (ликвидированный залог + vault0 shortfall, bounded балансом
  vault), НЕ минт. Прошлый баг награды (апр 2025) исправлен.
- **i256**: add/sub — checked (assert overflow==0), mul — u256* u256 checked (Move abort). Reward-формула
  не может silently wrap в отрицательный. as_u256 = сырые биты БЕЗ assert знака — единственная заметка
  (hardening): если админ выставит min_liquidation_reward<0, reward<0 → as_u256 огромный → дренаж vault0
  (не минт, bounded балансом). Требует админ-мисконфига, не внешний эксплойт. LOW/hardening.
- **safe_math256**: rescale/div_rounding_up/min — стандартные, корректные.

## ВЕРДИКТ: эксплойт-грейд багов НЕ найдено.
Качественный порт зрелого протокола: collateral-backed минт, подписи + строгий nonce, checked-математика,
bounded награды, админ-гейты. Централизованный траст в d_chain-движке. Supra баунти до $50k, но
репортопригодных код-багов нет (только hardening-заметка as_u256 + траст-риски). НЕ повторять без
пост-аудит дельты или смены движка/подписанта.