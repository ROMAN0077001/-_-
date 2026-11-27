// SPDX-License-Identifier: MIT
pragma solidity >=0.8.8 <0.9.0;

import "forge-std/Test.sol";

/// @title Monad Native Bridge — fork-test harness.
/// A) Gate check: a forged message cannot pass executeMsg without 2-of-2 attestations.
/// B) Rate-limit semantics under a hypothetical 2-of-2 compromise:
///    within-limit amounts mint instantly; oversized amounts queue and complete IN FULL
///    after rateLimitDuration (24h) — a detection window, not a volume cap. By design.
/// Runs against a LOCAL anvil fork of Monad mainnet. No mainnet transactions.

interface IGmpManager {
    struct NttMsg {
        bytes32 id;
        bytes32 sender;
        bytes payload;
    }
    function attestationReceived(uint16 sourceChainId, bytes32 sourceNttManagerAddress, NttMsg calldata payload)
        external;
    function executeMsg(uint16 sourceChainId, bytes32 sourceNttManagerAddress, NttMsg calldata message) external;
    function getReceiveTransceiversForChain(uint16 sourceChain) external view returns (address[] memory, uint8);
}

interface INtt {
    struct TokenId {
        uint16 chainId;
        bytes32 tokenAddress;
    }
    struct TokenMeta {
        bytes32 name;
        bytes32 symbol;
        uint8 decimals;
    }
    struct TokenInfo {
        TokenMeta meta;
        TokenId token;
    }
    struct NttTransfer {
        uint72 amount; // packed TrimmedAmount: amount<<8 | decimals
        TokenInfo token;
        bytes32 sender;
        bytes32 to;
        bytes additionalPayload;
    }
    struct RateLimitParams {
        uint72 limit;
        uint72 capacity;
        uint64 lastTxTimestamp;
    }
    function getInboundLimitParams(TokenId calldata tokenId, uint16 sourceChain)
        external view returns (RateLimitParams memory);
    function rateLimitDuration() external view returns (uint64);
    function completeInboundQueuedTransfer(bytes32 digest, NttTransfer calldata nativeTokenTransfer) external;
}

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function totalSupply() external view returns (uint256);
}

contract MonadBridgePoc is Test {
    address constant GMP_MANAGER = 0x92957b3D0CaB3eA7110fEd1ccc4eF564981a59Fc;
    address constant MULTI_TOKEN_NTT = 0x36878C6FCa7e0E8a88F90dc410CfBBcA5B695C95;
    address constant WORMHOLE_TRANSCEIVER = 0x1a0f31492Ca69DF6A82906Ce88613AeCD9245C44;
    address constant AXELAR_TRANSCEIVER = 0x50beAbe4883981624aEa01F737B040d1e3Fe83FB;
    address constant WETH_MON = 0xEE8c0E9f1BFFb4Eb878d8f15f368A02a35481242;
    address constant NTT_ETH = 0x556790e948b9920A8868bCAFcC87D25e82e8a075;
    address constant WETH_ETH = 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2;
    address constant GMP_ETH = 0xc6793a32761a11e96c97A3D18fC6545ea931F0E9; // GMP-layer peer for chain 2

    uint16 constant ETH_CHAIN = 2;
    uint16 constant MON_CHAIN = 48;

    address attacker = makeAddr("attacker");

    function setUp() public {
        vm.createSelectFork("https://rpc.monad.xyz");
    }

    function _w(address a) internal pure returns (bytes32) {
        return bytes32(uint256(uint160(a)));
    }

    function _transferBytes(uint64 wholeTokens, bytes32 to) internal view returns (bytes memory) {
        uint64 amount = wholeTokens * 1e8; // TRIMMED_DECIMALS = 8: wire amounts carry max 8 decimals
        return abi.encodePacked(
            bytes4(0x994D5454), // MTT prefix
            uint8(8), // trimmed decimals
            amount,
            bytes32("Wrapped Ether"), // meta.name
            bytes32("WETH"), // meta.symbol
            uint8(18), // meta.decimals
            ETH_CHAIN, // tokenId.chainId
            _w(WETH_ETH), // tokenId.tokenAddress
            _w(NTT_ETH), // sender
            to,
            uint16(0), // additionalPayload length
            bytes("")
        );
    }

    function _gmpBytes(bytes memory transferData) internal view returns (bytes memory) {
        return abi.encodePacked(
            bytes4(0x99474D50), // GMP prefix
            MON_CHAIN, // toChain
            _w(MULTI_TOKEN_NTT), // callee
            _w(NTT_ETH), // sender
            uint16(transferData.length),
            transferData
        );
    }

    function _makeMsg(uint256 id, uint64 amount) internal view returns (IGmpManager.NttMsg memory) {
        return IGmpManager.NttMsg({
            id: bytes32(id),
            sender: _w(NTT_ETH),
            payload: _gmpBytes(_transferBytes(amount, _w(attacker)))
        });
    }

    function _attestBoth(IGmpManager.NttMsg memory m) internal {
        vm.prank(WORMHOLE_TRANSCEIVER);
        IGmpManager(GMP_MANAGER).attestationReceived(ETH_CHAIN, _w(GMP_ETH), m);
        vm.prank(AXELAR_TRANSCEIVER);
        IGmpManager(GMP_MANAGER).attestationReceived(ETH_CHAIN, _w(GMP_ETH), m);
    }

    // ---------- A) the attestation gate holds ----------

    function test_A_directExecuteMsgIsGated() public {
        vm.expectRevert(); // MessageNotApproved(digest), verified in trace
        IGmpManager(GMP_MANAGER).executeMsg(ETH_CHAIN, _w(GMP_ETH), _makeMsg(1, 1_000_000));
    }

    // ---------- B) rate-limit semantics ----------

    function test_B_rateLimitSemanticsUnder2of2Compromise() public {
        // Config: mint-side limit IS set and equals ~2080 WETH / 24h.
        INtt.RateLimitParams memory p =
            INtt(MULTI_TOKEN_NTT).getInboundLimitParams(INtt.TokenId(ETH_CHAIN, _w(WETH_ETH)), ETH_CHAIN);
        assertEq(INtt(MULTI_TOKEN_NTT).rateLimitDuration(), 86400);
        assertTrue(p.limit != 0, "inbound limit set (earlier zero reading = wrong-key artifact)");

        (, uint8 thr) = IGmpManager(GMP_MANAGER).getReceiveTransceiversForChain(ETH_CHAIN);
        assertEq(thr, 2, "true 2-of-2");

        // 1) within limit: executes on the second attestation
        _attestBoth(_makeMsg(1, 100));
        assertEq(IERC20(WETH_MON).balanceOf(attacker), 100 ether, "within-limit mint");

        // 2) oversized: queued, no mint now
        IGmpManager.NttMsg memory big = _makeMsg(2, 1_000_000);
        _attestBoth(big);
        assertEq(IERC20(WETH_MON).balanceOf(attacker), 100 ether, "oversized queued, not minted");

        // 3) after 24h the FULL queued amount completes (detection window, not a cap)
        vm.warp(block.timestamp + 86401);
        INtt.NttTransfer memory ntt;
        ntt.amount = (uint72(1_000_000 * 1e8) << 8) | 8;
        ntt.token = INtt.TokenInfo(
            INtt.TokenMeta(bytes32("Wrapped Ether"), bytes32("WETH"), 18), INtt.TokenId(ETH_CHAIN, _w(WETH_ETH))
        );
        ntt.sender = _w(NTT_ETH);
        ntt.to = _w(attacker);
        ntt.additionalPayload = "";

        bytes memory payload = big.payload;
        bytes32 digest = keccak256(
            abi.encodePacked(ETH_CHAIN, abi.encodePacked(big.id, big.sender, uint16(payload.length), payload))
        );
        INtt(MULTI_TOKEN_NTT).completeInboundQueuedTransfer(digest, ntt);
        assertEq(
            IERC20(WETH_MON).balanceOf(attacker),
            100 ether + 1_000_000 ether,
            "queued amount completes IN FULL after 24h"
        );
    }
}
