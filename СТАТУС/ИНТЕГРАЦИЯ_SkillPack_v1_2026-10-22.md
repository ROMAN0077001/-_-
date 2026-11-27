# Интеграция `BugBounty_AI_SkillPack_v1` — 2026-10-22

Источник: `E:\Dowland\BugBounty_AI_SkillPack_v1.zip` (11 markdown-файлов, ~90 KB).
Цель: взять валидную методологию, отбросить устаревшее/опасное, собрать рабочие скилы и
инструменты, не дублируя уже существующий `valve-bug-bounty`.

## Что взято

### Методология и фазы

- Фаза 0: программа и scope — самый важный этап; читать in/out, exclusions, reward table,
  safe harbor.
- Пассивная разведка: CT-логи, DNS, WHOIS/ASN, поисковые дорки, Wayback, Shodan/Censys,
  публичный код, job-посты, мобильные APK.
- Инвентаризация, приоритизация, поверхностный анализ.
- Гипотеза → один безопасный запрос → evidence → отчёт → триаж → ретест.

### Безопасное тестирование

- 10 золотых правил: один запрос — одна гипотеза; человеческий темп; без сканеров; GET/HEAD;
  только свои аккаунты; стоп на критике; без деструкции; чистота; логи; «сомневаешься — не делай».
- Матрица «действие → риск».
- Шаблон гипотезы и обязательный отрицательный контроль.
- Инцидент-респонс и «правило последней мили».

### Классы багов и безопасные проверки

- Subdomain takeover, information disclosure, exposed secrets, CORS, admin panels, IDOR,
  outdated software, GraphQL, public S3.
- Для каждого — минимальная безопасная проверка и что писать в репорте.

### Отчёты

- Формула заголовка: класс + точная цель + вектор.
- Структура: title, severity, environment, steps, evidence, impact, remediation, references.
- Impact = материальный вред, а не пересказ бага.
- Честная severity по шкале программы.
- Пост-сабмит: отвечать быстро, не спорить без фактов, duplicate/N/A — нормальная часть.

### Этика и право

- Авторизация, safe harbor, CFAA/UK CMA/StGB/УК РФ.
- PII, платёжные и медицинские данные: минимум доказательств, без копирования.
- Запрет social engineering, физического доступа, деанонимизации.
- Coordinated disclosure; не продавать находки.
- Цифровая гигиена исследователя.

### Чеклисты

- Перед сессией, перед каждой проверкой, во время, после находки, после отправки,
  ежедневная гигиена, красные линии.

## Что исправлено или отброшено

| Совет из пака | Почему не интегрирован |
|---|---|
| «Missing/weak security headers — валидный Low» | Для Valve это Core Ineligible («SSL/TLS Configurations», optional hardening). Оставлено только с оговоркой «обычно не bounty». |
| «TLS-конфигурация — Low–Medium» | То же; плюс wildcard-сертификат — это разведданные, а не баг. |
| «Open redirect — Medium» | Valve исключает open redirect без программной эксфильтрации. |
| «CSP unsafe-inline — слабая политика, но валид» | CSP configuration opinions — Core Ineligible. |
| «ZIP с репортом и evidence — стандарт де-факто» | Для HackerOne — нет. Нужны минимальные отдельные файлы, не архив-досье. |
| «Staging/dev-поддомены — приоритет» | У Valve поддомены листинговых сайтов не в скоупе. Правило «сначала scope» усилено. |
| «HackerOne платит через 3–14 дней» | Не универсально; для Valve среднее ~3 недели 5 дней после сабмита. |
| «GraphQL introspection открыта — сигнал» | Сама по себе не баг; важен доступ к данным/операциям. |
| «100 запросов/день» | Оставлено как консервативный ориентир, но правила программы важнее. |
| «Проверять найденные ключи одним запросом» | Оставлено только если программа явно разрешает; по умолчанию — не использовать. |

## Что создано

### Новый скил `bug-bounty-field-manual`

Путь: `.agents/skills/bug-bounty-field-manual/`.

- `SKILL.md` — методология, четыре гейта, таблица классов, исправления, этика, инструменты.
- `references/passive-recon.md` — CT, DNS, WHOIS/ASN, дорки, Wayback, Shodan/Censys, JS, APK.
- `references/safe-testing.md` — 10 правил, матрица риска, шаблон, контроль, инцидент.
- `references/reporting-and-law.md` — отчёт, impact, severity, evidence, право, disclosure.
- `references/checklists.md` — чеклисты и красные линии.

### Инструменты

В `scripts/` (Node 18+, протестированы на Node 22):

1. `check_scope.mjs` — живой скоуп HackerOne, exact/wildcard/URL-матчинг, bounty eligibility.
2. `h1_scope.mjs` — таблица скоупа или поиск по Hacktivity.
3. `safe_headers.mjs` — один HEAD на хост, fallback GET, без тела, пауза 1 с.
4. `js_secret_scan.mjs` — публичные JS/source maps, паттерны ключей, редакция вывода.
5. `reflection_check.mjs` — один GET, сырое/кодированное отражение, без payload-эксплуатации.
6. `ct_dns_check.mjs` — CT-имена, CNAME/A, эвристика dangling SaaS, локальный `--names-file`.
7. `capture.mjs` — запуск команды и timestamped evidence-лог.

### Обновлён `valve-bug-bounty`

Добавлены:

- ссылка на универсальный скил;
- раздел «Scope traps from generic bug bounty advice»;
- раздел «Toolkit»;
- упоминание BrokenPipe как известного дубликата в dead ends.

### Локальный плагин

`plugins/valve-bounty-toolkit/`:

- `.zcode-plugin/plugin.json`;
- `skills/` — три скила (снимок `.agents/skills`);
- `commands/` — `valve-scope`, `valve-recon`, `verify-bounty`, `valve-report`;
- `README.md`.

`plugins/marketplace.json` — локальный marketplace `dev-valve-bounty-toolkit`.

Структура проверена: имена скилов совпадают с папками, JSON валиден, marketplace source
существует, stray-файлов нет.

## Тесты

Все инструменты проверены на in-scope хостах Valve:

- `check_scope.mjs --program valve api.steampowered.com` → in scope, bounty=true;
- `check_scope.mjs --program valve beta.steampowered.com cdn.steamstatic.com steam.tv` →
  beta/steam.tv не найдены, cdn.steamstatic.com матчится по wildcard;
- `safe_headers.mjs` → API 200 без HSTS, store 200 с HSTS, HTTP API 200 без редиректа;
- `js_secret_scan.mjs https://www.valvesoftware.com/en/` → 4 скрипта, секретов нет;
- `reflection_check.mjs store search` → отражение только кодированное;
- `ct_dns_check.mjs steamstatic.com --names-file ...` → 39 имён, 0 кандидатов;
- `capture.mjs` → evidence-лог с UTC-таймстампом создан.

## Синхронизация

`.agents/skills/` — источник истины. `plugins/valve-bounty-toolkit/skills/` — снимок для
распространения. При изменении методологии обновляй источник и пересобирай плагин.

## Пост-аудит: исправление 0.1.1

Внешний аудит нашёл реальный баг в `lib/h1.mjs`: wildcard `*.steamstatic.com` матчил только
одноуровневые имена (`cdn.steamstatic.com`), но не `cdn.cloudflare.steamstatic.com`. Ошибка была
fail-closed (ложный «NOT FOUND»), но резала hunting-поверхность.

Исправлено:

- `wildcardToRegex` теперь превращает `*` в `[^.]+(?:\.[^.]+)*` и матчит любое число
  непустых labels;
- apex `steamstatic.com` и `evilsteamstatic.com` по-прежнему не матчатся;
- добавлен `scripts/test_scope_match.mjs` с 10 regression-кейсами;
- версия плагина поднята до `0.1.1`, marketplace обновлён.

Остальные пункты аудита: `argument-hint` в нашем файле корректный (`"[host or URL]"`);
статистика программы взята из rendered-страницы `hackerone.com/valve`, а не из GraphQL;
битые кириллические имена — артефакт распаковки ZIP, не плагин.
