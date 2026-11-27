# Passive recon — sources, commands, output

Цель: собрать максимум данных, не отправляя цели ни одного пакета (или один обычный GET).
Всё найденное фиксируется с URL источника и датой UTC.

## 1. Certificate Transparency

```bash
# crt.sh — JSON (может быть медленным)
curl -sS --max-time 60 "https://crt.sh/?q=%25.example.com&output=json" -o ct_crtsh.json

# certspotter — API
curl -sS --max-time 60 "https://api.certspotter.com/v1/issuances?domain=example.com&include_subdomains=true&expand=dns_names" -o ct_certspotter.json
```

Извлечение уникальных имён (Node, без jq):

```js
const fs = require("fs");
const d = JSON.parse(fs.readFileSync("ct_crtsh.json", "utf8"));
const names = [...new Set(d.flatMap(x => String(x.name_value).split("\n")))].sort();
console.log(names.join("\n"));
```

Что искать: dev/stg/test/internal/preprod, старые сервисы, необычные имена, свежие сертификаты.

## 2. DNS

```bash
dig example.com A +short
dig example.com CNAME +short
dig example.com NS +short
dig example.com MX +short
dig _dmarc.example.com TXT +short
dig @1.1.1.1 example.com A +short
```

Windows PowerShell:

```powershell
Resolve-DnsName example.com -Type A
Resolve-DnsName blog.example.com -Type CNAME
nslookup example.com 1.1.1.1
```

Что искать: CNAME на SaaS, которого больше нет; NS на брошенный хостинг; TXT-верификации сервисов.

## 3. WHOIS / ASN

```bash
whois example.com | head -40
whois -h whois.radb.net -- '-T aut-num AS12345'
```

Даёт регистратора, даты, NS и сетевые границы. Все найденные IP/префиксы всё равно проверяются на
scope перед любым запросом.

## 4. Поисковые дорки

Используй браузер вручную или разрешённый API; автоматические запросы к Google/Bing часто блокируются.

```
site:example.com
site:*.example.com -www
site:example.com filetype:pdf
site:example.com filetype:log
site:example.com filetype:env
site:example.com inurl:admin OR inurl:login OR inurl:dashboard
site:example.com intitle:"index of"
site:example.com "staging" OR "internal" OR "test"
"example.com" password site:github.com
"example.com" api_key site:github.com
```

Секреты в публичном коде — легальная находка, но **не используй** найденный ключ. Репорти факт,
место и тип; максимум один тестовый запрос, если программа явно разрешает валидацию ключей.

## 5. Wayback Machine

```bash
curl -sS --max-time 60 "http://web.archive.org/cdx/search/cdx?url=example.com*&output=text&fl=original&collapse=urlkey" | sort -u | head -200
```

Даёт забытые эндпоинты и старые версии страниц. Проверяй только те, что на in-scope хостах.

## 6. Пассивные сканеры

Shodan, Censys, ZoomEye, urlscan.io — читай готовые данные. Это не запросы к цели. Правила программы
всё равно главнее: если программа запрещает использование сторонних сканеров, не используй.

Что искать: нестандартные порты (8080, 8443, 9200), старые баннеры, забытые хосты, исторические
сертификаты.

## 7. Публичный фронтенд и JS

```bash
curl -sS -D - -o /dev/null --max-time 10 https://example.com
curl -sS --max-time 20 https://example.com -o page.html
```

Заголовки дают `Server`, `X-Powered-By`, CSP, HSTS, X-Frame-Options, cookies. JS-файлы скачиваются
локально и читаются; ищи эндпоинты, source maps и секреты. Инструмент:
`scripts/js_secret_scan.mjs`.

Важно: наличие source map или `unsafe-inline` в CSP само по себе не является багом.

## 8. Мобильные приложения

APK/IPA из официального магазина (на своём устройстве) → распаковать → `strings`, `jadx`, `apktool`.
Ищи эндпоинты, ключи, exported components. Не публикуй найденные секреты; не используй их.
Тестирование самого приложения — только если оно в scope.

## 9. Job-посты, аквизиции, блоги

Объявления о найме могут содержать имена внутренних окружений (`*.stg.example.com`), стек, названия
сервисов. Пресс-релизы об аквизициях подсказывают брошенные домены. Не пингуй сотрудников и не
собирай их персональные данные.

## 10. Результат: таблица активов

| Домен | IP | CNAME | Технология | Источник | Статус | Гипотезы |
|---|---|---|---|---|---|---|
| blog.example.com | — | cname.ghs.google.com | GitHub Pages | CT | 404 "no such" | takeover? |
| api.example.com | 1.2.3.4 | — | nginx | заголовок | 200 | IDOR? |
| stg.example.com | — | — | — | CT | таймаут | вне scope? |

Таблица обновляется каждую сессию и хранится в папке программы. Она же — основа evidence.

## Гигиена

- Каждый факт: источник + дата.
- Не использовать найденные секреты.
- Не собирать PII сотрудников и пользователей.
- Не превращать пассивную разведку в брутфорс/сканер.
- Перед активной проверкой — `scripts/check_scope.mjs`.
