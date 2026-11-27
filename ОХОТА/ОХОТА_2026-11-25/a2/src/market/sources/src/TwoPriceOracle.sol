// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TickMath} from "v3-core/contracts/libraries/TickMath.sol";
import {FullMath} from "v3-core/contracts/libraries/FullMath.sol";
import {IUniswapV3Pool, IAggregatorV3} from "./interfaces/IUniswap.sol";
import {TradingCalendar} from "./TradingCalendar.sol";

/// The two prices of a tokenized stock on Robinhood Chain, side by side, for a stock-lending market.
///
///   oracleUsdg()  Chainlink (stock feed / USDG feed). Frozen at Friday's close all weekend. It is the price the
///                 pool RETURNS TO when the market reopens and AP mint/redeem arbitrage resumes, so it is the
///                 borrower's fair value and the base the borrow fee is measured against. It is never the price a
///                 lender's stock can be bought back at on a Sunday.
///   twapUsdg()    The deepest USDG pool's 30-minute time-weighted price. It is the cost of actually buying the
///                 stock back right now, so it is what the debt is worth to the lender. A short squeeze on the pool
///                 (MSTR 2026-08-29: Chainlink 127.5, pool 345) shows up here and nowhere else.
///
///   mark()        the debt valuation: max(oracle, twap) CLAMPED at oracle x (1 + band). The band is small while
///                 the feed is fresh and the market open (the pool should sit at the oracle; anything above it is
///                 noise or manipulation) and large while closed (a real squeeze lives there). The clamp exists
///                 because a concentrated pool has an empty tail: once the in-range liquidity is bought through,
///                 the tick can be parked anywhere at near-zero marginal cost and a 30-minute TWAP reads 50x in
///                 minutes. A clamped mark bounds what such a tick can do; the market's initial margin is sized to
///                 the clamp so a manipulated mark alone can never trip a liquidation.
///   premiumBps()  twap over oracle, floored at zero: the size of the thing a borrower is selling into.
///   closed()      the closed-market regime (higher initial margin, a surcharge rate, a term that ends after the
///                 reopen): the 24/5 calendar says closed, OR the feed has not updated for `closedAfter`. The
///                 calendar is the real signal (the feeds also go quiet every weekday night, on a 0.5% deviation
///                 trigger); the age is the fail-closed override for a feed that stops when it should not.
///
/// Spot is exposed for callers but is deliberately NOT part of mark(): a single-block spot can be moved by anyone
/// with a flash loan, a 30-minute TWAP cannot, and the mark is what liquidates people. Depth is not modelled here
/// either; the market's borrow cap (a keeper-fed, owner-bounded parameter) is where depth lives.
///
/// The stock feed may be a Chainlink push feed or any AggregatorV3 (TwapFeed, StreamsFeed, a closed-market anchor).
/// `oraclePaused()` on the stock token (set during corporate actions) blocks new business through `paused()`.
contract TwoPriceOracle {
    IAggregatorV3 public immutable stockFeed;
    IAggregatorV3 public immutable usdgFeed;
    IUniswapV3Pool public immutable pool;
    address public immutable stock;
    bool public immutable stockIsToken0;
    uint32 public immutable window;        // TWAP window, seconds
    uint256 public immutable maxFeedAge;   // older than this = unhealthy, everything reverts (fail closed)
    uint256 public immutable closedAfter;  // older than this = closed-market regime, whatever the calendar says
    TradingCalendar public immutable calendar;   // the 24/5 calendar; address(0) = age only
    uint256 public immutable openBandBps;        // mark may exceed the oracle by at most this while open and fresh, e.g. 500
    uint256 public immutable closedBandBps;      // ... and by this while closed, e.g. 15000 (a 2.5x squeeze)

    error OracleUnhealthy();

    constructor(address stockFeed_, address usdgFeed_, address pool_, address stock_, address calendar_, uint32 window_, uint256 closedAfter_, uint256 maxFeedAge_, uint256 openBandBps_, uint256 closedBandBps_) {
        require(stockFeed_ != address(0) && usdgFeed_ != address(0) && pool_ != address(0) && stock_ != address(0), "zero");
        require(window_ >= 60 && window_ <= 1 days, "window");
        require(closedAfter_ > 0 && closedAfter_ < maxFeedAge_, "ages");
        require(openBandBps_ <= closedBandBps_ && closedBandBps_ <= 100_000, "bands");
        (, , , , uint16 cardNext, , ) = IUniswapV3Pool(pool_).slot0();
        require(uint256(cardNext) >= uint256(window_) + 1, "ring too short for window");   // one write per second at most: the ring must reach back the window
        stockFeed = IAggregatorV3(stockFeed_); usdgFeed = IAggregatorV3(usdgFeed_); pool = IUniswapV3Pool(pool_); stock = stock_;
        bool isT0 = IUniswapV3Pool(pool_).token0() == stock_;
        require(isT0 || IUniswapV3Pool(pool_).token1() == stock_, "stock not in pool");
        stockIsToken0 = isT0; window = window_; closedAfter = closedAfter_; maxFeedAge = maxFeedAge_; calendar = TradingCalendar(calendar_);
        openBandBps = openBandBps_; closedBandBps = closedBandBps_;
    }

    // ------------------------------------------------------------------------------------------------ feeds
    /// @notice USDG per whole stock from the feeds, 1e6-scaled, and the stock feed's age in seconds.
    ///         Reverts on any unhealthy round (the whole round is checked).
    function oracleUsdg() public view returns (uint256 px, uint256 age) {
        (uint256 sa, uint8 sd, uint256 sAge) = _round(stockFeed);
        (uint256 ua, uint8 ud, ) = _round(usdgFeed);
        uint256 num = FullMath.mulDiv(sa, 10 ** ud, 10 ** sd);
        return (FullMath.mulDiv(num, 1e6, ua), sAge);
    }

    function _round(IAggregatorV3 feed) internal view returns (uint256 answer, uint8 dec, uint256 age) {
        (uint80 roundId, int256 ans, , uint256 updatedAt, uint80 answeredIn) = feed.latestRoundData();
        if (roundId == 0 || ans <= 0 || updatedAt == 0 || answeredIn < roundId) revert OracleUnhealthy();
        if (updatedAt > block.timestamp || block.timestamp - updatedAt > maxFeedAge) revert OracleUnhealthy();
        return (uint256(ans), feed.decimals(), block.timestamp - updatedAt);
    }

    /// @notice True while the stock token reports a corporate action in progress. A token without the function
    ///         reads as not paused.
    function paused() public view returns (bool) {
        (bool ok, bytes memory ret) = stock.staticcall(abi.encodeWithSignature("oraclePaused()"));
        return ok && ret.length >= 32 && abi.decode(ret, (bool));
    }

    // ------------------------------------------------------------------------------------------------ pool
    function _priceFromSqrt(uint160 s) internal view returns (uint256) {
        uint256 priceX96 = FullMath.mulDiv(uint256(s), uint256(s), 1 << 96);
        if (stockIsToken0) return FullMath.mulDiv(priceX96, 1e18, 1 << 96);
        if (priceX96 == 0) return type(uint128).max;      // an extreme push on a stock-as-token1 pool: "infinite", which the clamp bounds
        return FullMath.mulDiv(1e18, 1 << 96, priceX96);
    }

    /// @notice USDG per whole stock, 1e6-scaled, at the pool's current tick. Informational only.
    function spotUsdg() public view returns (uint256) {
        (uint160 s, , , , , , ) = pool.slot0();
        return _priceFromSqrt(s);
    }

    /// @notice Arithmetic mean tick over `window`, rounded toward negative infinity (Uniswap OracleLibrary).
    function twapTick() public view returns (int24 tick) {
        uint32[] memory ago = new uint32[](2);
        ago[0] = window; ago[1] = 0;
        (int56[] memory cum, ) = pool.observe(ago);
        int56 delta = cum[1] - cum[0];
        tick = int24(delta / int56(uint56(window)));
        if (delta < 0 && (delta % int56(uint56(window)) != 0)) tick--;
    }

    /// @notice USDG per whole stock over the window, 1e6-scaled.
    function twapUsdg() public view returns (uint256) {
        return _priceFromSqrt(TickMath.getSqrtRatioAtTick(twapTick()));
    }

    // ------------------------------------------------------------------------------------------------ the two prices
    function calendarClosed() public view returns (bool) { return address(calendar) != address(0) && calendar.isClosed(block.timestamp); }

    function closed() public view returns (bool) {
        (, uint256 age) = oracleUsdg();
        return age > closedAfter || calendarClosed();
    }

    function _mark(uint256 o, uint256 t, uint256 bandBps) internal pure returns (uint256) {
        uint256 cap = FullMath.mulDiv(o, 10_000 + bandBps, 10_000);
        if (t > cap) t = cap;
        return t > o ? t : o;
    }

    /// @notice Debt valuation: the higher of the two prices, clamped at the regime's band over the oracle, 1e6 USDG per stock.
    function mark() public view returns (uint256) {
        (uint256 o, uint256 age) = oracleUsdg();
        return _mark(o, twapUsdg(), age > closedAfter || calendarClosed() ? closedBandBps : openBandBps);
    }

    /// @notice The mark clamped with a caller-chosen band: a market values each loan with the band its collateral
    ///         was sized to, so a regime flip after the open cannot widen the clamp under an existing loan.
    function markAt(uint256 bandBps) public view returns (uint256) {
        (uint256 o, ) = oracleUsdg();
        return _mark(o, twapUsdg(), bandBps);
    }

    /// @notice How far the pool trades above the oracle, in basis points; zero at or below it.
    function premiumBps() public view returns (uint256) {
        (uint256 o, ) = oracleUsdg();
        uint256 t = twapUsdg();
        return t > o ? FullMath.mulDiv(t - o, 10_000, o) : 0;
    }

    struct Snapshot { uint256 oracle; uint256 twap; uint256 spot; uint256 mark; uint256 premiumBps; uint256 feedAge; bool closed; bool paused; }

    /// @notice Everything a market needs in one read.
    function snapshot() external view returns (Snapshot memory s) {
        (s.oracle, s.feedAge) = oracleUsdg();
        s.twap = twapUsdg();
        s.spot = spotUsdg();
        s.closed = s.feedAge > closedAfter || calendarClosed();
        s.mark = _mark(s.oracle, s.twap, s.closed ? closedBandBps : openBandBps);
        s.premiumBps = s.twap > s.oracle ? FullMath.mulDiv(s.twap - s.oracle, 10_000, s.oracle) : 0;
        s.paused = paused();
    }
}
