# Exploit Hunting Toolkit (valve-bounty-toolkit)

Локальный ZCode-плагин: легальная охота за уязвимостями — Valve/Steam (HackerOne) и
DeFi/крипта (лендинги, мосты, оракулы, инвариант-фаззинг).

## Что внутри

### Скилы — Valve/Steam

- `valve-bug-bounty` — специфика Valve/Steam: живой скоуп, политика, Core Ineligible Findings,
  калибровка выплат по disclosed-отчётам, безопасная разведка, структура репорта.
- `bug-bounty-field-manual` — универсальная методология: пассивная разведка, безопасные
  проверки, evidence, отчёты, этика, чеклисты.
- `bounty-claim-verification` — проверка чужих/AI-пакетов: технический факт → скоуп →
  политика → дубликаты → impact → вердикт.

### Скилы — Крипта

- `crypto-exploit-hunting` — таксономия M1–M7 (мосты/минт + стратегический ликвидационный
  каскад), инварианты INV1–6, лаборатория (read-only RPC → детекторы → форк → фаззинг →
  контесты), правила (ноль mainnet-транзакций).
- `lending-airloan-assessment` — «займ под воздух»: три двери (оракул / fake-collateral /
  receipt-valuation), fork-vs-native триаж, ландшафт Monad как кейс.
- `oracle-path-analysis` — систематический разбор оракул-системы: трассировка пути цены,
  5 вопросов, проверенные red flags (floored ratios, unchecked discriminants, cached
  decimals), сильные паттерны (dual-feed bounds, settlement-bound admission).
- `kava-class-scan` — класс Kava Lend: инфляция interest/exchange-rate индекса на спящем
  рынке, пылевой supply, долг против раздутого индекса; read-only RPC/static scan, PoC на форке.
- `crypto-news-verification` — проверка крипто-новостей о взломах через on-chain источники
  до анализа (кейс: «Binance $3.5B» оказался смешением трёх разных событий).

### Команды

Valve:

- `/valve-scope <host|url>` — живой скоуп HackerOne.
- `/valve-recon <url>` — консервативная разведка in-scope хоста.
- `/verify-bounty <path|claim>` — проверка унаследованной находки.
- `/valve-report <summary>` — черновик репорта из evidence, без отправки.

Крипта:

- `/crypto-target <protocol|repo>` — оценка лендинга «под воздух» (три двери + оракул-карта).
- `/verify-hack-news <claim>` — проверка новости о взломе через on-chain/трекеры.
- `/lending-landscape <chain>` — карта лендинг-протоколов цепи с триажем hunting-value.

### Инструменты

В `skills/bug-bounty-field-manual/scripts/`:

| Скрипт | Назначение |
|---|---|
| `check_scope.mjs` | живой скоуп HackerOne, wildcard-матчинг, bounty eligibility |
| `h1_scope.mjs` | таблица скоупа или поиск по Hacktivity |
| `safe_headers.mjs` | один HEAD на хост: статус, редирект, HSTS, CSP, XFO, cookies |
| `js_secret_scan.mjs` | публичные JS/source maps, секреты с редакцией |
| `reflection_check.mjs` | один GET, проверка сырого/кодированного отражения |
| `ct_dns_check.mjs` | CT-имена + CNAME/A + эвристика dangling SaaS |
| `capture.mjs` | запуск команды и timestamped evidence-лог |
| `test_scope_match.mjs` | regression-тест матчинга скоупа |

Крипто-инструменты в `E:\Поиск уязвимостей\crypto_lab\` (см. его README): RPC-детекторы,
фаззинг-харнес, Foundry на `E:\Tools\foundry`.

## Установка / обновление

1. **Plugin Marketplace → Add → Add Plugin Marketplace** → путь `E:\Поиск уязвимостей\plugins`.
2. Маркетплейс `dev-valve-bounty-toolkit` → **Personal → Exploit Hunting Toolkit → Install/Update**.
3. Проверить в **Settings → Plugins**.

## Снапшот скилов (не редактировать вручную)

Плагин — **снимок** библиотеки `.agents/skills`, источник истины один:
`E:\Поиск уязвимостей\.agents\skills\`. Копия собирается скриптом, а не правками на месте.

- Сборка: `node ИНСТРУМЕНТЫ/sync_plugin.mjs` — полностью заменяет
  `plugins/valve-bounty-toolkit/skills/` содержимым `.agents/skills/` (файлы вне `skills/`
  не трогает), затем побайтово сравнивает копию с источником и печатает отчёт.
  Код возврата 1 при любом расхождении.
- Проверка без записи: `node ИНСТРУМЕНТЫ/sync_plugin.mjs --check`.
- Ручные правки в `plugins/valve-bounty-toolkit/skills/` будут затёрты следующей сборкой:
  менять только `.agents/skills/`, потом пересобрать.
- Правило против дублей (F4): в контексте ML AI Code проектные скилы берутся из
  `.agents/skills`; плагин нужен как снимок для других воркспейсов. Не регистрировать один
  и тот же скил дважды — либо проектная библиотека, либо плагин, не оба сразу.
- Снимок собран: **2026-11-27**, 9 скилов, 29 файлов, побайтовое совпадение
  (`node ИНСТРУМЕНТЫ/sync_plugin.mjs`, exit 0).

## Важно

- Точка входа для любой нейросети/агента — `AGENTS.md` в корне папки (порядок чтения,
  границы, какая задача → какой скил, лаборатория). Этот README описывает только плагин.
- Никаких новых прав: скоуп-правила, ноль mainnet-транзакций, запрет отправки без
  подтверждения юзера действуют всегда.
- Valve: **Core Ineligible Findings are out of scope**. Крипта: только форки/полигоны,
  находки только через программы (Immunefi/конкурсы), NDA-дисциплина.
- Статистику программы Valve (выплаты, отчёты) перед цитированием в решении
  submit/hold перепроверять через `skills/bug-bounty-field-manual/scripts/h1_scope.mjs`.

## Changelog

- **0.6.0** (2026-11-28) — правило «всегда использовать суб-агентов» прописано в `AGENTS.md` §8
  и в скилах `bug-bounty-field-manual` / `crypto-exploit-hunting`: 1 цель = 1 суб-агент,
  отдельный рабочий каталог и `registry_row.md`, реестр правит только главный агент.
- **0.5.0** (2026-11-27) — новый скил `medusa-invariant-hunting` (инвариантный фаззинг
  Medusa: каркас из `crypto_lab/medusa_test/`, 3–7 свойств до кампании, триаж контрпримеров),
  таблица «задача → скил» в `AGENTS.md` дополнена строкой.
- **0.4.0** (2026-11-27) — плагин пересобран как точная копия `.agents/skills`
  (8 скилов вместо 7: добавлен `kava-class-scan`), сборка вынесена в
  `ИНСТРУМЕНТЫ/sync_plugin.mjs` с проверкой `diff -r`. Закрыты находки аудита 2026-11-22:
  M1–M7 в описании `crypto-exploit-hunting`, сужен триггер и добавлены negative/приоритетные
  условия в `valve-bug-bounty`, перекрёстные ссылки crypto ↔ lending ↔ oracle ↔ kava,
  расшифровка NN2, напоминание перепроверять статистику `h1_scope.mjs`.
- **0.3.0** — снимок библиотеки: `crypto-exploit-hunting` M1–M6 (мосты/минт).
- **0.2.0** — крипто-блок: новые скилы `lending-airloan-assessment` («займ под воздух»:
  три двери, fork-vs-native триаж, ландшафт Monad), `oracle-path-analysis` (методология
  оракул-ревью с проверенными red flags), `crypto-news-verification` (проверка новостей
  о взломах; кейс «Binance $3.5B» = смешение трёх событий). Новые команды `/crypto-target`,
  `/verify-hack-news`, `/lending-landscape`.
- **0.1.1** — wildcard-матчинг в `check_scope.mjs` (многоуровневые имена под `*`),
  regression-тест.
- **0.1.0** — первая сборка: три скила, четыре команды, инструменты.
