@echo off
setlocal
set "FORGE=E:\Tools\foundry\forge.exe"
set "CAST=E:\Tools\foundry\cast.exe"
cd /d "%~dp0"

echo ==========================================================
echo  CRYPTO LAB - MANUAL VERIFICATION (fork / read-only)
echo ==========================================================
echo.

if not exist "%FORGE%" (
  echo [!] forge not found: "%FORGE%"
  echo     Fix FORGE in this file. Steps 1-4 skipped.
  goto detectors
)
if not exist "%CAST%" (
  echo [!] cast not found: "%CAST%"
  echo     Fix CAST in this file. Steps 2-4 skipped.
  goto forge_tests
)

:forge_tests
echo [1/5] Exploit tests on Monad fork (expect 2 PASS)...
cd /d "%~dp0poc"
"%FORGE%" test --match-contract MonadBridgePoc -vv
cd /d "%~dp0"
echo.

if not exist "%CAST%" goto detectors
echo [2/5] Bridge: 2-of-2 threshold (expect threshold=2)...
"%CAST%" call 0x92957b3D0CaB3eA7110fEd1ccc4eF564981a59Fc "getReceiveTransceiversForChain(uint16)(address[],uint8)" 2 --rpc-url https://rpc.monad.xyz
echo.

echo [3/5] Bridge: WETH inbound limit on Monad (expect 53251584000008)...
"%CAST%" call 0x36878C6FCa7e0E8a88F90dc410CfBBcA5B695C95 "getInboundLimitParams((uint16,bytes32),uint16)((uint72,uint72,uint64))" "(2,0x000000000000000000000000C02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2)" 2 --rpc-url https://rpc.monad.xyz
echo.

echo [4/5] INV-1 WETH: locked (Ethereum) vs supply (Monad)...
"%CAST%" call 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2 "balanceOf(address)(uint256)" 0x556790e948b9920A8868bCAFcC87D25e82e8a075 --rpc-url https://ethereum-rpc.publicnode.com
"%CAST%" call 0xEE8c0E9f1BFFb4Eb878d8f15f368A02a35481242 "totalSupply()(uint256)" --rpc-url https://rpc.monad.xyz
echo.

:detectors
echo [5/5] LayerZero DVN configs (Ethereum paths: 3-4 required; Arbitrum: DeadDVN)...
node uln_decode.mjs
echo.

echo ==========================================================
echo  Done. See VERIFY_ME.md for interpretation.
echo ==========================================================
endlocal
