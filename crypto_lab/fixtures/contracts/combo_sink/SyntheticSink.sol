// SYNTHETIC FIXTURE (not a real protocol, hand-written for offline detector tests).
// Novel-class positive: P1 combo-drain (arbitrary call x transferFrom), P2 writable-snapshot,
// P3 flash-redemption (redeem reads instantaneous reserves, no TWAP guard).
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 { function transferFrom(address from, address to, uint amount) external returns (bool); }
interface IUniswap { function getReserves() external view returns (uint, uint, uint); }

contract SyntheticSink {
    IERC20 public token;
    mapping(address => uint) public positions;

    constructor(IERC20 t) { token = t; }

    function execute(address target, bytes calldata data) external {
        (bool ok,) = target.call(data);
        require(ok);
    }

    function deposit(uint amount) external {
        token.transferFrom(msg.sender, address(this), amount);
        positions[msg.sender] += amount;
    }

    function redeem(uint shares) external {
        (uint r0, uint r1,) = IUniswap(msg.sender).getReserves();
        uint price = r1 * 1e18 / r0;
        uint out = shares * price;
        positions[msg.sender] -= shares;
    }
}
