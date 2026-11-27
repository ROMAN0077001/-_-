// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IERC3156FlashLender} from "@openzeppelin/contracts/interfaces/IERC3156FlashLender.sol";
import {IERC3156FlashBorrower} from "@openzeppelin/contracts/interfaces/IERC3156FlashBorrower.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {FullMath} from "v3-core/contracts/libraries/FullMath.sol";
import {ISwapRouter02, IAggregatorV3} from "./interfaces/IUniswap.sol";
import {TwoPriceOracle} from "./TwoPriceOracle.sol";
import {TradingCalendar} from "./TradingCalendar.sol";

/// A stock-lending market for one tokenized stock on Robinhood Chain: lenders deposit the stock, borrowers post
/// USDG and take the stock out to sell it. Built for the weekend, when the pool trades above a frozen Chainlink
/// price and nothing else on chain can be short.
///
/// Three rules that Morpho-style lending does not have, each because of something a real weekend did:
///
///   1. Debt is valued at max(oracle, pool TWAP)  (TwoPriceOracle.mark). A lender wants stock back, and on a
///      Sunday the only place to get it is the pool. Valuing debt at the frozen oracle hands the borrower a free
///      call struck at 1/LLTV; MSTR at 2.7x Friday's close would have been a total loss for a Morpho lender.
///   2. The borrow fee is charged up front as a share (alpha) of the premium the borrower is selling into:
///      alpha x premium x amount x oracle. No utilisation curve has to "learn" a 60-hour squeeze; the fee reads
///      the two prices at the moment of borrowing. The premium for the FEE uses max(TWAP, spot), so a borrower
///      cannot buy ahead of a lagging TWAP; the borrower's own `maxFeeOpen` bounds it.
///   3. Loans have a term set by the 24/5 calendar and end in a buy-in. A loan opened while the market is open
///      matures at the close at the latest, so nobody pre-positions on Thursday night and rides the weekend at a
///      zero-premium fee; a loan opened while closed matures `reopenGrace` after the next open, when the pool has
///      had time to return to the oracle. After maturity (plus a short grace for the borrower) or below
///      maintenance, anyone may repay the stock against the collateral (liquidate) or spend the collateral in the
///      pool to buy it back (buyIn), the latter bounded to mark x (1 + maxBuyInSlipBps) so a pumped pool cannot
///      drain a matured borrower.
///
/// Nothing here needs a keeper: the calendar computes itself, prices are read on chain, liquidation and buy-in are
/// open to anyone and paid for. The owner (Safe) sets the parameters within sanity bounds; the borrow cap is where
/// depth lives (set it inside what the pool can absorb on a Sunday) and the only number that needs a human.
///
/// Lender income is the collateral token, distributed per share MasterChef-style; principal is the stock and only
/// moves on bad debt (`writeOff`) and on flash-loan fees (paid in stock, so every share appreciates). Fees stream to
/// the lenders over an hour rather than landing at once, so a share that is only here for a transaction earns
/// nothing. Idle stock is also lent within a transaction (ERC-3156): arbitrageurs and liquidators borrow it, use it,
/// return it plus the fee in the same call, and the reentrancy guard keeps them out of every other entrypoint meanwhile.
///
/// The collateral is one ERC-20 per market. USDG is the plain case (no feed, no haircut); a market may instead take
/// a tokenized ETF or stock (SGOV, SPY, ...) priced by its own Chainlink feed against the USDG feed, with a haircut
/// on the value that counts toward margin. Everything the borrower pays or is refunded is in that token: the
/// collateral itself, the open fee, the time fee, the liquidator's seizure, the buy-in budget. Debt, marks and the
/// margin requirement stay in USDG (1e6) and are converted at the collateral price at the moment of each action.
/// Liquidation is in kind (the liquidator brings stock and takes collateral), so it never needs a collateral pool;
/// buyIn spends the collateral through USDG in two hops and is bounded like before. The haircut is frozen into each
/// loan: a later change cannot mass-liquidate.
/// Amounts: stock 18 decimals, USDG 6 decimals, collateral its own decimals, prices 1e6 USDG per whole unit.
contract StockLend is ReentrancyGuard, Ownable2Step, Pausable, IERC3156FlashLender {
    using SafeERC20 for IERC20;

    struct Params {
        uint16 imOpenBps;        // initial margin while the market is open, e.g. 13000 = 130% of debt at mark
        uint16 imClosedBps;      // initial margin in the closed regime, e.g. 20000
        uint16 mmBps;            // maintenance margin, e.g. 11500
        uint16 alphaBps;         // lender share of the premium, e.g. 3500
        uint16 baseRateBps;      // time fee per year on the oracle notional, e.g. 500
        uint16 closedRateBps;    // surcharge per year while opened in the closed regime, e.g. 2000
        uint16 liqBonusBps;      // paid to a liquidator on top of mark when health < maintenance, e.g. 500
        uint16 buyInBonusBps;    // paid to the buyIn caller / a term-only liquidator, on mark value, e.g. 50
        uint16 protocolBps;      // protocol share of fees, e.g. 1000
        uint16 maxBuyInSlipBps;  // buyIn may pay at most settlement x (1 + this) at maturity, e.g. 300
        uint16 slipGrowthBps;    // ... growing by this per hour past maturity, e.g. 100, so a persistent premium still clears
        uint16 slipCapBps;       // ... up to this, e.g. 5000
        uint32 termOpen;         // max loan term when opened in the open regime, seconds (also cut at the close)
        uint32 termClosed;       // max loan term when opened in the closed regime, seconds (normally reopen + grace)
        uint32 reopenGrace;      // closed-regime loans mature this long after the next open, e.g. 6h
        uint128 borrowCap;       // max stock lent out at once
        uint128 minBorrow;       // smallest loan
    }

    struct Loan {
        address borrower;
        uint128 amount;        // stock owed
        uint128 collateral;    // collateral token held, its own decimals
        uint128 notional;      // amount x oracle at open, USDG: the base of the time fee
        uint64 openedAt;
        uint64 maturity;
        uint32 rateBps;        // per year
        uint16 mmBps;          // maintenance margin, frozen at open: a later parameter change cannot mass-liquidate
        uint16 liqBonusBps;    // liquidation bonus, frozen at open
        uint32 bandBps;        // the mark clamp this loan's collateral was sized to, frozen at open (a regime flip cannot widen it)
        uint16 haircutBps;     // share of the collateral's value that did not count when the loan was sized, frozen at open
        uint16 mmHaircutBps;   // share that does not count toward MAINTENANCE, frozen at open; smaller, so the gap is the borrower's buffer
    }

    /// Deploy-time wiring. A struct because a reviewer comparing eleven positional addresses by eye is how the
    /// token0/token1 class of bug ships, and the compiler runs out of stack anyway.
    struct Market {
        address stock;
        address collateral;         // the token borrowers post; USDG for the plain market
        address usdg;
        address oracle;             // TwoPriceOracle for stock/USDG
        address router;             // SwapRouter02
        uint24 poolFee;             // the stock/USDG pool used by buyIn
        address collateralFeed;     // Chainlink USD feed for the collateral; address(0) when collateral == usdg
        uint24 collateralPoolFee;   // the collateral/USDG pool used by buyIn's second hop; 0 when collateral == usdg
        uint16 haircutBps;          // initial haircut, e.g. 300 for SGOV, 2500 for SPY; 0 for USDG
        uint16 mmHaircutBps;        // maintenance haircut, <= haircutBps, e.g. 100 for SGOV, 1000 for SPY; 0 for USDG
    }

    uint256 public constant MATURITY_GRACE = 1 hours;   // after maturity only the borrower may act, for this long
    bytes32 private constant FLASH_OK = keccak256("ERC3156FlashBorrower.onFlashLoan");
    uint16 public flashFeeBps = 5;                      // 0.05% of the amount, in stock, to the lenders; owner-set, 0 disables
    uint256 public constant FEE_STREAM = 1 hours;       // every fee reaches the lenders linearly over this long, so a deposit that is here for one
                                                        // transaction (a flash-loaned one) earns nothing, and one that stays earns its share

    IERC20 public immutable stock;
    IERC20 public immutable usdg;
    IERC20 public immutable collateral;
    ISwapRouter02 public immutable router;
    uint24 public immutable poolFee;
    IAggregatorV3 public collateralFeed;              // address(0): the collateral is USDG itself, price 1e6. Owner-replaceable: a
                                                      // deprecated feed must not freeze every loan on the market for good
    uint24 public immutable collateralPoolFee;
    uint256 public immutable collateralScale;         // 10 ** collateral.decimals()
    uint16 public constant MAX_HAIRCUT_BPS = 5_000;
    uint16 public haircutBps;                         // initial haircut for NEW loans; each loan freezes the value it was opened with
    uint256 public lastCollPx;                        // the collateral price at the last state-changing action: what a replacement feed is judged against
    uint16 public mmHaircutBps;                       // maintenance haircut for NEW loans, <= haircutBps. The initial one sizes the loan, the
                                                      // maintenance one liquidates it: the difference is how far the collateral may fall (or the
                                                      // pool be pushed) before a loan opened at initial margin is touched
    TwoPriceOracle public oracle;
    Params internal params;          // read through getParams(): a 15-field public getter blows the stack

    // lenders
    uint256 public totalShares;
    uint256 public totalAssets;     // stock principal, idle + lent out
    uint256 public lentOut;
    uint256 public accFeePerShare;  // USDG x 1e18 per share
    uint256 public protocolFees;    // USDG
    mapping(address => uint256) public shares;
    mapping(address => uint256) public feeDebt;
    mapping(address => uint256) public feesOwed;
    uint256 public streamRateX18;   // USDG x 1e18 per second currently streaming to the lenders
    uint256 public streamEnd;       // when the current stream runs dry
    uint256 public streamLast;      // last time the stream was folded into accFeePerShare

    // borrowers
    uint256 public nextLoanId = 1;
    mapping(uint256 => Loan) public loans;
    mapping(address => uint256) public collateralOwed;   // refunds wait here (a frozen USDG account must not brick a close)

    event ParamsSet(Params p);
    event OracleSet(address oracle);
    event Deposit(address indexed lender, uint256 amount, uint256 shares);
    event Withdraw(address indexed lender, uint256 amount, uint256 shares);
    event FeesClaimed(address indexed lender, uint256 usdg);
    event Borrow(uint256 indexed id, address indexed borrower, uint256 amount, uint256 collateral, uint256 feeOpen, uint256 premiumBps, uint64 maturity);
    event CollateralAdded(uint256 indexed id, uint256 amount);
    event CollateralRemoved(uint256 indexed id, uint256 amount);
    event Repay(uint256 indexed id, uint256 amount, uint256 timeFee);
    event Liquidate(uint256 indexed id, address indexed liquidator, uint256 amount, uint256 seized, uint256 mark);
    event BuyIn(uint256 indexed id, address indexed caller, uint256 amount, uint256 spent, uint256 bonus);
    event WriteOff(uint256 indexed id, uint256 amount, uint256 residue);
    event Closed(uint256 indexed id, uint256 collateralReturned);
    event CollateralClaimed(address indexed borrower, uint256 amount);
    event FlashLoan(address indexed receiver, address indexed initiator, uint256 amount, uint256 fee);
    event FlashFeeSet(uint16 bps);
    event MaturityExtended(uint256 indexed id, uint64 maturity);
    event HaircutSet(uint16 bps, uint16 mmBps);
    event CollateralFeedSet(address oldFeed, address newFeed, uint256 oldPx, uint256 newPx, bool repriced);

    error BadParams();
    error OraclePaused();
    error CollateralFeedUnhealthy();
    error TooSmall();
    error NoIdle();
    error CapReached();
    error Undercollateralised(uint256 required, uint256 given);
    error FeeTooHigh(uint256 fee, uint256 max);
    error NotBorrower();
    error NotLiquidatable();
    error NothingToDo();
    error CollateralLeft();
    error Insolvent();
    error OracleMismatch();
    error Renounce();
    error FlashUnsupported();
    error FlashDisabled();
    error FlashCallbackFailed();

    constructor(Market memory m, address owner_, Params memory p) Ownable(owner_) {
        require(m.stock != address(0) && m.usdg != address(0) && m.collateral != address(0) && m.router != address(0) && owner_ != address(0), "zero");
        require(m.collateral != m.stock, "collateral is the stock");
        stock = IERC20(m.stock); usdg = IERC20(m.usdg); collateral = IERC20(m.collateral); router = ISwapRouter02(m.router); poolFee = m.poolFee;
        if (m.collateral == m.usdg) {
            require(m.collateralFeed == address(0) && m.collateralPoolFee == 0 && m.haircutBps == 0 && m.mmHaircutBps == 0, "usdg collateral takes no feed");
        } else {
            require(m.collateralFeed != address(0) && m.collateralPoolFee != 0, "collateral needs a feed and a pool");
        }
        collateralFeed = IAggregatorV3(m.collateralFeed); collateralPoolFee = m.collateralPoolFee;
        collateralScale = 10 ** IERC20Metadata(m.collateral).decimals();
        _setOracle(m.oracle);
        _setHaircut(m.haircutBps, m.mmHaircutBps);
        _setParams(p);
        if (m.collateral != m.usdg) lastCollPx = collPx();   // the feed must answer at deploy time, or the market is born dead
    }

    // ------------------------------------------------------------------------------------------ governance
    /// @notice Pauses new borrows only; repay, liquidate, buyIn, withdraw and claims keep working.
    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }
    function setParams(Params calldata p) external onlyOwner { _setParams(p); }
    function setFlashFee(uint16 bps) external onlyOwner { if (bps > 100) revert BadParams(); flashFeeBps = bps; emit FlashFeeSet(bps); }
    /// @notice The haircuts for loans opened from now on. Open loans keep the ones they were sized with.
    function setHaircut(uint16 bps, uint16 mmBps_) external onlyOwner { _setHaircut(bps, mmBps_); }
    function _setHaircut(uint16 bps, uint16 mmBps_) internal {
        if (bps > MAX_HAIRCUT_BPS || mmBps_ > bps || (address(collateralFeed) == address(0) && bps != 0)) revert BadParams();
        haircutBps = bps; mmHaircutBps = mmBps_; emit HaircutSet(bps, mmBps_);
    }
    /// @notice The escape hatch for a dead or deprecated collateral feed: another feed for the same collateral. It has
    ///         to answer a healthy round right now, and the collateral has to be one that takes a feed at all. A wrong
    ///         feed would reprice every open loan at once, so unless `acceptRepricing` is passed the new price must sit
    ///         within 20% of the last price this market acted on; the flag is for the case where the collateral really
    ///         did move that much while its feed was dead, and it is emitted so the decision is on record.
    function setCollateralFeed(address f, bool acceptRepricing) external onlyOwner {
        if (address(collateralFeed) == address(0) || f == address(0)) revert BadParams();
        address old = address(collateralFeed); uint256 oldPx = lastCollPx;
        collateralFeed = IAggregatorV3(f);
        uint256 px = collPx();
        if (!acceptRepricing && oldPx != 0 && (px > FullMath.mulDiv(oldPx, 12_000, 10_000) || px < FullMath.mulDiv(oldPx, 8_000, 10_000))) revert BadParams();
        lastCollPx = px;
        emit CollateralFeedSet(old, f, oldPx, px, acceptRepricing);
    }
    /// @dev remember the price this action was settled at (v0.4 markets only)
    function _notePx() internal { if (address(collateralFeed) != address(0)) lastCollPx = collPx(); }
    /// @notice The escape hatch for a dead or deprecated feed: a new oracle for the same stock and the same pool.
    function setOracle(address o) external onlyOwner { if (TwoPriceOracle(o).pool() != oracle.pool()) revert OracleMismatch(); _setOracle(o); }
    /// @notice Give a loan more time (only later), e.g. after a token pause froze repayment while the clock ran.
    function extendMaturity(uint256 id, uint64 maturity) external onlyOwner { Loan storage l = loans[id]; if (l.amount == 0) revert NothingToDo(); require(maturity > l.maturity, "later"); l.maturity = maturity; emit MaturityExtended(id, maturity); }
    function renounceOwnership() public view override onlyOwner { revert Renounce(); }

    function _setOracle(address o) internal {
        TwoPriceOracle t = TwoPriceOracle(o);
        if (o == address(0) || t.stock() != address(stock) || t.pool().fee() != poolFee) revert OracleMismatch();
        oracle = t; emit OracleSet(o);
        if (params.mmBps != 0) _checkMargins(params);
    }

    /// @dev Initial margin must cover the mark clamp: a mark pushed to the band by manipulation alone must leave a
    ///      loan opened at initial margin at or above maintenance. Manipulation can then only trip a loan the real
    ///      oracle has already moved against.
    function _checkMargins(Params memory p) internal view {
        if (uint256(p.imOpenBps) * 10_000 < uint256(p.mmBps) * (10_000 + oracle.openBandBps())) revert BadParams();
        if (uint256(p.imClosedBps) * 10_000 < uint256(p.mmBps) * (10_000 + oracle.closedBandBps())) revert BadParams();
    }

    function _setParams(Params memory p) internal {
        // maintenance must leave room for the liquidation bonus, initial must sit above maintenance, closed above open
        if (p.mmBps < 10_000 + p.liqBonusBps || p.imOpenBps <= p.mmBps || p.imClosedBps < p.imOpenBps) revert BadParams();
        if (p.alphaBps > 10_000 || p.protocolBps > 5_000 || p.liqBonusBps > 2_000 || p.buyInBonusBps > p.liqBonusBps || p.maxBuyInSlipBps > 2_000) revert BadParams();
        if (p.baseRateBps > 10_000 || p.closedRateBps > 20_000 || p.termOpen < 1 hours || p.termClosed < p.termOpen || p.termClosed > 30 days) revert BadParams();
        if (p.reopenGrace < 1 hours || p.reopenGrace > 2 days) revert BadParams();
        if (p.slipCapBps < p.maxBuyInSlipBps || p.slipCapBps > 20_000) revert BadParams();
        _checkMargins(p);
        params = p;
        emit ParamsSet(p);
    }

    // ------------------------------------------------------------------------------------------ views
    function idle() public view returns (uint256) { return totalAssets - lentOut; }
    function getParams() external view returns (Params memory) { return params; }
    function loan(uint256 id) external view returns (Loan memory) { return loans[id]; }

    /// @notice USDG value (1e6) of `amount` stock (1e18) at `px` (1e6 per whole stock).
    function value(uint256 amount, uint256 px) public pure returns (uint256) { return FullMath.mulDiv(amount, px, 1e18); }

    // ------------------------------------------------------------------------------------------ collateral pricing
    /// @notice USDG (1e6) per whole collateral unit: the collateral's Chainlink feed over the USDG feed, with the
    ///         same round checks and the same maximum age as the stock feed. 1e6 flat when the collateral is USDG.
    ///         Reverts when the feed is unhealthy: with no price there is no margin, and nothing that reads margin
    ///         should run.
    function collPx() public view returns (uint256) {
        if (address(collateralFeed) == address(0)) return 1e6;
        uint256 maxAge = oracle.maxFeedAge();
        (uint256 ca, uint8 cd) = _round(collateralFeed, maxAge);
        (uint256 ua, uint8 ud) = _round(oracle.usdgFeed(), maxAge);
        return FullMath.mulDiv(FullMath.mulDiv(ca, 10 ** ud, 10 ** cd), 1e6, ua);
    }

    function _round(IAggregatorV3 feed, uint256 maxAge) internal view returns (uint256 answer, uint8 dec) {
        (uint80 roundId, int256 ans, , uint256 updatedAt, uint80 answeredIn) = feed.latestRoundData();
        if (roundId == 0 || ans <= 0 || updatedAt == 0 || answeredIn < roundId) revert CollateralFeedUnhealthy();
        if (updatedAt > block.timestamp || block.timestamp - updatedAt > maxAge) revert CollateralFeedUnhealthy();
        return (uint256(ans), feed.decimals());
    }

    /// @notice USDG value (1e6) of `amount` collateral, before any haircut.
    function collValue(uint256 amount) public view returns (uint256) { return FullMath.mulDiv(amount, collPx(), collateralScale); }

    /// @notice Collateral units worth `usdgAmount`, rounded up: the direction that never short-changes the lender.
    function collFor(uint256 usdgAmount) public view returns (uint256) { return FullMath.mulDivRoundingUp(usdgAmount, collateralScale, collPx()); }

    /// @notice True while the collateral token reports a corporate action (a stock-token collateral). Never for USDG.
    function collateralPaused() public view returns (bool) {
        if (address(collateralFeed) == address(0)) return false;
        (bool ok, bytes memory ret) = address(collateral).staticcall(abi.encodeWithSignature("oraclePaused()"));
        return ok && ret.length >= 32 && abi.decode(ret, (bool));
    }

    /// @dev the part of `amount` collateral that counts toward margin after `haircut`, USDG
    function _eligible(uint256 amount, uint16 haircut) internal view returns (uint256) {
        return FullMath.mulDiv(collValue(amount), 10_000 - haircut, 10_000);
    }

    /// @dev collateral units whose haircut value covers `usdgRequired`
    function _collRequired(uint256 usdgRequired, uint16 haircut) internal view returns (uint256) {
        return collFor(FullMath.mulDivRoundingUp(usdgRequired, 10_000, 10_000 - haircut));
    }

    function assetsOf(address a) external view returns (uint256) { return totalShares == 0 ? 0 : FullMath.mulDiv(shares[a], totalAssets, totalShares); }

    function pendingFees(address a) public view returns (uint256) {
        return feesOwed[a] + FullMath.mulDiv(shares[a], _accNow(), 1e18) - feeDebt[a];
    }

    /// @notice USDG still streaming to the lenders (not yet claimable by anyone).
    function unstreamedFees() public view returns (uint256) {
        if (block.timestamp >= streamEnd) return 0;
        return FullMath.mulDiv(streamRateX18, streamEnd - block.timestamp, 1e18);
    }

    /// @dev accFeePerShare as it would be after folding the stream up to now
    function _accNow() internal view returns (uint256 acc) {
        acc = accFeePerShare;
        uint256 upTo = block.timestamp < streamEnd ? block.timestamp : streamEnd;
        if (upTo > streamLast && totalShares != 0) acc += FullMath.mulDiv(streamRateX18, upTo - streamLast, totalShares);
    }

    /// @dev fold the stream into accFeePerShare. While nobody holds shares the stream pauses (its end moves out).
    function _accrue() internal {
        uint256 upTo = block.timestamp < streamEnd ? block.timestamp : streamEnd;
        if (upTo <= streamLast) { if (block.timestamp > streamLast) streamLast = block.timestamp; return; }
        if (totalShares == 0) { streamEnd += upTo - streamLast; streamLast = block.timestamp; return; }
        accFeePerShare += FullMath.mulDiv(streamRateX18, upTo - streamLast, totalShares);
        streamLast = block.timestamp;
    }

    /// @notice Time fee owed so far on a loan, USDG.
    function accruedFee(uint256 id) public view returns (uint256) {
        Loan storage l = loans[id];
        if (l.amount == 0) return 0;
        return FullMath.mulDiv(uint256(l.notional) * l.rateBps, block.timestamp - l.openedAt, 365 days * 10_000);
    }

    /// @notice The mark for one loan: clamped with the band its collateral was sized to.
    function loanMark(uint256 id) public view returns (uint256) { return oracle.markAt(loans[id].bandBps); }

    /// @notice Debt at the loan's mark, USDG.
    function debtUsdg(uint256 id) public view returns (uint256) { return value(loans[id].amount, loanMark(id)); }

    /// @notice haircut collateral value / (debt x maintenance), 1e4 = exactly at maintenance. type(uint256).max for no debt.
    function healthBps(uint256 id) public view returns (uint256) {
        Loan storage l = loans[id];
        if (l.amount == 0) return type(uint256).max;
        uint256 need = FullMath.mulDiv(debtUsdg(id), l.mmBps, 10_000);
        return need == 0 ? type(uint256).max : FullMath.mulDiv(_eligible(l.collateral, l.mmHaircutBps), 10_000, need);
    }

    /// @notice Past maturity and past the borrower's grace.
    function matured(uint256 id) public view returns (bool) { Loan storage l = loans[id]; return l.amount != 0 && block.timestamp > uint256(l.maturity) + MATURITY_GRACE; }

    /// @notice Below maintenance (never while the token's oracle is paused for a corporate action) or past term.
    function liquidatable(uint256 id) public view returns (bool) {
        Loan storage l = loans[id];
        if (l.amount == 0) return false;
        return matured(id) || (healthBps(id) < 10_000 && !oracle.paused() && !collateralPaused());
    }

    /// @dev the regime a loan opened now is sized for: closed by feed age or calendar, or within an hour of the close
    ///      (a seconds-long open term at the open margin would sit through the weekend at 130%)
    function _regimeClosed(TwoPriceOracle.Snapshot memory s) internal view returns (bool) {
        if (s.closed) return true;
        TradingCalendar cal = oracle.calendar();
        return address(cal) != address(0) && cal.nextClose(block.timestamp) < block.timestamp + 1 hours;
    }

    /// @dev The price a new loan's collateral is measured against: TWAP or spot, whichever is higher, never below the
    ///      oracle -- and NOT clamped at the band. The clamp belongs to the debt mark, where it stops an empty-tail
    ///      push from liquidating anyone. Applied here it ran the other way: GME on 2026-09-10, after the earnings
    ///      print, sat at 21.10 in the pool against a 35-minute-old feed of 19.95, and the clamp let a borrower open
    ///      against 20.95 -- less collateral than the real buyback cost, from the first block. The market exists so
    ///      that premium can be shorted; the lender's protection is the collateral, so it is taken on the price that
    ///      is actually there. More collateral never hurts the lender, and a one-block spot push only makes borrowing
    ///      dearer for that block.
    function _borrowMark(TwoPriceOracle.Snapshot memory s) internal pure returns (uint256) {
        uint256 px = s.spot > s.twap ? s.spot : s.twap;
        return px > s.oracle ? px : s.oracle;
    }

    /// @dev when a loan opened now would mature. The calendar decides the shape of the term: while the market is
    ///      open the loan ends at the close at the latest (even if a stale feed put it in the closed regime for
    ///      margin purposes); while closed it ends `reopenGrace` after the next open. Without a calendar, plain terms.
    function _maturity(bool closed) internal view returns (uint64) {
        Params memory p = params;
        TradingCalendar cal = oracle.calendar();
        if (address(cal) == address(0)) return uint64(block.timestamp + (closed ? p.termClosed : p.termOpen));
        uint256 m;
        if (closed) {
            m = block.timestamp + p.termClosed;
            uint256 r = cal.nextOpen(cal.nextClose(block.timestamp)) + p.reopenGrace; if (r < m) m = r;   // the reopen after the next (or current) closure
        } else {
            m = block.timestamp + p.termOpen;
            uint256 c = cal.nextClose(block.timestamp); if (c < m) m = c;
        }
        return uint64(m);
    }

    /// @notice How far above the settlement price a buy-in may pay right now: the base slip, growing per hour past
    ///         maturity up to the cap, so a premium that persists after the reopen still clears through the pool,
    ///         at a pace nobody holding the pool's tail can profit from.
    function buyInSlipBps(uint256 id) public view returns (uint256) {
        Params memory p = params;
        Loan storage l = loans[id];
        uint256 slip = p.maxBuyInSlipBps;
        if (block.timestamp > l.maturity) slip += (block.timestamp - l.maturity) / 1 hours * p.slipGrowthBps;
        return slip > p.slipCapBps ? p.slipCapBps : slip;
    }

    /// @dev what a loan that merely ran out of term is settled at: the mark, but never more than the open band over
    ///      the oracle. A matured loan is settled after a reopen (or at a close), when the oracle is the price; the
    ///      pool being elsewhere at that moment is noise or manipulation, and the settlement should wait it out.
    function termPrice() public view returns (uint256) {
        uint256 m = oracle.mark();
        (uint256 o, ) = oracle.oracleUsdg();
        uint256 cap = FullMath.mulDiv(o, 10_000 + oracle.openBandBps(), 10_000);
        return m < cap ? m : cap;
    }

    /// @dev The premium the fee is charged on: not the one on the screen, but the part of it a borrower can
    ///      actually realise. Two corrections, both measured rather than assumed -- 816 samples across the
    ///      2026-09-05 Labor Day weekend, `ops/premium_ledger.py`:
    ///        * a borrower who sells walks the pool from the premium down toward the feed, so the average
    ///          execution is about half the headline, not its peak;
    ///        * that sale pays the pool fee.
    ///      Charging alpha on the headline made the open fee 74-270% of what the borrower could clear, and left
    ///      6 of the 11 sampled tickers strictly loss-making to borrow. It also hid that a 1% pool cannot carry a
    ///      0.57% premium at all: this returns zero there, so a market that cannot work charges nothing rather
    ///      than overcharging for the privilege.
    ///      The halving assumes the borrow is large enough to sell the whole band. Someone borrowing far less
    ///      than the pool's depth captures nearer the full premium and is undercharged; with no borrowers yet,
    ///      that is the deliberate direction of the error.
    function _feePremiumBps(TwoPriceOracle.Snapshot memory s) internal view returns (uint256) {
        uint256 px = s.spot > s.twap ? s.spot : s.twap;
        if (px <= s.oracle) return 0;
        uint256 half = FullMath.mulDiv(px - s.oracle, 10_000, s.oracle) / 2;
        uint256 feeBps = uint256(poolFee) / 100;          // Uniswap's 1e6 scale -> basis points
        return half > feeBps ? half - feeBps : 0;
    }

    /// @notice What a borrow of `amount` would cost and require right now, in collateral units (after the haircut,
    ///         at the current collateral price).
    function quote(uint256 amount) external view returns (uint256 requiredCollateral, uint256 feeOpen, uint256 premiumBps_, bool closed_, uint64 maturity, uint32 rateBps) {
        TwoPriceOracle.Snapshot memory s = oracle.snapshot();
        Params memory p = params;
        closed_ = _regimeClosed(s);
        requiredCollateral = _collRequired(FullMath.mulDiv(value(amount, _borrowMark(s)), closed_ ? p.imClosedBps : p.imOpenBps, 10_000), haircutBps);
        premiumBps_ = _feePremiumBps(s);
        feeOpen = collFor(FullMath.mulDiv(value(amount, s.oracle), uint256(p.alphaBps) * premiumBps_, 1e8));
        maturity = _maturity(closed_);
        rateBps = p.baseRateBps + (closed_ ? p.closedRateBps : 0);
    }

    // ------------------------------------------------------------------------------------------ lenders
    function deposit(uint256 amount) external nonReentrant returns (uint256 minted) {
        if (amount == 0) revert TooSmall();
        if (totalShares != 0 && totalAssets == 0) revert Insolvent();   // a fully written-off pool cannot be revived by new money
        _harvest(msg.sender);
        minted = totalShares == 0 ? amount : FullMath.mulDiv(amount, totalShares, totalAssets);
        if (minted == 0) revert TooSmall();
        stock.safeTransferFrom(msg.sender, address(this), amount);
        totalAssets += amount; totalShares += minted; shares[msg.sender] += minted;
        feeDebt[msg.sender] = FullMath.mulDiv(shares[msg.sender], accFeePerShare, 1e18);
        emit Deposit(msg.sender, amount, minted);
    }

    /// @notice Burn shares for idle stock. Stock that is lent out comes back through repay / liquidate / buyIn;
    ///         at full utilisation a lender waits for the loans' maturity (or calls buyIn on matured ones).
    function withdraw(uint256 burn) external nonReentrant returns (uint256 amount) {
        if (burn == 0 || burn > shares[msg.sender]) revert TooSmall();
        _harvest(msg.sender);
        amount = FullMath.mulDiv(burn, totalAssets, totalShares);
        if (amount > idle()) revert NoIdle();
        totalShares -= burn; shares[msg.sender] -= burn; totalAssets -= amount;
        feeDebt[msg.sender] = FullMath.mulDiv(shares[msg.sender], accFeePerShare, 1e18);
        stock.safeTransfer(msg.sender, amount);
        emit Withdraw(msg.sender, amount, burn);
    }

    function claimFees() external nonReentrant returns (uint256 out) {
        _harvest(msg.sender);
        out = feesOwed[msg.sender];
        if (out == 0) return 0;
        feesOwed[msg.sender] = 0;
        collateral.safeTransfer(msg.sender, out);
        emit FeesClaimed(msg.sender, out);
    }

    function collectProtocolFees(address to) external onlyOwner {
        uint256 f = protocolFees; protocolFees = 0;
        collateral.safeTransfer(to, f);
    }

    function _harvest(address a) internal {
        _accrue();
        uint256 s = shares[a];
        if (s == 0) { feeDebt[a] = 0; return; }
        uint256 acc = FullMath.mulDiv(s, accFeePerShare, 1e18);
        feesOwed[a] += acc - feeDebt[a];
        feeDebt[a] = acc;
    }

    /// @dev collateral already inside the contract; the protocol's cut (unless `noCut`) is immediate, the lenders' part
    ///      joins the stream: whatever is still streaming plus this fee, spread over the next FEE_STREAM.
    function _distribute(uint256 fee, bool noCut) internal {
        if (fee == 0) return;
        uint256 cut = noCut ? 0 : FullMath.mulDiv(fee, params.protocolBps, 10_000);
        uint256 rest = fee - cut;
        if (totalShares == 0) { protocolFees += fee; return; }
        protocolFees += cut;
        _accrue();
        uint256 total = rest + unstreamedFees();
        streamRateX18 = FullMath.mulDiv(total, 1e18, FEE_STREAM);
        streamEnd = block.timestamp + FEE_STREAM; streamLast = block.timestamp;
    }

    // ------------------------------------------------------------------------------------------ borrowers
    /// @notice Take `amount` stock against `coll` collateral units. The open fee (alpha x premium x oracle
    ///         notional, converted to collateral) is pulled on top of the collateral and goes to the lenders right
    ///         away; `maxFeeOpen` (collateral units) is the borrower's bound on it, since the premium and the
    ///         collateral price are read when the transaction is mined, not when it was quoted.
    function borrow(uint256 amount, uint256 coll, uint256 maxFeeOpen) external nonReentrant whenNotPaused returns (uint256 id) {
        TwoPriceOracle.Snapshot memory s = oracle.snapshot();
        if (s.paused || collateralPaused()) revert OraclePaused();
        Params memory p = params;
        if (amount < p.minBorrow) revert TooSmall();
        if (amount > idle()) revert NoIdle();
        if (lentOut + amount > p.borrowCap) revert CapReached();
        bool closed = _regimeClosed(s);
        uint16 haircut = haircutBps;
        {
            uint256 required = _collRequired(FullMath.mulDiv(value(amount, _borrowMark(s)), closed ? p.imClosedBps : p.imOpenBps, 10_000), haircut);
            if (coll < required) revert Undercollateralised(required, coll);
        }
        uint256 premium = _feePremiumBps(s);
        uint256 feeOpen = collFor(FullMath.mulDiv(value(amount, s.oracle), uint256(p.alphaBps) * premium, 1e8));
        if (feeOpen > maxFeeOpen) revert FeeTooHigh(feeOpen, maxFeeOpen);

        id = _open(amount, coll, s, p, closed, haircut, mmHaircutBps);
        _notePx();
        lentOut += amount;
        collateral.safeTransferFrom(msg.sender, address(this), coll + feeOpen);
        _distribute(feeOpen, false);
        stock.safeTransfer(msg.sender, amount);
        emit Borrow(id, msg.sender, amount, coll, feeOpen, premium, loans[id].maturity);
    }

    function _open(uint256 amount, uint256 coll, TwoPriceOracle.Snapshot memory s, Params memory p, bool closed, uint16 haircut, uint16 mmHaircut) internal returns (uint256 id) {
        id = nextLoanId++;
        Loan storage l = loans[id];
        l.borrower = msg.sender; l.amount = uint128(amount); l.collateral = uint128(coll);
        l.notional = uint128(value(amount, s.oracle)); l.openedAt = uint64(block.timestamp);
        l.maturity = _maturity(closed); l.rateBps = p.baseRateBps + (closed ? p.closedRateBps : 0);
        l.mmBps = p.mmBps; l.liqBonusBps = p.liqBonusBps; l.haircutBps = haircut; l.mmHaircutBps = mmHaircut;
        l.bandBps = uint32(closed ? oracle.closedBandBps() : oracle.openBandBps());
    }

    function addCollateral(uint256 id, uint256 amount) external nonReentrant {
        Loan storage l = loans[id];
        if (l.amount == 0) revert NothingToDo();
        collateral.safeTransferFrom(msg.sender, address(this), amount);
        l.collateral += uint128(amount);
        emit CollateralAdded(id, amount);
    }

    /// @notice Borrower takes excess collateral out, as long as the loan stays above INITIAL margin at the mark
    ///         (the current regime's) after its haircut, and the accrued time fee stays covered.
    function removeCollateral(uint256 id, uint256 amount) external nonReentrant {
        Loan storage l = loans[id];
        if (l.borrower != msg.sender) revert NotBorrower();
        Params memory p = params;
        bool closedLoan = l.bandBps == oracle.closedBandBps();
        // the floor is the higher of the loan's (clamped) mark and the unclamped price now, same as at opening;
        // sized with the loan's own initial haircut, in collateral units
        uint256 floorPx = loanMark(id);
        { uint256 now_ = _borrowMark(oracle.snapshot()); if (now_ > floorPx) floorPx = now_; }
        uint256 required = _collRequired(FullMath.mulDiv(value(l.amount, floorPx), closedLoan ? p.imClosedBps : p.imOpenBps, 10_000), l.haircutBps) + collFor(accruedFee(id));
        if (l.collateral < amount || l.collateral - amount < required) revert Undercollateralised(required, l.collateral - amount);
        l.collateral -= uint128(amount);
        collateral.safeTransfer(msg.sender, amount);
        emit CollateralRemoved(id, amount);
    }

    /// @notice Return `amount` stock (all of it with type(uint256).max). The time fee for the part repaid is
    ///         taken from the collateral; on full repayment the rest of the collateral comes back.
    function repay(uint256 id, uint256 amount) external nonReentrant {
        Loan storage l = loans[id];
        if (l.amount == 0) revert NothingToDo();
        if (amount > l.amount) amount = l.amount;
        if (amount == 0) revert TooSmall();
        uint256 fee = collFor(FullMath.mulDiv(accruedFee(id), amount, l.amount));
        if (fee > l.collateral) fee = l.collateral;
        stock.safeTransferFrom(msg.sender, address(this), amount);
        l.collateral -= uint128(fee);
        _notePx();
        _distribute(fee, false);
        _shrink(l, amount);
        emit Repay(id, amount, fee);
        if (l.amount == 0) _close(id);
    }

    /// @notice Anyone repays `amount` stock on a matured or under-margined loan and takes collateral worth the mark
    ///         plus a bonus (at the collateral's feed price): the liquidation bonus below maintenance, only the
    ///         buy-in bonus for a healthy loan that merely ran out of term. In kind, so it needs no collateral pool.
    function liquidate(uint256 id, uint256 amount) external nonReentrant {
        Loan storage l = loans[id];
        if (!liquidatable(id)) revert NotLiquidatable();
        if (amount > l.amount) amount = l.amount;
        if (amount == 0) revert TooSmall();
        bool unhealthy = healthBps(id) < 10_000;
        uint256 mark = unhealthy ? loanMark(id) : termPrice();
        uint256 bonus = unhealthy ? l.liqBonusBps : params.buyInBonusBps;
        uint256 fee = collFor(FullMath.mulDiv(accruedFee(id), amount, l.amount));
        if (fee > l.collateral) fee = l.collateral;
        uint256 seize = collFor(FullMath.mulDiv(value(amount, mark), 10_000 + bonus, 10_000));
        uint256 left = l.collateral - fee;
        if (seize > left) seize = left;
        stock.safeTransferFrom(msg.sender, address(this), amount);
        l.collateral = uint128(left - seize);
        _notePx();
        _distribute(fee, false);
        _shrink(l, amount);
        collateral.safeTransfer(msg.sender, seize);
        emit Liquidate(id, msg.sender, amount, seize, mark);
        if (l.amount == 0) _close(id);
    }

    /// @notice Spend the collateral in the pool(s) to buy `amount` of the stock back for the lenders. Needs no
    ///         capital from the caller, who is paid buyInBonusBps of the mark value. The pools may be paid at most
    ///         mark x (1 + maxBuyInSlipBps) worth of collateral, and no more than `maxIn` if the caller passes one
    ///         (0 = no extra bound): a pumped pool makes the call revert rather than drain the borrower. USDG
    ///         collateral swaps once; any other collateral goes collateral -> USDG -> stock in one router call.
    function buyIn(uint256 id, uint256 amount, uint256 maxIn) external nonReentrant {
        Loan storage l = loans[id];
        if (!liquidatable(id)) revert NotLiquidatable();
        if (amount > l.amount) amount = l.amount;
        if (amount == 0) revert TooSmall();
        uint256 mark = healthBps(id) < 10_000 ? loanMark(id) : termPrice();
        uint256 fee = collFor(FullMath.mulDiv(accruedFee(id), amount, l.amount));
        if (fee > l.collateral) fee = l.collateral;
        uint256 budget = l.collateral - fee;
        uint256 cap = collFor(FullMath.mulDiv(value(amount, mark), 10_000 + buyInSlipBps(id), 10_000));
        if (cap < budget) budget = cap;
        if (maxIn != 0 && maxIn < budget) budget = maxIn;
        uint256 spent = _buy(amount, budget);
        _notePx();
        uint256 left = l.collateral - fee - spent;
        uint256 bonus = collFor(FullMath.mulDiv(value(amount, mark), params.buyInBonusBps, 10_000));
        if (bonus > left) bonus = left;
        l.collateral = uint128(left - bonus);
        _distribute(fee, false);
        _shrink(l, amount);
        if (bonus > 0) collateral.safeTransfer(msg.sender, bonus);
        emit BuyIn(id, msg.sender, amount, spent, bonus);
        if (l.amount == 0) _close(id);
    }

    /// @dev exact-output purchase of `amount` stock for at most `budget` collateral; returns the collateral spent
    function _buy(uint256 amount, uint256 budget) internal returns (uint256 spent) {
        collateral.forceApprove(address(router), budget);
        if (address(collateral) == address(usdg)) {
            spent = router.exactOutputSingle(ISwapRouter02.ExactOutputSingleParams({
                tokenIn: address(usdg), tokenOut: address(stock), fee: poolFee, recipient: address(this),
                amountOut: amount, amountInMaximum: budget, sqrtPriceLimitX96: 0 }));
        } else {
            spent = router.exactOutput(ISwapRouter02.ExactOutputParams({
                path: abi.encodePacked(address(stock), poolFee, address(usdg), collateralPoolFee, address(collateral)),
                recipient: address(this), amountOut: amount, amountInMaximum: budget }));
        }
        collateral.forceApprove(address(router), 0);
    }

    /// @notice A liquidatable loan whose collateral can no longer buy back what is owed, nor even one share at the
    ///         mark: the remaining stock is bad debt, borne by the lenders pro rata through totalAssets, and the
    ///         collateral residue goes to them in full (no protocol cut). Reachable only after liquidate/buyIn have
    ///         eaten the collateral, or on a dust-sized remainder.
    function writeOff(uint256 id) external nonReentrant {
        Loan storage l = loans[id];
        if (!liquidatable(id)) revert NotLiquidatable();
        if (oracle.paused() || collateralPaused()) revert NotLiquidatable();
        uint256 mark = loanMark(id);
        uint256 owed = value(l.amount, mark); uint256 one = value(1e18, mark);
        if (collValue(l.collateral) >= (owed < one ? owed : one)) revert CollateralLeft();
        uint256 amount = l.amount; uint256 rest = l.collateral;
        totalAssets -= amount;
        lentOut -= amount;
        delete loans[id];
        _distribute(rest, true);
        emit WriteOff(id, amount, rest);
    }

    // ------------------------------------------------------------------------------------------ flash loans (ERC-3156)
    /// @notice Idle stock, lendable within one transaction.
    function maxFlashLoan(address token) external view returns (uint256) { return token == address(stock) && flashFeeBps != 0 && !paused() ? idle() : 0; }

    function flashFee(address token, uint256 amount) public view returns (uint256) {
        if (token != address(stock)) revert FlashUnsupported();
        return FullMath.mulDiv(amount, flashFeeBps, 10_000);
    }

    /// @notice Lend `amount` idle stock to `receiver` for the duration of this call; it must return amount + fee.
    ///         The fee stays in the pool as principal, so every lender's share grows. Every other entrypoint is
    ///         closed to the receiver by the reentrancy guard while the loan is out.
    function flashLoan(IERC3156FlashBorrower receiver, address token, uint256 amount, bytes calldata data) external nonReentrant whenNotPaused returns (bool) {
        if (token != address(stock)) revert FlashUnsupported();
        if (flashFeeBps == 0) revert FlashDisabled();
        if (amount == 0) revert TooSmall();
        if (amount > idle()) revert NoIdle();
        uint256 fee = FullMath.mulDiv(amount, flashFeeBps, 10_000);
        stock.safeTransfer(address(receiver), amount);
        if (receiver.onFlashLoan(msg.sender, token, amount, fee, data) != FLASH_OK) revert FlashCallbackFailed();
        stock.safeTransferFrom(address(receiver), address(this), amount + fee);
        totalAssets += fee;
        emit FlashLoan(address(receiver), msg.sender, amount, fee);
        return true;
    }

    function _shrink(Loan storage l, uint256 amount) internal {
        // the fee base shrinks with the principal; openedAt stays, so the remainder keeps accruing from where it was
        l.notional = uint128(FullMath.mulDiv(l.notional, l.amount - amount, l.amount));
        l.amount -= uint128(amount);
        lentOut -= amount;
    }

    function _close(uint256 id) internal {
        Loan storage l = loans[id];
        uint256 back = l.collateral;
        address b = l.borrower;
        delete loans[id];
        if (back > 0) collateralOwed[b] += back;
        emit Closed(id, back);
    }

    /// @notice Collect collateral refunded by closed loans.
    function claimCollateral() external nonReentrant returns (uint256 out) {
        out = collateralOwed[msg.sender];
        if (out == 0) return 0;
        collateralOwed[msg.sender] = 0;
        collateral.safeTransfer(msg.sender, out);
        emit CollateralClaimed(msg.sender, out);
    }
}
