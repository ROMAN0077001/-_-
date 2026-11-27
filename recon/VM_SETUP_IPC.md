# Track A — Steam Client Service IPC: VM setup and test plan

Цель: найти новый вариант LPE/повышения привилегий в `steamservice.exe` (SYSTEM), не повторяя
публичный BrokenPipe.

Работать только в изолированной Windows VM. На основной машине — только статический анализ
(строки, импорты, ACL), без запуска эксплойтов.

## 1. Что нужно от тебя

1. **Гипервизор**: Hyper-V (уже есть в Windows 10 Pro), VirtualBox или VMware.
2. **VM**: Windows 10/11 x64, 4 CPU, 8 GB RAM, 60 GB disk, NAT.
3. **Steam** в VM: установить, запустить, войти **тестовым** аккаунтом (не основным).
4. **Инструменты в VM**:
   - Sysinternals Suite: Procmon, Process Explorer, AccessChk, WinObj, ListDLLs, Autoruns.
   - Ghidra + JDK 21 (для анализа `SteamService.dll`).
   - x64dbg или WinDbg (опционально).
   - Python 3 (для Ghidra-скриптов).
   - 7-Zip.
5. **Снапшот** «clean» до тестов, чтобы откатываться.
6. Разрешение запускать read-only PowerShell-скрипты из этого репозитория в VM.

Не давай пароль от основного Steam-аккаунта. В VM — отдельный тестовый аккаунт.

## 2. Что я уже нашёл статически

`SteamService.dll` экспортирует:

```
CreateInterface
SteamService_RunMainLoop
SteamService_Shutdown
SteamService_StartThread
SteamService_Stop
```

Интерфейсы:

```
IClientInstallUtils
IClientModuleManager
IClientProcessMonitor
IClientSecureDesktop
IClientWindowsHWMonitor
IRegistryInterface
```

Ключевые строки:

```
AddInstallScriptToWhiteList
RunInstallScript
InstallScriptParser
InstallScriptThread
%INSTALLDIR%
%s%s_SharedMemFile
%s%s_SharedMemLock
Global\SecureDesktopInput_mem
Global\SecureDesktop_MovieStream
Global\SteamServiceUpdateMutex
CCrossProcessPipe
CPipeWaiter
IProcessPipe
ISharedMem@IPC
Win32SharedMemory@IPC
```

Самое интересное:

- **`IClientSecureDesktop`** + `Global\SecureDesktopInput_mem` / `Global\SecureDesktop_MovieStream`.
  Если обычный пользователь может писать в input-память secure desktop, это потенциальная
  инъекция ввода в UAC/secure desktop. Если читать MovieStream — потенциальная утечка
  содержимого secure desktop. Сейчас объекты не созданы (win32=2), их надо ловить в момент
  UAC/secure desktop.
- **`IRegistryInterface`** — если сервис принимает registry-операции по IPC, возможна запись
  в HKLM от SYSTEM.
- **`IClientModuleManager`** — загрузка модулей; проверить, можно ли подсунуть путь.
- **`IClientProcessMonitor`** — операции с процессами; проверить, можно ли завершать/инжектить.
- **`IClientWindowsHWMonitor`** — hardware monitor (`GetCPUTemperature`); проверить источник данных
  и привилегии.
- **`IClientInstallUtils`** — известный BrokenPipe-класс; искать другие команды/поля VDF.

## 3. Порядок работы в VM

### Шаг 1. Baseline

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\01_Inventory.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\02_IPC_Surface.ps1
```

Зафиксируй: версия `steamservice.exe`, SHA-256, ACL, состояние IPC-объектов.

### Шаг 2. Проверка secure desktop

1. Открой UAC-промпт (например, установщик, требующий повышения; не подтверждай).
2. Не закрывая промпт, из обычной сессии запусти:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\probe_named_objects.ps1
```

3. Смотри строки:

```
Global\SecureDesktopInput_mem   READ/WRITE
Global\SecureDesktop_MovieStream READ/WRITE
```

Если `[OPEN] ... WRITE` — это кандидат High/Critical. Если `[DENY]` — хорошо.
4. Повтори для обычного Steam-логина (secure desktop при вводе пароля), если применимо.

### Шаг 3. Procmon: что грузит сервис

1. Запусти Procmon от администратора.
2. Фильтр: `Process Name is SteamService.exe` + `Operation is Load Image`.
3. Перезапусти `Steam Client Service`.
4. Смотри, откуда загружаются DLL: `C:\Program Files (x86)\Common Files\Steam` (protected)
   или `D:\Program Files (x86)\Steam\bin` (user-writable).
5. Если сервис грузит DLL/EXE из user-writable папки без проверки подписи — кандидат на DLL hijack.

### Шаг 4. Named pipes и объекты

```powershell
# WinObj или AccessChk
accesschk.exe -ow "Global\SteamClientService_SharedMemFile"
accesschk.exe -ow "Global\SteamClientService_SharedMemLock"
```

Проверь также `\\.\pipe\SteamClientService*` через WinObj/PipeList.

### Шаг 5. Ghidra

1. Импортируй `C:\Program Files (x86)\Common Files\Steam\SteamService.dll`.
2. Найди `CreateInterface` и строки `IClientInstallUtils`, `IClientModuleManager`,
   `IClientProcessMonitor`, `IClientSecureDesktop`, `IClientWindowsHWMonitor`, `IRegistryInterface`.
3. Восстанови vtable/методы каждого интерфейса.
4. Ищи методы с параметрами `path`, `url`, `registry`, `process`, `handle`, `pid`.
5. Для каждого — проверь, какие проверки прав/подписи есть.

### Шаг 6. Patch-day diff

Перед обновлением Steam:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\04_PatchDay_Diff.ps1
```

После обновления:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\04_PatchDay_Diff.ps1 -Compare -BaselinePath .\steam_baseline.json -ScanIds
```

Ищи изменения вокруг интерфейсов и констант.

## 4. Правила безопасности

- Только VM, только тестовый аккаунт.
- Не запускать эксплойты на основной машине.
- Не изменять системные файлы хоста.
- Не атаковать чужие сервисы/аккаунты.
- Перед каждым экспериментом — снапшот.
- Если что-то пошло не так — откат снапшота, не «дочищать» вручную.

## 5. Что присылать мне

- Вывод `01_Inventory.ps1` и `02_IPC_Surface.ps1`.
- Вывод `probe_named_objects.ps1` при открытом UAC.
- Procmon-лог (CSV) по `SteamService.exe` + `Load Image`.
- Список экспортов/интерфейсов из Ghidra (или скриншоты).
- Версию Steam и SHA-256 `steamservice.exe` до/после обновления.
