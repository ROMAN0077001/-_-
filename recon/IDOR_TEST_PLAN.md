# Track B — Community/Help IDOR + auth: two-account test plan

Цель: найти нарушение доступа к приватным данным или auth-потоку на `steamcommunity.com`,
`store.steampowered.com`, `help.steampowered.com` и `api.steampowered.com`.

Работать только со **своими двумя аккаунтами** A и B. Чужие профили/данные не трогать.

## 1. Что нужно от тебя

1. Создать **два Steam-аккаунта** на свою почту/телефон:
   - **A** — «жертва» с приватными настройками;
   - **B** — «атакующий» для попыток доступа.
2. Не давать мне пароли. Ты сам логинишься:
   - A — в in-app browser (или отдельный профиль);
   - B — в другом браузере/профиле (Chrome/Edge/Firefox).
3. На аккаунте A выставить:
   - профиль **Private**;
   - список игр **Private**;
   - друзей **Private**;
   - wishlist **Private**;
   - инвентарь **Private** (если есть предметы);
   - комментарии профиля — только друзья/приватно.
4. На аккаунте A добавить немного тестовых данных:
   - 1–2 игры/достижения (можно бесплатные);
   - 1 комментарий/пост/скриншот (если доступно);
   - 1–2 предмета в инвентаре (можно бесплатные/из магазина, без реальных денег).
5. На аккаунте B создать **Web API key**:
   `https://steamcommunity.com/dev/apikey` (домен можно `localhost`).
6. Сказать мне, когда A и B готовы, и в каком браузере какой аккаунт.

## 2. Как будем сравнивать

Для каждого теста:

1. Открываешь объект как **A** — фиксируешь, что видно (и что настройка приватная).
2. Открываешь тот же объект как **B** — фиксируешь, что видно.
3. Если B видит приватное — кандидат.
4. Подтверждаешь, что A действительно Private (скриншот настроек).
5. Не листаешь чужие данные; сохраняешь только минимальный ответ.

## 3. Матрица тестов

### 3.1. Профиль

Подставь `<A>` = SteamID64 аккаунта A.

| # | URL | Что проверяем |
|---|---|---|
| 1 | `https://steamcommunity.com/profiles/<A>/` | Приватный профиль: B не должен видеть private-поля |
| 2 | `https://steamcommunity.com/profiles/<A>/?xml=1` | XML-профиль: не отдаёт ли private-поля |
| 3 | `https://steamcommunity.com/profiles/<A>/games/?tab=all` | Список игр при Private |
| 4 | `https://steamcommunity.com/profiles/<A>/games/?tab=all&xml=1` | XML игр |
| 5 | `https://steamcommunity.com/profiles/<A>/friends/` | Друзья при Private |
| 6 | `https://steamcommunity.com/profiles/<A>/badges/` | Бейджи/уровень |
| 7 | `https://steamcommunity.com/profiles/<A>/recommended/` | Рекомендации |
| 8 | `https://steamcommunity.com/profiles/<A>/screenshots/` | Скриншоты |
| 9 | `https://steamcommunity.com/profiles/<A>/images/` | Artwork |
| 10 | `https://steamcommunity.com/profiles/<A>/videos/` | Видео |
| 11 | `https://steamcommunity.com/profiles/<A>/workshop/` | Workshop-элементы |
| 12 | `https://steamcommunity.com/profiles/<A>/inventory/` | Инвентарь |
| 13 | `https://steamcommunity.com/profiles/<A>/stats/<appid>` | Статистика игры |
| 14 | `https://steamcommunity.com/comment/Profile/render/<A>/-1/` | Комментарии профиля |

### 3.2. Wishlist / follow

| # | URL | Что проверяем |
|---|---|---|
| 15 | `https://store.steampowered.com/wishlist/profiles/<A>/` | Приватный wishlist |
| 16 | `https://api.steampowered.com/IWishlistService/GetWishlist/v1/?steamid=<A>` | API wishlist без ключа |
| 17 | `https://api.steampowered.com/IWishlistService/GetWishlistItemCount/v1/?steamid=<A>` | Количество |
| 18 | `https://api.steampowered.com/IWishlistService/GetWishlistSortedFiltered/v1/?steamid=<A>&share_token=` | Share token |
| 19 | `https://api.steampowered.com/IStoreService/GetGamesFollowed/v1/?steamid=<A>&key=<B_KEY>` | Followed games |
| 20 | `https://api.steampowered.com/IStoreService/GetGamesFollowedCount/v1/?steamid=<A>&key=<B_KEY>` | Количество |

### 3.3. Web API с ключом B

| # | URL | Что проверяем |
|---|---|---|
| 21 | `ISteamUser/GetPlayerSummaries/v2/?key=<B_KEY>&steamids=<A>` | Публичные поля |
| 22 | `ISteamUser/GetFriendList/v1/?key=<B_KEY>&steamid=<A>&relationship=friend` | Друзья при Private |
| 23 | `ISteamUser/GetUserGroupList/v1/?key=<B_KEY>&steamid=<A>` | Группы |
| 24 | `IPlayerService/GetOwnedGames/v1/?key=<B_KEY>&steamid=<A>&include_appinfo=1` | Игры при Private |
| 25 | `IPlayerService/GetRecentlyPlayedGames/v1/?key=<B_KEY>&steamid=<A>` | Недавние игры |
| 26 | `IPlayerService/GetBadges/v1/?key=<B_KEY>&steamid=<A>` | Бейджи |
| 27 | `IPlayerService/GetSteamLevel/v1/?key=<B_KEY>&steamid=<A>` | Уровень |
| 28 | `ISteamUserStats/GetUserStatsForGame/v2/?key=<B_KEY>&steamid=<A>&appid=<appid>` | Статы |
| 29 | `IPlayerService/GetCommunityBadgeProgress/v1/?key=<B_KEY>&steamid=<A>` | Прогресс |

### 3.4. Инвентарь

| # | URL | Что проверяем |
|---|---|---|
| 30 | `https://steamcommunity.com/inventory/<A>/730/2?l=english&count=5000` | CS2-инвентарь |
| 31 | `https://steamcommunity.com/inventory/<A>/440/2?l=english&count=5000` | TF2-инвентарь |
| 32 | `https://steamcommunity.com/inventory/<A>/570/2?l=english&count=5000` | Dota 2-инвентарь |

Если A не имеет предметов в этих играх, тест может быть неинформативным. Можно взять бесплатный
предмет или пропустить.

### 3.5. Help / auth (осторожно)

Не спамить support. Начать с self-service:

| # | Действие | Что проверяем |
|---|---|---|
| 33 | `https://help.steampowered.com/en/` | Доступ к account settings/recivery |
| 34 | Смена email/phone на A | Токены, подтверждения, повторное использование |
| 35 | SteamGuard: вход с нового устройства | Rate limit, код, backup codes |
| 36 | QR-логин | `client_id`/`request_id`, подтверждение |
| 37 | Восстановление пароля | Токен, email enumeration |

Если нужен support-тикет: **один** бенign-тикет с A, затем B пытается открыть его по ID.
Не создавать много тикетов, не писать сотрудникам, не использовать social engineering.

## 4. Формат evidence

Для каждого кандидата:

```
[UTC timestamp]
A privacy setting: <screenshot/описание>
A view: <что видно>
B request: <curl или URL>
B response: <status, headers, redacted body>
Expected: <что должно быть>
Actual: <что получено>
Negative control: <публичное поле, которое B видит нормально>
```

Не прикладывать чужие данные. Если случайно открылось чужое — один скриншот, закрыть, репорт.

## 5. Что присылать мне

- SteamID64 A и B (не пароли).
- Список настроек приватности A.
- Результаты по каждому тесту: `A видит / B видит / статус`.
- Для кандидатов — полный HTTP-ответ (redacted) и скриншот.
- Web API key B можно не присылать; ты можешь выполнять запросы сам и присылать только ответы.

## 6. Правила

- Только A и B, только свои данные.
- Read-only; никаких изменений чужих объектов.
- Никаких массовых запросов/сканеров.
- Не трогать чужие профили, инвентари, тикеты.
- Не публиковать и не продавать находки.
- Если что-то пошло не так — остановиться и сообщить.
