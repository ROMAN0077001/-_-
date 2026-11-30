# Инструкция: деплой проекта на GitHub (VS Code)

Репозиторий уже готов к публикации: 3 489 файлов, ~33 МБ pack, история чистая, секретов нет.
Remote не добавлен намеренно — его адрес знаешь только ты (свой аккаунт).

## 0. Решение о видимости — принять до публикации

**Рекомендация: Private.** В репозитории находки, вердикты, recon Valve/Steam и рабочие заметки —
публичный репозиторий = раскрытие незаотправленных находок и заметок до отправки в программу.
Публичный имеет смысл только для отдельного «витринного» репо без `ОТЧЁТЫ/`, `recon/`, `WORKSPACE/`.

## 1. Что уже настроено (менять не нужно)

- `.gitignore`: не попадут `.env`, `wallet/`, keystore/mnemonic, `crypto_lab/tmp/`, `node_modules`,
  `crypto_lab/contests/` (вендор-клоны), `plugins/plugins.zip`, junctions `_ARCHIVE_*`, `АРХИВ_С_ДИСКА_C`,
  `.mlai/`, `_TEMP/`, `extracted/`, логи.
- `.gitattributes`: LF в репозитории, CRLF для `.bat/.cmd`; бинарники без преобразований.
- `README.md`: добавлен «Быстрый старт» (Node 22, `npm --prefix crypto_lab install`,
  `check_registry`, `run_fixtures`).
- Проверено скриптом: приватных ключей/токенов (AWS/GitHub/Slack/PEM) в трекаемых файлах нет;
  совпадения — только hex-хэши и фикстуры forge-std.

## 2. Вариант A — самый простой (VS Code, ~2 минуты)

1. Открой папку проекта в VS Code.
2. Слева — иконка **Source Control** (Ctrl+Shift+G).
3. Нажми **Publish to GitHub** (появится, пока remote не задан).
4. VS Code попросит войти в GitHub → **Sign in** → браузер → разрешить.
5. Выбери **Publish to a private repository** (или public — см. §0), имя оставь `Поиск уязвимостей`
   или латиницей `vuln-research-lab` (GitHub имя репо лучше латиницей).
6. Готово: VS Code сам создаст репо и запушит `main`.

## 3. Вариант B — вручную (если Publish to GitHub не появился)

1. На github.com: **New repository** → имя (латиницей), **Private**, **без** README/.gitignore/license
   (иначе будет конфликт историй) → Create.
2. В VS Code: **Terminal → New Terminal**, выполни (подставь свой логин/имя):
   ```bash
   git remote add origin https://github.com/<ЛОГИН>/<РЕПО>.git
   git branch -M main
   git push -u origin main
   ```
3. При первом push откроется окно **Git Credential Manager** → **Sign in with your browser** →
   разрешить. Пароль от GitHub вводить не нужно (если попросит — нужен Personal Access Token:
   Settings → Developer settings → Tokens (classic) → scope `repo`).
4. Проверка: `git remote -v` показывает origin; на github.com виден коммит.

## 4. Обновления после публикации

- В VS Code: изменил файлы → Source Control → сообщение коммита → **Commit** → **Sync Changes**
  (это push). Или в терминале: `git add -A && git commit -m "..." && git push`.
- Перед push: `node ИНСТРУМЕНТЫ/check_registry.mjs` (должен быть PASS) и
  `node crypto_lab/fixtures/run_fixtures.mjs` (10/10) — чтобы не пушить сломанное состояние.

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
