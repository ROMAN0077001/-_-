# Статические находки по Steam Client Service / IPC — 2026-10-22

Локальный read-only анализ на машине пользователя. Никаких изменений в систему не вносилось.
Динамические проверки — только в VM.

## 1. Что запущено

```
Steam Client Service: Running, LocalSystem
steamservice.exe:     C:\Program Files (x86)\Common Files\Steam\SteamService.exe
SteamService.dll:     C:\Program Files (x86)\Common Files\Steam\SteamService.dll
version:              11.12.30.07
steam.exe:            D:\Program Files (x86)\Steam\steam.exe
steamwebhelper.exe:   D:\Program Files (x86)\Steam\bin\cef\cef.win64\steamwebhelper.exe
libcef.dll:           126.0.6478.183 (Chromium 126, 2024)
```

## 2. IPC-объекты

Проверка от обычного пользователя (`ragim`, admin=False):

| Объект | READ | WRITE/WAIT/SIGNAL |
|---|---|---|
| `Global\SteamClientService_SharedMemFile` | OPEN | **OPEN for WRITE** |
| `Global\SteamClientService_SharedMemLock` | — | **OPEN for SIGNAL** |
| `Global\SecureDesktopInput_mem` | DENY (win32=2, not found) | DENY (not found) |
| `Global\SecureDesktop_MovieStream` | DENY (win32=2, not found) | DENY (not found) |
| `Global\SteamServiceUpdateMutex` | DENY (not found) | — |

Вывод: BrokenPipe-предусловие (writable section + signalable gate) подтверждено. Secure desktop
объекты создаются on demand — их ACL надо проверять в момент UAC/secure desktop в VM.

## 3. Service-side интерфейсы (`SteamService.dll`)

Экспорты:

```
CreateInterface
SteamService_RunMainLoop
SteamService_Shutdown
SteamService_StartThread
SteamService_Stop
```

Интерфейсы, найденные в строках:

```
IClientInstallUtils
IClientModuleManager
IClientProcessMonitor
IClientSecureDesktop
IClientWindowsHWMonitor
IRegistryInterface
```

Классы/объекты:

```
CCrossProcessPipe
CPipeWaiter
IProcessPipe
ISharedMem@IPC
Win32SharedMemory@IPC
CServerPipe
```

Строки, указывающие на операции:

```
AddInstallScriptToWhiteList
RunInstallScript
InstallScriptParser
InstallScriptThread
GetInstallScriptExitCode
AddUninstallEntry
AddToFirewall
AddToGameExplorer
GetCPUTemperature
%INSTALLDIR%
Global\SecureDesktopInput_mem
Global\SecureDesktop_MovieStream
```

## 4. Импорты, важные для привилегий

`SteamService.exe`:

```
KERNEL32: LoadLibraryW, LoadLibraryExW, CreateProcessW, CreateProcessAsUserW,
          OpenProcess, DuplicateHandle, CreateSymbolicLinkW, DeviceIoControl
ADVAPI32: CreateProcessAsUserW, DuplicateTokenEx, AdjustTokenPrivileges,
          SetNamedSecurityInfoW, SetEntriesInAclW, RegSetValueExW, RegCreateKeyExA
WINTRUST: WinVerifyTrust
SHELL32:  ShellExecuteW
```

`SteamService.dll`:

```
KERNEL32: LoadLibraryA, LoadLibraryExA, CreateProcessW, OpenProcess,
          CreateFileMappingA, MapViewOfFile, CreatePipe, PeekNamedPipe
ADVAPI32: RegSetValueExW, RegCreateKeyExW, SetNamedSecurityInfoW,
          GetNamedSecurityInfoW, SetEntriesInAclA, CreateProcessAsUserW
```

Вывод: сервис умеет грузить DLL, создавать процессы от SYSTEM, работать с реестром и ACL.
`WinVerifyTrust` указывает на проверку подписи, но нужно проверить, какие именно объекты
проверяются.

## 5. ACL и подписи

- `D:\Program Files (x86)\Steam` и `D:\Program Files (x86)\Steam\bin` — **BUILTIN\Пользователи: (F)**.
  Это writable-папка для обычного пользователя.
- `C:\Program Files (x86)\Common Files\Steam` — Users только RX.
- `SteamService.dll`, `SteamService.exe`, `cpuidsdk.dll`, `steamxboxutil*.exe` — подписи Valve
  валидны.
- `SteamService.exe` импортирует `WinVerifyTrust`; вероятно, подпись модулей проверяется.

Гипотеза DLL hijack: если сервис грузит какой-то модуль из writable `Steam\bin` без проверки
подписи — LPE. Нужен Procmon в VM (фильтр `SteamService.exe` + `Load Image`).

## 6. `steamclient.dll` — клиентская поверхность

Найдены десятки интерфейсов, включая:

```
IClientAppManager, IClientApps, IClientAudio, IClientBilling, IClientCompat,
IClientConfigStore, IClientDepotBuilder, IClientFriends, IClientGameCoordinator,
IClientGameNotifications, IClientGameServerInternal, IClientGameServerStats,
IClientGameStats, IClientHTTP, IClientInstallUtils, IClientInventory,
IClientMatchmaking, IClientModuleManager, IClientMusic, IClientNetworkDeviceManager,
IClientNetworking, IClientParentalSettings, IClientParties, IClientProcessMonitor,
IClientProductBuilder, IClientRemoteClientManager, IClientRemotePlay,
IClientRemoteStorage, IClientScreenshots, IClientSecureDesktop, IClientShader,
IClientSharedConnection, IClientShortcuts, IClientStreamClient, IClientStreamLauncher,
IClientSystemAudioManager, IClientSystemDisplayManager, IClientSystemDockManager,
IClientSystemManager, IClientSystemPerfManager, IClientTimeline, IClientUGC,
IClientUnifiedMessages, IClientUser, IClientUserStats, IClientUtils, IClientVR,
IClientVideo, IClientWindowsHWMonitor, IRegistryInterface
```

Для LPE важны только те, что реализованы в `SteamService.dll` (service-side). Остальные —
клиентские (user-level) и интересны для RCE/IDOR, не для повышения привилегий.

## 7. Гипотезы по приоритету

### H1 — Secure desktop input injection (High/Critical)

`IClientSecureDesktop` + `Global\SecureDesktopInput_mem`. Если стандартный пользователь может
писать в input-память secure desktop, он может инжектить ввод в UAC/парольный экран.
Проверка: в VM открыть UAC, не подтверждать, запустить `probe_named_objects.ps1`.
Если `[OPEN] ... WRITE` — кандидат.

### H2 — Secure desktop content leak (High)

`Global\SecureDesktop_MovieStream`. Если стандартный пользователь может читать поток, он может
видеть содержимое secure desktop (пароли, UAC). Проверка та же.

### H3 — Registry interface over IPC (Critical)

`IRegistryInterface` в `SteamService.dll`. Если сервис принимает registry-операции по IPC,
возможна запись в HKLM от SYSTEM. Проверка: в Ghidra найти, кто создаёт/вызывает
`IRegistryInterface`, и какие проверки прав есть.

### H4 — Module manager path (High)

`IClientModuleManager`. Если можно указать путь к модулю, который сервис загрузит как SYSTEM,
это DLL hijack. Проверка: Ghidra + Procmon (Load Image).

### H5 — Process monitor (High)

`IClientProcessMonitor`. Если можно завершать/инжектить процессы от SYSTEM, это LPE.
Проверка: Ghidra, методы с PID/handle.

### H6 — HW monitor (Medium)

`IClientWindowsHWMonitor` (`GetCPUTemperature`). Проверить источник данных: WMI, драйвер,
IOCTL. Если caller-controlled — возможен SSRF/IOCTL abuse.

### H7 — Install utils new variant (High)

`IClientInstallUtils`, `InstallScriptParser`, `AddInstallScriptToWhiteList`,
`RunInstallScript`. BrokenPipe известен; искать другие команды/поля VDF, не покрытые подписью:
`installscript`, `launch`, `RunProcess`, `Registry`, `%INSTALLDIR%`, symlink/junction.

### H8 — Cross-process pipe (Medium/High)

`CCrossProcessPipe`, `CServerPipe`, `CPipeWaiter`. Проверить десериализацию/парсинг фреймов:
possible memory corruption in SYSTEM service.

### H9 — CEF 126 (High, separate track)

`libcef.dll` 126.0.6478.183 (2024) в клиенте 2026 года. Если есть рабочий CVE и delivery vector —
RCE. Версия сама по себе не баг; нужен PoC в VM.

## 8. Что делать в VM

1. `probe_named_objects.ps1` при открытом UAC — H1/H2.
2. Procmon `SteamService.exe` + `Load Image` — H4 и DLL hijack.
3. Ghidra `SteamService.dll` — H3/H5/H6/H7/H8.
4. `04_PatchDay_Diff.ps1` до/после обновления — что изменилось.
5. CEF 126 — отдельный трек, VM + тестовый сайт.

## 9. Безопасность

Только VM, только тестовый аккаунт, снапшот перед экспериментами. Не запускать эксплойты на
основной машине. Не трогать чужие данные и сервисы. Не публиковать находки до фикса.
