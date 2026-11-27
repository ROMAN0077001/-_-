// SYNTHETIC FIXTURE (not a real protocol, hand-written for offline detector tests).
// Negative control for both detectors: plain ERC20-ish token, no detector pattern markers.
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SyntheticToken {
    mapping(address => uint) public balances;
    uint public total;

    function mint(address to, uint amount) external {
        balances[to] += amount;
        total += amount;
    }
}
