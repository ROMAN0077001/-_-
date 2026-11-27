// SYNTHETIC FIXTURE (not a real protocol, hand-written for offline detector tests).
// ERC4626 negative control: share math with a virtual-shares floor (FLOOR-protected, not top candidate).
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SyntheticVault {
    uint public totalSupply;
    uint public totalAssets;
    uint public constant VIRTUAL_SHARES = 1e6;

    function convertToShares(uint assets) public view returns (uint shares) {
        shares = assets * (totalSupply + VIRTUAL_SHARES) / totalSupply;
    }

    function convertToAssets(uint shares) public view returns (uint assets) {
        assets = shares * totalAssets / (totalSupply + VIRTUAL_SHARES);
    }
}
