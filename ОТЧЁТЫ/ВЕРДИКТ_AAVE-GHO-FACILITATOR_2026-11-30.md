---
id: AAVE-GHO-FACILITATOR
status: FP
severity: none
date: 2026-11-30
evidence: crypto_lab/tmp/hunt_20261130/AAVE-GHO-FACILITATOR/
---

# ВЕРДИКТ AAVE-GHO-FACILITATOR — несанкционированный mint GHO через фасилитаторы (L2)

Гипотеза: внешний вызов может инициировать mint/burn GHO на L2 (Arbitrum/Base) через фасилитаторный механизм, либо bucket capacity/level расходятся с реальным supply (unbacked GHO).

**Вердикт: не подтверждена. Уязвимости нет. Не отправлять (FP).**

## Проверено on-chain (2026-11-30, блок Ethereum 26527476)

1. **Модель авторизации GHO** (`GhoToken`, verified-источник, Ethereum-деплой не-proxy):
   - `mint`/`burn` — `onlyRole` фасилитатора: адрес должен быть в `_facilitators` (`addFacilitator`, gated `FACILITATOR_MANAGER_ROLE`), mint ограничен `bucketCapacity` (`FACILITATOR_BUCKET_CAPACITY_EXCEEDED`).
   - `FACILITATOR_MANAGER_ROLE`/`BUCKET_MANAGER_ROLE`/`DEFAULT_ADMIN_ROLE` — admin роли = `DEFAULT_ADMIN_ROLE` (0x00). Держатель на всех трёх сетях — только Aave Governance executor (Ethereum `0x5300A1a1…`, Arbitrum `0xFF113724…`, Base `0x9390B173…`). Пул CCIP ролей не имеет (`hasRole(pool)=false` на все три).
2. **Фасилитаторы и bucket vs supply (сверка точная):**
   - Ethereum: supply 699 000 000 = сумма bucket-level 8 фасилитаторов (135M+0+50M+310M+45M+59M+50M+50M = 699M). Капы: 250M/2M/50M/310M/175M/80M/50M/50M.
   - Arbitrum (`0x7dfF72693f6A4149b17e7C6314655f6A9F7c8B33`): supply = 31 460 589.792 == bucket-level единственного фасилитатора — CCIP-пула `0xB94Ab28c…` (cap 200M). Других фасилитаторов нет → GHO на Arbitrum минтится только мостом.
   - Base (`0x6Bb7a212…`): supply = 741 902.386 == level единственного фасилитатора (пул `0x98217A06…`, cap 200M).
   - Каждая L2-единица GHO обеспечена локом на Ethereum (пул-баланс 66 112 603.367 = `getCurrentBridgedAmount`), см. ВЕРДИКТ_AAVE-GHO-CCIP.
3. **`addFacilitator` / `setFacilitatorBucketCapacity`** — onlyRole(FACILITATOR_MANAGER_ROLE / BUCKET_MANAGER_ROLE); держатели — только governance-executor. Роль-админ — DEFAULT_ADMIN, тоже executor. Внешний вызов инициировать mint не может — подтверждено негативным eth_call:
   ```
   eth_call {from: 0x…01, to: GHO_ARB} mint(0xdEaD, 1e18)
   → revert: FACILITATOR_BUCKET_CAPACITY_EXCEEDED   (и на Ethereum, и на Arbitrum)
   ```
4. **Расширение капы стюардами** (`GhoBucketSteward`/`GhoCcipSteward`): rate-limit-админ пулов — стюарды, `onlyRiskCouncil` (`0x8513e6F37…`) + debounce 1 день; даже они не могут минтить напрямую. Unbacked-минт на L2 требует: (a) роль у не-governance адреса — нет, или (b) mint через offRamp Chainlink — доверенная инфраструктура.

## Остаточные замечания (не уязвимости)

- Капы фасилитаторов на Ethereum (917M суммарно) заведомо больше supply — это дизайн Aave (Treasury/protocol facilitators), управляется governance.
- Proxy-статус GHO на Arbitrum/Base и proxy-админы L2-пулов не подтверждены (Blockscout API arbitrum/base отдаёт 403) — «не проверено: причина». Активный пул подтверждён через TokenAdminRegistry.

## Рецепты

```bash
node crypto_lab/tmp/hunt_20261130/AAVE-GHO-CCIP/verify.mjs           # фасилитаторы/bucket/supply — verify.json
node crypto_lab/tmp/hunt_20261130/AAVE-GHO-CCIP/verify_roles.mjs     # hasRole-матрица — verify_roles.json
# негативный mint: см. eth_call выше; ABI-энкод через ethers (mint(address,uint256))
```

Скрипты/дампы: `crypto_lab/tmp/hunt_20261130/AAVE-GHO-CCIP/` (совместная база с CCIP-целью), дубликат ключевых выжимок — этот файл.
