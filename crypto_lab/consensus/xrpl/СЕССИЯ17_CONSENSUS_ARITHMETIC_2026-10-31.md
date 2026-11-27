# СЕССИЯ 17 · XRPL consensus arithmetic — глубокий C++ анализ — 2026-10-31

## Что прочитано (все файлы — core arithmetic XRPL)

| Файл | Строк | Что покрывает |
|---|---|---|
| STAmount.h | 839 | декларация типа для ВСЕХ сумм в XRPL |
| STAmount.cpp | 1789 | реализация: operators, canonicalize, multiply, divide, mulRatio |
| XRPAmount.h | 293 | нативная валюта (XRP drops, int64) |
| XRPAmount.cpp | 54 | реализация XRP arithmetic |
| IOUAmount.h | 188 | issued currencies (mantissa + exponent) |
| IOUAmount.cpp | 220 | реализация IOU arithmetic |
| MPTAmount.h | 191 | Multi-Purpose Tokens (новый стандарт) |
| MPTAmount.cpp | 70 | реализация MPT arithmetic |
| BookStep.cpp | 1805 | payment engine: offer crossing, accumulation |
| AMMLiquidity.cpp | 232 | AMM offer generation (Fibonacci) |
| AMMInvariant.cpp | 397 | AMM invariants |

**Итого: ~5,700 строк consensus C++ прочитано.**

---

## КЛЮЧЕВАЯ НАХОДКА: `fixCleanup3_5_0` — governance-dependent backdoor

### Паттерн (найден в XRPAmount.cpp, MPTAmount.cpp)

```cpp
MPTAmount&
MPTAmount::operator+=(MPTAmount const& other)
{
    if (auto const result = checkedAdd(value_, other.value()))
    {
        value_ = *result;  // SAFE PATH
        return *this;
    }
    if (isFeatureEnabled(fixCleanup3_5_0, /*resultIfNoRules*/ true))
        Throw<std::overflow_error>("MPTAmount::operator+= overflow");
    value_ += other.value();  // ⚠️ UNCHECKED WRAP — если amendment отключён
    return *this;
}
```

Тот же паттерн в XRPAmount (`operator+=`, `-=`, `*=`) и MPTAmount (`+=`, `-=`).

### Что это значит

- `fixCleanup3_5_0` — amendment, который валидаторы голосуют включить/отключить
- `resultIfNoRules = true` — если amendment ещё не голосован, default = ВКЛЮЧЁН (safe)
- **Если валидаторы проголосуют отключить** → весь XRP и MPT arithmetic revertnет к
  silently wrapping behavior — точно тому же, что был в payment engine bug (v3.4.1)
- Это **governance-dependent backdoor**: код содержит маршрут к уязвимости, который
  контролируется консенсусом валидаторов, не кодом

### Почему это не эксплуатируется сейчас

- `fixCleanup3_5_0` default = true (safe)
- XRPL Foundation не будет голосовать против собственной security fix
- Но: **это не code-level guarantee, а consensus-level decision**

---

## ВТОРАЯ НАХОДКА: `featureMPTokensV2` — MPT overflow в divRound

Код (STAmount.cpp, строки 1672-1677):

```cpp
// fixCleanup3_5_0: the legacy path below overflows on large MPT amounts.
auto const enabled = isFeatureEnabled(featureMPTokensV2, true) ||
    isFeatureEnabled(fixCleanup3_5_0, true);
if ((asset.holds<MPTIssue>() || num.holds<MPTIssue>() || den.holds<MPTIssue>()) && enabled)
{
    // Number-based path (arbitrary precision) — SAFE
}
// LEGACY PATH — "overflows on large MPT amounts" (прямой комментарий в коде!)
std::uint64_t amount = muldivRound(numVal, kTenTO17, denVal, ...);
```

**Разработчики сами признают в комментарии**, что legacy divRound path переполняется
на больших MPT amounts. Safe path включён если хотя бы ОДИН из двух amendments активен.
Если ОБА отключены → legacy path → overflow.

---

## ТРЕТЬЯ НАХОДКА: manual overflow guards в multiply — хрупкие magic constants

```cpp
// XRP × XRP:
if (minV > 3000000000ull)  // sqrt(cMaxNative)
    Throw<std::runtime_error>("Native value overflow");
if (((maxV >> 32) * minV) > 2095475792ull)  // cMaxNative / 2^32
    Throw<std::runtime_error>("Native value overflow");
return STAmount(v1.getFName(), minV * maxV);  // SAFE только из-за guards выше
```

Guard'ы корректны, но **зависят от magic constants** (3000000000, 2095475792), а не от
checkedMul. Если cMaxNative изменится, guards сломаются молча. MPT-версия та же
(3037000499, 2147483648).

---

## ЧЕТВЁРТАЯ НАХОДКА: Legacy canonicalizeRound — 0.1 rounding quirk

```cpp
// 1. If fractional >= 0.1, drops rounded UP
// 2. If fractional < 0.1 (e.g. 0.099999), drops rounded DOWN
```

Документированное неравномерное округление, "baked in" с древних времён. Атакующий
может многократно проводить cross-currency операции, извлекая 0.1 drop за раз
(rounding-drift attack). Требует огромного числа операций, но не имеет on-chain guard.

---

## IOUAmount — arbitrary precision, SAFE

IOUAmount использует `Number` (arbitrary precision) внутри. Constructor бросает
`overflow_error` если exponent > kMaxOffset (80) или < kMinOffset (-96). `mulRatio`
использует `uint128_t` для промежуточных результатов. Mantissa int64_t, но
`normalizeToRange` гарантирует вписывание в [10^15, 10^16). Этот тип наиболее безопасен.

---

## Сводная таблица: арithmetic risk по типам

| Тип | Underlying | Overflow risk | Feature flag | Battle-tested |
|---|---|---|---|---|
| XRPAmount | int64_t drops | ⚠️ wrap при fixCleanup3_5_0=off | fixCleanup3_5_0 | Высокий |
| MPTAmount | int64_t value | ⚠️ wrap при обоих flags=off | fixCleanup3_5_0 + featureMPTokensV2 | **Низкий** (новый) |
| IOUAmount | Number (arbitrary) | Только exponent overflow | Не нужен | Высокий |

---

## Паттерн для поиска в других consensus-кодах

```
1. Найти тип, хранящий value (native token, issued token, receipt)
2. Проверить: arithmetic operators — checked или unchecked?
3. Проверить: есть ли feature flag, отключающий проверку?
4. Проверить: accumulation loops — используют ли checked add?
5. Проверить: invariant checks — используют ли тот же (flawed) accumulation?
6. Проверить: manual magic-constant guards vs checked arithmetic
```

---

## Ответ на вопрос юзера «можно ли взять займ под воздух через ZEC/XRP»

**XRPL**: Баг (v3.4.1) позволял создать excess XRP, но через payment engine, не через
займ. Теперь запатчен. AMM (XLS-30) использует тот же BookStep → защищён.
**Займ под воздух на XRPL AMM: нет, после v3.4.1.**

**ZEC**: Orchard shielded pool counterfeiting bug (found by AI, June 2026) — мог создать
unlimited ZEC. Но это zk-proof verification bug, не lending protocol. Займ «под воздух»
через ZEC — нет прямого lending протокола на Zcash. Wrapped ZEC на EVM-цепях зависит от
bridge/escrow, не от Zcash core.

---

## Что читать дальше (если продолжаем consensus-направление)

1. **XRPL: Escrow + PayChannel + Trustline balance ops** — другие места, где STAmount
   аккумулируется
2. **XRPL AMM: AMMDeposit/AMMWithdraw implementations** — pool arithmetic
3. **Другие L1**: Solana (Rust), Sui (Move), Aptos (Move) — их native token arithmetic
4. **ZEC: Orchard circuit** — требует zk-cryptography expertise
