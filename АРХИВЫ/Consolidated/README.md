# Поиск уязвимостей — рабочая папка

## Что здесь

### Крипто-исследования (новое, 2026-10-23)

- `_extract_crypto/crypto_exploits_research/` — пак «Крипто-эксплойты: подписи, мосты, минт»
  (файлы 00–07) + наши `08_ИСПРАВЛЕНИЯ_И_ВЕРИФИКАЦИЯ.md` и `09_СРЕДА_ПРОВЕРКИ_ГИПОТЕЗ.md`.
- `crypto_lab/` — рабочая лаборатория L0–L2: read-only RPC (7 EVM-цепей + Monad mainnet/testnet),
  детекторы `collateral_gap.mjs` (INV-1), `mint_scan.mjs` (минты from 0x0), `xrpl_probe.mjs`
  (XRPL), burner-кошелёк для тестнетов, Foundry v1.8.6 в `E:\Tools\foundry` (anvil-форки
  проверены end-to-end). Приоритеты: `10_ПРИОРИТЕТЫ_MONAD_XRP.md` (трек 1 — Monad, трек 2 — XRPL).
- `.agents/skills/crypto-exploit-hunting/` — скил: таксономия M1–M6, уровни отказов подписей,
  инварианты INV1–INV6, лаборатория, правила (ноль mainnet-транзакций, только форки и полигоны).

### Отчёты и разведка (Valve, на паузе)

- `ОТЧЁТ_проверка_пакета_2026-10-21.md` — независимая проверка пакета
  `Steam_BugBounty_пакет_2026-10-22 (2).zip`: что подтвердилось, что нет, и стоит ли
  отправлять репорт.
- `ИНТЕГРАЦИЯ_SkillPack_v1_2026-10-22.md` — что взято из `BugBounty_AI_SkillPack_v1`,
  что отброшено и почему.
- `АНАЛИЗ_что_уже_найдено_и_где_искать_2026-10-22.md` — 61 disclosed-отчёт Valve по классам,
  карта поверхностей и приоритетные гипотезы для новых находок.
- `recon/` — сырые результаты разведки: заголовки, JS-сканы, DNS, GraphQL-выгрузки,
  evidence-логи.

### Скилы (.agents/skills/ — источник истины)

Valve/Steam:
- `valve-bug-bounty/` — скоуп, политика, Core Ineligible, калибровка, разведка, репорты.
- `bug-bounty-field-manual/` — универсальная методология + 7 инструментов.
- `bounty-claim-verification/` — проверка чужих/AI-пакетов.

Крипта:
- `crypto-exploit-hunting/` — таксономия M1–M6, инварианты INV1–6, лаборатория L0–L4,
  stateful-фаззинг (проверенный workflow), кейс Monad Native Bridge.
- `lending-airloan-assessment/` — «займ под воздух»: три двери, fork-vs-native триаж.
- `oracle-path-analysis/` — методология оракул-ревью (трасса цены, 5 вопросов, red flags).
- `crypto-news-verification/` — проверка новостей о взломах (лестница верификации).

### Инструменты

В `bug-bounty-field-manual/scripts/`:

- `check_scope.mjs` — проверка хоста по живому скоупу HackerOne;
- `h1_scope.mjs` — живой скоуп / поиск по Hacktivity;
- `safe_headers.mjs` — один HEAD на хост: статус, редирект, HSTS, CSP, XFO, cookies;
- `js_secret_scan.mjs` — публичные JS/source maps, секреты с редакцией;
- `reflection_check.mjs` — один GET, проверка отражения;
- `ct_dns_check.mjs` — CT + DNS + эвристика dangling SaaS;
- `capture.mjs` — timestamped evidence-лог команды.

### Локальный плагин

`plugins/valve-bounty-toolkit/` — упаковка трёх скилов + четырёх команд + инструментов.
`plugins/marketplace.json` — локальный marketplace.

Установка:

1. **Plugin Marketplace → Add → Add Plugin Marketplace**.
2. Указать путь: `E:\Поиск уязвимостей\plugins`.
3. Добавить `dev-valve-bounty-toolkit`.
4. **Personal → Valve Bounty Toolkit → Install**.
5. Проверить в **Settings → Plugins**.

Команды после установки:

- `/valve-scope <host|url>`
- `/valve-recon <url>`
- `/verify-bounty <path|claim>`
- `/valve-report <summary>`

## Как пользоваться скилами

ZCode подхватывает скилы из `.agents/skills/` автоматически, когда запрос совпадает с описанием.
Можно и явно:

```
/skill valve-bug-bounty
/skill bug-bounty-field-manual
/skill bounty-claim-verification
```

## Короткий итог аудита

- HTTP на `api.steampowered.com` без редиректа/HSTS — **технически подтверждено**.
- Как bounty-находка — **скорее всего, Core Ineligible** (SSL/TLS configuration / optional
  hardening), с высоким риском Informational/дубликата.
- Ожидаемая выплата: **$0 с высокой вероятностью**, $100–$200 только при удачном триаже.
- `steam.tv` CSP — вне скоупа. `cloudflare.steamstatic.com:8080` — Informational.
- Windows-трек: предусловие BrokenPipe подтверждено, но сам BrokenPipe — публичный дубликат.
- Следующий фокус: **IDOR / access control / privacy / information disclosure** на
  `steamcommunity.com`, `help.steampowered.com`, `store.steampowered.com`, `api.steampowered.com`.

## Безопасность

Все инструменты и скилы рассчитаны на легальную работу в рамках публичного скоупа. Они не
заменяют правила программы: перед каждым активным действием проверяй scope, не трогай чужие
данные, не запускай сканеры и не отправляй репорты без явного подтверждения.
