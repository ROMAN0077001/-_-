# СЕССИЯ 20 · Initia MoveVM stale script cache (класс XRPL/ZEC) — 2026-11-04

## Что случилось (реальный случай)

Initia (Cosmos L1 на MoveVM) взломана 23 окт 2026, $2.73M выведено, $4.55M фальшивых
балансов осталось на цепи на момент остановки. Класс: **cached verification verdict
переживает изменение проверяемого объекта**. rekt.news: "the VM approved a script once,
then kept honoring that approval after the code underneath it had been swapped out".
Параллель, которую проводит rekt: Liquid Network cached range-proofs — тот же класс.

## Код-трассировка (проверено сегодня в репо)

### Флроу атаки (по 0xCanzi + мой код-анализ)

1. Публикуется модуль Router v1; скрипт S вызывает `Router::swap` → `deposit`
2. Верификация скрипта S проходит против Router v1 → вердикт кэшируется
3. Модуль републицируется по ТОМУ ЖЕ адресу (Router v2: `swap` возвращает
   атакерский объект `Quote` с подконтрольной суммой)
4. Скрипт S запускается снова → **cache hit по хешу байткода скрипта → верификация
   зависимостей пропускается** → type confusion → deposit принимает Quote как
   FungibleAsset → фальшивый баланс

### Дыра #1 — dependency-blind cache hit

`initia-labs/movevm` → `crates/storage/src/code_storage.rs`, `verify_and_cache_script`:

```rust
let hash = sha3_256(serialized_script);   // ключ = хеш ТОЛЬКО байткода скрипта
match self.script_cache.get_script(&hash) {
    Some(code_wrapper) => {
        if code_wrapper.code.is_verified() {
            return Ok(code_wrapper.code.verified().clone());  // ← зависимости НЕ перечитаны
        }
```

Модуль-кэш валидирует checksum при каждом хите (module_cache.rs:161
`if code.extension().hash() != checksum → "Checksum mismatch"`), скрипт-кэш — нет.
Тот же early-return есть и в vendored форке
`initia-labs/move@184cbee` → `move-vm/runtime/src/storage/code_storage.rs:93-124`.

### Дыра #2 — кэш вне транзакции

`initia_vm.rs:90,116`: `InitiaScriptCache` — Arc в долгоживущем VM-структуре,
process-global, мутируется во время исполнения и **не откатывается при abort транзакции**
(в отличие от чейн-стейта). Вердикт, полученный в откатившейся транзакции, живёт.

### Сравнение с другими Move-цепями

| Цепь | Версия | Защита | Статус |
|---|---|---|---|
| Initia | свой форк + InitiaCodeStorage | НЕТ (обе дыры) | взломана, чейн остановлен, фикс под аудитом |
| Movement | movementlabsxyz/aptos-core @ 1d1cdbbd (2025-03-11, V1-архитектура) | `mark_as_invalid` при апгрейде (runtime.rs:205) и при фейле публикации (aptos_vm.rs:1098,1622) | механизм есть; НО вызов `flush_if_invalidated` в адаптере не найден — гипотеза, нужен полный клон для проверки |
| Aptos main | текущий | новый loader + StagingModuleStorage + runtime_type_checks.rs | 4 года без эксплойта |
| Sui | свой MoveVM (не aptos-move) | другая кодовая база | вне скоупа этой трассировки |

В pinned-рев Movement `load_script` (loader/mod.rs:296-312) делает cache-hit
БЕЗ вызова flush_if_invalidated — инвалидация активируется только если адаптер
вызывает `flush_loader_cache_if_invalidated` между транзакциями. В файлах адаптера
movement-network/movement main (execution.rs, transaction_pipe.rs, task.rs,
executor/mod.rs) вызовов не найдено. **Это гипотеза живого сиблинга, не подтверждение**:
возможен fresh-VM-per-block или вызов в непроверенных файлах.

## Уроки в таксономию (M-CACHE)

Cached verdict без привязки к версии проверяемого объекта + кэш вне транзакционной
границы = универсальный класс. Чеклист для любого VM/verifier:
1. Ключ кэша покрывает ВСЁ, от чего зависит вердикт? (скрипт + checksums зависимостей)
2. Кэш-мутации откатываются при abort транзакции?
3. Инвалидация при изменении объекта автоматически или зависит от вызывающего кода?
4. Есть ли runtime-проверки типов на границах вызовов (страховка при протечке вердикта)?

## Проверено и закрыто в этой сессии

| Цель | Вердикт |
|---|---|
| FAssets (Flare FXRP, $198M) | чисто; Challenges-footgun снят спекой (Minting.md:156 требует source = отдельный адрес) |
| zkLink Nova Arbitrator | взлом 28 окт разобран (стейл TSTORE-латч); патч задеплоен 04.11 00:03 UTC, атака невозможна |
| Unit ($983M BTC-мост) | закрытый код, нет аудитов — OUT |
| Cooler Loans v2 ($218M) | закрытый код — OUT |
| Monad свежие деплои | 0 неаудированных растущих протоколов |

## Обновления скиллов

- crypto-exploit-hunting: +5 паттернов октября 2026 (M1-TSTORE, M6-share,
  M-oracle-BBO, M1-flow, M1-verifier)
- Следующий шаг: полный клон movementlabsxyz/aptos-core + тест скрипт-кэша
  на инвалидацию (гипотеза сиблинга Initia)
