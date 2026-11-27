# Поиск уязвимостей — рабочая папка

## С чего начать
- **Инструкция для нейросетей/агентов**: `AGENTS.md` — читать первым (порядок чтения, скилы, лаборатория, анти-хлам-правила).
- **Карта папки**: `ИНДЕКС.md`. **Правила размещения файлов**: `КОНВЕНЦИЯ.md`.
- **Текущее состояние**: `СТАТУС/АКТИВНОЕ_СОСТОЯНИЕ.md` (живой статус; свежие секции сверху).
  Архивы: `WORKSPACE/АКТИВНОЕ_СОСТОЯНИЕ.md` (до 17.11), `АРХИВЫ/Consolidated/` (срез 10–11.11).
- **Находки**: `ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md` — единый реестр (статус, severity, доказательство, блокер);
  аудит находок с перепроверкой — `ОТЧЁТЫ/АУДИТ_НАХОДОК_2026-11-27.md`.
- **Чеклист атак по 1340 взломам**: `СТАТУС/ЧЕКЛИСТ_АТАК_ПО_ИСТОРИЯМ.md` — обязательные углы к таргету:
  мосты всегда + займ под пустые токены/эмиссия всегда.
- Новые файлы, если категория не ясна — в `ВХОДЯЩИЕ/`; разбирать до конца сессии.

## Что здесь

### Крипто-исследования
- `crypto_lab/` — лаборатория L0–L2: read-only RPC (10 сетей: 7 EVM + Monad/testnet + HyperEVM), детекторы
  (`collateral_gap.mjs`, `mint_scan.mjs`, `xrpl_probe.mjs`, `kava_class_scan.mjs`, `novel_class_scan.mjs`),
  Foundry (`E:\Tools\foundry`, anvil-форки). Вход: `crypto_lab/README.md`, список инструментов: `crypto_lab/TOOLS.md`.
- `extracted/_extract_crypto/crypto_exploits_research/` — пак «Крипто-эксплойты» (файлы 00–07) +
  `08_ИСПРАВЛЕНИЯ_И_ВЕРИФИКАЦИЯ.md`, `09_СРЕДА_ПРОВЕРКИ_ГИПОТЕЗ.md`; приоритеты — `10_ПРИОРИТЕТЫ_MONAD_XRP.md`.
- `ОХОТА/ОХОТА_YYYY-MM-DD/` — скрипты свипов и сессии по датам.

### Отчёты и разведка (Valve/Steam — на паузе)
- `ОТЧЁТЫ/ОТЧЁТ_проверка_пакета_2026-10-21.md` — проверка пакета `Steam_BugBounty_пакет_2026-10-22 (2).zip`.
- `СТАТУС/ИНТЕГРАЦИЯ_SkillPack_v1_2026-10-22.md` — что взято из `BugBounty_AI_SkillPack_v1`.
- `СТАТУС/АНАЛИЗ_что_уже_найдено_и_где_искать_2026-10-22.md` — 61 disclosed-отчёт Valve по классам.
- `recon/` — сырые результаты web2-разведки: заголовки, JS-сканы, DNS, GraphQL, evidence.

### Скилы — `.agents/skills/` (единственный источник истины)
Valve/Steam: `valve-bug-bounty`, `bug-bounty-field-manual`, `bounty-claim-verification`.
Крипта: `crypto-exploit-hunting` (таксономия M1–M7, инварианты INV1–6, лаборатория, stateful-фаззинг),
`lending-airloan-assessment` (три двери, fork-vs-native триаж), `oracle-path-analysis` (трасса цены),
`kava-class-scan` (инфляция interest-index в Compound-fork/ERC4626), `crypto-news-verification`.

Маппинг «задача → скил» — в `AGENTS.md` §3. ZCode/ML AI Code подхватывают скилы автоматически;
явно: `/skill crypto-exploit-hunting`.

### Инструменты
`bug-bounty-field-manual/scripts/`: `check_scope.mjs`, `h1_scope.mjs`, `safe_headers.mjs`,
`js_secret_scan.mjs`, `reflection_check.mjs`, `ct_dns_check.mjs`, `capture.mjs`.

### Локальный плагин
`plugins/valve-bounty-toolkit/` — снимок всех 8 скилов + команд + инструментов; `plugins/marketplace.json` — marketplace.
Снимок собирается скриптом, вручную не редактируется:
```bash
node ИНСТРУМЕНТЫ/sync_plugin.mjs   # копирует .agents/skills → plugins/.../skills и проверяет diff
```
Установка в ZCode: **Plugin Marketplace → Add → Add Plugin Marketplace** → путь `E:\Поиск уязвимостей\plugins`
→ добавить `dev-valve-bounty-toolkit` → Install → проверить в **Settings → Plugins**.
Команды: `/valve-scope <host|url>`, `/valve-recon <url>`, `/verify-bounty <path|claim>`, `/valve-report <summary>`.

## Безопасность
Все инструменты рассчитаны на легальную работу в рамках публичного скоупа: read-only на mainnet,
воспроизведение только на форках, ноль транзакций. Перед активным действием проверяй scope,
не трогай чужие данные, не отправляй репорты без явного подтверждения.
