---
id: ACROSS-01
status: DO-NOT-SEND
severity: Low/Info
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
blocker: вне in-scope impact, EV $0
---

# ФИНАЛЬНАЯ ПРОВЕРКА · Across Solana MulticallHandler

**Статус на 24.11.2026: FINAL DO-NOT-SEND.**  
**Severity:** Notice / Informational, не Medium и не Low.  
**Ожидаемая выплата:** $0.  
**Отправлять:** не нужно. Отправляет только пользователь; NN2 ничего не отправляет.

## Что реально подтверждено

Программа `HaQe51FWtnmaEcuYEfPA7MRCXKrtqptat4oJdJ8zV5Be` живая. `HandleV3AcrossMessage` использует пустую Anchor-структуру `Accounts`: нет signer/caller/invoking-program/target-program constraint. Любой внешний вызыватель может заставить программу исполнить CPI с подписью `handler_signer` PDA.

- PDA: `FDF3RHJbQmN4usz13Z1rcHDFMoTwNN4VebhgjCeNfntH`, bump `255`.
- ProgramData: `DvtfXWyTdMzXXLctBBPJaPDRKv2MzsK1WciFTDzN19c2`.
- Upgrade authority: `DpfNVXiFJ8qKMXYqBaNVxUyS6gvwe8LYs8td7XJchKki`.
- Deployed ELF: 374 448 байт, SHA-256 `620c2886e49df66c0609f9eb2c74407a95dffc8e734b5bb5011c9dd210e7fe2b`; побайтно совпал с локальным snapshot.
- Свежая read-only симуляция: `err:null`, Token CPI `success`, программа `success`.

Важно: PoC выполняет **SPL `Approve`**, а не `Transfer`. Он доказывает только signing primitive на собственном ATA PDA. Это не доказательство кражи пользовательских средств.

## Текущие средства и границы доказательства

На PDA найдено 5 SPL Token accounts и 0 Token-2022 accounts:

- cbBTC: **49 атомов = 0.00000049 cbBTC ≈ $0.00005**;
- USDT, ORCA и два низкоценных токена: **0**;
- на всех пяти проверенных аккаунтах `delegate=null`, delegated amount `0`, `closeAuthority=null`;
- SOL на самом PDA отсутствует.

Глобальный `getTokenAccountsByDelegate` не удалось завершить из-за RPC 429/ограничений провайдера. Поэтому корректная формулировка: **на пяти проверенных PDA-owned accounts делегатов нет**. Нельзя утверждать, что глобально ни один пользователь никогда не делегировал полномочия PDA. Сторонний протокол, выдавший PDA authority, не найден.

## Почему это не bounty-находка

- Нет доказанных victim funds, user loss, заморозки или forged protocol state.
- Нет значимых текущих средств на PDA.
- Нет подтверждённого прибыльного exploit path кроме PDA-owned dust.
- EVM-близнец документирует leftovers как claimable by anyone, но это не прямое доказательство намерения Solana-дизайна.
- OpenZeppelin SVM Spoke audit включал этот исходник, но аудировал другой commit/program ID. Отсутствие finding не равно явному подтверждению intended behavior.
- Политика Across исключает theoretical/no-impact/known-design случаи; low impact + low likelihood = Notice/$0.

## Личная read-only проверка

```bash
cd "E:/Поиск уязвимостей/crypto_lab/poc/across_multicall_handler"
node across_poc_sim.mjs

cd "E:/Поиск уязвимостей/crypto_lab"
node across_pda_monitor.mjs
```

Ожидается успешный CPI primitive и микроскопический cbBTC balance. Это подтверждает **отсутствие bounty-impact**, а не Medium combo-drain. Реальную exploit-транзакцию не отправлять.

## Итог

**Подтверждён только примитив: неаутентифицированный вызов исполняет CPI с подписью handler_signer PDA. Ущерб пользователям, victim approvals, значимые текущие средства и third-party authority не продемонстрированы. Medium не обоснован. Рекомендация: FINAL DO-NOT-SEND; ожидаемый payout $0.**

Финальный EN-memo: `crypto_lab/poc/across_multicall_handler/НАХОДКА_ОТЧЁТ.md`.
