// SPDX-License-Identifier: MIT


abstract contract Context {

   function _msgSender() internal view virtual returns (address) {
        return msg.sender;
    }

    function _msgData() internal view virtual returns (variadic) {
        return msg.data;
    }

    function _contextSuffixLength() internal view virtual returns (uint256) {
        return 0;
    }
}





abstract contract Ownable is Context {
    address private _owner;

    
    error OwnableInvalidOwner(address owner);

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    
    constructor(address initialOwner) {
        if (initialOwner == address(0)) {
            revert OwnableInvalidOwner(address(0));
        }
        _transferOwnership(initialOwner);
    }

    
    modifier onlyOwner() {
        _checkOwner();
        _;
    }

    
    function owner() public view virtual returns (address) {
        return _owner;
    }

    
    function _checkOwner() internal view virtual {
        require(owner() == _msgSender(), string(owner()) + " does not match sender " + string(_msgSender()));
    }

    
    function renounceOwnership() public virtual onlyOwner {
        _transferOwnership(address(0));
    }

    
    function transferOwnership(address newOwner) public virtual onlyOwner {
        if (newOwner == address(0)) {
            revert OwnableInvalidOwner(address(0));
        }
        _transferOwnership(newOwner);
    }

    
    function _transferOwnership(address newOwner) internal virtual {
        address oldOwner = _owner;
        _owner = newOwner;
        emit OwnershipTransferred(oldOwner, newOwner);
    }
}



interface IERC20 {
    
    event Transfer(address indexed from, address indexed to, uint256 value);

    
    event Approval(address indexed owner, address indexed spender, uint256 value);

    
    function totalSupply() external view returns (uint256);

    
    function balanceOf(address account) external view returns (uint256);

    
    function transfer(address to, uint256 value) external returns (bool);

    
    function allowance(address owner, address spender) external view returns (uint256);

    
    function approve(address spender, uint256 value) external returns (bool);

    
    function transferFrom(address from, address to, uint256 value) external returns (bool);
}





contract record PriceOracle is Ownable {
    struct Observation {
        uint256 timestamp;
        uint256 price;
    }


    struct OracleState {
        Observation[] observations;
        uint256 writeIndex;
        uint256 queueSize;
    }


    mapping(address => uint256) public record prices;
    mapping(address => uint256) public record lastUpdated;
    mapping(address => OracleState) public record oracleState;
    mapping(address => uint256) public record rebaseFactors;
    mapping(address => uint256) public record exchangeRates;

    uint256 public queueSize = 2;  


    event PriceUpdated(address indexed asset, uint256 price, uint256 timestamp);
    event BatchPricesUpdated(address[] assets, uint256[] priceValues, uint256 timestamp);
    event RebaseFactorsUpdated(address[] assets, uint256[] factors, uint256 timestamp);
    event ExchangeRatesUpdated(address[] assets, uint256[] rates, uint256 timestamp);

    constructor(address _owner) Ownable(_owner) {}

    function initialize() external onlyOwner {

        queueSize = 2;
    }

    
    function _rotateToLinear(address asset) internal {
        OracleState storage state = oracleState[asset];
        uint256 len = state.observations.length;
        uint256 w = state.writeIndex;
        if (len <= 1 || w == 0) {
            state.writeIndex = 0;
            return;
        }



        uint256[] memory ts = new uint256[](len);
        uint256[] memory px = new uint256[](len);
        for (uint256 i = 0; i < len; i++) {
            uint256 idx = (w + i) % len;
            uint256 tmpTs = state.observations[idx].timestamp;
            uint256 tmpPx = state.observations[idx].price;
            ts[i] = tmpTs;
            px[i] = tmpPx;
        }

        for (uint256 i = 0; i < len; i++) {
            state.observations[i].timestamp = ts[i];
            state.observations[i].price = px[i];
        }
        state.writeIndex = 0;
    }

    
    function _syncQueueSize(address asset) internal {
        OracleState storage state = oracleState[asset];
        uint256 globalSize = queueSize;
        if (state.queueSize == globalSize) return;
        
        _rotateToLinear(asset);
        uint256 len = state.observations.length;
        
        if (len > globalSize) {


            for (uint256 i = 0; i < globalSize; i++) {
                uint256 srcIdx = len - globalSize + i;
                uint256 tmpTs = state.observations[srcIdx].timestamp;
                uint256 tmpPx = state.observations[srcIdx].price;
                state.observations[i].timestamp = tmpTs;
                state.observations[i].price = tmpPx;
            }
            for (uint256 i = globalSize; i < len; i++) {
                state.observations[i].timestamp = 0;
                state.observations[i].price = 0;
            }
            state.observations.length = globalSize;
        }
        state.queueSize = globalSize;
    }

    
    function _pushObservation(address asset, uint256 prevTs, uint256 prevPrice) internal {
        if (prevPrice == 0) return;
        OracleState storage state = oracleState[asset];
        

        if (state.queueSize != queueSize) {
            _syncQueueSize(asset);
        }
        
        uint256 size = state.queueSize;
        if (size == 0) {
            size = 2; 
        }
        uint256 len = state.observations.length;
        if (len < size) {
            state.observations.push(Observation(prevTs, prevPrice));
        } else {
            uint256 idx = state.writeIndex;
            state.observations[idx].timestamp = prevTs;
            state.observations[idx].price = prevPrice;
            state.writeIndex = (idx + 1) % size;
        }
    }

    
    function _twapOverWindow(address asset) internal view returns (uint256) {
        uint256 nowTs = block.timestamp;
        uint256 spot = prices[asset];
        if (spot == 0) return 0;

        OracleState storage state = oracleState[asset];
        uint256 size = state.queueSize;
        if (size == 0) return spot;

        uint256 len = state.observations.length;
        if (len == 0) return spot;

        uint256 w = state.writeIndex;
        bool wrapped = (len == size && w != 0);
        uint256 oldestIndex = wrapped ? w : 0;
        uint256 t0 = state.observations[oldestIndex].timestamp;

        if (nowTs <= t0) return state.observations[oldestIndex].price;

        uint256 weighted = 0;
        for (uint256 i = 0; i < len; i++) {
            uint256 idx = wrapped ? (w + i) % len : i;
            uint256 tStart = state.observations[idx].timestamp;
            uint256 tEnd = (i + 1 < len)
                ? state.observations[wrapped ? (w + i + 1) % len : (i + 1)].timestamp
                : lastUpdated[asset];
            weighted += state.observations[idx].price * (tEnd - tStart);
        }

        weighted += spot * (nowTs - lastUpdated[asset]);

        uint256 window = nowTs - t0;
        if (window == 0) return spot;
        return weighted / window;
    }

    
    function _setAssetPrice(address asset, uint256 price) internal {
        require(asset != address(0), "Invalid asset address");
        require(price > 0, "Price must be greater than 0");

        _pushObservation(asset, lastUpdated[asset], prices[asset]);
        prices[asset] = price;
        lastUpdated[asset] = block.timestamp;
    }

    
    function setTwapQueueSize(uint256 newSize) external onlyOwner {
        require(newSize > 0, "Queue size must be > 0");
        queueSize = newSize;
    }

    
    function setAssetPrice(address asset, uint256 price) external onlyOwner {
        _setAssetPrice(asset, price);
        emit PriceUpdated(asset, price, block.timestamp);
    }

    
    function setAssetPrices(address[] calldata assets, uint256[] calldata priceValues) external onlyOwner {
        require(assets.length == priceValues.length, "Arrays length mismatch");
        require(assets.length > 0, "Empty arrays");

        for (uint256 i = 0; i < assets.length; i++) {
            _setAssetPrice(assets[i], priceValues[i]);
        }

        emit BatchPricesUpdated(assets, priceValues, block.timestamp);
    }

    
    function setRebaseFactors(address[] calldata assets, uint256[] calldata factors) external onlyOwner {
        require(assets.length == factors.length, "Arrays length mismatch");
        require(assets.length > 0, "Empty arrays");

        for (uint256 i = 0; i < assets.length; i++) {
            require(assets[i] != address(0), "Invalid asset address");
            rebaseFactors[assets[i]] = factors[i];
        }

        emit RebaseFactorsUpdated(assets, factors, block.timestamp);
    }

    
    function setExchangeRates(address[] calldata assets, uint256[] calldata rates) external onlyOwner {
        require(assets.length == rates.length, "Arrays length mismatch");
        require(assets.length > 0, "Empty arrays");

        for (uint256 i = 0; i < assets.length; i++) {
            require(assets[i] != address(0), "Invalid asset address");
            require(rates[i] > 0, "Rate must be greater than 0");
            exchangeRates[assets[i]] = rates[i];
        }

        emit ExchangeRatesUpdated(assets, rates, block.timestamp);
    }

    
    function getAssetPrice(address asset) external view returns (uint256) {
        require(asset != address(0), "Invalid asset address");
        uint256 price = prices[asset];
        require(price > 0, "Price not available");
        return price;
    }

    
    function getAssetPriceWithTimestamp(address asset) external view returns (uint256 price, uint256 timestamp) {
        require(asset != address(0), "Invalid asset address");
        price = prices[asset];
        require(price > 0, "Price not available");
        timestamp = lastUpdated[asset];
        return (price, timestamp);
    }

    
    function getAssetPriceTwap(address asset) external view returns (uint256) {
        require(asset != address(0), "Invalid asset address");
        uint256 twap = _twapOverWindow(asset);
        require(twap > 0, "TWAP not available");
        return twap;
    }

    
    function getAssetPriceTwapWithTimestamp(address asset) external view returns (uint256 price, uint256 timestamp) {
        require(asset != address(0), "Invalid asset address");
        price = _twapOverWindow(asset);
        require(price > 0, "TWAP not available");
        timestamp = lastUpdated[asset];
        return (price, timestamp);
    }

    
    function isPriceFresh(address asset, uint256 maxAge) external view returns (bool) {
        if (prices[asset] == 0) return false;
        return (block.timestamp - lastUpdated[asset]) <= maxAge;
    }

    function getOracleState(address asset) external view returns (OracleState memory) {
        return oracleState[asset];
    }
}


// SPDX-License-Identifier: MIT




interface IERC20Metadata is IERC20 {
    
    function name() external view returns (string memory);

    
    function symbol() external view returns (string memory);

    
    function decimals() external view returns (uint8);
}


// SPDX-License-Identifier: MIT






abstract contract ERC20 is Context, IERC20, IERC20Metadata { 
    mapping(address => uint256) private record _balances;

    mapping(address => mapping(address => uint256)) private record _allowances;

    uint256 private _totalSupply;

    string private _name;
    string private _symbol;



    bool private _erc20Initialized;
    function __ERC20_init(string name_, string symbol_) internal {
        require(!_erc20Initialized, "ERC20: already initialized");
        _name = name_;
        _symbol = symbol_;
        _erc20Initialized = true;
    }

    
    function __ERC20_rename(string name_, string symbol_) internal {
        _name = name_;
        _symbol = symbol_;
    }

    
    constructor(string name_, string symbol_) {
        _name = name_;
        _symbol = symbol_;
    }

    
    function name() public view virtual override returns (string) {
        return _name;
    }

    
    function symbol() public view virtual override returns (string ) {
        return _symbol;
    }

    
    function decimals() public view virtual override returns (uint8) {
        return 18;
    }

    
    function totalSupply() public view virtual override returns (uint256) {
        return _totalSupply;
    }

    
    function balanceOf(address accountAddress) public view virtual override returns (uint256) {
        return _balances[accountAddress];
    }

    
    function transfer(address to, uint256 value) public virtual override returns (bool) {
        address owner = _msgSender();
        _transfer(owner, to, value);
        return true;
    }

    
    function allowance(address owner, address spender) public view virtual override returns (uint256) {
        return _allowances[owner][spender];
    }

    
    function approve(address spender, uint256 value) public virtual override returns (bool) {
        address owner = _msgSender();
        _approve(owner, spender, value);
        return true;
    }

    
    function transferFrom(address from, address to, uint256 value) public virtual override returns (bool) {
        address spender = _msgSender();
        _spendAllowance(from, spender, value);
        _transfer(from, to, value);
        return true;
    }

    
    function _transfer(address from, address to, uint256 value) internal {
        require(from != address(0), "ERC20: transfer from the zero address");
        require(to != address(0), "ERC20: transfer to the zero address");
        _update(from, to, value);
    }

    
    function _update(address from, address to, uint256 value) internal virtual {
        require(from != address(0) || to != address(0), "ERC20: transfer to/from the zero address");

        if (from == address(0)) {

            _totalSupply += value;
        } else {
            uint256 fromBalance = _balances[from];
            require(fromBalance >= value, "ERC20: insufficient balance");

            _balances[from] = fromBalance - value;
        }

        if (to == address(0)) {

            _totalSupply -= value;
        } else {

            _balances[to] += value;
        }

        emit Transfer(from, to, value);
    }

    
    function _mint(address accountAddress, uint256 value) internal {
        require(accountAddress != address(0), "ERC20: mint to the zero address");
        _update(address(0), accountAddress, value);
    }

    
    function _burn(address accountAddress, uint256 value) internal { 
        require(accountAddress != address(0), "ERC20: burn from the zero address");
        _update(accountAddress, address(0), value);
    }

    
    function _approve(address owner, address spender, uint256 value) internal {
        _approve(owner, spender, value, true);
    }

    
    function _approve(address owner, address spender, uint256 value, bool emitEvent) internal virtual {
        require(owner != address(0), "ERC20: approve from the zero address");
        require(spender != address(0), "ERC20: approve to the zero address");
        _allowances[owner][spender] = value;
        if (emitEvent) {
            emit Approval(owner, spender, value);
        }
    }

    
    function _spendAllowance(address owner, address spender, uint256 value) internal virtual {
        uint256 currentAllowance = allowance(owner, spender);
        if (currentAllowance != (2**256 - 1)) {  
            require(currentAllowance >= value, "ERC20: insufficient allowance");
            _approve(owner, spender, currentAllowance - value, false);
        }
    }

}



// SPDX-License-Identifier: MIT







abstract contract Pausable is Context {
    bool private _paused;

    
    event Paused(address account);

    
    event Unpaused(address account);

    
    error EnforcedPause();

    
    error ExpectedPause();

    
    modifier whenNotPaused() {
        _requireNotPaused();
        _;
    }

    
    modifier whenPaused() {
        _requirePaused();
        _;
    }

    
    function paused() public view virtual returns (bool) {
        return _paused;
    }

    
    function _requireNotPaused() internal view virtual {
        if (paused()) {
            revert EnforcedPause();
        }
    }

    
    function _requirePaused() internal view virtual {
        if (!paused()) {
            revert ExpectedPause();
        }
    }

    
    function _pause() internal virtual whenNotPaused {
        _paused = true;
        emit Paused(_msgSender());
    }

    
    function _unpause() internal virtual whenPaused {
        _paused = false;
        emit Unpaused(_msgSender());
    }
}



contract record AdminRegistry is Ownable {
    uint public constant MAXIMUM_DELAY = 2592000; 
    uint public constant GRACE_PERIOD = 604800; 
    uint public constant MIN_ADMIN_COUNT = 3;

    struct Timelock {
        uint queuedAt;
        uint executableAt;
        uint expiresAt;
    }

    address[] public record admins;
    mapping (address => uint) public record adminMap;

    mapping (string => address[]) public record votes;
    mapping (string => mapping (address => uint)) public record votesMap;
    mapping (string => bool) public record currentIssues;
    mapping (string => uint) public record issueConfigVersions;
    mapping (string => Timelock) public record timelocks;

    mapping (address => mapping (string => mapping (address => bool))) public record whitelist;
    mapping (address => mapping (string => bool)) public record instantFunctions;

    mapping (address => mapping (string => uint)) public record votingThresholds;

    uint public defaultVotingThresholdBps = 6000; 
    uint public timelockDelay; 


    uint public configVersion;

    event IssueCreated(address creator, string issueId, address target, string func, variadic args);
    event IssueVoted(address voter, string issueId, address target, string func, variadic args);
    event IssueQueued(address queuer, string issueId, address target, string func, uint executableAt, uint expiresAt, variadic args);
    event IssueExecuted(address executor, string issueId, address target, string func, variadic args);
    event IssueVoteWithdrawn(address voter, string issueId);
    event IssueDismissed(address sender, string issueId);
    event IssueCancelled(string issueId);

    event AdminAdded(address indexed admin);
    event AdminRemoved(address indexed admin);
    event AdminSwapped(address indexed replacedAdmin, address indexed newAdmin);

    event WhitelistGranted(address indexed target, string func, address indexed user);
    event WhitelistRevoked(address indexed target, string func, address indexed user);
    event VotingThresholdSet(address indexed target, string func, uint votingThresholdBps);
    event DefaultVotingThresholdSet(uint votingThresholdBps);
    event InstantFunctionSet(address indexed target, string func, bool enabled);
    event TimelockDelaySet(uint delay);
    event ContractCreated(address indexed contractAddress, string contractName);

    bool public initialized = false;

    modifier onlyOnce() {
        require(!initialized, "AdminRegistry is already initialized");
        initialized = true;
        _;
    }

    constructor() Ownable(this) { }

    function initialize(address[] _initialAdmins) external onlyOwner onlyOnce {
        defaultVotingThresholdBps = 6000; 
        require(admins.length == 0, "AdminRegistry is already initialized");
        require(_initialAdmins.length > 0, "At least one admin is required");
        configVersion = 1;
        for (uint i = 0; i < _initialAdmins.length; i++) {
            require(_initialAdmins[i] != address(0), "Invalid admin address");
            require(_initialAdmins[i] != address(this), "AdminRegistry cannot be its own admin");
            require(adminMap[_initialAdmins[i]] == 0, "Duplicate admin address");
            admins.push(_initialAdmins[i]);
            adminMap[_initialAdmins[i]] = admins.length;
            emit AdminAdded(_initialAdmins[i]);
        }
    }

    function addAdmin(address _admin) external {
        castVoteOnIssue(this, "_addAdmin", _admin);
    }

    function removeAdmin(address _admin) external {
        castVoteOnIssue(this, "_removeAdmin", _admin);
    }

    function swapAdmin(address _adminToReplace, address _newAdmin) external {
        castVoteOnIssue(this, "_swapAdmin", _adminToReplace, _newAdmin);
    }

    function isAdminAddress(address _admin) external returns (bool) {
        return adminMap[_admin] > 0;
    }

    function dismissIssue(string _issueId) external {
        require(currentIssues[_issueId], "Issue does not exist or is not active");
        require(timelocks[_issueId].executableAt == 0, "Cannot dismiss queued issue");
        require(votes[_issueId].length == 1, "Only issues with a single vote can be dismissed");
        require(votes[_issueId][0] == msg.sender, "Only the proposer can dismiss their issue");
        _clearIssue(_issueId);
        emit IssueDismissed(msg.sender, _issueId);
    }

    function castVoteOnIssue(address _target, string _func, variadic _args) public returns (bool, variadic) {

        if (_target == address(this)) {
            require(_func != "renounceOwnership", "AdminRegistry cannot renounce its ownership");
            require(_func != "transferOwnership" || adminMap[msg.sender] != 0, "Only admins can vote to transfer AdminRegistry ownership");
        }
        string issueId = _getIssueId(_target, _func, _args);
        if (adminMap[msg.sender] != 0) {

            if (instantFunctions[_target][_func]) {
                variadic ret = _executeIssue(issueId, _target, _func, _args);
                return (true, ret);
            }

            require(timelocks[issueId].executableAt == 0, "Cannot vote on queued issue");


            if (configVersion == 0) configVersion = 1;
            if (issueConfigVersions[issueId] != configVersion) {
                _clearIssue(issueId);
                issueConfigVersions[issueId] = configVersion;
            }
            bool hasVoted = votesMap[issueId][msg.sender] != 0;

            _createIssue(issueId, _target, _func, _args);

            if (!hasVoted) {
                votes[issueId].push(msg.sender);
                votesMap[issueId][msg.sender] = votes[issueId].length;
                emit IssueVoted(msg.sender, issueId, _target, _func, _args);
            }

            if (_shouldExecute(issueId, _target, _func, _args)) {

                if (timelockDelay == 0 || (_target == address(this) && _func == "cancelIssue")) {
                    variadic ret = _executeIssue(issueId, _target, _func, _args);
                    return (true, ret);
                }
                _queueIssue(issueId, _target, _func, _args);
            }
            return (false, issueId);
        } else {

            require(whitelist[_target][_func][msg.sender], "Only an admin or a whitelisted account can call castVoteOnIssue");
            variadic ret = _executeIssue(issueId, _target, _func, _args);
            return (true, ret);
        }
    }

    function _shouldExecute(string _issueId, address _target, string _func, variadic _args) internal returns (bool) {

        if (_target == address(this) && _func == "transferOwnership") {
            uint currentAdminVotes = 0;
            for (uint i = 0; i < votes[_issueId].length; i++) {
                if (adminMap[votes[_issueId][i]] != 0) currentAdminVotes++;
            }
            return currentAdminVotes == admins.length;
        }

        uint issueVotes = votes[_issueId].length;

        uint votingThresholdBps = votingThresholds[_target][_func];
        if (votingThresholdBps == 0) votingThresholdBps = defaultVotingThresholdBps;

        return 10000 * issueVotes >= votingThresholdBps * admins.length;
    }

    function _createIssue(string _issueId, address _target, string _func, variadic _args) internal {
        if(votes[_issueId].length == 0) {
            currentIssues[_issueId] = true;
            emit IssueCreated(msg.sender, _issueId, _target, _func, _args);
        }
    }

    function executeIssue(address _target, string _func, variadic _args) external returns (variadic) {
        string issueId = _getIssueId(_target, _func, _args);
        Timelock storage timelock = timelocks[issueId];
        require(timelock.executableAt != 0, "Issue is not queued");
        require(block.timestamp >= timelock.executableAt, "Timelock delay has not elapsed");
        require(block.timestamp <= timelock.expiresAt, "Queued issue has expired");
        return _executeIssue(issueId, _target, _func, _args);
    }

    function withdrawVote(address _target, string _func, variadic _args) external {
        string issueId = _getIssueId(_target, _func, _args);
        require(currentIssues[issueId], "Issue does not exist or is not active");
        require(votesMap[issueId][msg.sender] != 0, "Caller has not voted on this issue");

        _removeVote(issueId, msg.sender);
        emit IssueVoteWithdrawn(msg.sender, issueId);

        if (votes[issueId].length == 0) {
            _clearIssue(issueId);
        } else if (timelocks[issueId].executableAt != 0 && !_shouldExecute(issueId, _target, _func, _args)) {
            _clearTimelock(issueId);
        }
    }

    function cancelIssue(string _issueId) external onlyOwner {
        require(timelocks[_issueId].executableAt != 0, "Issue is not queued");
        _clearIssue(_issueId);
        emit IssueCancelled(_issueId);
    }

    function getIssueId(address _target, string _func, variadic _args) external returns (string) {
        return _getIssueId(_target, _func, _args);
    }

    function _getIssueId(address _target, string _func, variadic _args) internal returns (string) {
        return keccak256(_target, _func, _args);
    }

    function _queueIssue(string _issueId, address _target, string _func, variadic _args) internal {
        uint executableAt = block.timestamp + timelockDelay;
        uint expiresAt = executableAt + GRACE_PERIOD;
        timelocks[_issueId] = Timelock(block.timestamp, executableAt, expiresAt);
        emit IssueQueued(msg.sender, _issueId, _target, _func, executableAt, expiresAt, _args);
    }

    function _executeIssue(string _issueId, address _target, string _func, variadic _args) internal returns (variadic) {
        _clearIssue(_issueId);
        variadic ret = _target.call(_func, _args);
        emit IssueExecuted(msg.sender, _issueId, _target, _func, _args);
        return ret;
    }

    function _removeVote(string _issueId, address _voter) internal {
        uint index = votesMap[_issueId][_voter];
        address swap = votes[_issueId][votes[_issueId].length - 1];
        votes[_issueId][index - 1] = swap;
        votesMap[_issueId][swap] = index;
        votesMap[_issueId][_voter] = 0;
        votes[_issueId][votes[_issueId].length - 1] = address(0);
        votes[_issueId].length -= 1;
    }

    function _clearIssue(string _issueId) internal {
        for (uint i = 0; i < votes[_issueId].length; i++) {
            votesMap[_issueId][votes[_issueId][i]] = 0;
            votes[_issueId][i] = address(0);
        }
        votes[_issueId].length = 0;
        delete currentIssues[_issueId];
        _clearTimelock(_issueId);
    }

    function _clearTimelock(string _issueId) internal {
        timelocks[_issueId].queuedAt = 0;
        timelocks[_issueId].executableAt = 0;
        timelocks[_issueId].expiresAt = 0;
    }

    function _addAdmin(address _admin) external onlyOwner {
        require(_admin != address(0), "Invalid admin address");
        require(_admin != address(this), "AdminRegistry cannot be its own admin");
        require(adminMap[_admin] == 0, "Account is already an admin");
        admins.push(_admin);
        adminMap[_admin] = admins.length;
        configVersion++;
        emit AdminAdded(_admin);
    }

    function _removeAdmin(address _admin) external onlyOwner {
        require(admins.length > MIN_ADMIN_COUNT, "Below min admin count");
        uint index = adminMap[_admin];
        require(index > 0, "Account is not an admin");
        address swap = admins[admins.length - 1];
        admins[index - 1] = swap;
        adminMap[swap] = index;
        adminMap[_admin] = 0;
        admins[admins.length - 1] = address(0);
        admins.length -= 1;
        configVersion++;
        emit AdminRemoved(_admin);
    }

    function _swapAdmin(address _adminToReplace, address _admin) external onlyOwner {
        require(_admin != address(0), "Invalid admin address");
        require(_admin != address(this), "AdminRegistry cannot be its own admin");
        uint index = adminMap[_admin];
        require(index == 0, "Account is already an admin");
        index = adminMap[_adminToReplace];
        require(index > 0, "Account to replace is not an admin");
        admins[index - 1] = _admin;
        adminMap[_admin] = index;
        adminMap[_adminToReplace] = 0;
        configVersion++;
        emit AdminSwapped(_adminToReplace, _admin);
    }

    function addWhitelist(address _target, string _func, address _user) external onlyOwner {
        if (_target == address(this)) {
            require(
                _func != "addWhitelist" &&
                _func != "removeWhitelist" &&
                _func != "_addAdmin" &&
                _func != "_clearIssue" &&
                _func != "_clearTimelock" &&
                _func != "_createIssue" &&
                _func != "_executeIssue" &&
                _func != "_queueIssue" &&
                _func != "_removeAdmin" &&
                _func != "_removeVote" &&
                _func != "_shouldExecute" &&
                _func != "_swapAdmin" &&
                _func != "cancelIssue" &&
                _func != "executeIssue" &&
                _func != "setInstantFunction" &&
                _func != "setTimelockDelay" &&
                _func != "setVotingThreshold" &&
                _func != "setDefaultVotingThresholdBps" &&
                _func != "withdrawVote" &&
                _func != "createContract" &&
                _func != "createSaltedContract",
                "Cannot whitelist internal governance functions"
            );
        }
        whitelist[_target][_func][_user] = true;
        emit WhitelistGranted(_target, _func, _user);
    }

    function removeWhitelist(address _target, string _func, address _user) external onlyOwner {
        require(whitelist[_target][_func][_user], "Whitelist entry does not exist");
        whitelist[_target][_func][_user] = false;
        emit WhitelistRevoked(_target, _func, _user);
    }

    function setVotingThreshold(address _target, string _func, uint _votingThresholdBps) external onlyOwner {
        require(_votingThresholdBps > 0, "Voting threshold must be greater than 0");
        require(_votingThresholdBps <= 10000, "Voting threshold must be less than 100%");
        votingThresholds[_target][_func] = _votingThresholdBps;
        configVersion++;
        emit VotingThresholdSet(_target, _func, _votingThresholdBps);
    }

    function setDefaultVotingThresholdBps(uint _defaultVotingThresholdBps) external onlyOwner {
        require(_defaultVotingThresholdBps > 0, "Default voting threshold must be greater than 0");
        require(_defaultVotingThresholdBps <= 10000, "Default voting threshold must be less than 100%");
        defaultVotingThresholdBps = _defaultVotingThresholdBps;
        configVersion++;
        emit DefaultVotingThresholdSet(_defaultVotingThresholdBps);
    }

    function setInstantFunction(address _target, string _func, bool _enabled) external onlyOwner {
        require(_target != address(this), "Cannot add governance functions for instant execution");
        instantFunctions[_target][_func] = _enabled;
        emit InstantFunctionSet(_target, _func, _enabled);
    }

    function setTimelockDelay(uint _delay) external onlyOwner {
        require(_delay <= MAXIMUM_DELAY, "Timelock delay exceeds the maximum");
        timelockDelay = _delay;
        emit TimelockDelaySet(_delay);
    }

    function createContract(string _contractName, string _contractSrc, variadic _args) external onlyOwner returns (address) {
        address deployed = create(_contractName, _contractSrc, _args);
        emit ContractCreated(deployed, _contractName);
        return deployed;
    }

    function createSaltedContract(string _salt, string _contractName, string _contractSrc, variadic _args) external onlyOwner returns (address) {
        address deployed = create2(_salt, _contractName, _contractSrc, _args);
        emit ContractCreated(deployed, _contractName);
        return deployed;
    }
}


contract TokenMetadata {
    string description;
    string[] record images;
    string[] record files;
    string[] record fileNames;

    mapping(string => string) public record attributes;

    constructor(
        string _description,
        string[] _images,
        string[] _files,
        string[] _fileNames
    ){
        description = _description;
        images = _images;
        files = _files;
        fileNames = _fileNames;
    }

    function _setMetadata(
        string _description,
        string[] _images,
        string[] _files,
        string[] _fileNames
    ) internal {
        description = _description;
        images = _images;
        files = _files;
        fileNames = _fileNames;
    }

    function _setAttribute(
        string key,
        string value
    ) internal {
        attributes[key] = value;
    }
}





contract record Proxy is Ownable {
    address logicContract;

    constructor(address _logicContract, address _initialOwner) Ownable(_initialOwner) {
        logicContract = _logicContract;
    }

    function setLogicContract(address _logicContract) onlyOwner {
        logicContract = _logicContract;
    }

    fallback(variadic args) external returns (variadic) {
        return logicContract.delegatecall(msg.sig, args);
    }
}




// SPDX-License-Identifier: MIT





contract record TokenFactory is Ownable {




    event TokenCreated(address token, address creator, string name, string symbol);


    event TokensMigrated(address oldFactory, address newFactory, uint256 tokenCount);


    event TokensRegistered(uint256 tokenCount);




    mapping(address => bool) public isFactoryToken;


    address[] public record allTokens;





    constructor(address initialOwner) Ownable(initialOwner) {
    }













    function createToken(
        string _name,
        string _description,
        string[] _images,
        string[] _files,
        string[] _fileNames,
        string _symbol,
        uint256 _initialSupply,
        uint8 _customDecimals
    ) external onlyOwner returns (address) {
        return createTokenWithInitialOwner(
            _name,
            _description,
            _images,
            _files,
            _fileNames,
            _symbol,
            _initialSupply,
            _customDecimals,
            msg.sender
        );
    }

    function createTokenWithInitialOwner(
        string _name,
        string _description,
        string[] _images,
        string[] _files,
        string[] _fileNames,
        string _symbol,
        uint256 _initialSupply,
        uint8 _customDecimals,
        address _initialOwner
    ) public onlyOwner returns (address) {

        Token newToken = Token(address(new Proxy(address(new Token(_initialOwner)), address(this))));
        newToken.initialize(
            _name,
            _description,
            _images,
            _files,
            _fileNames,
            _symbol,
            _initialSupply,
            _customDecimals,
            _initialOwner
        );
        newToken.transferOwnership(_initialOwner);


        address tokenAddress = address(newToken);
        isFactoryToken[tokenAddress] = true;
        allTokens.push(tokenAddress);

        emit TokenCreated(tokenAddress, msg.sender, _name, _symbol);
        return tokenAddress;
    }




    function isTokenActive(address token) external view returns (bool) {
        return Token(token).status() == TokenStatus.ACTIVE && isFactoryToken[token];
    }



    function migrateTokensToFactory(address newFactory) external onlyOwner {
        for (uint256 i = 0; i < allTokens.length; i++) {
            address tokenAddr = allTokens[i];
            Token(tokenAddr).setTokenFactory(newFactory);
        }
        emit TokensMigrated(address(this), newFactory, allTokens.length);
    }



    function registerMigratedTokens(address[] tokens) external onlyOwner {
        for (uint256 i = 0; i < tokens.length; i++) {
            isFactoryToken[tokens[i]] = true;
            allTokens.push(tokens[i]);
        }
        emit TokensRegistered(tokens.length);
    }
}










enum TokenStatus { NULL, PENDING, ACTIVE, LEGACY }

contract record Token is ERC20, Ownable, TokenMetadata, Pausable {
    uint8 public customDecimals;
    TokenStatus public status;
    TokenFactory public tokenFactory;

    event StatusChanged(TokenStatus newStatus);

    modifier onlyTokenFactory() {
        require(msg.sender == address(tokenFactory), "Token: caller is not token factory");
        _;
    }

    modifier whenNotPausedOrOwner() {
        if (paused()) {
            try {
                _checkOwner();
            } catch {
                AdminRegistry admin = AdminRegistry(Ownable(tokenFactory).owner());
                require(admin.whitelist(address(this), msg.sig, _msgSender()), "not whitelisted");
            }
        }
        _;
    }

    constructor(address initialOwner)
        Ownable(initialOwner)
        ERC20("", "")
        TokenMetadata("", [], [], [])
    {}


    function initialize(
        string name_,
        string description_,
        string[] images_,
        string[] files_,
        string[] fileNames_,
        string symbol_,
        uint256 initialSupply_,
        uint8 customDecimals_,
        address tokenCreator_
    ) external onlyOwner {


        __ERC20_init(name_, symbol_);


        _setMetadata(description_, images_, files_, fileNames_);

        customDecimals = customDecimals_;
        status = TokenStatus.PENDING;
        tokenFactory = TokenFactory(msg.sender);
        _mint(tokenCreator_, initialSupply_);

        emit StatusChanged(status);
    }

    function setStatus(uint newStatus) external onlyOwner {
        require(newStatus != uint(status), "Token: New status is the same as the current status");
        require(newStatus != uint(TokenStatus.NULL), "Token: New status is NULL");
        TokenStatus _newStatus = TokenStatus(newStatus);
        status = _newStatus;

        emit StatusChanged(status);
    }

    function setTokenFactory(address _tokenFactory) external onlyTokenFactory {
        tokenFactory = TokenFactory(_tokenFactory);
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    function burn(address from, uint256 amount) external onlyOwner {
        _burn(from, amount);
    }






    function burn(uint256 amount) external {
        _burn(_msgSender(), amount);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function setMetadata (
        string _description,
        string[] _images,
        string[] _files,
        string[] _fileNames
    ) external onlyOwner {
        _setMetadata(_description, _images, _files, _fileNames);
    }

    function setAttribute(string key, string value) external onlyOwner {
        _setAttribute(key, value);
    }

    function setNameAndSymbol(string name_, string symbol_) external onlyOwner {
        __ERC20_rename(name_, symbol_);
    }

    function decimals() external view virtual override returns (uint8) {
        return customDecimals;
    }

    function transfer(address to, uint256 value) public override whenNotPausedOrOwner returns (bool) {
        return super.transfer(to, value);
    }

    function transferFrom(address from, address to, uint256 value) public override whenNotPausedOrOwner returns (bool) {
        return super.transferFrom(from, to, value);
    }
}

// SPDX-License-Identifier: MIT




contract record FeeCollector is Ownable {

    event Withdrawn(address indexed token, address indexed to, uint256 amount);

    
    constructor(address _owner) Ownable(_owner) {}

    
    function withdrawToken(address token, address to, uint256 amount) external onlyOwner {
        require(token != address(0), "FeeCollector: zero token address");
        require(to != address(0), "FeeCollector: zero recipient address");
        require(amount > 0, "FeeCollector: zero amount");
        require(ERC20(token).balanceOf(address(this)) >= amount, "FeeCollector: insufficient balance");
        require(ERC20(token).transfer(to, amount), "FeeCollector: transfer failed");
        emit Withdrawn(token, to, amount);
    }
}







contract record CDPReserve is Ownable {
  CDPRegistry public registry;

  function _usdst() internal view returns (Token) { return Token(address(registry.usdst())); }

  event Transferred(address indexed to, uint256 amount);

  modifier onlyEngine() {
    require(msg.sender == address(registry.cdpEngine()), "Reserve: not engine");
    _;
  }

  constructor(address _owner) Ownable(_owner) { }

  function initialize(address _registry) external onlyOwner {
    require(_registry != address(0), "CDPReserve: Invalid registry");
    registry = CDPRegistry(_registry);
  }


  function setRegistry(address _registry) external onlyOwner {
    require(_registry != address(0), "CDPReserve: Invalid registry");
    registry = CDPRegistry(_registry);
  }


  function transferTo(address to, uint256 amount) external onlyEngine {
    require(to != address(0), "Reserve: to=0");
    require(_usdst().transfer(to, amount), "Reserve: transfer failed");
    emit Transferred(to, amount);
  }

}

// SPDX-License-Identifier: MIT












contract record CDPRegistry is Ownable {
  CDPVault public cdpVault;
  CDPEngine public cdpEngine;
  PriceOracle public priceOracle;


  Token public usdst;
  TokenFactory public tokenFactory;
  FeeCollector public feeCollector;
  CDPReserve public cdpReserve;

  event ComponentsUpdated(
    address indexed cdpVault,
    address indexed cdpEngine,
    address indexed priceOracle,
    address usdst,
    address tokenFactory,
    address feeCollector,
    address cdpReserve
  );

  constructor(address initialOwner) Ownable(initialOwner) {}

  function setAllComponents(
    address _cdpVault,
    address _cdpEngine,
    address _priceOracle,
    address _usdst,
    address _tokenFactory,
    address _feeCollector,
    address _cdpReserve
  ) external onlyOwner {
    require(_cdpVault != address(0), "Invalid cdpVault");
    require(_cdpEngine != address(0), "Invalid cdpEngine");
    require(_priceOracle != address(0), "Invalid priceOracle");
    require(_usdst != address(0), "Invalid USDST");
    require(_tokenFactory != address(0), "Invalid tokenFactory");
    require(_feeCollector != address(0), "Invalid feeCollector");
    require(_cdpReserve != address(0), "Invalid cdpReserve");

    cdpVault = CDPVault(_cdpVault);
    cdpEngine = CDPEngine(_cdpEngine);
    priceOracle = PriceOracle(_priceOracle);
    usdst = Token(_usdst);
    tokenFactory = TokenFactory(_tokenFactory);
    feeCollector = FeeCollector(_feeCollector);
    cdpReserve = CDPReserve(_cdpReserve);

    emit ComponentsUpdated(
      _cdpVault, _cdpEngine, _priceOracle, _usdst, _tokenFactory, _feeCollector, _cdpReserve
    );
  }



  function setCDPVault(address _cdpVault) external onlyOwner {
    require(_cdpVault != address(0), "Invalid address");
    cdpVault = CDPVault(_cdpVault);
    emit ComponentsUpdated(address(cdpVault), address(cdpEngine), address(priceOracle),
      address(usdst), address(tokenFactory), address(feeCollector), address(cdpReserve));
  }

  function setCDPEngine(address _cdpEngine) external onlyOwner {
    require(_cdpEngine != address(0), "Invalid address");
    cdpEngine = CDPEngine(_cdpEngine);
    emit ComponentsUpdated(address(cdpVault), address(cdpEngine), address(priceOracle),
      address(usdst), address(tokenFactory), address(feeCollector), address(cdpReserve));
  }

  function setPriceOracle(address _priceOracle) external onlyOwner {
    require(_priceOracle != address(0), "Invalid address");
    priceOracle = PriceOracle(_priceOracle);
    emit ComponentsUpdated(address(cdpVault), address(cdpEngine), address(priceOracle),
      address(usdst), address(tokenFactory), address(feeCollector), address(cdpReserve));
  }

  function setUSDST(address _usdst) external onlyOwner {
    require(_usdst != address(0), "Invalid address");
    usdst = Token(_usdst);
    emit ComponentsUpdated(address(cdpVault), address(cdpEngine), address(priceOracle),
      address(usdst), address(tokenFactory), address(feeCollector), address(cdpReserve));
  }

  function setTokenFactory(address _tokenFactory) external onlyOwner {
    require(_tokenFactory != address(0), "Invalid address");
    tokenFactory = TokenFactory(_tokenFactory);
    emit ComponentsUpdated(address(cdpVault), address(cdpEngine), address(priceOracle),
      address(usdst), address(tokenFactory), address(feeCollector), address(cdpReserve));
  }

  function setFeeCollector(address _feeCollector) external onlyOwner {
    require(_feeCollector != address(0), "Invalid address");
    feeCollector = FeeCollector(_feeCollector);
    emit ComponentsUpdated(address(cdpVault), address(cdpEngine), address(priceOracle),
      address(usdst), address(tokenFactory), address(feeCollector), address(cdpReserve));
  }

  function setCDPReserve(address _cdpReserve) external onlyOwner {
    require(_cdpReserve != address(0), "Invalid address");
    cdpReserve = CDPReserve(_cdpReserve);
    emit ComponentsUpdated(address(cdpVault), address(cdpEngine), address(priceOracle),
      address(usdst), address(tokenFactory), address(feeCollector), address(cdpReserve));
  }

  function getAllComponents() external view returns (
    address, address, address, address, address, address, address
  ) {
    return (
      address(cdpVault),
      address(cdpEngine),
      address(priceOracle),
      address(usdst),
      address(tokenFactory),
      address(feeCollector),
      address(cdpReserve)
    );
  }
}







contract record CDPVault is Ownable {
    CDPRegistry public registry;


    mapping(address => mapping(address => uint)) public userCollaterals;

    event CollateralDeposited(address indexed user, address indexed asset, uint amount);
    event CollateralWithdrawn(address indexed user, address indexed asset, uint amount);
    event CollateralSeized(address indexed borrower, address indexed liquidator, address indexed asset, uint amount);
    event RegistryUpdated(
        address indexed oldRegistry,
        address indexed newRegistry
    );

    modifier onlyEngine() {
        require(msg.sender == address(registry.cdpEngine()), "CDPVault: Only engine");
        _;
    }

    
    constructor(address initialOwner) Ownable(initialOwner) { }

    function initialize(address _registry) external onlyOwner {
        require(_registry != address(0), "CDPVault: Invalid registry");
        registry = CDPRegistry(_registry);
    }

    
    function deposit(
        address borrower,
        address asset,
        uint amount
    ) public onlyEngine {
        require(borrower != address(0), "CDPVault: Invalid borrower");
        require(asset != address(0), "CDPVault: Invalid asset");
        require(amount > 0, "Invalid amount");

        require(IERC20(asset).transferFrom(borrower, address(this), amount), "Transfer failed");
        userCollaterals[borrower][asset] += amount;
        emit CollateralDeposited(borrower, asset, amount);
    }

    
    function withdraw(
        address borrower,
        address asset,
        uint amount
    ) public onlyEngine {
        require(
            userCollaterals[borrower][asset] >= amount,
            "CDPVault: Insufficient balance"
        );

        userCollaterals[borrower][asset] -= amount;
        require(IERC20(asset).transfer(borrower, amount), "Transfer failed");
        emit CollateralWithdrawn(borrower, asset, amount);
    }

    
    function seize(
        address borrower,
        address asset,
        address liquidator,
        uint amount
    ) public onlyEngine {
        require(amount > 0, "Invalid amount");
        require(
            userCollaterals[borrower][asset] >= amount,
            "CDPVault: insufficient balance"
        );

        userCollaterals[borrower][asset] -= amount;
        require(IERC20(asset).transfer(liquidator, amount), "Transfer failed");

        emit CollateralSeized(borrower, liquidator, asset, amount);
    }

    
    function getCollateral(address user, address asset) public view returns (uint) {
        return userCollaterals[user][asset];
    }

    
    function setRegistry(address _registry) external onlyOwner {
        require(_registry != address(0), "Invalid registry address");
        address oldRegistry = address(registry);
        registry = CDPRegistry(_registry);
        emit RegistryUpdated(oldRegistry, _registry);
    }
}





















contract record CDPEngine is Ownable {

    CDPRegistry public registry;



    struct CollateralConfig {
        uint liquidationRatio;          
        uint minCR;                     
        uint liquidationPenaltyBps;     
        uint closeFactorBps;            
        uint stabilityFeeRate;          
        uint debtFloor;                 
        uint debtCeiling;               
        uint unitScale;                 
        bool isPaused;                  
    }


    struct CollateralGlobalState {
        uint rateAccumulator;   
        uint lastAccrual;       
        uint totalScaledDebt;   
    }


    struct Vault {
        uint collateral;  
        uint scaledDebt;  
    }

    mapping(address => CollateralConfig) public record collateralConfigs;
    mapping(address => CollateralGlobalState) public record collateralGlobalStates;
    mapping(address => mapping(address => Vault)) public record vaults; 

    bool public globalPaused;
    uint public RAY = 1e27;
    uint public WAD = 1e18;
    mapping(address => bool) public record isSupportedAsset;

    uint256 public feeToReserveBps; 


    event FeeToReserveBpsSet(uint256 oldBps, uint256 newBps);
    event FeesRouted(address indexed asset, uint256 toReserve, uint256 toCollector);



    event CollateralConfigured(
        address indexed asset,
        uint liquidationRatio,
        uint minCR,
        uint liquidationPenaltyBps,
        uint closeFactorBps,
        uint stabilityFeeRate,
        uint debtFloor,
        uint debtCeiling,
        uint unitScale,
        bool pause
    );
    event UnitScaleResynced(address indexed asset, uint oldUnitScale, uint newUnitScale);

    event Accrued(
        address indexed asset,
        uint oldRate,
        uint newRate,
        uint deltaTime,
        uint totalScaledDebt
    );

    event Deposited(address indexed owner, address indexed asset, uint amount);
    event Withdrawn(address indexed owner, address indexed asset, uint amount);

    event USDSTMinted(
        address indexed owner,
        address indexed asset,
        uint amountUSD,
        uint totalScaledDebt,
        uint rateAccumulator
    );

    event USDSTBurned(
        address indexed owner,
        address indexed asset,
        uint amountUSD,
        uint totalScaledDebt,
        uint rateAccumulator
    );

    event LiquidationExecuted(
        address indexed borrower,
        address indexed asset,
        uint debtBurnedUSD,
        uint penaltyUSD,
        uint collateralOut,
        address indexed liquidator,
        uint remainingDebtUSD,
        uint rateAccumulator
    );
    event Paused(address indexed asset, bool isPaused);
    event PausedGlobal(bool isPaused);
    event JuniorParamsSet(uint premiumBps, uint sliceBps);

    event VaultUpdated(
        address indexed user,
        address indexed asset,
        uint collateral,
        uint scaledDebt
    );

    event RegistryUpdated(address indexed oldRegistry, address indexed newRegistry);


    function _cdpVault() internal view returns (CDPVault) { return registry.cdpVault(); }
    function _cdpPriceOracle() internal view returns (PriceOracle) { return registry.priceOracle(); }
    function _usdst() internal view returns (Token) { return Token(address(registry.usdst())); }
    function _tokenFactory() internal view returns (TokenFactory) { return TokenFactory(address(registry.tokenFactory())); }
    function _feeCollector() internal view returns (FeeCollector) { return FeeCollector(address(registry.feeCollector())); }
    function _cdpReserve() internal view returns (CDPReserve) { return registry.cdpReserve(); }
    function _mintUSDST(address to, uint amount) internal {
        Token usdst = _usdst();
        AdminRegistry(usdst.owner()).castVoteOnIssue(address(usdst), "mint", to, amount);
    }
    function _burnUSDST(address from, uint amount) internal {
        Token usdst = _usdst();
        AdminRegistry(usdst.owner()).castVoteOnIssue(address(usdst), "burn", from, amount);
    }


    modifier whenNotPaused(address asset) {
        require(!globalPaused, "CDPEngine: global pause");
        require(!collateralConfigs[asset].isPaused, "CDPEngine: asset paused");
        _;
    }

    modifier onlyKnownAsset(address asset) {
        require(isSupportedAsset[asset], "unsupported"); _;
    }

    modifier onlyActiveAsset(address asset) {
        require(isSupportedAsset[asset], "unsupported");
        require(_tokenFactory().isTokenActive(asset), "inactive");
        _;
    }


    constructor(address initialOwner) Ownable(initialOwner) { }

    function initialize(address _registry) external onlyOwner {

        RAY = 1e27;
        WAD = 1e18;


        require(_registry != address(0), "CDPEngine: invalid registry");
        registry = CDPRegistry(_registry);
    }

    
    function setRegistry(address _registry) external onlyOwner {
        require(_registry != address(0), "CDPEngine: invalid registry");
        address old = address(registry);
        registry = CDPRegistry(_registry);
        emit RegistryUpdated(old, _registry);
    }

    function setFeeToReserveBps(uint256 newBps) external onlyOwner {
        require(newBps <= 10000, "fee bps > 10000");
        uint256 old = feeToReserveBps;
        feeToReserveBps = newBps;
        emit FeeToReserveBpsSet(old, newBps);
    }







    
    function _routeFees(address asset, uint256 feeUSD) internal {
        if (feeUSD > 0) {

            uint256 toReserve   = (feeUSD * feeToReserveBps) / 10000;
            uint256 toCollector = feeUSD - toReserve;

            if (toReserve > 0) _mintUSDST(address(_cdpReserve()), toReserve);
            if (toCollector > 0) _mintUSDST(address(_feeCollector()), toCollector);

            emit FeesRouted(asset, toReserve, toCollector);
        }
    }


    
    function deposit(address asset, uint amount) external onlyActiveAsset(asset) {
        require(amount > 0, "CDPEngine: Invalid amount");

        _cdpVault().deposit(msg.sender, asset, amount);
        vaults[msg.sender][asset].collateral += amount;
        emit Deposited(msg.sender, asset, amount);
        emit VaultUpdated(msg.sender, asset, vaults[msg.sender][asset].collateral, vaults[msg.sender][asset].scaledDebt);
    }

    
    function withdraw(address asset, uint amount) external onlyKnownAsset(asset) whenNotPaused(asset) {
        require(amount > 0, "CDPEngine: Invalid amount");
        Vault storage vault = vaults[msg.sender][asset];
        require(vault.collateral >= amount, "CDPEngine: Insufficient collateral");

        _accrue(asset);

        vault.collateral -= amount;
        if (vault.scaledDebt > 0) {
            uint crAfter = collateralizationRatio(msg.sender, asset);
            require(crAfter >= collateralConfigs[asset].minCR, "CDPEngine: below min CR");
        }

        _cdpVault().withdraw(msg.sender, asset, amount);
        emit Withdrawn(msg.sender, asset, amount);
        emit VaultUpdated(msg.sender, asset, vault.collateral, vault.scaledDebt);
    }

    
    function withdrawMax(address asset) external onlyKnownAsset(asset) whenNotPaused(asset) returns (uint maxAmount) {

        _accrue(asset);
        Vault storage vault = vaults[msg.sender][asset];
        uint debt = (vault.scaledDebt * collateralGlobalStates[asset].rateAccumulator) / RAY;
        if (debt == 0) {

            maxAmount = vault.collateral;
        } else {

            (uint price, uint timestamp) = _cdpPriceOracle().getAssetPriceWithTimestamp(asset);
            require(price > 0, "invalid price");

            CollateralConfig memory config = collateralConfigs[asset];
            uint requiredCollateralValue = (debt * config.minCR) / WAD;
            uint requiredCollateral = (requiredCollateralValue * config.unitScale) / price;

            if (vault.collateral <= requiredCollateral + 1) {
                maxAmount = 0; 
            } else {
                maxAmount = vault.collateral - requiredCollateral - 1;
            }
        }
        if (maxAmount > 0) {

            vault.collateral -= maxAmount;
            _cdpVault().withdraw(msg.sender, asset, maxAmount);
            emit Withdrawn(msg.sender, asset, maxAmount);
            emit VaultUpdated(msg.sender, asset, vault.collateral, vault.scaledDebt);
        }
    }

    
    function mint(address asset, uint amountUSD) external whenNotPaused(asset) onlyActiveAsset(asset) {

        _accrue(asset);
        require(amountUSD > 0, "CDPEngine: zero amount");

        CollateralConfig memory assetConfig = collateralConfigs[asset];
        CollateralGlobalState storage assetState = collateralGlobalStates[asset];
        Vault storage userVault = vaults[msg.sender][asset];

        uint currentDebt = (userVault.scaledDebt * assetState.rateAccumulator) / RAY;

        (uint price, uint timestamp) = _cdpPriceOracle().getAssetPriceWithTimestamp(asset);
        require(price > 0, "invalid price");

        uint collateralValueUSD_calc = (userVault.collateral * price) / assetConfig.unitScale;
        uint maxBorrowableUSD = (collateralValueUSD_calc * WAD) / assetConfig.minCR;
        require(currentDebt + amountUSD < maxBorrowableUSD, "CDPEngine: insufficient collateral");

        if (assetConfig.debtCeiling > 0) {
            uint assetDebtUSD = (assetState.totalScaledDebt * assetState.rateAccumulator) / RAY;
            require(assetDebtUSD + amountUSD <= assetConfig.debtCeiling, "CDPEngine: debt ceiling exceeded");
        }

        uint scaledAdd = (amountUSD * RAY + assetState.rateAccumulator - 1) / assetState.rateAccumulator;
        userVault.scaledDebt += scaledAdd;
        assetState.totalScaledDebt += scaledAdd;

        uint totalDebtAfter = (userVault.scaledDebt * assetState.rateAccumulator) / RAY;
        if (assetConfig.debtFloor > 0) {
            require(totalDebtAfter >= assetConfig.debtFloor, "CDPEngine: below debt floor");
        }

        _mintUSDST(msg.sender, amountUSD);
        emit USDSTMinted(msg.sender, asset, amountUSD, assetState.totalScaledDebt, assetState.rateAccumulator);
        emit VaultUpdated(msg.sender, asset, userVault.collateral, userVault.scaledDebt);
    }

    
    function mintMax(address asset) external whenNotPaused(asset) onlyActiveAsset(asset) returns (uint amountMinted) {

        _accrue(asset);
        CollateralConfig memory config = collateralConfigs[asset];
        CollateralGlobalState storage assetState = collateralGlobalStates[asset];
        Vault storage userVault = vaults[msg.sender][asset];

        uint currentDebt = (userVault.scaledDebt * assetState.rateAccumulator) / RAY;

        (uint price, uint timestamp) = _cdpPriceOracle().getAssetPriceWithTimestamp(asset);
        require(price > 0, "invalid price");

        uint collateralValueUSD_calc = (userVault.collateral * price) / config.unitScale;
        uint maxBorrowableUSD = (collateralValueUSD_calc * WAD) / config.minCR;
        require(maxBorrowableUSD > currentDebt, "No borrowing power");
        uint available = maxBorrowableUSD - currentDebt;

        amountMinted = available > 1 ? (available - 1) : 0; 
        require(amountMinted > 0, "No borrowing power");

        if (config.debtCeiling > 0) {
            uint assetDebtUSD = (assetState.totalScaledDebt * assetState.rateAccumulator) / RAY;
            require(assetDebtUSD + amountMinted <= config.debtCeiling, "CDPEngine: debt ceiling exceeded");
        }

        uint scaledAdd = (amountMinted * RAY + assetState.rateAccumulator - 1) / assetState.rateAccumulator;
        userVault.scaledDebt += scaledAdd;
        assetState.totalScaledDebt += scaledAdd;

        uint totalDebtAfter = (userVault.scaledDebt * assetState.rateAccumulator) / RAY;
        if (config.debtFloor > 0) {
            require(totalDebtAfter >= config.debtFloor, "CDPEngine: below debt floor");
        }

        _mintUSDST(msg.sender, amountMinted);
        emit USDSTMinted(msg.sender, asset, amountMinted, assetState.totalScaledDebt, assetState.rateAccumulator);
        emit VaultUpdated(msg.sender, asset, userVault.collateral, userVault.scaledDebt);
    }

    function repay(address asset, uint amountUSD) external onlyKnownAsset(asset) {
        _accrue(asset);
        require(amountUSD > 0, "CDPEngine: zero amount");

        CollateralConfig memory config = collateralConfigs[asset];
        CollateralGlobalState storage assetState = collateralGlobalStates[asset];
        Vault storage userVault = vaults[msg.sender][asset];

        uint owed = (userVault.scaledDebt * assetState.rateAccumulator) / RAY;
        require(owed > 0, "CDPEngine: no debt");


        uint repayAmount = amountUSD > owed ? owed : amountUSD;
        uint scaledDelta = (repayAmount * RAY) / assetState.rateAccumulator;
        if (scaledDelta > userVault.scaledDebt) scaledDelta = userVault.scaledDebt;


        uint newScaledDebt = userVault.scaledDebt - scaledDelta;
        uint owedAfterPreview = (newScaledDebt * assetState.rateAccumulator) / RAY;
        if (owedAfterPreview > 1 && config.debtFloor > 0 && owedAfterPreview < config.debtFloor) {
            revert("CDPEngine: repay leaves debt below floor; use repayAll");
        }


        uint owedForDelta = (scaledDelta * assetState.rateAccumulator) / RAY;

        _burnUSDST(msg.sender, owedForDelta);

        userVault.scaledDebt = newScaledDebt;
        assetState.totalScaledDebt -= scaledDelta;


        if (owedAfterPreview <= 1) {
            if (userVault.scaledDebt > 0) {
                assetState.totalScaledDebt -= userVault.scaledDebt;
                userVault.scaledDebt = 0;
            }
        }

        emit USDSTBurned(msg.sender, asset, owedForDelta, assetState.totalScaledDebt, assetState.rateAccumulator);
        emit VaultUpdated(msg.sender, asset, userVault.collateral, userVault.scaledDebt);
    }

    
    function repayAll(address asset) external onlyKnownAsset(asset) {

        _accrue(asset);
        CollateralGlobalState storage assetState = collateralGlobalStates[asset];
        Vault storage userVault = vaults[msg.sender][asset];
        require(userVault.scaledDebt > 0, "CDPEngine: no debt");

        uint owed = (userVault.scaledDebt * assetState.rateAccumulator) / RAY;
        uint scaledDebtToRemove = userVault.scaledDebt;

        _burnUSDST(msg.sender, owed);
        userVault.scaledDebt = 0;
        assetState.totalScaledDebt -= scaledDebtToRemove;

        emit USDSTBurned(msg.sender, asset, owed, assetState.totalScaledDebt, assetState.rateAccumulator);
        emit VaultUpdated(msg.sender, asset, userVault.collateral, userVault.scaledDebt);
    }

    
    function liquidate(
        address collateralAsset,
        address borrower,
        uint debtToCover
    ) external onlyKnownAsset(collateralAsset) whenNotPaused(collateralAsset) {
        require(borrower != address(0) && borrower != msg.sender, "CDPEngine: invalid borrower");
        require(debtToCover > 0, "CDPEngine: zero debt amount");

        _accrue(collateralAsset);

        CollateralConfig memory config = collateralConfigs[collateralAsset];
        CollateralGlobalState storage assetState = collateralGlobalStates[collateralAsset];
        Vault storage borrowerVault = vaults[borrower][collateralAsset];
        require(borrowerVault.scaledDebt > 0, "CDPEngine: no debt to liquidate");

        uint borrowerCR = collateralizationRatio(borrower, collateralAsset);
        require(borrowerCR < config.liquidationRatio, "CDPEngine: position healthy");


        (uint priceCollWei, uint timestamp) = _cdpPriceOracle().getAssetPriceWithTimestamp(collateralAsset);
        require(priceCollWei > 0, "CDPEngine: invalid collateral price");


        uint totalDebtWei   = (borrowerVault.scaledDebt * assetState.rateAccumulator) / RAY;
        uint closeFactorCap = (totalDebtWei * config.closeFactorBps) / 10000;

        uint collateralWei = (borrowerVault.collateral * priceCollWei) / config.unitScale;


        uint coverageCap = (collateralWei * 10000) / (10000 + config.liquidationPenaltyBps);


        bool capBinds = false;
        uint repay = debtToCover;
        if (repay > totalDebtWei)   repay = totalDebtWei;
        if (repay > closeFactorCap) repay = closeFactorCap;
        if (repay >= coverageCap) { repay = coverageCap; capBinds = true; }
        require(repay > 0, "CDPEngine: nothing to liquidate");

        uint collateralToSeize = 0;
        uint penaltyWei = 0;


        uint scaledDebtToLiquidate = (repay * RAY) / assetState.rateAccumulator;
        if (scaledDebtToLiquidate > borrowerVault.scaledDebt) {
            scaledDebtToLiquidate = borrowerVault.scaledDebt;
        }
        uint owedForDelta = (scaledDebtToLiquidate * assetState.rateAccumulator) / RAY;


        _burnUSDST(msg.sender, owedForDelta);

        borrowerVault.scaledDebt   -= scaledDebtToLiquidate;
        assetState.totalScaledDebt -= scaledDebtToLiquidate;

        if (capBinds) {
            collateralToSeize = borrowerVault.collateral;
            uint collateralUSD = (collateralToSeize * priceCollWei) / config.unitScale;
            penaltyWei = collateralUSD > owedForDelta ? (collateralUSD - owedForDelta) : 0;
        } else {
            penaltyWei = (owedForDelta * config.liquidationPenaltyBps) / 10000;
            uint debtWithPenaltyWei = owedForDelta + penaltyWei;
            collateralToSeize = (debtWithPenaltyWei * config.unitScale) / priceCollWei;
            if (collateralToSeize > borrowerVault.collateral) {
                collateralToSeize = borrowerVault.collateral;
            }
        }

        borrowerVault.collateral -= collateralToSeize;
        _cdpVault().seize(borrower, collateralAsset, msg.sender, collateralToSeize);

        uint finalDebtWei = (borrowerVault.scaledDebt * assetState.rateAccumulator) / RAY;

        if (borrowerVault.collateral == 0) {
            uint rem = (borrowerVault.scaledDebt * assetState.rateAccumulator) / RAY;
            if (rem > 1) {
                assetState.totalScaledDebt -= borrowerVault.scaledDebt;
                borrowerVault.scaledDebt = 0;
                badDebtUSDST[collateralAsset] += rem;
                emit BadDebtRealized(collateralAsset, borrower, rem);
            }
        }

        emit LiquidationExecuted(
            borrower,
            collateralAsset,
            owedForDelta,
            penaltyWei,
            collateralToSeize,
            msg.sender,
            finalDebtWei,
            assetState.rateAccumulator
        );

        emit VaultUpdated(borrower, collateralAsset, borrowerVault.collateral, borrowerVault.scaledDebt);
    }


    
    function _accrue(address asset) internal {

        CollateralConfig memory assetConfig = collateralConfigs[asset];
        CollateralGlobalState storage assetState = collateralGlobalStates[asset];
        if (assetState.lastAccrual == 0) {
            assetState.lastAccrual = block.timestamp;
            assetState.rateAccumulator = RAY;
            return;
        }
        uint dt = block.timestamp - assetState.lastAccrual; if (dt == 0) return;
        uint oldRate = assetState.rateAccumulator;

        uint factor = _rpow(assetConfig.stabilityFeeRate, dt, RAY);

        uint newRate = (oldRate * factor) / RAY; if (newRate < RAY) { newRate = RAY; }

        if (assetState.totalScaledDebt > 0 && newRate > oldRate) {
            uint feeUSD = (assetState.totalScaledDebt * (newRate - oldRate)) / RAY;
            _routeFees(asset, feeUSD);
        }

        assetState.rateAccumulator = newRate; assetState.lastAccrual = block.timestamp;
        emit Accrued(asset, oldRate, assetState.rateAccumulator, dt, assetState.totalScaledDebt);
    }

    
    function setCollateralAssetParams(
        address asset,
        uint liquidationRatio,
        uint minCR,
        uint liquidationPenaltyBps,
        uint closeFactorBps,
        uint stabilityFeeRate,
        uint debtFloor,
        uint debtCeiling,
        bool pause
    ) public onlyOwner {
        require(asset != address(0), "CDPEngine: invalid asset");
        require(liquidationRatio >= WAD, "CDPEngine: LR too low");
        require(minCR >= liquidationRatio, "CDPEngine: minCR < LR");
        require(liquidationPenaltyBps >= 500 && liquidationPenaltyBps <= 3000, "penalty out of range");
        require(closeFactorBps >= 5000 && closeFactorBps <= 10000, "CDPEngine: close factor out of range");
        require(stabilityFeeRate >= RAY, "CDPEngine: stability fee too low");
        if (debtCeiling > 0) { require(debtFloor <= debtCeiling, "CDPEngine: debt floor above ceiling"); }

        CollateralConfig storage config = collateralConfigs[asset];
        if (config.unitScale == 0) {

            require(_tokenFactory().isFactoryToken(asset), "CDPEngine: not a factory token");
            config.unitScale = _deriveUnitScale(asset);
        }
        config.liquidationRatio = liquidationRatio;
        config.minCR = minCR;
        config.liquidationPenaltyBps = liquidationPenaltyBps;
        config.closeFactorBps = closeFactorBps;
        config.stabilityFeeRate = stabilityFeeRate;
        config.debtFloor = debtFloor;
        config.debtCeiling = debtCeiling;
        config.isPaused = pause;

        if (!isSupportedAsset[asset]) { isSupportedAsset[asset] = true; }
        _enumerateAsset(asset);

        emit CollateralConfigured(
            asset,
            liquidationRatio,
            minCR,
            liquidationPenaltyBps,
            closeFactorBps,
            stabilityFeeRate,
            debtFloor,
            debtCeiling,
            config.unitScale,
            pause
        );
    }

    
    function _deriveUnitScale(address asset) internal view returns (uint) {
        uint dec = uint(IERC20Metadata(asset).decimals());
        require(dec <= 36, "CDPEngine: unsupported token decimals");
        return 10 ** dec;
    }

    
    function resyncUnitScale(address asset) external onlyOwner {
        require(collateralConfigs[asset].unitScale > 0, "CDPEngine: asset not configured");
        require(collateralConfigs[asset].isPaused, "CDPEngine: pause asset first");
        require(collateralGlobalStates[asset].totalScaledDebt == 0, "CDPEngine: debt outstanding");
        require(_tokenFactory().isFactoryToken(asset), "CDPEngine: not a factory token");
        uint newUnitScale = _deriveUnitScale(asset);
        emit UnitScaleResynced(asset, collateralConfigs[asset].unitScale, newUnitScale);
        collateralConfigs[asset].unitScale = newUnitScale;
    }

    
    function setCollateralAssetParamsBatch(
        address[] calldata assets,
        uint[] calldata liquidationRatios,
        uint[] calldata minCRs,
        uint[] calldata liquidationPenaltyBpsArr,
        uint[] calldata closeFactorBpsArr,
        uint[] calldata stabilityFeeRates,
        uint[] calldata debtFloors,
        uint[] calldata debtCeilings,
        bool[] calldata pauses
    ) external onlyOwner {
        uint len = assets.length;
        require(len > 0, "CDPEngine: empty batch");
        require(
            liquidationRatios.length == len &&
            minCRs.length == len &&
            liquidationPenaltyBpsArr.length == len &&
            closeFactorBpsArr.length == len &&
            stabilityFeeRates.length == len &&
            debtFloors.length == len &&
            debtCeilings.length == len &&
            pauses.length == len,
            "CDPEngine: array length mismatch"
        );
        for (uint i = 0; i < len; i++) {
            setCollateralAssetParams(
                assets[i],
                liquidationRatios[i],
                minCRs[i],
                liquidationPenaltyBpsArr[i],
                closeFactorBpsArr[i],
                stabilityFeeRates[i],
                debtFloors[i],
                debtCeilings[i],
                pauses[i]
            );
        }
    }

    
    function setPaused(address asset, bool isPaused) external onlyOwner {
        require(isSupportedAsset[asset], "CDPEngine: unsupported asset");
        collateralConfigs[asset].isPaused = isPaused;
        emit Paused(asset, isPaused);
    }

    
    function setPausedGlobal(bool isPaused) external onlyOwner {
        globalPaused = isPaused;
        emit PausedGlobal(isPaused);
    }

    




    function setSupportedAsset(address asset, bool supported) external onlyOwner {
        require(asset != address(0), "CDPEngine: invalid asset");
        if (supported) {
            require(collateralConfigs[asset].unitScale > 0, "CDPEngine: asset not configured");
        }
        isSupportedAsset[asset] = supported;
    }

    
    function _rpow(uint x, uint n, uint base) internal pure returns (uint z) {
        if (x == 0) return n == 0 ? base : 0;
        z = (n % 2 == 0) ? base : x;
        uint half = base / 2;
        for (n /= 2; n > 0; n /= 2) {
            uint xx = x * x;
            x = (xx + half) / base; 
            if (n % 2 == 1) {
                uint zx = z * x;
                z = (zx + half) / base; 
            }
        }
        return z;
    }

    



    function collateralizationRatio(address user, address asset) public view returns (uint crWad) {
        CollateralGlobalState storage s = collateralGlobalStates[asset];
        Vault storage v = vaults[user][asset];
        uint debtUSD = (v.scaledDebt * s.rateAccumulator) / RAY;
        if (debtUSD == 0) return (2**256 - 1);
        (uint price, uint timestamp) = _cdpPriceOracle().getAssetPriceWithTimestamp(asset);
        require(price > 0, "invalid price");

        uint unitScale = collateralConfigs[asset].unitScale;
        require(unitScale > 0, "CDPEngine: asset not configured");
        uint collateralUSD = (v.collateral * price) / unitScale;
        return (collateralUSD * WAD) / debtUSD;
    }















    mapping(address => uint) public record badDebtUSDST; 
    uint256 public juniorPremiumBps;   



    uint256 public juniorIndex;                   
    uint256 public totalJuniorOutstandingUSDST;   
    uint256 private prevReserveBalance;          

    struct JuniorNote {
        address owner;
        uint256 capUSDST;     
        uint256 entryIndex;   
    }

    mapping(address => JuniorNote) public record juniorNotes;




    event BadDebtRealized(address indexed asset, address indexed borrower, uint amountUSDST);
    event BadDebtRepaid(address indexed asset, uint amountUSDST, uint badDebtRemaining);
    event JuniorNoteCreated(address indexed owner, uint256 capUSDST);
    event JuniorNoteClosed(address indexed owner);
    event JuniorNoteClaimed(address indexed owner, uint256 paidUSDST, uint256 remainingUSDST);



    event JuniorIndexSynced(
        uint256 deltaUSDST,         
        uint256 outstandingUSDST,   
        uint256 deltaIndexRay,      
        uint256 progressWad,        
        uint256 newJuniorIndexRay,  
        uint256 timestamp           
    );





    function setJuniorPremium(uint256 newPremiumBps) external onlyOwner {
        require(newPremiumBps <= 10000, "junior: premium > 100%");
        juniorPremiumBps = newPremiumBps;
        emit JuniorParamsSet(newPremiumBps, 0);
    }






    function _syncReserveToIndex() internal {
        if (juniorIndex == 0) juniorIndex = 1e27;

        address reserveAddr = address(registry.cdpReserve());
        uint256 reserveBal = _usdst().balanceOf(reserveAddr);


        if (reserveBal <= prevReserveBalance) return;

        uint256 deltaUSDST = reserveBal - prevReserveBalance;
        if (deltaUSDST == 0) {
            prevReserveBalance = reserveBal; 
            return;
        }

        uint256 outstanding = totalJuniorOutstandingUSDST;


        if (outstanding == 0) {
            prevReserveBalance = reserveBal;
            return;
        }


        uint256 deltaIndex = (deltaUSDST * RAY) / outstanding;  
        uint256 newIndex = juniorIndex + deltaIndex;



        uint256 progressWad = deltaIndex / (RAY / WAD); 


        juniorIndex = newIndex;
        prevReserveBalance = reserveBal;

        emit JuniorIndexSynced(
            deltaUSDST,
            outstanding,
            deltaIndex,
            progressWad,
            newIndex,
            block.timestamp
        );
    }

    
    function openJuniorNote(address asset, uint256 amountUSDST)
        external
        onlyKnownAsset(asset)
        returns (uint256 burnedUSDST, uint256 capUSDST)
    {
        require(amountUSDST > 0, "junior: zero amount");

        uint256 bad = badDebtUSDST[asset];
        require(bad > 0, "junior: no bad debt for asset");


        burnedUSDST = amountUSDST > bad ? bad : amountUSDST;
        _burnUSDST(msg.sender, burnedUSDST);
        badDebtUSDST[asset] = bad - burnedUSDST;
        emit BadDebtRepaid(asset, burnedUSDST, badDebtUSDST[asset]);


        capUSDST = (burnedUSDST * (10000 + juniorPremiumBps)) / 10000;


        _syncReserveToIndex();
        if (juniorIndex == 0) juniorIndex = 1e27;


        JuniorNote storage note = juniorNotes[msg.sender];
        if (note.owner == address(0)) {

            juniorNotes[msg.sender] = JuniorNote(msg.sender, capUSDST, juniorIndex);
            totalJuniorOutstandingUSDST += capUSDST;
            emit JuniorNoteCreated(msg.sender, capUSDST);
        } else {

            uint256 oldCap = note.capUSDST;
            uint256 oldEntry = note.entryIndex;
            uint256 newCap = oldCap + capUSDST;


            uint256 blendedEntry = juniorIndex;
            if (juniorIndex > oldEntry) {
                uint256 indexGrowth = juniorIndex - oldEntry;
                uint256 adjustment = (oldCap * indexGrowth) / newCap;
                blendedEntry = juniorIndex - adjustment;
            }

            note.capUSDST = newCap;
            note.entryIndex = blendedEntry;
            totalJuniorOutstandingUSDST += capUSDST;

            emit JuniorNoteCreated(msg.sender, newCap);
        }
    }


    function _entitlement(JuniorNote storage note, uint256 idx) internal view returns (uint256) {
        if (note.owner == address(0)) return 0;
        if (note.capUSDST == 0) return 0;
        if (idx == 0) idx = 1e27;

        uint256 last = note.entryIndex;
        if (idx <= last) return 0;


        uint256 ent = (note.capUSDST * (idx - last)) / 1e27;  
        if (ent > note.capUSDST) ent = note.capUSDST;  
        return ent;
    }



    function claimable(address owner) public view returns (uint256) {
        JuniorNote storage note = juniorNotes[owner];


        uint256 effectiveIndex = juniorIndex == 0 ? 1e27 : juniorIndex;
        address reserveAddr = address(registry.cdpReserve());
        uint256 reserveBalance = _usdst().balanceOf(reserveAddr);

        if (reserveBalance > prevReserveBalance && totalJuniorOutstandingUSDST > 0) {
            uint256 newInflows = reserveBalance - prevReserveBalance;
            uint256 indexBump = (newInflows * 1e27) / totalJuniorOutstandingUSDST;
            effectiveIndex += indexBump;
        }

        return _entitlement(note, effectiveIndex);
    }

    function claimJunior() external {
        require(!globalPaused, "CDPEngine: global pause");
        _syncReserveToIndex();
        JuniorNote storage note = juniorNotes[msg.sender];
        require(note.owner != address(0), "junior: no note");

        uint256 currentIndex = juniorIndex;
        uint256 currentCap = note.capUSDST;

        uint256 entitlement = _entitlement(note, currentIndex);
        require(entitlement > 0, "junior: nothing to claim");

        address reserveAddr = address(registry.cdpReserve());
        uint256 reserveBalance = _usdst().balanceOf(reserveAddr);
        require(reserveBalance > 0, "junior: reserve empty");

        uint256 payAmount = entitlement <= reserveBalance ? entitlement : reserveBalance;
        uint256 unpaidAmount = entitlement - payAmount;
        uint256 newCap = currentCap - payAmount;


        if (newCap == 0) {
            totalJuniorOutstandingUSDST -= payAmount;
            prevReserveBalance -= payAmount;
            delete juniorNotes[msg.sender].owner;
            delete juniorNotes[msg.sender].capUSDST;
            delete juniorNotes[msg.sender].entryIndex;
            emit JuniorNoteClaimed(msg.sender, payAmount, 0);
            emit JuniorNoteClosed(msg.sender);
        } else {

            uint256 indexAdjustment = (unpaidAmount == 0) ? 0 : (unpaidAmount * 1e27) / newCap;
            uint256 newEntryIndex = currentIndex - indexAdjustment;

            note.capUSDST = newCap;
            note.entryIndex = newEntryIndex;

            totalJuniorOutstandingUSDST -= payAmount;
            prevReserveBalance -= payAmount;

            emit JuniorNoteClaimed(msg.sender, payAmount, newCap);
        }


        CDPReserve(address(registry.cdpReserve())).transferTo(msg.sender, payAmount);
    }









    address[] public record collateralAssets;  

    event CollateralAssetEnumerated(address indexed asset, uint256 index);

    function _isEnumerated(address asset) internal view returns (bool) {
        uint len = collateralAssets.length;
        for (uint i = 0; i < len; i++) {
            if (collateralAssets[i] == asset) return true;
        }
        return false;
    }

    function _enumerateAsset(address asset) internal {
        if (!_isEnumerated(asset)) {
            collateralAssets.push(asset);
            emit CollateralAssetEnumerated(asset, collateralAssets.length - 1);
        }
    }




    function registerCollateralAssets(address[] calldata assets) external onlyOwner {
        for (uint i = 0; i < assets.length; i++) {
            require(collateralConfigs[assets[i]].unitScale > 0, "CDPEngine: not configured");
            _enumerateAsset(assets[i]);
        }
    }




    function totalDebt(address asset) public view returns (uint256) {
        CollateralGlobalState storage s = collateralGlobalStates[asset];
        uint rate = s.rateAccumulator;
        if (rate == 0) rate = RAY; 
        return (s.totalScaledDebt * rate) / RAY;
    }



    function totalDebtAll() external view returns (uint256 total) {
        uint len = collateralAssets.length;
        for (uint i = 0; i < len; i++) {
            total += totalDebt(collateralAssets[i]);
        }
        return total;
    }


    function collateralAssetCount() external view returns (uint256) {
        return collateralAssets.length;
    }


    function collateralAssetAt(uint256 i) external view returns (address) {
        require(i < collateralAssets.length, "CDPEngine: index out of range");
        return collateralAssets[i];
    }



    function collateralParams(address asset) external view returns (
        uint256 liquidationRatio,
        uint256 minCR,
        uint256 stabilityFeeRate,
        uint256 debtFloor,
        uint256 debtCeiling,
        bool paused
    ) {
        CollateralConfig storage c = collateralConfigs[asset];
        return (
            c.liquidationRatio,
            c.minCR,
            c.stabilityFeeRate,
            c.debtFloor,
            c.debtCeiling,
            c.isPaused || globalPaused
        );
    }

}
