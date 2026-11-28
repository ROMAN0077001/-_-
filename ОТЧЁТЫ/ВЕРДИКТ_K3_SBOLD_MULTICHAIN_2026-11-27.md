---
id: K3-SBOLD-MC
status: NEEDS-MORE
updated: 2026-11-27
type: verdict
protocol: "K3 Capital — sBOLD (ERC-4626 над Liquity V2 Stability Pools)"
class: "multichain deployment survey — негативный результат"
session: "субагент NN3, 2026-11-27 (замеры 21:10–21:40 UTC / 00:10–00:40 RTZ)"
---

# ВЕРДИКТ — K3 sBOLD: живые мультичейн-деплои после эксплойта 2026-11-18

## 1. Вопрос и ответ одной строкой

Вопрос (из `СТАТУС/АКТИВНОЕ_СОСТОЯНИЕ.md`, раздел −0.5): остались ли живые (не paused) деплои sBOLD
на других цепях, держат ли они средства и патчены ли они.

**Ответ: живых непатченных деплоев sBOLD с деньгами на других цепях НЕТ (0 из 8 проверенных
не-Ethereum цепей).** sBOLD как контракт существует только на Ethereum: CoinGecko platforms =
{ethereum}, Liquity V2 (база sBOLD) в llama — Ethereum-only, `eth_getCode` на 8 цепях по адресу
ETH vault — кода нет. Единственный «sBOLD»-артефакт вне ETH — ERC-20 токен на Unichain
(0x56A3…2A04), который **не является vault'ом** (нет paused()/asset(), другой байткод, holders=1 —
весь supply лежит в Uniswap V2 паре, депозиторов нет). Условие «не эксплуатировать живой деплой»
не сработало — эксплуатировать нечего. ETH vault по-прежнему paused=true и фактически пуст
(бэкфолд 4.58 BOLD, см. §4).

## 2. Деплой-карта (источники)

### 2.1 SPA app.k3.capital — не дочитана
- HTML получен (200), ссылается на `/assets/index-vxWPJcAP.js` (главный бандл) и icons-чанк.
- Главный бандл **не скачан**: node fetch 45/90/100s — «terminated»/timeout (×4), Range-чанкование —
  probe timeout ×3, WebFetch — лимит 60s. Передача через локальный прокси рвётся на больших файлах.
  Конфигурация приложения (если в бандле есть пер-цепные адреса) не прочитана → см. §7 п.1.
- Лендинг k3.capital (Webflow, 79KB) прочитан: два адреса с главной —
  `0xf5503d3d4bd254c2c17690eed523bcb2935db6de` = ссылка на **Gearbox-пул** (app.gearbox.fi, ETH),
  `0xce45EF0414dE3516cAF1BCf937bF7F2Cf67873De` = ссылка на **Euler vault** (app.euler.finance, ETH).
  Это маркетинговые ссылки на ETH-продукты K3, не sBOLD. Контрольный on-chain (§3): код по обоим
  адресам есть только на Ethereum — метод same-address sweep чувствителен.
- Gitbook `k3capital.gitbook.io/sbold` из лендинга — 404 (сервис переехал на docs.k3.capital).

### 2.2 docs.k3.capital/vault-infra — НОВЫЙ продукт K3, не sBOLD
HonKit-доки «K3 epoch-staged **ERC-7540** vault infrastructure and the K3 cbBTC Vault».
`reference/addresses.html` (генерируется из реестра репо): Ethereum (chainId 1), **K3 cbBTC Vault**
(k3cbBTC, active, deployed 2026-08-04): proxy `0x009c02a73706a68e0aE0209235408206E4F53709`,
beacon `0x7b80bdb8F0777F52A6054A0E48AFc15200b780B8`, impl `0xC768529098e20e089Efd28A32c6Afa1D569b831a`,
staging `0x21636C226e113d7Dd59dA2987eaA7dAbBE4159c7`, asset cbBTC `0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf`.
`reference/deployment-registry.html`: источник — `github.com/K3-Capital/k3-vault-contracts/deployments/`,
3 деплоя:
- ETH `0x009c02a7…3709` — cbBTC Vault, `active` (deployed 2026-08-04, ДО эксплойта);
- ETH `0x333333c5DEF8368C3fCc9c378cedc0f709Fa5ECB` — «USDe Enhanced Yield», `deployed-pending-activation`;
- **Arc Mainnet (chainId 5042, explorer.arc.io)** `0x56fb80282BB565dE67c196924dda0138e30323BE` —
  «K3 cirBTC Vault», `deployed-pending-activation`.
Ни один не является sBOLD. On-chain контроль cbBTC proxy (ETH): paused=false, totalSupply 1,398,894,251
(8 dec = 13.99 cbBTC), asset cbBTC — отдельный продукт, к инциденту отношения не имеет.

### 2.3 GitHub
- `K3Capital/sBOLD` — существует, pushed 2025-06-09 (заморожено до эксплойта — сходится с NN1).
  `K3-Capital/sBOLD` — 404. **Патч sBOLD не опубликован.**
- Новый орг `K3-Capital` — 12 репо: `k3-vault-contracts` (ERC-7540 инфра, push 2026-10-15),
  `sBOLT-docs` (доки sBOLD: swap-flow, price-oracle, audit-reports — пер-цепных адресов нет),
  `k3-vaults-ui`, пр. Патч-ветки sBOLD нет.

### 2.4 CoinGecko
`sbold-by-k3-capital` («sBOLD by K3 Capital», SBOLD): platforms = `{"ethereum":
"0x50bd66d59911f5e086ec87ae43c811e0d059dd11"}`. Других цепей в реестре нет.

### 2.5 DefiLlama
- `protocol/k3-capital`: 9 цепей (Avalanche, Ethereum, Optimism, Monad, Hyperliquid L1, Unichain,
  Binance, Plasma, Arbitrum), суммарно ≈$165.8M на 27.11: Monad $144.0M, Ethereum $17.1M,
  Optimism $10.3M, Arbitrum $0.82M, Plasma $0.88M, Binance $0.25M, Hyperliquid $0.15M,
  Unichain $0.013M, Avalanche $0. Это TVL **всего K3 Capital** (Euler-isolated vaults и пр. —
  например «K3 Isolated shMON-WMON-AUSD» 0x6E06…351A на Monad), **НЕ sBOLD**. Контекст NN1
  «$173.5M TVL на 9 цепях» — это протокол целиком; sBOLD сидит только на Ethereum.
- `protocol/liquity-v2`: chains = **Ethereum** only ($59.25M). Архитектурное ограничение:
  sBOLD — обёртка над Stability Pools Liquity V2; в цепи без BOLD/SP sBOLD-vault существовать не может.

### 2.6 Blockscout v2 search (token-реестры)
- eth.blockscout.com: sBOLD-токены только Ethereum: «sBOLD by K3 Capital» (наш vault) +
  Pendle-обёртки (PT/YT/SY sBold 4FEB2027 и др.) — экосистема ETH-only.
- optimism.blockscout.com: 0 sBOLD.
- **unichain.blockscout.com: 1 токен «sBOLD by K3 Capital»** → §5.
- bsc / arbitrum / avalanche / monad / plasma / hyperevm `.blockscout.com` — недоступны
  (404 «default backend», CF 403) — см. §7 п.3.

## 3. On-chain состояния (9 цепей, read-only)

Метод: для каждой цепи `eth_chainId` → `eth_getCode` по адресу ETH vault
`0x50Bd66D59911F5e086Ec87aE43C811e0D059DD11` → при наличии кода полный профиль
(`name, symbol, decimals, paused, totalSupply, owner, asset, oracle, registry, totalAssets`).
Все вызовы через `crypto_lab/rpc.mjs` (whitelist read-only, 1 req/s/хост, retry+backoff).
RPC: publicnode (ETH/BSC/Arb/OP/AVAX/Unichain), `rpc.monad.xyz`, `rpc.hyperliquid.xyz/evm`,
`rpc.plasma.to` (Plasma, найден подбором; в конфиге приложения не был доступен).
Замер: 2026-11-27, 21:10–21:20 UTC.

| Цепь | chainId | RPC | head (замер) | getCode @0x50Bd…DD11 | Вердикт |
|---|---|---|---|---|---|
| Ethereum | 1 | publicnode | 26,509,431 | код, 18,351 байт | vault, paused=true (§4) |
| BSC | 56 | publicnode | 136,116,165 | нет кода | деплой отсутствует |
| Arbitrum | 42161 | publicnode | 528,123,626 | нет кода | деплой отсутствует |
| Optimism | 10 | publicnode | 160,109,325 | нет кода | деплой отсутствует |
| Avalanche C | 43114 | publicnode | 101,579,320 | нет кода | деплой отсутствует |
| Unichain | 130 | publicnode | 65,069,080 | нет кода | vault отсутствует; посторонний ERC-20 (§5) |
| Plasma | 9745 | rpc.plasma.to | 38,841,808 | нет кода | деплой отсутствует |
| Monad | 143 | rpc.monad.xyz | 125,976,801 | нет кода | деплой отсутствует |
| HyperEVM | 999 | rpc.hyperliquid.xyz/evm | 52,419,779 | нет кода | деплой отсутствует |

chainId всех RPC сверены с ожиданиями (включая Plasma 9745 и Monad 143).

## 4. Ethereum vault: верификация + форензика supply (коррекция NN1-контекста)

Vault `0x50Bd66D59911F5e086Ec87aE43C811e0D059DD11` (head 26,509,431):
- `paused()` = **true** (повторно подтверждено; сходится с NN1-контекстом);
- `owner()` = `0x2df68ea583b8394a8cc71eebcd4fa7c6746027d5` (сходится с NN1);
- `symbol()` = "sBOLD", decimals = 18; `asset()` = `0x6440f144b7e50d6a8439336510312d2f54beb01d`
  = **BOLD** («BOLD Stablecoin», Liquity V2);
- `totalSupply()` = `43719935839791186313206357993620281274` wei =
  **43,719,935,839,791,186.31 sBOLD**;
- `totalAssets()` = `4579541730260038323` = **4.5795 BOLD** (~$4.58);
- `balanceOf(vault)` у BOLD = `1000000000000000007` = 1.000000000000000007 BOLD;
- `oracle()` / `registry()` — execution reverted (таких геттеров нет);
- код: 18,351 байт, keccak256 `0x0ea19fe2f945c7b62c640b71a8e10ace2623226dad29e82f11d85c428c8defd8`.

Форензика `totalSupply` по архивным eth_call (`eth.blockscout.com/api/eth-rpc`):

| Блок | totalSupply sBOLD | Фаза |
|---|---|---|
| 26,350,000 | 3,433,752.74 | pre |
| 26,400,000 | ~3,315,834 | pre |
| 26,438,000 | 3,128,294.12 | pre (последний замер до атаки) |
| 26,442,000 | 43,977,919,508,586,610.85 | **post — скачок ~1.4×10¹⁰** |
| 26,446,000 … head | 43,719,935,839,791,186.31 | post, стабильно (paused) |

⇒ **Атака локализована блоками (26,438,000 .. 26,442,000], 2026-11-18** (окно ≈80 мин; согласуется
с паузой 13:05 UTC по пост-мортему K3). Эксплойт инфлировал supply ~в 14 млрд раз (дешёвый минт
шейров через unchecked swap-курс); деньги выведены в то же окно: бэкфолд сегодня — 4.58 BOLD
totalAssets + 1.00 BOLD на адресе vault. Пре-атакный TVL vault ≈ $3.1–3.4M — сходится с
заявленным убытком $3.42M (весь vault вычищен; «59% ботам/билдерам» — NN1/Bitquery, не переведено, §7).

**Коррекции NN1-контекста** (задача прямо разрешала: «проверено NN1, не переверишь за бесплатно» —
переведено и поправлено):
1. «totalSupply 4.37M sBOLD» — **юнит-баг**: сырой пост-атакный totalSupply 4.3720×10³⁷ wei,
   поделённый на 10³¹ вместо 10¹⁸, даёт ровно «4.37M». Реально пост-атакный supply =
   43,719,935,839,791,186.31 sBOLD (junk-шейры после минта атакера); пре-атакный ≈ 3.1–3.4M sBOLD.
2. «4.37M sBOLD заморожены» — шейры действительно заморожены (paused), но бэкфолда за ними почти
   нет: totalAssets = 4.58 BOLD. Формулировка «заморожено $4.37M» некорректна — вольт вычищен 18.11.

## 5. Unichain «sBOLD by K3 Capital» ERC-20 — НЕ vault

Токен `0x56A3312Bf6D1B908Bc95c3651e028035256d2A04` (найден через unichain.blockscout.com;
активность в блоках ~22,094,689–22,094,711 = **2025-07-18**, за 16 мес до эксплойта):
- ERC-20, 18 dec, totalSupply 100,000,000, **holders = 1** — единственный холдер: контракт
  Uniswap V2 пары (весь supply в пуле);
- байткод 8,428 байт, keccak256 `0xe8a046aea91e24ba964e62c0a2bd7516a2de096c48f0e7f56b29143cd6396205`
  — **не совпадает** с ETH vault (18,351 байт, 0x0ea19fe2…);
- `paused()` и `asset()` — execution reverted; `owner()` = 0x0 ⇒ **это не ERC-4626 vault**;
- манипуляции EOA `0x72Eb6deb06d863B0Da25DB8Ae5D1004eaA99E5bd` (минт 100M → V2-пара).
  Официальность не определена: ни доки, ни CoinGecko, ни llama этот токен не упоминают;
  структура похожа на раннюю мост-заготовку или сторонний клон под бренд. Средств депозиторов
  нет (holders=1), риска для sBOLD-депозиторов не представляет.

## 6. Вердикт (сводная таблица)

| Цепь | Адрес | paused | supply | признак патча |
|---|---|---|---|---|
| Ethereum | 0x50Bd66D59911F5e086Ec87aE43C811e0D059DD11 | **true** (9-й день после атаки) | 43,719,935,839,791,186.31 sBOLD (junk после атаки; бэкфолд 4.58 BOLD) | патча on-chain нет: paused не снят, байткод 0x0ea19fe2… (сравнение с пре-атакой не выполнено — архив деградировал, §7 п.5), патч-репо не публиковано (K3Capital/sBOLD frozen 2025-06-09) |
| BSC | деплой отсутствует | — | — | — |
| Arbitrum | деплой отсутствует | — | — | — |
| Optimism | деплой отсутствует | — | — | — |
| Avalanche | деплой отсутствует | — | — | — |
| Unichain | vault отсутствует; посторонний ERC-20 0x56A3…2A04 (не vault, holders=1) | n/a (реверт) | 100M в V2-паре | — |
| Plasma | деплой отсутствует | — | — | — |
| Monad | деплой отсутствует | — | — | — |
| HyperEVM | деплой отсутствует | — | — | — |

**Живых непатченных деплоев sBOLD с деньгами — 0.** Все 8 не-Ethereum цепей: деплоя нет
(нет кода по адресу ETH vault; нет sBOLD-токенов в доступных токен-реестрах; Liquity V2 =
Ethereum-only — архитектурный запрет на копирование). Канал «K3 recovery bounty (15%)» остаётся
единственной плоскостью по sBOLD и относится к ETH-инциденту. K3 развивает новый продукт
(ERC-7540 vault-infra: ETH cbBTC vault active, «USDe Enhanced Yield» и «K3 cirBTC Vault» на
Arc Mainnet chainId 5042 — pending-activation) — отдельная тема, к sBOLD не относится.

## 7. Границы: что не проверено (поэтому status: NEEDS-MORE)

1. **SPA-конфиг app.k3.capital не прочитан**: бандл `/assets/index-vxWPJcAP.js` не скачивается
   (обрыв передачи — 3 способа, §2.1). Теоретически в нём могла быть конфигурация «sBOLD на цепи X»
   с другим адресом; косвенно опровергнуто (CoinGecko platforms, Blockscout token-search, llama,
   Liquity-V2-ETH-only, отсутствие кода по ETH-адресу на 8 цепях), но прямого чтения конфига нет.
   Следующий шаг при необходимости: браузерная загрузка app.k3.capital и выемка конфига из рантайма.
2. **bitquery.io/investigations/k3-capital-sbold-hack недоступен** 4 способами (node fetch 60s ×2,
   WebFetch 60s, r.jina.ai → HTTP 451). Содержание статьи взято из NN1-контекста, не переведено.
3. **Blockscout-инстансы** bsc / arbitrum / avalanche / monad / plasma / hyperevm `.blockscout.com`
   недоступны (404 «default backend» / CF 403 «Just a moment»); альтернативные эксплореры
   (explorer.monad.xyz, explorer.plasma.to — fetch failed; routescan 9745 — «chain not supported»)
   не отвечают. Отсутствие sBOLD на этих 6 цепях подтверждено косвенно (CoinGecko/llama реестры +
   архитектурный аргумент), не прямым поиском по их эксплорерам.
4. **Официальность Unichain-токена** (§5) не атрибуцирована (деплойер EOA, публичного анонса не найдено).
5. **Патч-статус ETH-кода**: сравнение байткода head vs пре-атака не выполнено — архивный прокси
   eth.blockscout.com во второй половине сессии деградировал (null на блоках 26,438,000–26,442,000
   при повторе; первый прогон был успешен). Косвенно: paused=true 9 дней, патч-репо не публиковано.
6. **NN1-факты приняты как есть** (частично сходятся: owner, paused, дата атаки, сумма ≈ TVL):
   wstETH flash loans, «59% ботам/билдерам», не-прокси статус vault, 13:05 UTC пауза.

## 8. Артефакты и воспроизводимость

Сессия: `crypto_lab/tmp/2026-11-27_k3_sbold_multichain/` (дампы в `dump/`):
- `recon_spa.mjs`, `fetch_more.mjs`, `fetch_range.mjs` — SPA/лендинг/gitbook (бандл не дочитан);
- `crawl_docs.mjs`, `crosscheck.mjs`, `info_extra.mjs` — docs.k3.capital, GitHub, llama, CoinGecko;
- `chain_scan.mjs` → `dump/chain_scan_result.json` — эталонный 9-цепной свип;
- `verify_eth.mjs` — полный профиль ETH vault (+ raw totalSupply);
- `unichain_probe.mjs` — Unichain токен (профиль + holders);
- `blockscout.mjs` — v2 search по 9 инстансам (статусы зафиксированы);
- дампы: corpus.txt, docs_*.html, llama_k3-capital.json, llama_liquity-v2.json, cg_*.json,
  chain_scan_result.json, dep_*.json (network/статусы K3-деплоев).

Повтор: `node crypto_lab/tmp/2026-11-27_k3_sbold_multichain/chain_scan.mjs` — read-only
(whitelist rpc.mjs: eth_chainId/eth_getCode/eth_call), 1 req/s/хост, retry с backoff.
Форензика supply: `eth_call totalSupply()` на архивном endpoint (blockscout eth-rpc), блоки из §4.

## 9. Предложенная строка РЕЕСТР_НАХОДОК.md (реестр не редактировался)

| K3-SBOLD-MC | K3 Capital sBOLD (ERC-4626 над Liquity V2 SP), 9 цепей | multichain survey — негатив (0 живых деплоев вне ETH) | — (негатив; ETH paused) | NEEDS-MORE | ОТЧЁТЫ/ВЕРДИКТ_K3_SBOLD_MULTICHAIN_2026-11-27.md; crypto_lab/tmp/2026-11-27_k3_sbold_multichain/dump/chain_scan_result.json | живых непатченных sBOLD на 8 не-ETH цепях нет: eth_getCode пуст по адресу ETH vault (chainId сверены, incl. Plasma 9745/Monad 143), CoinGecko platforms={ethereum}, Liquity V2=ETH-only, Unichain-«sBOLD» 0x56A3…2A04 — не vault (paused/asset revert, holders=1); коррекция NN1: «totalSupply 4.37M» — юнит-баг (реально пост-атака 43,719,935,839,791,186.31 sBOLD, пре-атака ~3.1–3.4M; бэкфолд 4.58 BOLD — вольт пуст); атака в блоках (26,438,000..26,442,000] 18.11; блокеры вердикта: SPA-конфиг и bitquery не дочитаны, 6 эксплореров недоступны; K3 развивает ERC-7540 vault-infra (ETH+Arc 5042), не sBOLD | 2026-11-27 |
