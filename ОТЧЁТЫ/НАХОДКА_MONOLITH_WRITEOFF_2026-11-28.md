---
id: MONOLITH-WRITEOFF
status: HOLD
severity: Low
updated: 2026-11-28
blocker: порог debt>100×value (≤1% долга) и крах sINV в 100× — precondition нереалистичен; публичной баунти-программы не подтверждено; цена в PoC замокана, позиция создана через deal
---

# MONOLITH — `writeOff()` без авторизации отдаёт залог произвольному адресу

Клон: `crypto_lab/contests/monolith`. Live Ethereum: Factory `0x6d96…b849`, Lender `0xf8B349dA9244253288f6853835e6582955FD49c9`, COIN `0x5377…` (USDS-клон), COLL `0x08d2…` = **sINV**.
PoC: `crypto_lab/poc/monolith_writeoff/` (forge fork, block 26 511 057, 5/5 тестов зелёные).

## Код

`src/Lender.sol:384-415`:

```solidity
function writeOff(address borrower, address to) external returns (bool writtenOff) {
    ...
    if (debt > collateralValue * 100) {
        decreaseDebt(borrower, type(uint).max);
        ...
        collateralBalances[borrower] = 0;
        collateral.safeTransfer(to, collateralBalance);   // to — выбор вызывающего
    }
}
```

Нет ни модификатора, ни проверки `msg.sender`. `getCollateralPrice()` (`Lender.sol:668-704`) выставляет `allowLiquidations=false` только при цене 0 или реверте фида; `reduceOnly` (система неплатёжеспособна) на `allowLiquidations` **не влияет**.

## PoC (что доказано)

- `test_T1_writeOff_permissionless`: посторонний EOA `0xBAD` вызывает `writeOff(borrower finder, 0xBAD)` → долг 3000 → 0, залог 10 000 sINV уходит `0xBAD`, `writtenOff=1`, при `reduceOnly=1`.
- `test_T1b_writeOff_fires_without_donation`: то же **без** донорского буфера — срабатывает (исходная версия теста ожидала блокировку `reduceOnly` и падала; ожидание исправлено на фактическое поведение 28.11).
- Долг социализируется: `totalFreeDebt/totalPaidDebt += debt` без shares — долг остальных заёмщиков растёт.

## Почему HOLD, а не отчёт

1. Цена в PoC замокана (`vm.mockCall` фида), позиция собрана через `deal` — живой сценарий не воспроизведён.
2. Порог `debt > 100 × value` ограничивает выгоду ≤1% долга и требует падения sINV в ~100×; на live такого заёмщика и такого краха нет.
3. `liquidate()` тоже требует `allowLiquidations`, но `reduceOnly` его не блокирует — для протокола это консистентно, а не отдельная дыра.
4. Публичной программы монолита не найдено (README/SECURITY не декларируют).

Класс: auth / combo-drain. Пересмотреть, если появится программа с in-scope `Lender.sol` и faucet-цена.
