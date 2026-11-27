// A2 — selectors/topics via Foundry `cast sig` (authoritative keccak). Writes sel.json.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const SIGS = {
  // StockLend market
  "owner()": 1, "pendingOwner()": 1, "paused()": 1, "stock()": 1, "usdg()": 1, "collateral()": 1, "router()": 1,
  "poolFee()": 1, "collateralFeed()": 1, "collateralPoolFee()": 1, "collateralScale()": 1, "haircutBps()": 1,
  "mmHaircutBps()": 1, "lastCollPx()": 1, "oracle()": 1, "getParams()": 1, "totalShares()": 1, "totalAssets()": 1,
  "lentOut()": 1, "accFeePerShare()": 1, "protocolFees()": 1, "shares(address)": 1, "feeDebt(address)": 1,
  "feesOwed(address)": 1, "streamRateX18()": 1, "streamEnd()": 1, "streamLast()": 1, "nextLoanId()": 1,
  "loans(uint256)": 1, "collateralOwed(address)": 1, "flashFeeBps()": 1, "idle()": 1, "loan(uint256)": 1,
  "value(uint256,uint256)": 1, "collPx()": 1, "collValue(uint256)": 1, "collFor(uint256)": 1, "collateralPaused()": 1,
  "assetsOf(address)": 1, "pendingFees(address)": 1, "unstreamedFees()": 1, "accruedFee(uint256)": 1,
  "loanMark(uint256)": 1, "debtUsdg(uint256)": 1, "healthBps(uint256)": 1, "matured(uint256)": 1,
  "liquidatable(uint256)": 1, "buyInSlipBps(uint256)": 1, "termPrice()": 1, "quote(uint256)": 1,
  "maxFlashLoan(address)": 1, "flashFee(address,uint256)": 1, "MATURITY_GRACE()": 1, "FEE_STREAM()": 1,
  // TwoPriceOracle
  "stockFeed()": 1, "pool()": 1, "stockIsToken0()": 1, "window()": 1, "maxFeedAge()": 1, "closedAfter()": 1,
  "calendar()": 1, "openBandBps()": 1, "closedBandBps()": 1, "oracleUsdg()": 1, "spotUsdg()": 1, "twapTick()": 1,
  "twapUsdg()": 1, "calendarClosed()": 1, "closed()": 1, "mark()": 1, "markAt(uint256)": 1, "premiumBps()": 1,
  "snapshot()": 1,
  // TradingCalendar
  "isClosed(uint256)": 1, "tradingDate(uint256)": 1, "nextOpen(uint256)": 1, "nextClose(uint256)": 1,
  "utcOffset(uint256)": 1, "override_(uint256)": 1, "dateClosed(uint256)": 1,
  // Stock token / registry / ERC20
  "name()": 1, "symbol()": 1, "decimals()": 1, "totalSupply()": 1, "ACCESS_CONTROLLED_REGISTRY()": 1, "uid()": 1,
  "terms()": 1, "tokenPaused()": 1, "oraclePaused()": 1, "uiMultiplier()": 1, "newUIMultiplier()": 1,
  "effectiveAt()": 1, "totalSupplyUI()": 1, "balanceOfUI(address)": 1, "balanceOf(address)": 1,
  "hasRole(bytes32,address)": 1, "getRoleAdmin(bytes32)": 1, "getRoleMemberCount(bytes32)": 1,
  "getRoleMember(bytes32,uint256)": 1, "getRoleMembers(bytes32)": 1, "isBlocked(address)": 1,
  "DEFAULT_ADMIN_ROLE()": 1, "MINTER_ROLE()": 1, "BURNER_ROLE()": 1, "implementation()": 1, "admin()": 1,
  "upgradeTo(address)": 1, "upgrader()": 1, "getBeacon()": 1,
  "latestRoundData()": 1, "token0()": 1, "token1()": 1, "fee()": 1, "slot0()": 1, "liquidity()": 1,
  "observe(uint32[])": 1, "decimals()": 1, "description()": 1, "aggregator()": 1, "phaseId()": 1,
  // Uniswap v3 factory / pool
  "getPool(address,address,uint24)": 1, "factory()": 1, "tickSpacing()": 1, "observations(uint256)": 1,
  // events (topic0)
  "Borrow(uint256,address,uint256,uint256,uint256,uint256,uint64)": 1,
  "Liquidate(uint256,address,address,uint256,uint256,uint256)": 1,
  "BuyIn(uint256,address,address,uint256,uint256,uint256)": 1,
  "WriteOff(uint256,uint256,uint256)": 1, "Closed(uint256,uint256)": 1, "Repay(uint256,uint256,uint256)": 1,
  "Deposit(address,uint256,uint256)": 1, "Withdraw(address,uint256,uint256)": 1,
  "FlashLoan(address,address,uint256,uint256)": 1, "RoleGranted(bytes32,address,address)": 1,
  "RoleRevoked(bytes32,address,address)": 1, "Blocked(address)": 1, "Unblocked(address)": 1, "Paused()": 1,
  "Unpaused()": 1, "OraclePaused()": 1, "OracleUnpaused()": 1,
  "UIMultiplierUpdated(uint256,uint256,uint256)": 1, "OracleSet(address)": 1,
  "MaturityExtended(uint256,uint64)": 1, "ParamsSet((uint16,uint16,uint16,uint16,uint16,uint16,uint16,uint16,uint16,uint16,uint16,uint32,uint32,uint32,uint128,uint128))": 1,
  "Transfer(address,address,uint256)": 1, "CollateralClaimed(address,uint256)": 1,
  "Upgraded(address)": 1, "Initialized(uint64)": 1,
  // ---- KIN (HyperEVM) ----
  "BURNER_ROLE()": 1, "pauserRegistry()": 1, "getHypercoreDeployer()": 1, "DOMAIN_SEPARATOR()": 1,
  "stakingAccountant()": 1, "validatorManager()": 1, "tokenAddress()": 1, "totalStaked()": 1, "totalClaimed()": 1,
  "totalQueuedWithdrawals()": 1, "stakingLimit()": 1, "minStakeAmount()": 1, "maxStakeAmount()": 1, "whitelistEnabled()": 1,
  "stakingPaused()": 1, "withdrawalPaused()": 1, "oracleManager()": 1, "rewardShareTracker()": 1, "instantUnstakePool()": 1,
  "treasury()": 1, "L1_HYPE_CONTRACT()": 1, "HYPE_TOKEN_ID()": 1, "hypeBuffer()": 1, "targetBuffer()": 1, "unstakeFeeRate()": 1,
  "withdrawalDelay()": 1, "quickWithdrawalDelay()": 1, "minWithdrawalAmount()": 1, "getFacetAddress(bytes4)": 1, "getFacetAddresses()": 1,
  "OPERATOR_ROLE()": 1, "SENTINEL_ROLE()": 1, "TREASURY_ROLE()": 1, "MANAGER_ROLE()": 1, "PAUSER_ROLE()": 1, "GUARDIAN_ROLE()": 1,
  "kHYPEToHYPE(uint256)": 1, "HYPEToKHYPE(uint256)": 1, "totalRewards()": 1, "totalSlashing()": 1, "getAuthorizedManagerCount()": 1,
  "getAuthorizedManagerAt(uint256)": 1, "getUniqueTokenCount()": 1, "getUniqueTokenAt(uint256)": 1, "isAuthorizedManager(address)": 1,
  "isPaused(address)": 1, "pauser()": 1, "guardian()": 1, "getDelegation(address)": 1, "validatorActiveState(address)": 1,
  "idToMarketParams(bytes32)": 1, "totalSupplyAssets(bytes32)": 1, "totalBorrowAssets(bytes32)": 1, "totalCollateral(bytes32)": 1,
  "feeRecipient()": 1, "BASE_FEED_1()": 1, "BASE_FEED_2()": 1, "QUOTE_FEED_1()": 1, "BASE_VAULT()": 1, "QUOTE_VAULT()": 1,
  "SCALE_FACTOR()": 1, "price(bytes32)": 1, "stHYPE()": 1, "exchangeRate()": 1, "convertToAssets(uint256)": 1, "previewDeposit(uint256)": 1,
  "asset()": 1, "totalAssets()": 1, "rate()": 1, "pricePerShare()": 1, "getRate()": 1, "convertToShares(uint256)": 1,
};
const out = {};
const here = dirname(fileURLToPath(import.meta.url));
for (const s of Object.keys(SIGS)) {
  try {
    out[s] = execFileSync("cast", ["sig", s], { encoding: "utf8" }).trim();
  } catch (e) {
    out[s] = "ERR " + String(e.message).slice(0, 80);
  }
}
writeFileSync(join(here, "sel.json"), JSON.stringify(out, null, 1));
console.log(Object.keys(out).length, "selectors; errors:", Object.entries(out).filter(([, v]) => v.startsWith("ERR")));
