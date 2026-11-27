// Minimal stub: members used by IntentPool
pragma solidity ^0.8.22;

interface IStargatePool {
    function token() external view returns (address);
    function lpToken() external view returns (address);
    function redeem(uint256 _amountLD, address _receiver) external returns (uint256 amountLD);
}
