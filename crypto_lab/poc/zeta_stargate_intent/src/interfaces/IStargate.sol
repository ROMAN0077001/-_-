// Minimal stub of the original IStargate for the PoC (only members used by IntentBase/IntentPool)
pragma solidity ^0.8.22;

import {SendParam, MessagingFee, MessagingReceipt, OFTReceipt} from "@layerzerolabs/lz-evm-oapp-v2/contracts/oft/interfaces/IOFT.sol";

interface IStargate {
    function token() external view returns (address);
    function lpToken() external view returns (address);
    function send(
        SendParam calldata _sendParam,
        MessagingFee calldata _fee,
        address _refundAddress
    ) external payable returns (MessagingReceipt memory, OFTReceipt memory);
}

interface IStargatePool is IStargate {
    function redeem(uint256 _amountLD, address _receiver) external returns (uint256 amountLD);
}
