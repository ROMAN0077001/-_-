// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ISignatureTransfer} from "./interfaces/permit2/IPermit2.sol";

/// @dev Mock LPToken (standard ERC20, burn included)
contract MockLPToken {
    string public name = "MockLP";
    string public symbol = "MLP";
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external { balanceOf[to] += amount; totalSupply += amount; }
    function burnFrom(address from, uint256 amount) external {
        // mirrors real LPToken: onlyStargate gate, NO allowance check
        require(balanceOf[from] >= amount, "LP: low balance");
        balanceOf[from] -= amount; totalSupply -= amount;
    }
    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "LP: low balance");
        balanceOf[msg.sender] -= amount; balanceOf[to] += amount; return true;
    }
    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(balanceOf[from] >= amount, "LP: low balance");
        require(allowance[from][msg.sender] >= amount || allowance[from][msg.sender] == type(uint256).max, "LP: low allowance");
        if (allowance[from][msg.sender] != type(uint256).max) allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount; balanceOf[to] += amount; return true;
    }
    function approve(address s, uint256 a) external returns (bool) { allowance[msg.sender][s] = a; return true; }
}

/// @dev Mock Permit2: skips signature validation, performs the transferFrom directly.
///      Only used to isolate the bug under test (the transfer-result ignore in IntentPool.redeem).
contract MockPermit2 is ISignatureTransfer {
    function permitWitnessTransferFrom(
        PermitTransferFrom memory permit,
        SignatureTransferDetails calldata transferDetails,
        address owner,
        bytes32, /*witness*/
        string calldata, /*witnessTypeString*/
        bytes calldata /*signature*/
    ) external {
        IERC20 t = IERC20(permit.permitted.token);
        // pull exactly the permitted amount from owner to `to` (like real permit2 would on a valid signature)
        require(t.transferFrom(owner, transferDetails.to, transferDetails.requestedAmount), "p2: transferFrom failed");
    }
}

/// @dev Mock of the StargatePoolNative surface used by IntentPoolNative:
///      token() == address(0) (native pool indicator), redeem() burns LP and sends ETH
///      (mirrors StargatePoolNative._safeOutflow with unlimited gas).
contract MockStargatePoolNative {
    MockLPToken public immutable lp;
    constructor(MockLPToken lp_) { lp = lp_; }
    function token() external pure returns (address) { return address(0); } // native!
    function lpToken() external view returns (address) { return address(lp); }
    function redeem(uint256 _amountLD, address _receiver) external returns (uint256) {
        lp.burnFrom(msg.sender, _amountLD);
        (bool ok,) = _receiver.call{value: _amountLD}("");
        require(ok, "native outflow failed");
        return _amountLD;
    }
    receive() external payable {}
}

/// @dev Mock of an ERC20 pool for the ERC20-variant finding: token() = the token,
///      redeem() burns LP and transfers the token (may fail for blacklisted receivers).
contract MockStargatePool {
    MockLPToken public immutable lp;
    IERC20 public immutable underlying;
    mapping(address => bool) public blacklist; // e.g. USDC blocklist
    constructor(MockLPToken lp_, IERC20 u) { lp = lp_; underlying = u; }
    function setBlacklist(address a, bool b) external { blacklist[a] = b; }
    function token() external view returns (address) { return address(underlying); }
    function lpToken() external view returns (address) { return address(lp); }
    function redeem(uint256 _amountLD, address _receiver) external returns (uint256) {
        lp.burnFrom(msg.sender, _amountLD);
        require(!blacklist[_receiver], "USDC: blacklisted");
        require(IERC20(underlying).transfer(_receiver, _amountLD), "transfer failed");
        return _amountLD;
    }
}

/// @dev Minimal ERC20 with an owner-blacklist to simulate USDC
contract MockUSDC is IERC20 {
    string public name = "MockUSDC";
    string public symbol = "USDC";
    uint8 public constant decimals = 6;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    address public immutable owner;
    mapping(address => bool) public blacklisted;
    constructor() { owner = msg.sender; }
    function mint(address to, uint256 a) external { balanceOf[to] += a; totalSupply += a; }
    function blacklist(address a, bool b) external { require(msg.sender == owner); blacklisted[a] = b; }
    function transfer(address to, uint256 a) external returns (bool) {
        require(!blacklisted[msg.sender] && !blacklisted[to], "blacklisted");
        require(balanceOf[msg.sender] >= a, "low balance");
        balanceOf[msg.sender] -= a; balanceOf[to] += a; return true;
    }
    function transferFrom(address f, address to, uint256 a) external returns (bool) {
        require(!blacklisted[f] && !blacklisted[to], "blacklisted");
        require(balanceOf[f] >= a, "low balance");
        require(allowance[f][msg.sender] >= a || allowance[f][msg.sender] == type(uint256).max, "low allowance");
        if (allowance[f][msg.sender] != type(uint256).max) allowance[f][msg.sender] -= a;
        balanceOf[f] -= a; balanceOf[to] += a; return true;
    }
    function approve(address s, uint256 a) external returns (bool) { allowance[msg.sender][s] = a; return true; }
}
