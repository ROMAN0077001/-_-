# USDT0 HyperEVM — focused audit disposition: no reportable finding

**Date:** 2026-11-25  
**Decision:** **No permissionless vulnerability established. Do not submit a bounty report from this review.**  
**Next action:** close this lead and continue to another funded target.

## 1. Bounty scope and materiality

The current [USDT0 Immunefi program](https://immunefi.com/bug-bounty/usdt0/information/) explicitly includes:

- HyperEVM token `0xB8CE59FC3717ada4C02eaDF9682A9e934F625ebb`
- HyperEVM OApp `0x904861a24F30EC96ea7CFC3bE9EA4B476d237e98`
- Critical impacts: direct theft, protocol insolvency, permanent freezing
- Medium impact: griefing
- Critical reward: 10% of directly affected funds, minimum $50,000, maximum $6,000,000 for EVM chains
- PoC and KYC required; unfixed vulnerabilities already mentioned in audit reports are excluded

Materiality correction:

- HyperEVM `totalSupply = 51,339,942,669,189` base units = **51,339.942669189 USDT0**, approximately **$51.3k**, not $51.34M.
- Ethereum OAdapter `0x6C96dE32CEa08842dcc4058c14d3aaAD7Fa41dee` holds `3,714,543,670,949,777` USDT base units = **3,714,543,670.949777 USDT**, approximately **$3.71B**.

The small local supply does not remove global critical impact if unbacked HyperEVM tokens could be bridged to Ethereum, but no such path was found.

## 2. Verified deployment and wiring

HyperEVM:

- Token proxy: `0xB8CE59FC3717ada4C02eaDF9682A9e934F625ebb`
- Token implementation: `0xF555A12bfFAEf20cC201A74ae6513Cb4aaDB34B9` (`HyperliquidExtension`, exact match)
- OApp proxy: `0x904861a24F30EC96ea7CFC3bE9EA4B476d237e98`
- OApp implementation: `0xcDd68D15372378b04300820c1d3d0237886d283f` (`OUpgradeable`, exact match)
- LayerZero endpoint: `0x3A73033C0b1407574C76BdBAc67f126f6b4a9AA9`
- Token owner: `0xB64A89AD247a2D691A728Bb6822a85EeDD7Fc541`
- `token.oftContract = 0x904861a24F30EC96ea7CFC3bE9EA4B476d237e98`
- `OApp.token = 0xB8CE59FC3717ada4C02eaDF9682A9e934F625ebb`
- `OApp.peers(30101) = 0x6c96de32cea08842dcc4058c14d3aaad7fa41dee`

Ethereum:

- Current OAdapter proxy: `0x6C96dE32CEa08842dcc4058c14d3aaAD7Fa41dee`
- Implementation: `0xCD979B10A55FCdAC23ec785CE3066c6ef8a479A4` (`OAdapterUpgradeable`)
- Underlying token: USDT `0xdAC17F958D2ee523a2206206994597C13D831ec7`
- `OAdapter.peers(30367) = 0x904861a24f30ec96ea7cfc3be9ea4b476d237e98`

The Ethereum↔HyperEVM peer relationship is bidirectional and uses the current OAdapter. The older address `0xAef027F94008430BF4Fc27FFABB49ea6F1dd3414` appears in the audit repository's deployment table but is not the current peer; treating it as current would be a provenance error.

## 3. Authorization results

Verified token source:

```solidity
function mint(address _destination, uint256 _amount) public virtual onlyOwner {
    _mint(_destination, _amount);
}

function crosschainMint(address _destination, uint256 _amount)
    public override onlyAuthorizedSender
{
    _mint(_destination, _amount);
}

function crosschainBurn(address _from, uint256 _amount)
    public override onlyAuthorizedSender
{
    _burn(_from, _amount);
}

modifier onlyAuthorizedSender() {
    require(msg.sender == oftContract, "Only OFT can call");
    _;
}
```

Read-only `eth_call` checks from an unrelated address reverted as expected:

```text
mint(...)                 -> Ownable: caller is not the owner
crosschainMint(...)       -> Only OFT can call
crosschainBurn(...)       -> Only OFT can call
OApp.lzReceive(...)       -> OnlyEndpoint(0x...0001)
```

Verified OApp receive path:

```solidity
if (address(endpoint) != msg.sender) revert OnlyEndpoint(msg.sender);
if (_getPeerOrRevert(_origin.srcEid) != _origin.sender) revert OnlyPeer(...);
_lzReceive(...);
```

Verified send path:

```solidity
(amountSentLD, amountReceivedLD) = _debit(
    msg.sender,
    _sendParam.amountLD,
    _sendParam.minAmountLD,
    _sendParam.dstEid
);
```

`OUpgradeable._debit` calls `token.crosschainBurn(_from, amountSentLD)`, but `_from` is fixed to `msg.sender` by the only external send entry point. No permissionless arbitrary-address burn path was found.

Verified Ethereum adapter path:

```solidity
innerToken.safeTransferFrom(_from, address(this), amountSentLD); // lock on send
innerToken.safeTransfer(_to, _amountLD);                        // unlock on receive
```

No separate withdrawal-allowance or release accounting exists that could be called twice. Message authenticity and replay protection are delegated to LayerZero endpoint/DVN verification plus OApp endpoint/peer checks.

## 4. Other reviewed surfaces

- `transferWithHop` is `onlyTrusted` and transfers from `msg.sender`, not from an arbitrary victim.
- `setOFTContract`, `mint`, `redeem`, `destroyBlockedFunds`, blocklist controls, name/symbol changes and upgrades are owner-controlled. These are privileged/centralization risks and excluded by the bounty rules.
- `lzReceiveAndRevert` is permissionless but always ends in `SimulationResult`; `lzReceiveSimulate` is self-only. It cannot persist a mint.
- OApp implementation constructors call `_disableInitializers()`. Proxy initialization is a deployment concern, not a demonstrated live flaw.
- Shared-decimal conversion uses `uint64(_amountLD / decimalConversionRate)`. Values above the uint64 range would truncate and cause sender self-loss. Current supply is many orders of magnitude below that range, and no victim-fund path was found. Informational only.
- No balance-delta check is used for USDT transfers because USDT is treated as lossless. No fee-on-transfer behavior was identified.
- No audit delta or unfixed audit finding was established in this focused review. Existing audit reports remain relevant exclusions.

## 5. Public issue #4

The open GitHub issue `Everdawn-Labs/usdt0-audit-reports#4` alleges public minting and double redemption, but it contains placeholders, guessed addresses and no validated PoC. Its central claims are contradicted by the verified modifiers and the standard lock/unlock adapter flow above. It must not be copied into a bounty submission.

## 6. Evidence package

- `crypto_lab/tmp/usdt0_evidence_20261125/verified_token_sources/`
- `crypto_lab/tmp/usdt0_evidence_20261125/verified_oapp_sources/`
- `crypto_lab/tmp/usdt0_evidence_20261125/verified_eth_oapp_sources/`
- `crypto_lab/tmp/usdt0_evidence_20261125/token_impl_raw.html`
- `crypto_lab/tmp/usdt0_evidence_20261125/oapp_impl_raw.html`
- `crypto_lab/tmp/usdt0_evidence_20261125/eth_oapp_impl_raw.html`
- `crypto_lab/tmp/usdt0_evidence_20261125/audit-reports/`
- `crypto_lab/tmp/usdt0_evidence_20261125/immunefi_information.md`
- `crypto_lab/tmp/usdt0_evidence_20261125/immunefi_scope.md`
- `crypto_lab/tmp/usdt0_evidence_20261125/extract_verified_source.mjs`

## 7. Personal verification commands

```bash
export PATH="$PATH:/c/Users/ragim/.foundry/bin"
RPC=https://rpc.hypurrscan.io
TOKEN=0xB8CE59FC3717ada4C02eaDF9682A9e934F625ebb
OAPP=0x904861a24F30EC96ea7CFC3bE9EA4B476d237e98

cast call "$TOKEN" "totalSupply()(uint256)" --rpc-url "$RPC"
cast call "$TOKEN" "owner()(address)" --rpc-url "$RPC"
cast call "$TOKEN" "oftContract()(address)" --rpc-url "$RPC"
cast call "$OAPP" "token()(address)" --rpc-url "$RPC"
cast call "$OAPP" "endpoint()(address)" --rpc-url "$RPC"
cast call "$OAPP" "peers(uint32)(bytes32)" 30101 --rpc-url "$RPC"

cast call "$TOKEN" "mint(address,uint256)" \
  0x0000000000000000000000000000000000000001 1000000 \
  --from 0x0000000000000000000000000000000000000001 --rpc-url "$RPC"

cast call "$TOKEN" "crosschainMint(address,uint256)" \
  0x0000000000000000000000000000000000000001 1000000 \
  --from 0x0000000000000000000000000000000000000001 --rpc-url "$RPC"
```

Ethereum backing check:

```bash
cast call 0xdAC17F958D2ee523a2206206994597C13D831ec7 \
  "balanceOf(address)(uint256)" \
  0x6C96dE32CEa08842dcc4058c14d3aaAD7Fa41dee \
  --rpc-url https://ethereum-rpc.publicnode.com
```

## 8. Limitations and boundaries

- Independent subagent validation was attempted, but the agent service returned `403: Billing daily count exceeded`. No independent agent result is claimed.
- This was a focused source and read-only on-chain review, not a full multi-chain formal audit.
- No mainnet transaction, mint, burn, exploit, report submission or external message was performed.

**Final disposition: no reportable USDT0 finding from this lead. Continue hunting.**
