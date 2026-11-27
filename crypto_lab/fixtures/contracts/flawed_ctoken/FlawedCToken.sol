// SYNTHETIC FIXTURE (not a real protocol, hand-written for offline detector tests).
// Kava-class positive: compound-fork markers + division by supply with ONLY a ==0 guard.
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract FlawedCToken {
    uint public totalSupply;
    uint public interestAccumulated;
    uint internal initialExchangeRateMantissa = 1e18;

    function accrueInterest() external {
        uint interest = interestAccumulated;
        uint rate;
        if (totalSupply == 0) {
            rate = initialExchangeRateMantissa;
        } else {
            rate = interest * 1e18 / totalSupply;
        }
        interestAccumulated = interest;
    }
}
