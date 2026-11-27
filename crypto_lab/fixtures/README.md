# fixtures/ — offline детекторы без сети

Минимальный детерминированный набор для проверки offline-детекторов лаборатории
(`kava_class_scan.mjs`, `novel_class_scan.mjs`) без RPC и сети. Все контракты в
`contracts/` — **синтетические**, написаны руками под конкретные регулярки детекторов,
не реальные протоколы. Оба детектора принимают корень сканирования как `argv[2]`,
поэтому код детекторов не менялся.

## Состав

| Файл | Что проверяет |
|---|---|
| `contracts/flawed_ctoken/FlawedCToken.sol` | Kava-класс, positive: compound-маркеры (`accrueInterest`, `initialExchangeRateMantissa`) + деление на supply с единственным `== 0` guard → `ZERO-GUARD-ONLY`, попадает в TOP |
| `contracts/vault_4626/SyntheticVault.sol` | ERC4626, negative-контроль класса: share-математика с `VIRTUAL_SHARES` floor → guard `FLOOR/protected?`, в TOP не попадает |
| `contracts/combo_sink/SyntheticSink.sol` | Novel-класс, positive: P1 combo-drain (`target.call(data)` × `transferFrom`), P2 writable-snapshot (`positions[x] +=/-=`), P3 flash-redemption (`redeem` + `getReserves`, без TWAP-guard) |
| `contracts/clean_token/SyntheticToken.sol` | Negative control для обоих детекторов: обычный токен, 0 срабатываний |
| `run_fixtures.mjs` | Smoke-runner: запускает оба детектора на `contracts/`, сверяет JSON-суммарии с ожидаемыми, печатает PASS/FAIL |

## Как запускать

```bash
node crypto_lab/fixtures/run_fixtures.mjs
```

Offline, без RPC, без новых зависимостей. Exit 0 = все проверки PASS.
Детекторы пишут вывод в захардкоженные `crypto_lab/tmp/<name>.{txt,json}` —
runner бэкапит эти живые файлы перед прогоном и восстанавливает после, чтобы
фикстурный прогон не затирал реальные результаты сканов.

## Ожидаемый вывод (стабильные строки; в JSON суммариях даты нет)

```text
PASS  kava_class_scan  flawed_ctoken  summary
      expected: {"files":1,"compoundFiles":1,"erc4626Files":0,"hits":1,"top":1}
      actual:   {"files":1,"compoundFiles":1,"erc4626Files":0,"hits":1,"top":1}
PASS  kava_class_scan  flawed_ctoken  top-hit guard
      expected: [{"file":"FlawedCToken.sol","line":17,"guard":"ZERO-GUARD-ONLY"}]
      actual:   [{"file":"FlawedCToken.sol","line":17,"guard":"ZERO-GUARD-ONLY"}]
PASS  kava_class_scan  vault_4626  summary
      expected: {"files":1,"compoundFiles":0,"erc4626Files":1,"hits":1,"top":0}
      actual:   {"files":1,"compoundFiles":0,"erc4626Files":1,"hits":1,"top":0}
PASS  kava_class_scan  vault_4626  hit guard is FLOOR (not top)
      expected: ["FLOOR/protected?"]
      actual:   ["FLOOR/protected?"]
PASS  kava_class_scan  clean_token  negative control (no hits)
      expected: {"hits":0,"top":0}
      actual:   {"hits":0,"top":0}
PASS  novel_class_scan  combo_sink  summary (P1+P2+P3 fire, P4-P9 silent)
      expected: {"files":1,"p1":1,"p2":1,"p3":1,"p4":0,"p5":0,"p6":0,"p7":0,"p8":0,"p9":0}
      actual:   {"files":1,"p1":1,"p2":1,"p3":1,"p4":0,"p5":0,"p6":0,"p7":0,"p8":0,"p9":0}
PASS  novel_class_scan  combo_sink  P1 hit file
      expected: [{"proto":"combo_sink","file":"SyntheticSink.sol"}]
      actual:   [{"proto":"combo_sink","file":"SyntheticSink.sol"}]
PASS  novel_class_scan  clean_token  negative control (all patterns 0)
      expected: {"files":1,"p1":0,"p2":0,"p3":0,"p4":0,"p5":0,"p6":0,"p7":0,"p8":0,"p9":0}
      actual:   {"files":1,"p1":0,"p2":0,"p3":0,"p4":0,"p5":0,"p6":0,"p7":0,"p8":0,"p9":0}
PASS  novel_class_scan  flawed_ctoken  negative control (all patterns 0)
      ...
PASS  novel_class_scan  vault_4626  negative control (all patterns 0)
      ...

10/10 checks passed (ALL PASS)
```

Соответствующие строки summary детекторов на этом наборе (без временной метки):

```text
# kava_class_scan: proto | solFiles | compound | 4626 | divSupplyHits | zeroGuardOnly
flawed_ctoken                        1    1    0    1    1
vault_4626                           1    0    1    1    0
# novel_class_scan: proto | files | P1 | P2 | P3 | P4..P9
combo_sink                           1    1    1    1    0    0    0    0    0    0
```

Хрупкость: проверки привязаны к строкам/регуляркам детекторов; если правишь
регулярки в `kava_class_scan.mjs`/`novel_class_scan.mjs` или контракты в `contracts/`
— обнови ожидаемые значения в `run_fixtures.mjs` и этот README.
