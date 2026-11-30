# Инструкция: деплой проекта на GitHub (VS Code)

Репозиторий уже готов к публикации: 3 489 файлов, ~33 МБ pack, история чистая, секретов нет.
Remote не добавлен намеренно — его адрес знаешь только ты (свой аккаунт).

## 0. Видимость — решено: Public

Решение владельца: репозиторий открытый (чтобы браузерные нейросети могли читать проект без IDE).
Риск принят: `ОТЧЁТЫ/` с неотправленными находками видны всем. Если позже понадобится скрыть —
GitHub → Settings → General → Danger Zone → Change repository visibility → Private.

## 1. Что уже настроено (менять не нужно)

- `.gitignore`: не попадут `.env`, `wallet/`, keystore/mnemonic, `crypto_lab/tmp/`, `node_modules`,
  `crypto_lab/contests/` (вендор-клоны), `plugins/plugins.zip`, junctions `_ARCHIVE_*`, `АРХИВ_С_ДИСКА_C`,
  `.mlai/`, `_TEMP/`, `extracted/`, логи.
- `.gitattributes`: LF в репозитории, CRLF для `.bat/.cmd`; бинарники без преобразований.
- `README.md`: добавлен «Быстрый старт» (Node 22, `npm --prefix crypto_lab install`,
  `check_registry`, `run_fixtures`).
- Проверено скриптом: приватных ключей/токенов (AWS/GitHub/Slack/PEM) в трекаемых файлах нет;
  совпадения — только hex-хэши и фикстуры forge-std.

## 2. Вариант A — самый простой (VS Code, русский интерфейс)

Remote уже настроен, поэтому кнопки «Опубликовать в GitHub» не будет — будет публикация ветки.

1. Открой папку проекта: **Файл → Открыть папку…** → `E:\Поиск уязвимостей`.
2. Слева нажми иконку **«Система управления версиями»** (Ctrl+Shift+G).
3. Если сверху видна кнопка **«Опубликовать ветку»** — нажми её. Если нет — нажми **«…»**
   (Дополнительные действия) → **«Отправить»** (`Push`).
4. VS Code спросит вход: **«Войти в GitHub»** → откроется браузер → **Authorize / Разрешить** →
   вернись в VS Code.
5. Дождись сообщения **«Синхронизация завершена»** (внизу слева). Проверка: открой
   `https://github.com/ROMAN0077001/-_-` — файлы на месте.

Альтернатива через палитру команд: **Ctrl+Shift+P** → набери `Git: Отправить` → Enter.

## 3. Вариант B — через терминал (если кнопки не сработали)

В VS Code: **Терминал → Новый терминал** (Ctrl+`), затем:

```bash
git push -u origin main
```

Если попросит логин — в браузере подтверди вход (или Personal Access Token: Настройки GitHub →
Developer settings → Tokens (classic) → scope `repo`).

## 4. Обновления после публикации

- В VS Code: изменил файлы → **«Система управления версиями»** → введи сообщение коммита →
  **«Зафиксировать»** (`Commit`) → **«Синхронизировать изменения»** (`Sync Changes`).
- Или в терминале: `git add -A && git commit -m "..." && git push`.
- Перед push: `node ИНСТРУМЕНТЫ/check_registry.mjs` (должен быть PASS) и
  `node crypto_lab/fixtures/run_fixtures.mjs` (10/10).

## 5. Траблшутинг

| Симптом | Что делать |
|---|---|
| `warning: LF will be replaced by CRLF` | Норма для Windows, ничего не делать |
| `remote origin already exists` | `git remote set-url origin <новый URL>` |
| `refusing to merge unrelated histories` (репо создан с README) | `git pull origin main --allow-unrelated-histories` и разрешить конфликт README, затем push |
| `Authentication failed` | Войти через Credential Manager или PAT со scope `repo` |
| `file is 100 MB` | У нас таких нет (макс. файл ~9 МБ, llama-дампы); GitHub примет |
| Хочу убрать тяжёлые дампы | `git rm --cached crypto_lab/data/llama/llama_nov*.json` + строка в `.gitignore` (файлы останутся на диске) |

## 6. Полезное в VS Code (не обязательно)

- Расширение **GitHub Pull Requests and Issues** — PR/issue прямо из редактора.
- **GitLens** — история строк (удобно для отчётов).
- **GitHub Actions** расширение — если позже добавим CI (сейчас его нет намеренно).

## 7. Что осталось за тобой

- Создать репозиторий и запушить (я не могу: нет привязки к GitHub и твоих учётных данных).
- Выбрать Private/Public по §0.
- Если нужен CI (автозапуск `check_registry` + fixtures на push) — скажи, добавлю workflow.
