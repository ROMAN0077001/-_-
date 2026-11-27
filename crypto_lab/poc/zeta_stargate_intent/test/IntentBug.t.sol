// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {Test} from "forge-std/Test.sol";
import {IntentPool} from "../src/intent/IntentPool.sol";
import {IntentPoolNative} from "../src/intent/IntentPoolNative.sol";
import {MockPermit2, MockLPToken, MockUSDC, MockStargatePool, MockStargatePoolNative} from "../src/Mocks.sol";

/// @notice Verbatim IntentPool/IntentPoolNative code + mocked external deps.
///         Demonstrates: redeem() pulls+burns the user's LP, but IGNORES the result
///         of the final token transfer -> user funds stranded, event claims success.
contract IntentBugTest is Test {
    MockPermit2 permit2 = new MockPermit2();

    MockUSDC usdc;
    MockLPToken lpErc;
    MockStargatePool poolErc;
    IntentPool intentErc;

    MockLPToken lpNat;
    MockStargatePoolNative poolNat;
    IntentPoolNative intentNat;

    address user = makeAddr("user");
    address blacklistedReceiver = makeAddr("blacklistedReceiver");
    address normalReceiver = makeAddr("normalReceiver");

    function setUp() public {
        usdc = new MockUSDC();
        lpErc = new MockLPToken();
        poolErc = new MockStargatePool(lpErc, usdc);
        intentErc = new IntentPool(address(poolErc), address(permit2));
        usdc.mint(address(poolErc), 1_000_000e6);

        lpNat = new MockLPToken();
        poolNat = new MockStargatePoolNative(lpNat);
        intentNat = new IntentPoolNative(address(poolNat), address(permit2), address(0));
        vm.deal(address(poolNat), 1_000_000 ether);

        lpErc.mint(user, 1_000e6);
        vm.startPrank(user);
        lpErc.approve(address(permit2), type(uint256).max);
        lpNat.approve(address(permit2), type(uint256).max);
        vm.stopPrank();
        lpNat.mint(user, 1_000 ether);
    }

    function _intent(address owner_, address receiver_, uint256 amountLD)
        internal pure returns (IntentPool.IntentRedeem memory)
    {
        return IntentPool.IntentRedeem({
            owner: owner_, receiver: receiver_, amountLD: amountLD,
            minAmountLD: amountLD, nonce: 1, deadline: type(uint256).max
        });
    }

    function test_finding1_erc20BlacklistedReceiver_LPburned_fundsStranded() public {
        usdc.blacklist(blacklistedReceiver, true);
        uint256 userLpBefore = lpErc.balanceOf(user);

        intentErc.redeem(_intent(user, blacklistedReceiver, 1_000e6), "", 0); // relayer call, no revert!

        assertEq(lpErc.balanceOf(user), userLpBefore - 1_000e6, "user LP burned");
        assertEq(usdc.balanceOf(blacklistedReceiver), 0, "receiver got nothing");
        assertEq(usdc.balanceOf(address(intentErc)), 1_000e6, "USDC STRANDED in IntentPool");
    }

    function test_finding2_nativeRedeem_alwaysStrandsETH() public {
        uint256 userLpBefore = lpNat.balanceOf(user);
        uint256 receiverBefore = normalReceiver.balance;
        uint256 intentBefore = address(intentNat).balance;

        intentNat.redeem(_intent(user, normalReceiver, 1_000 ether), "", 0); // no revert!

        assertEq(lpNat.balanceOf(user), userLpBefore - 1_000 ether, "user WETH-LP burned");
        assertEq(normalReceiver.balance, receiverBefore, "receiver got NOTHING");
        assertEq(address(intentNat).balance - intentBefore, 1_000 ether, "ETH STRANDED in IntentPoolNative");
    }
}
