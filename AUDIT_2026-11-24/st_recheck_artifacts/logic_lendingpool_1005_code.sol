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









contract record LiquidityPool is Ownable  {
    event Deposited(address indexed user, uint amount, uint mTokenMinted);
    event DepositedOnBehalfOf(address indexed depositor, address indexed recipient, uint amount, uint mTokenMinted);
    event Withdrawn(address indexed user, uint amount, uint mTokenBurned);
    event Borrowed(address indexed user, uint amount);
    event Repaid(address indexed user, uint amount);

    LendingRegistry public registry;
    Token public mToken;


    modifier onlyLendingPool() {
        require(msg.sender == address(registry.lendingPool()), "Caller is not LendingPool");
        _;
    }

    constructor(address _owner) Ownable(_owner) { }

    function initialize(address _registry) external onlyOwner {
        require(_registry != address(0), "Invalid registry");
        registry = LendingRegistry(_registry);
    }

    
    function _getAsset() internal view returns (address) {
        return LendingPool(registry.lendingPool()).borrowableAsset();
    }

    
    function getUnderlyingBalance() external view returns (uint) {
        address asset = _getAsset();
        return IERC20(asset).balanceOf(address(this));
    }

    
    function deposit(uint amount, uint mintAmount, address user) external onlyLendingPool {
        require(amount > 0 && mintAmount > 0 && user != address(0), "Invalid deposit");
        require(address(mToken) != address(0), "mToken not set");

        address asset = _getAsset();


        require(IERC20(asset).transferFrom(user, address(this), amount), "Transfer failed");


        AdminRegistry(mToken.owner()).castVoteOnIssue(address(mToken), "mint", user, mintAmount);

        emit Deposited(user, amount, mintAmount);
    }

    function depositOnBehalfOf(address recipient, uint amount, uint mintAmount, address depositor) external onlyLendingPool {
        require(recipient != address(0) && amount > 0 && mintAmount > 0 && depositor != address(0), "Invalid deposit");
        require(address(mToken) != address(0), "mToken not set");

        address asset = _getAsset();


        require(IERC20(asset).transferFrom(depositor, address(this), amount), "Transfer failed");


        AdminRegistry(mToken.owner()).castVoteOnIssue(address(mToken), "mint", recipient, mintAmount);

        emit DepositedOnBehalfOf(depositor, recipient, amount, mintAmount);
        emit Deposited(recipient, amount, mintAmount); 
    }

    
    function withdraw(uint mTokenAmount, address user, uint underlyingAmount) external onlyLendingPool {
        require(mTokenAmount > 0 && user != address(0), "Invalid withdrawal");
        require(underlyingAmount > 0, "Invalid underlying amount");
        require(address(mToken) != address(0), "mToken not set");

        address asset = _getAsset();
        uint currentBalance = IERC20(asset).balanceOf(address(this));

        uint reserves = LendingPool(registry.lendingPool()).reservesAccrued();
        uint cashForLPs = currentBalance > reserves ? currentBalance - reserves : 0;
        require(underlyingAmount <= cashForLPs, "Insufficient liquidity (excl reserves)");


        AdminRegistry(mToken.owner()).castVoteOnIssue(address(mToken), "burn", user, mTokenAmount);


        require(IERC20(asset).transfer(user, underlyingAmount), "Withdraw failed");

        emit Withdrawn(user, underlyingAmount, mTokenAmount);
    }

    
    function borrow(uint amount, address borrower) external onlyLendingPool {
        require(amount > 0 && borrower != address(0), "Invalid borrow");

        address asset = _getAsset();
        uint currentBalance = IERC20(asset).balanceOf(address(this));
        require(currentBalance >= amount, "Insufficient liquidity");


        require(IERC20(asset).transfer(borrower, amount), "Borrow transfer failed");

        emit Borrowed(borrower, amount);
    }

    
    function repay(uint amount, address borrower) external onlyLendingPool {
        require(amount > 0 && borrower != address(0), "Invalid repayment");

        address asset = _getAsset();


        require(IERC20(asset).transferFrom(borrower, address(this), amount), "Repay failed");

        emit Repaid(borrower, amount);
    }

    
    function transferReserve(uint reserveAmount, address feeCollector) external onlyLendingPool {
        require(reserveAmount > 0 && feeCollector != address(0), "Invalid reserve transfer");

        address asset = _getAsset();
        uint currentBalance = IERC20(asset).balanceOf(address(this));
        require(currentBalance >= reserveAmount, "Insufficient liquidity to transfer to reserve");


        require(IERC20(asset).transfer(feeCollector, reserveAmount), "Reserve transfer failed");
    }

    
    function setMToken(address _mToken) external onlyLendingPool {
        require(_mToken != address(0), "Invalid mToken");
        mToken = Token(_mToken);
    }

    
    function setRegistry(address _registry) external onlyOwner {
        require(_registry != address(0), "Invalid registry address");
        registry = LendingRegistry(_registry);
    }
}







contract record CollateralVault is Ownable {
    event CollateralAdded(address indexed user, address indexed asset, uint amount);
    event CollateralRemoved(address indexed user, address indexed asset, uint amount);

    LendingRegistry public registry;


    mapping(address => mapping(address => uint)) public record userCollaterals;

    constructor(address initialOwner) Ownable(initialOwner) { }

    function initialize(address _registry) external onlyOwner {
        require(_registry != address(0), "Invalid registry address");
        registry = LendingRegistry(_registry);
    }

    modifier onlyLendingPool() {
        require(msg.sender == address(registry.lendingPool()), "Caller is not LendingPool");
        _;
    }

    
    function addCollateral(address borrower, address asset, uint amount) public onlyLendingPool {
        require(amount > 0, "Invalid amount");
        require(IERC20(asset).transferFrom(borrower, address(this), amount), "Transfer failed");
        userCollaterals[borrower][asset] += amount;
        emit CollateralAdded(borrower, asset, amount);
    }

    
    function removeCollateral(address borrower, address asset, uint amount) public onlyLendingPool {
        require(userCollaterals[borrower][asset] >= amount, "Insufficient collateral");
        userCollaterals[borrower][asset] -= amount;
        require(IERC20(asset).transfer(borrower, amount), "Transfer failed");
        emit CollateralRemoved(borrower, asset, amount);
    }

    
    function seizeCollateral(address borrower, address to, address asset, uint amount) public onlyLendingPool {
        require(amount > 0, "Invalid amount");
        require(userCollaterals[borrower][asset] >= amount, "Insufficient collateral to seize");

        userCollaterals[borrower][asset] -= amount;
        require(IERC20(asset).transfer(to, amount), "Collateral transfer failed");

        emit CollateralRemoved(borrower, asset, amount);
    }

    
    function getCollateral(address user, address asset) public view returns (uint) {
        return userCollaterals[user][asset];
    }


    function setRegistry(address _registry) external onlyOwner {
        require(_registry != address(0), "Invalid registry address");
        registry = LendingRegistry(_registry);
    }
}



 contract record RateStrategy {
    constructor()  {
    }

    function calculateInterest(uint principal, uint rate, uint lastUpdated) pure  returns (uint) {
        if (block.timestamp <= lastUpdated) return 0;
        uint durationSeconds = block.timestamp - lastUpdated;
        uint hoursElapsed = durationSeconds / 3600; 
        if (hoursElapsed == 0) return 0;

        return (principal * rate * hoursElapsed) / (8760 * 10000);
    }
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











contract record LendingRegistry is Ownable {

    LendingPool public lendingPool;
    LiquidityPool public liquidityPool;
    CollateralVault public collateralVault;
    RateStrategy public rateStrategy;
    PriceOracle public priceOracle;

    event ComponentsUpdated(
        address indexed lendingPool,
        address indexed liquidityPool,
        address indexed collateralVault,
        address rateStrategy,
        address priceOracle
    );

    constructor(address initialOwner) Ownable(initialOwner) {}

    
    function setAllComponents(
        address _lendingPool,
        address _liquidityPool,
        address _collateralVault,
        address _rateStrategy,
        address _priceOracle
    ) external onlyOwner {

        require(_lendingPool != address(0), "Invalid lendingPool address");
        require(_liquidityPool != address(0), "Invalid liquidityPool address");
        require(_collateralVault != address(0), "Invalid collateralVault address");
        require(_rateStrategy != address(0), "Invalid rateStrategy address");
        require(_priceOracle != address(0), "Invalid priceOracle address");

        lendingPool = LendingPool(_lendingPool);
        liquidityPool = LiquidityPool(_liquidityPool);
        collateralVault = CollateralVault(_collateralVault);
        rateStrategy = RateStrategy(_rateStrategy);
        priceOracle = PriceOracle(_priceOracle);

        emit ComponentsUpdated(_lendingPool, _liquidityPool, _collateralVault, _rateStrategy, _priceOracle);
    }

    
    function setLendingPool(address _lendingPool) external onlyOwner {
        require(_lendingPool != address(0), "Invalid address");
        lendingPool = LendingPool(_lendingPool);
        emit ComponentsUpdated(address(lendingPool), address(liquidityPool), address(collateralVault), address(rateStrategy), address(priceOracle));
    }

    function setLiquidityPool(address _liquidityPool) external onlyOwner {
        require(_liquidityPool != address(0), "Invalid address");
        liquidityPool = LiquidityPool(_liquidityPool);
        emit ComponentsUpdated(address(lendingPool), address(liquidityPool), address(collateralVault), address(rateStrategy), address(priceOracle));
    }

    function setCollateralVault(address _collateralVault) external onlyOwner {
        require(_collateralVault != address(0), "Invalid address");
        collateralVault = CollateralVault(_collateralVault);
        emit ComponentsUpdated(address(lendingPool), address(liquidityPool), address(collateralVault), address(rateStrategy), address(priceOracle));
    }

    function setRateStrategy(address _rateStrategy) external onlyOwner {
        require(_rateStrategy != address(0), "Invalid address");
        rateStrategy = RateStrategy(_rateStrategy);
        emit ComponentsUpdated(address(lendingPool), address(liquidityPool), address(collateralVault), address(rateStrategy), address(priceOracle));
    }

    function setPriceOracle(address _priceOracle) external onlyOwner {
        require(_priceOracle != address(0), "Invalid address");
        priceOracle = PriceOracle(_priceOracle);
        emit ComponentsUpdated(address(lendingPool), address(liquidityPool), address(collateralVault), address(rateStrategy), address(priceOracle));
    }

    
    function getAllComponents() external view returns (
        address,
        address,
        address,
        address,
        address
    ) {
        return (
            address(lendingPool),
            address(liquidityPool),
            address(collateralVault),
            address(rateStrategy),
            address(priceOracle)
        );
    }


    function getLendingPool() external view returns (address) {
        return address(lendingPool);
    }

    function getLiquidityPool() external view returns (address) {
        return address(liquidityPool);
    }

    function getCollateralVault() external view returns (address) {
        return address(collateralVault);
    }

    function getRateStrategy() external view returns (address) {
        return address(rateStrategy);
    }

    function getPriceOracle() external view returns (address) {
        return address(priceOracle);
    }
}
















contract record SafetyModule is Ownable {

    event Staked(address indexed user, uint assetsIn, uint sharesOut);
    event UnstakeCooldown(address indexed user, uint start, uint end);
    event Redeemed(address indexed user, uint sharesIn, uint assetsOut);
    event RewardNotified(address indexed sender, uint amount);
    event ShortfallCovered(uint amount);
    event ParamsUpdated(uint cooldown, uint window, uint maxSlashBps);
    event TokensUpdated(address _asset, address _sToken);
    event TokenFactoryUpdated(address _tokenFactory);
    event EndpointsSynced(address _lendingPool, address _liquidityPool, address newAsset);
    event RegistryUpdated(address _lendingRegistry);


    LendingRegistry public lendingRegistry;
    LendingPool public  lendingPool;
    LiquidityPool public liquidityPool;
    TokenFactory public tokenFactory;
    address public  asset;   
    address public  sToken;  


    uint public COOLDOWN_SECONDS = 259200;
    uint public UNSTAKE_WINDOW  = 172800;
    mapping(address => uint) public record cooldownStart; 


    uint public MAX_SLASH_BPS = 3000; 


    uint256 private _managedAssets;

    constructor(address initialOwner) Ownable(initialOwner) { }

    function initialize(address _lendingRegistry, address _tokenFactory) external onlyOwner {

        COOLDOWN_SECONDS = 259200;
        UNSTAKE_WINDOW = 172800;
        MAX_SLASH_BPS = 3000;

        require(_lendingRegistry != address(0)  && _tokenFactory != address(0), "SM:zero addr");
        lendingRegistry = LendingRegistry(_lendingRegistry);
        tokenFactory = TokenFactory(_tokenFactory);
    }

    modifier onlyActiveToken(address token) {
        require(token != address(0) && tokenFactory.isTokenActive(token), "Invalid or inactive token");
        _;
    }




    function setRegistry(address r) external onlyOwner {
        require(r != address(0), "SM:reg=0");
        lendingRegistry = LendingRegistry(r);
        emit RegistryUpdated(r);
    }

    function setTokenFactory(address _tokenFactory) external onlyOwner {
        require(_tokenFactory != address(0), "SM:reg=0");
        tokenFactory = TokenFactory(_tokenFactory);
        emit TokenFactoryUpdated(_tokenFactory);
    }



    function syncFromRegistry() external onlyOwner {
        _syncFromRegistry();
    }



    function _syncFromRegistry() internal {
        address _lendingPool = lendingRegistry.getLendingPool();
        address _liquidityPool = lendingRegistry.getLiquidityPool();
        require(_lendingPool != address(0) && _liquidityPool != address(0), "SM:bad registry addrs");


        address newAsset = LendingPool(_lendingPool).borrowableAsset();
        require(newAsset != address(0), "SM:asset=0");


        if (address(asset) != address(0)) {
            require(newAsset == address(asset), "SM:asset mismatch");
        } else {
            asset = newAsset;
        }

        lendingPool   = LendingPool(_lendingPool);
        liquidityPool = LiquidityPool(_liquidityPool);

        emit EndpointsSynced(_lendingPool, _liquidityPool, newAsset);
    }





    function totalAssets() public view returns (uint)
    {
        require(asset != address(0), "SM:asset not set");
        return _managedAssets;
    }


    function totalShares() public view returns (uint)
    {
        require(sToken != address(0), "SM:sToken not set");
        return IERC20(sToken).totalSupply();
    }







    function exchangeRate() public view returns (uint) {
        uint s = totalShares();
        if (s == 0) return 1e18;
        return (totalAssets() * 1e18) / s;
    }









    function previewStake(uint assetsIn) external view returns (uint) {
        require(assetsIn > 0, "SM:zero");
        uint s = totalShares();
        uint a = totalAssets();
        if (s == 0) return assetsIn;           
        require(a > 0, "SM:price=0");          
        return (assetsIn * s) / a;             
    }








    function previewRedeem(uint sharesIn) external view returns (uint) {
        require(sharesIn > 0, "SM:zero");
        uint s = totalShares();
        require(s > 0, "SM:no shares");
        return (sharesIn * totalAssets()) / s;
    }





    function stake(uint assetsIn, uint minSharesOut) external returns (uint sharesOut) {
        require(false, "Staking is closed");
    }



    function startCooldown() external {
        uint start = block.timestamp;
        cooldownStart[msg.sender] = start;
        emit UnstakeCooldown(msg.sender, start, start + COOLDOWN_SECONDS);
    }



    function redeem(uint sharesIn, uint minAssetsOut) external returns (uint assetsOut) {
        require(sharesIn > 0, "SM:zero");
        require(IERC20(sToken).balanceOf(msg.sender) >= sharesIn, "SM:not holder");

        uint start = cooldownStart[msg.sender];
        require(start > 0, "SM:no cooldown");
        require(block.timestamp >= start + COOLDOWN_SECONDS, "SM:cooling");
        require(block.timestamp <= start + COOLDOWN_SECONDS + UNSTAKE_WINDOW, "SM:window over");

        uint a = totalAssets();
        uint s = totalShares();
        assetsOut = (sharesIn * a) / s;
        require(assetsOut > 0, "SM:dust");
        require(assetsOut >= minAssetsOut, "SM:slippage");


        AdminRegistry(Ownable(sToken).owner()).castVoteOnIssue(sToken, "burn", msg.sender, sharesIn);

        uint256 bal = IERC20(asset).balanceOf(address(this));
        require(IERC20(asset).transfer(msg.sender, assetsOut), "SM: redeem transfer failed");
        uint256 delta = bal - IERC20(asset).balanceOf(address(this));
        require(delta > 0, "SM:no delta");
        _managedAssets -= delta;

        if (IERC20(sToken).balanceOf(msg.sender) == 0) cooldownStart[msg.sender] = 0;

        emit Redeemed(msg.sender, sharesIn, delta);
    }













    function redeemAllFor(address[] holders) external returns (uint redeemed) {
        require(msg.sender == address(lendingPool) || msg.sender == owner(), "SM: not LendingPool or owner");
        require(asset != address(0) && sToken != address(0), "SM:tokens not set");

        for (uint i = 0; i < holders.length; i++) {
            address holder = holders[i];
            uint sharesIn = IERC20(sToken).balanceOf(holder);
            if (sharesIn == 0) continue;

            uint assetsOut = (sharesIn * totalAssets()) / totalShares();
            if (assetsOut > IERC20(asset).balanceOf(address(this))) continue;


            AdminRegistry(Ownable(sToken).owner()).castVoteOnIssue(sToken, "burn", holder, sharesIn);
            if (assetsOut > 0) {
                require(IERC20(asset).transfer(holder, assetsOut), "SM: redeem transfer failed");
                _managedAssets -= assetsOut;
            }
            cooldownStart[holder] = 0;

            emit Redeemed(holder, sharesIn, assetsOut);
            redeemed++;
        }


        require(_managedAssets <= IERC20(asset).balanceOf(address(this)), "SM: assets not backed");
        require(totalShares() > 0 || _managedAssets == 0, "SM: assets left without shares");
        return redeemed;
    }





    function notifyReward(uint amount) external onlyOwner {
        require(amount > 0, "SM:zero");

        uint256 bal = IERC20(asset).balanceOf(address(this));
        require(IERC20(asset).transferFrom(msg.sender, address(this), amount), "SM: notifyReward transfer failed");
        uint256 delta = IERC20(asset).balanceOf(address(this)) - bal;
        require(delta > 0, "SM:no delta");
        _managedAssets += delta;

        emit RewardNotified(msg.sender, delta);
    }





    function recordTransfer(uint256 expectedAmount, uint256 balanceBefore) external {
        require(msg.sender == address(lendingPool), "SM: only LendingPool");
        require(expectedAmount > 0, "SM: zero amount");

        uint256 balanceAfter = IERC20(asset).balanceOf(address(this));
        uint256 actualReceived = balanceAfter - balanceBefore;


        require(actualReceived == expectedAmount, "SM: unexpected balance change");

        _managedAssets += actualReceived;

        emit RewardNotified(msg.sender, actualReceived);
    }





    function coverShortfall(uint256 amount) external onlyOwner returns (uint256 covered) {
        require(amount > 0, "SM:zero");


        uint256 ta        = totalAssets();                         
        uint256 bd        = lendingPool.badDebt();                 
        require(bd > 0, "SM:no bad debt");

        uint256 maxSlash  = (ta * MAX_SLASH_BPS) / 10000;


        uint256 covered = amount;
        if (covered > ta)        covered = ta;        
        if (covered > maxSlash)  covered = maxSlash;  
        if (covered > bd)        covered = bd;        

        require(covered > 0, "SM:nothing to cover");


        uint256 bal = IERC20(asset).balanceOf(address(this));
        require(IERC20(asset).transfer(address(liquidityPool), covered), "SM: coverShortfall transfer failed");
        uint256 delta = bal - IERC20(asset).balanceOf(address(this));
        require(delta > 0, "SM:no delta");
        _managedAssets -= delta;

        lendingPool.coverShortfall(delta);

        emit ShortfallCovered(delta);
    }





    function setParams(uint cooldown, uint window, uint maxSlashBps) external onlyOwner {
        require(cooldown > 0 && window > 0, "SM:bad params");
        require(maxSlashBps <= 10000, "SM:bad slash");
        COOLDOWN_SECONDS = cooldown;
        UNSTAKE_WINDOW = window;
        MAX_SLASH_BPS = maxSlashBps;
        emit ParamsUpdated(cooldown, window, maxSlashBps);
    }



    function setTokens(address _sToken, address _asset) external onlyOwner {
        require(_sToken != address(0), "Invalid sToken address");
        require(_asset != address(0), "Invalid underlyingAsset address");

        require(LendingPool(address(lendingPool)).borrowableAsset() == _asset, "SM:asset mismatch");

        require(_sToken != _asset, "SM:equal tokens");

        sToken = _sToken;
        asset = _asset;
        emit TokensUpdated(_asset, _sToken);
    }




    function recoverStrayAssets(address to) external onlyOwner {
        require(to != address(0), "SM:bad recipient");
        uint256 stray = IERC20(asset).balanceOf(address(this)) - totalAssets();
        require(stray > 0, "SM:no stray");
        require(IERC20(asset).transfer(to, stray), "SM:transfer failed");
    }


    function rescueToken(address token, address to, uint amount) external onlyOwner {
        require(token != address(asset), "SM:no USDST rescue");
        require(IERC20(token).transfer(to, amount), "SM: rescue transfer failed");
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














contract record LendingPool is Ownable, Pausable {





    event Deposited(address indexed user, address indexed asset, uint amount);
    event DepositedOnBehalfOf(address indexed depositor, address indexed recipient, address indexed borrowableAsset, uint amount);
    event Withdrawn(address indexed user, address indexed asset, uint amount);
    event Borrowed(address indexed user, address indexed asset, uint amount);
    event Repaid(address indexed user, address indexed asset, uint amount);
    event Liquidated(address indexed borrower, address indexed asset, uint repaidAmount, address indexed collateralAsset, uint collateralSeized);
    event SuppliedCollateral(address indexed user, address indexed asset, uint amount);
    event WithdrawnCollateral(address indexed user, address indexed asset, uint amount);
    event ExchangeRateUpdated(address indexed asset, uint newRate);
    event AssetConfigured(address indexed asset, uint ltv, uint liquidationThreshold, uint liquidationBonus, uint interestRate, uint reserveFactor, uint perSecondFactorRAY);
    event DebtCeilingsUpdated(uint assetUnits, uint usdValue);
    event IndexAccrued(uint oldIndex, uint newIndex, uint dt, uint rateBps, uint interestDelta, uint reservesAccruedAfter);
    event ReservesSweptTreasury(uint amount, address to);
    event ReservesSweptSafety(uint amount, address to);
    event BadDebtRecognized(uint amount);     
    event BadDebtCovered(uint cover, uint remainingBadDebt);
    event BadDebtWrittenOffFromReserves(uint writeOff, uint badDebt, uint reservesAccrued);
    event DepositorHaircutApplied(uint writeOff, uint badDebt, string calldata reason);
    event LoanSettled(address indexed borrower, uint debt, address indexed payer);
    event SunsetExecuted(uint loansSettled, uint collateralReturned, uint suppliersRedeemed, uint stakersRedeemed, uint refunded);





    struct LoanInfo {
        uint scaledDebt;     
        uint lastUpdated;    
    }

    struct AssetConfig {
        uint ltv;                    
        uint liquidationThreshold;   
        uint liquidationBonus;       
        uint interestRate;          
        uint reserveFactor;         
        uint perSecondFactorRAY;    
    }






    uint public RAY = 1e27;
    uint public SECONDS_PER_YEAR = 31536000;

    uint public borrowIndex;    
    uint public lastAccrual;    
    uint public totalScaledDebt; 
    uint public reservesAccrued; 


    uint public badDebt;                      


    uint public debtCeilingAsset; 
    uint public debtCeilingUSD;   

    uint  public safetyShareBps;      


    mapping(address => LoanInfo) public record userLoan; 


    mapping(address => AssetConfig) public record assetConfigs;


    address[] public record configuredAssets;


    address public borrowableAsset; 
    address public mToken; 


    LendingRegistry public registry;
    TokenFactory public tokenFactory;
    address public poolConfigurator;
    FeeCollector public feeCollector;
    SafetyModule public safetyModule;





    constructor(address initialOwner) Ownable(initialOwner) { }

    function initialize(address _registry, address _poolConfigurator, address _tokenFactory, address _feeCollector, address _safetyModule) external onlyOwner {

        RAY = 1e27;
        SECONDS_PER_YEAR = 31536000;

        require(_registry != address(0), "Invalid registry address");
        registry = LendingRegistry(_registry);
        require(_poolConfigurator != address(0), "Invalid pool configurator address");
        poolConfigurator = _poolConfigurator;
        tokenFactory = TokenFactory(_tokenFactory);
        feeCollector = FeeCollector(_feeCollector);
        safetyModule = SafetyModule(_safetyModule);
        borrowIndex = RAY;
        lastAccrual = uint(block.timestamp);
    }

    modifier onlyPoolConfigurator() {
        require(msg.sender == address(poolConfigurator), "Caller is not PoolConfigurator");
        _;
    }

    modifier onlyTokenFactory(address token) {
        require(token != address(0) && tokenFactory.isTokenActive(token), "Invalid or inactive token");
        _;
    }

    
    function _requireNotPaused() internal view override {
        require(!paused(), "This functionality has been paused and is currently not available");
    }





    function _liquidityPool() internal view returns (LiquidityPool) {
        return registry.liquidityPool();
    }

    function _collateralVault() internal view returns (CollateralVault) {
        return registry.collateralVault();
    }

    function _priceOracle() internal view returns (PriceOracle) {
        return registry.priceOracle();
    }






    function rpow(uint x, uint n, uint b) internal pure returns (uint z) {
        z = b;
        if (n == 0) return z;
        uint y = x;
        while (n > 0) {
            if (n % 2 == 1) {

                z = (z * y) / b;
            }
            n /= 2;
            if (n > 0) {

                y = (y * y) / b;
            }
        }
        return z;
    }





    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }





    
    function depositLiquidity(uint amount) external {
        require(false, "Lending is closed");
    }

    
    function depositLiquidityOnBehalfOf(address user, uint amount) external {
        require(false, "Lending is closed");
    }

    
    function withdrawLiquidity(uint amount) external whenNotPaused onlyTokenFactory(borrowableAsset) {
        require(amount > 0, "Invalid amount");
        require(mToken != address(0), "mToken not set");

        _accrue(); 


        uint exchangeRate = getExchangeRate();

        uint mTokensToBurn = (amount * 1e18 + exchangeRate - 1) / exchangeRate;

        require(IERC20(mToken).balanceOf(msg.sender) >= mTokensToBurn, "Insufficient mToken balance");


        LiquidityPool(_liquidityPool()).withdraw(mTokensToBurn, msg.sender, amount);

        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
        emit Withdrawn(msg.sender, borrowableAsset, amount);
    }





    
    function supplyCollateral(address asset, uint amount) external {
        require(false, "Lending is closed");
    }

    
    function withdrawCollateral(address asset, uint amount) external whenNotPaused onlyTokenFactory(asset) {
        require(amount > 0, "Invalid amount");

        uint totalCollateral = CollateralVault(_collateralVault()).userCollaterals(msg.sender, asset);
        require(totalCollateral >= amount, "Insufficient collateral");

        _accrue(); 


        uint currentBorrow = getUserDebt(msg.sender); 
        uint newMaxBorrow = calculateMaxBorrowingPower(msg.sender, asset, amount); 
        require(currentBorrow <= newMaxBorrow, "Withdrawal would exceed existing loan");

        CollateralVault(_collateralVault()).removeCollateral(msg.sender, asset, amount);

        emit WithdrawnCollateral(msg.sender, asset, amount);
    }





    
    function borrow(uint amount) external {
        require(false, "Lending is closed");
    }





    
    function repay(uint amount) external onlyTokenFactory(borrowableAsset) {
        LoanInfo storage loan = userLoan[msg.sender];
        require(loan.scaledDebt > 0, "No active loan");
        require(amount > 0, "Invalid repayment");


        _accrue();


        uint owed = (loan.scaledDebt * borrowIndex) / RAY;
        require(owed > 0, "Nothing to repay");


        uint repayAmount = amount > owed ? owed : amount;


        uint scaledDelta = (repayAmount * RAY) / borrowIndex;


        if (repayAmount < owed) {
            require(scaledDelta > 0, "Insufficient repayment amount");
        }


        LiquidityPool(_liquidityPool()).repay(repayAmount, msg.sender);


        if (scaledDelta > loan.scaledDebt) scaledDelta = loan.scaledDebt; 

        loan.scaledDebt -= scaledDelta;
        totalScaledDebt -= scaledDelta;


        uint owedAfter = (loan.scaledDebt * borrowIndex) / RAY;
        if (owedAfter <= 1) {
            if (loan.scaledDebt > 0) {
                totalScaledDebt -= loan.scaledDebt;
                loan.scaledDebt = 0;
            }
            delete userLoan[msg.sender].scaledDebt;
            delete userLoan[msg.sender].lastUpdated;
        } else {
            loan.lastUpdated = block.timestamp;
        }

        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
        emit Repaid(msg.sender, borrowableAsset, repayAmount);
    }

    
    function borrowMax() external returns (uint amountBorrowed) {
        require(false, "Lending is closed");
    }

    
    function repayAll() external onlyTokenFactory(borrowableAsset) returns (uint amountRepaid) {
        LoanInfo storage loan = userLoan[msg.sender];
        require(loan.scaledDebt > 0, "No active loan");

        _accrue();

        uint owed = (loan.scaledDebt * borrowIndex) / RAY;
        require(owed > 0, "Nothing to repay");


        LiquidityPool(_liquidityPool()).repay(owed, msg.sender);
        amountRepaid = owed;


        uint scaledDelta = (amountRepaid * RAY) / borrowIndex;
        if (scaledDelta > loan.scaledDebt) {
            scaledDelta = loan.scaledDebt;
        } else if (scaledDelta < loan.scaledDebt) {

            uint remaining = loan.scaledDebt - scaledDelta;
            scaledDelta += remaining;
        }
        loan.scaledDebt -= scaledDelta; 
        totalScaledDebt -= scaledDelta;

        if (loan.scaledDebt == 0) {
            delete userLoan[msg.sender].scaledDebt;
            delete userLoan[msg.sender].lastUpdated;
        } else {
            loan.lastUpdated = block.timestamp;
        }

        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
        emit Repaid(msg.sender, borrowableAsset, amountRepaid);
        return amountRepaid;
    }

    
    function withdrawLiquidityAll() external whenNotPaused onlyTokenFactory(borrowableAsset) {
        _accrue();
        require(mToken != address(0), "mToken not set");
        uint userShares = IERC20(mToken).balanceOf(msg.sender);
        require(userShares > 0, "No mTokens to withdraw");


        uint exchangeRate = getExchangeRate();
        uint underlyingAmount = (userShares * exchangeRate) / 1e18;


        address asset = borrowableAsset;
        uint poolCash = IERC20(asset).balanceOf(address(_liquidityPool()));
        require(poolCash >= underlyingAmount, "Insufficient liquidity");

        LiquidityPool(_liquidityPool()).withdraw(userShares, msg.sender, underlyingAmount);
        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
    }

    
    function withdrawCollateralMax(address asset) external whenNotPaused onlyTokenFactory(asset) returns (uint amountWithdrawn) {

         uint totalCollateral = CollateralVault(_collateralVault()).userCollaterals(msg.sender, asset);
         require(totalCollateral > 0, "No collateral");

         _accrue();


         uint maxBorrowAmount = calculateMaxBorrowingPower(msg.sender, address(0), 0);
         uint currentOwed = getUserDebt(msg.sender);


         if (currentOwed == 0) {
             CollateralVault(_collateralVault()).removeCollateral(msg.sender, asset, totalCollateral);
             emit WithdrawnCollateral(msg.sender, asset, totalCollateral);
             return totalCollateral;
         }
         require(maxBorrowAmount > currentOwed, "No room");


         (uint priceAsset, uint timestampAsset) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(asset); 
         (uint priceBorrow, uint timestampBorrow) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(borrowableAsset); 
         uint ltv = assetConfigs[asset].ltv; 
         require(priceAsset > 0 && priceBorrow > 0 && ltv > 0, "Config");


         uint roomBorrow = maxBorrowAmount - currentOwed;




         uint numerator = roomBorrow * priceBorrow * 10000;
         uint denom = priceAsset * ltv;
         if (denom == 0) {
             return 0;
         }
         uint maxByHealth = numerator / denom;


         amountWithdrawn = maxByHealth < totalCollateral ? maxByHealth : totalCollateral;

         if (amountWithdrawn > 1) {
             amountWithdrawn = amountWithdrawn - 1;
         }
         require(amountWithdrawn > 0, "No withdrawable amount");


         uint newMaxBorrow = calculateMaxBorrowingPower(msg.sender, asset, amountWithdrawn);
         require(currentOwed <= newMaxBorrow, "Withdrawal would exceed existing loan");

         CollateralVault(_collateralVault()).removeCollateral(msg.sender, asset, amountWithdrawn);
         emit WithdrawnCollateral(msg.sender, asset, amountWithdrawn);
         return amountWithdrawn;
     }





    
    function liquidationCall(
        address collateralAsset,
        address borrower,
        uint debtToCover,
        uint minCollateralOut
    ) public whenNotPaused onlyTokenFactory(borrowableAsset) {
        require(collateralAsset != address(0), "Invalid collateral asset");
        require(borrower != address(0) && borrower != msg.sender, "Invalid borrower");
        require(debtToCover > 0, "Invalid debt amount");


        AssetConfig memory cConfig = assetConfigs[collateralAsset];
        require(cConfig.liquidationBonus >= 10000, "Asset not eligible for liquidation");


        _accrue();

        uint totalOwed = getUserDebt(borrower);
        require(totalOwed > 0, "Borrower has no debt");

        uint health = getHealthFactor(borrower); 
        require(health < 1e18, "Position healthy");


        uint maxRepay = (health < 95e16) ? totalOwed : (totalOwed / 2);
        require(debtToCover <= maxRepay, "Repay amount exceeds allowed limit");


        (uint priceDebt, uint timestampDebt) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(borrowableAsset); 
        (uint priceColl, uint timestampColl) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(collateralAsset);
        require(priceDebt > 0 && priceColl > 0, "Invalid oracle price");

        uint collateralToSeize = (debtToCover * priceDebt * cConfig.liquidationBonus) / (priceColl * 10000);



        uint borrowerCollateral = CollateralVault(_collateralVault()).userCollaterals(borrower, collateralAsset);
        if (collateralToSeize > borrowerCollateral) {
            collateralToSeize = borrowerCollateral; 
        }


        require(collateralToSeize > 0, "There is no collateral to seize");
        require(collateralToSeize >= minCollateralOut, "Remaining collateral is less than minimum requested by user");


        LoanInfo storage loan = userLoan[borrower];
        uint scaledDelta = (debtToCover * RAY) / borrowIndex;
        require(scaledDelta > 0, "Insufficient repayment amount");


        LiquidityPool(_liquidityPool()).repay(debtToCover, msg.sender);


        if (scaledDelta > loan.scaledDebt) scaledDelta = loan.scaledDebt; 
        loan.scaledDebt -= scaledDelta;
        totalScaledDebt -= scaledDelta;


        uint owedAfterL = (loan.scaledDebt * borrowIndex) / RAY;
        if (owedAfterL <= 1) {
            if (loan.scaledDebt > 0) {
                totalScaledDebt -= loan.scaledDebt;
                loan.scaledDebt = 0;
            }
            delete userLoan[borrower].scaledDebt;
            delete userLoan[borrower].lastUpdated;
        } else {
            loan.lastUpdated = block.timestamp;
        }


        CollateralVault(_collateralVault()).seizeCollateral(borrower, msg.sender, collateralAsset, collateralToSeize);


        if (_getTotalCollateralValueForHealth(borrower) == 0) {
            LoanInfo storage ln = userLoan[borrower];
            uint scaled = ln.scaledDebt;
            if (scaled > 0) {
                uint baseBad = (scaled * borrowIndex) / RAY; 


                totalScaledDebt -= scaled;


                ln.scaledDebt = 0;
                delete userLoan[borrower].scaledDebt;
                delete userLoan[borrower].lastUpdated;


                badDebt += baseBad;

                emit BadDebtRecognized(baseBad);
            }
        }


        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
        emit Liquidated(borrower, borrowableAsset, debtToCover, collateralAsset, collateralToSeize);
    }

    
    function liquidationCallAll(
        address collateralAsset,
        address borrower,
        uint minCollateralOut
    ) external whenNotPaused onlyTokenFactory(borrowableAsset) {
        require(collateralAsset != address(0), "Invalid collateral asset");
        require(borrower != address(0) && borrower != msg.sender, "Invalid borrower");


        AssetConfig memory cConfig = assetConfigs[collateralAsset];
        require(cConfig.liquidationBonus >= 10000, "Asset not eligible for liquidation");


        _accrue();
        uint totalOwed = getUserDebt(borrower);
        require(totalOwed > 0, "Borrower has no debt");
        uint health = getHealthFactor(borrower);
        require(health < 1e18, "Position healthy");


        uint maxRepay = (health < 95e16) ? totalOwed : (totalOwed / 2);


        (uint priceDebt, uint timestampDebt) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(borrowableAsset);
        (uint priceColl, uint timestampColl) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(collateralAsset);
        require(priceDebt > 0 && priceColl > 0, "Invalid oracle price");
        uint borrowerCollateral = CollateralVault(_collateralVault()).userCollaterals(borrower, collateralAsset);
        uint num = borrowerCollateral * priceColl * 10000;
        uint den = priceDebt * cConfig.liquidationBonus;
        uint coverage = (num + den - 1) / den; 

        uint debtToCover = totalOwed;
        if (debtToCover > maxRepay) debtToCover = maxRepay;
        if (debtToCover > coverage) debtToCover = coverage;
        require(debtToCover > 0, "Nothing liquidatable");

        liquidationCall(collateralAsset, borrower, debtToCover, minCollateralOut);
    }





    
    function getUserLoan(address user) external view returns (LoanInfo memory loan) {
        return userLoan[user];
    }


    function getUserDebt(address user) public view returns (uint debt) {
        LoanInfo memory loan = userLoan[user];
        if (loan.scaledDebt == 0) return 0;
        return (loan.scaledDebt * borrowIndex) / RAY;
    }





    
    function getHealthFactor(address user) public view returns (uint) {
        uint totalCollateralValue = _getTotalCollateralValueForHealth(user);
        uint totalBorrowValue = _getTotalBorrowValue(user);

        if (totalBorrowValue == 0) return 2**256 - 1; 
        if (totalCollateralValue == 0) return 0; 


        return (totalCollateralValue * 1e18) / totalBorrowValue;
    }





    
    function configureAsset(
        address asset,
        uint ltv,
        uint liquidationThreshold,
        uint liquidationBonus,
        uint interestRate,
        uint reserveFactor,
        uint perSecondFactorRAY
    ) external onlyPoolConfigurator {
        require(asset != address(0) && tokenFactory.isTokenActive(asset), "Invalid or inactive asset");
        require(ltv <= liquidationThreshold, "LTV must be <= liquidation threshold");
        require(liquidationThreshold <= 9500, "Liquidation threshold too high"); 
        require(liquidationBonus >= 10000 && liquidationBonus <= 12500, "Invalid liquidation bonus"); 
        require(interestRate <= 10000, "Interest rate too high"); 
        require(reserveFactor <= 5000, "Reserve factor too high"); 
        require(perSecondFactorRAY >= RAY, "Invalid per-second factor");

        bool isBorrowAsset = (asset == borrowableAsset);
        bool canAccrue =
            isBorrowAsset &&
            assetConfigs[asset].perSecondFactorRAY > 0 &&
            borrowIndex != 0 &&
            lastAccrual != 0;

        if (canAccrue) {
            _accrue();
        }


        if (assetConfigs[asset].ltv == 0 && assetConfigs[asset].liquidationThreshold == 0) {
            configuredAssets.push(asset);
        }

        assetConfigs[asset] = AssetConfig(
            ltv,
            liquidationThreshold,
            liquidationBonus,
            interestRate,
            reserveFactor,
            perSecondFactorRAY
        );

        emit AssetConfigured(asset, ltv, liquidationThreshold, liquidationBonus, interestRate, reserveFactor, perSecondFactorRAY);
    }


    
    function getAssetConfig(address asset) external view returns (uint, uint, uint, uint, uint, uint) {
        AssetConfig memory config = assetConfigs[asset];
        return (config.ltv, config.liquidationThreshold, config.liquidationBonus, config.interestRate, config.reserveFactor, config.perSecondFactorRAY);
    }





    
    function getExchangeRate() public view returns (uint) {
        if (mToken == address(0)) return 1e18;

        uint totalSupply_ = IERC20(mToken).totalSupply();
        if (totalSupply_ == 0) {
            return 1e18; 
        }

        uint cash = IERC20(borrowableAsset).balanceOf(address(_liquidityPool()));
        uint debt = _totalDebt(); 


        uint underlying = cash + debt + badDebt;  
        if (reservesAccrued < underlying) {
            underlying -= reservesAccrued;
        } else {

            underlying = cash;
        }

        if (underlying == 0) {
            return 1e18; 
        }

        return (underlying * 1e18) / totalSupply_;
    }






    function _totalDebt() internal view returns (uint) {
        return (totalScaledDebt * borrowIndex) / RAY;
    }


    function _currentAprBps() internal view returns (uint) {
        return assetConfigs[borrowableAsset].interestRate;
    }


    function _accrue() internal {
        uint ts = uint(block.timestamp);
        uint last = lastAccrual;
        if (ts == last) return;

        uint idx0 = borrowIndex;
        uint dt = uint(ts - last);

        uint perSec = assetConfigs[borrowableAsset].perSecondFactorRAY;
        require(perSec > 0, "Compound factor not set");
        uint idx1 = (idx0 * rpow(perSec, dt, RAY)) / RAY;
        borrowIndex = idx1;
        lastAccrual = ts;

        uint rateBps = assetConfigs[borrowableAsset].interestRate;

        if (totalScaledDebt > 0) {
            uint interestDelta = (totalScaledDebt * (idx1 - idx0)) / RAY;
            uint rf = assetConfigs[borrowableAsset].reserveFactor; 
            if (rf > 0 && interestDelta > 0) {
                reservesAccrued += (interestDelta * rf) / 10000;
            }
            emit IndexAccrued(idx0, idx1, dt, rateBps, interestDelta, reservesAccrued);
        }
    }


    function _checkDebtLimits(uint addAmount) internal view {
        uint newDebt = _totalDebt() + addAmount;

        if (debtCeilingAsset > 0) {
            require(newDebt <= debtCeilingAsset, "Debt ceiling (asset) exceeded");
        }
        if (debtCeilingUSD > 0) {
            (uint p, uint timestamp) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(borrowableAsset); 
            require(p > 0, "No oracle price");
            uint newUsd = (newDebt * p) / 1e18;
            require(newUsd <= debtCeilingUSD, "Debt ceiling (USD) exceeded");
        }
    }





    function setTokenFactory(address _tokenFactory) external onlyPoolConfigurator {
        tokenFactory = TokenFactory(_tokenFactory);
    }

    function setFeeCollector(address _feeCollector) external onlyPoolConfigurator {
        feeCollector = FeeCollector(_feeCollector);
    }

    function setSafetyModule(address _safetyModule) external onlyPoolConfigurator {
        safetyModule = SafetyModule(_safetyModule);
    }

    
    function setBorrowableAsset(address _asset) external onlyPoolConfigurator {
        require(_asset != address(0) && tokenFactory.isTokenActive(_asset), "Invalid or inactive asset");
        borrowableAsset = _asset;
    }
    
    function setMToken(address _mToken) external onlyPoolConfigurator {
        require(_mToken != address(0) && tokenFactory.isTokenActive(_mToken), "Invalid or inactive mToken");
        mToken = _mToken;

        LiquidityPool(_liquidityPool()).setMToken(_mToken);
    }


    function setRegistry(address _registry) external onlyOwner {
        require(_registry != address(0), "Invalid registry address");
        registry = LendingRegistry(_registry);
    }


    function setDebtCeilings(uint assetUnits, uint usdValue) external onlyPoolConfigurator {
        debtCeilingAsset = assetUnits;
        debtCeilingUSD = usdValue;
        emit DebtCeilingsUpdated(assetUnits, usdValue);
    }


     function setSafetyShareBps(uint bps) external onlyPoolConfigurator {
        require(bps <= 10000, "LP:bad bps");
        safetyShareBps = bps;
    }


    function sweepReserves(uint amount) external onlyPoolConfigurator {
        if (amount == 0 || reservesAccrued == 0) return;
        _accrue();

        uint cash = IERC20(borrowableAsset).balanceOf(address(_liquidityPool()));
        uint toSend = amount;
        if (toSend > reservesAccrued) toSend = reservesAccrued;
        if (toSend > cash) toSend = cash;
        if (toSend == 0) return;

        uint toSafety = (toSend * safetyShareBps) / 10000;
        uint toTreas  = toSend - toSafety;


        if (toSafety > 0 && address(safetyModule) != address(0)) {
            uint256 smBalBefore = IERC20(borrowableAsset).balanceOf(address(safetyModule));

            LiquidityPool(_liquidityPool()).transferReserve(toSafety, address(safetyModule));


            safetyModule.recordTransfer(toSafety, smBalBefore);
        }


        if (toTreas > 0 && address(feeCollector) != address(0)) {
            LiquidityPool(_liquidityPool()).transferReserve(toTreas, address(feeCollector));
        }

        reservesAccrued -= toSend;

        emit ReservesSweptSafety(toSafety, address(safetyModule));
        emit ReservesSweptTreasury(toTreas, address(feeCollector));
    }





    
    function sunset(
        address[] borrowers,
        address[] collateralHolders,
        address[] suppliers,
        address[] stakers,
        address payer
    ) external onlyOwner returns (uint loansSettled, uint collateralReturned, uint suppliersRedeemed, uint stakersRedeemed) {
        require(payer != address(0), "Invalid payer");
        require(mToken != address(0), "mToken not set");


        _accrue();


        for (uint i = 0; i < borrowers.length; i++) {
            if (_settleLoan(borrowers[i], payer)) loansSettled++;
        }


        for (uint i = 0; i < collateralHolders.length; i++) {
            if (_returnCollateral(collateralHolders[i])) collateralReturned++;
        }



        if (suppliers.length > 0) {
            require(totalScaledDebt == 0, "Sunset: loans outstanding");
            require(badDebt == 0, "Sunset: bad debt outstanding");
        }
        for (uint i = 0; i < suppliers.length; i++) {
            if (_redeemSupplier(suppliers[i])) suppliersRedeemed++;
        }


        if (stakers.length > 0) stakersRedeemed = safetyModule.redeemAllFor(stakers);


        address asset = borrowableAsset;
        uint refund = IERC20(asset).balanceOf(address(this));
        if (refund > 0) {
            require(IERC20(asset).transfer(payer, refund), "Refund failed");
        }


        if (_sunsetComplete()) {
            LiquidityPool pool = _liquidityPool();
            uint remaining = IERC20(asset).balanceOf(address(pool));
            if (remaining > 0) {
                pool.transferReserve(remaining, address(feeCollector));
                emit ReservesSweptTreasury(remaining, address(feeCollector));
            }
            reservesAccrued = 0;
            if (!paused()) _pause();
        }

        emit SunsetExecuted(loansSettled, collateralReturned, suppliersRedeemed, stakersRedeemed, refund);
        return (loansSettled, collateralReturned, suppliersRedeemed, stakersRedeemed);
    }

    
    function _settleLoan(address borrower, address payer) internal returns (bool) {
        LoanInfo storage loan = userLoan[borrower];
        if (loan.scaledDebt == 0) return false;
        uint debt = (loan.scaledDebt * borrowIndex) / RAY;

        address asset = borrowableAsset;
        PriceOracle oracle = _priceOracle();
        uint priceDebt = oracle.prices(asset);
        require(priceDebt > 0, "Sunset: borrowable asset unpriced");

        CollateralVault vault = _collateralVault();
        uint n = configuredAssets.length;
        uint owed = debt * priceDebt;



        uint covered = 0;
        bool unpriced = false;
        for (uint i = 0; i < n; i++) {
            if (!_isFirstEntry(i)) continue;
            address collateral = configuredAssets[i];
            uint held = vault.userCollaterals(borrower, collateral);
            if (held == 0) continue;
            uint price = oracle.prices(collateral);
            if (price == 0) unpriced = true;
            covered += held * price;
        }
        require(covered >= owed || !unpriced, "Sunset: unpriced collateral below debt");


        LiquidityPool pool = _liquidityPool();
        require(IERC20(asset).transferFrom(payer, address(pool), debt), "Settlement transfer failed");
        totalScaledDebt -= loan.scaledDebt;
        delete userLoan[borrower].scaledDebt;
        delete userLoan[borrower].lastUpdated;


        uint remaining = owed;
        for (uint i = 0; i < n && remaining > 0; i++) {
            address collateral = configuredAssets[i];
            uint price = oracle.prices(collateral);
            uint held = vault.userCollaterals(borrower, collateral);
            if (price == 0 || held == 0) continue;
            uint toSeize = remaining / price;
            if (toSeize > held) toSeize = held;
            if (toSeize == 0) continue;
            vault.seizeCollateral(borrower, payer, collateral, toSeize);
            remaining -= toSeize * price;
        }

        emit ExchangeRateUpdated(asset, getExchangeRate());
        emit Repaid(borrower, asset, debt);
        emit LoanSettled(borrower, debt, payer);
        return true;
    }

    
    function _returnCollateral(address holder) internal returns (bool returned) {
        if (userLoan[holder].scaledDebt > 0) return false;

        CollateralVault vault = _collateralVault();
        uint n = configuredAssets.length;
        for (uint i = 0; i < n; i++) {
            address collateral = configuredAssets[i];
            uint held = vault.userCollaterals(holder, collateral);
            if (held == 0) continue; 
            vault.removeCollateral(holder, collateral, held);
            emit WithdrawnCollateral(holder, collateral, held);
            returned = true;
        }
        return returned;
    }

    
    function _redeemSupplier(address supplier) internal returns (bool) {
        uint shares = IERC20(mToken).balanceOf(supplier);
        if (shares == 0) return false;
        uint underlying = (shares * getExchangeRate()) / 1e18;

        LiquidityPool(_liquidityPool()).withdraw(shares, supplier, underlying);

        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
        emit Withdrawn(supplier, borrowableAsset, underlying);
        return true;
    }

    
    function _sunsetComplete() internal view returns (bool) {
        if (totalScaledDebt > 0) return false;
        if (IERC20(mToken).totalSupply() > 0) return false;
        if (IERC20(safetyModule.sToken()).totalSupply() > 0) return false;
        return safetyModule.totalAssets() == 0;
    }



    function _isFirstEntry(uint i) internal view returns (bool) {
        for (uint j = 0; j < i; j++) {
            if (configuredAssets[j] == configuredAssets[i]) return false;
        }
        return true;
    }






    function _getTotalCollateralValueForHealth(address user) internal view returns (uint) {
        uint totalValue = 0;
        CollateralVault vault = _collateralVault();
        PriceOracle oracle = _priceOracle();
      for (uint i = 0; i < configuredAssets.length; i++) {
            address asset = configuredAssets[i];
            uint collateralAmount = vault.userCollaterals(user, asset);
            if (collateralAmount == 0) continue;

            (uint price, uint timestamp) = oracle.getAssetPriceWithTimestamp(asset);
            uint liqThreshold = assetConfigs[asset].liquidationThreshold;
            if (price == 0 || liqThreshold == 0) continue;

            totalValue += (collateralAmount * price * liqThreshold) / (1e18 * 10000);
        }
        return totalValue;
    }

    
    function _getTotalBorrowValue(address user) internal view returns (uint) {
        uint debt = getUserDebt(user); 
        if (debt == 0) return 0;

        (uint price, uint timestamp) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(borrowableAsset); 
        if (price == 0) return 0;


        return (debt * price) / 1e18;
    }

    
    function calculateMaxBorrowingPower(address user, address excludeAsset, uint excludeAmount) public view returns (uint) {
        uint totalCollateralValue = 0;


        for (uint i = 0; i < configuredAssets.length; i++) {
            address asset = configuredAssets[i];
            uint ltv = assetConfigs[asset].ltv;


            if (ltv > 0) {
                uint collateralAmount = CollateralVault(_collateralVault()).userCollaterals(user, asset);


                if (asset == excludeAsset) {
                    if (collateralAmount >= excludeAmount) {
                        collateralAmount = collateralAmount - excludeAmount;
                    } else {
                        collateralAmount = 0;
                    }
                }

                if (collateralAmount > 0) {
                    (uint price, uint timestamp) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(asset);

                    if (price > 0) {

                        uint assetBorrowableValue = (collateralAmount * price * ltv) / (1e18 * 10000);
                        totalCollateralValue += assetBorrowableValue;
                    }
                }
            }
        }


        (uint borrowableAssetPrice, uint timestamp) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(borrowableAsset);
        if (borrowableAssetPrice == 0) {
            return 0;
        }

        return (totalCollateralValue * 1e18) / borrowableAssetPrice;
    }





    
    function previewBorrowIndex() public view returns (uint projectedIndex) {
        if (block.timestamp == lastAccrual) return borrowIndex;
        uint dt = uint(block.timestamp - lastAccrual);
        uint perSec = assetConfigs[borrowableAsset].perSecondFactorRAY;
        require(perSec > 0, "Compound factor not set");
        uint mul = rpow(perSec, dt, RAY);
        return (borrowIndex * mul) / RAY;
    }

    
    function getUserDebtPreview(address user) public view returns (uint debtPreview) {
        uint idx = previewBorrowIndex();
        return (userLoan[user].scaledDebt * idx) / RAY;
    }

    
    function getTotalBorrowValuePreview(address user) public view returns (uint usdValuePreview) {
        uint debt = getUserDebtPreview(user);
        if (debt == 0) return 0;
        (uint price, uint timestamp) = PriceOracle(_priceOracle()).getAssetPriceWithTimestamp(borrowableAsset); 
        if (price == 0) return 0;
        return (debt * price) / 1e18;
    }





    
    function recognizeBadDebt(address borrower) external onlyPoolConfigurator {
        _accrue();
        if (_getTotalCollateralValueForHealth(borrower) > 0) return;

        LoanInfo storage ln = userLoan[borrower];
        uint scaled = ln.scaledDebt;
        if (scaled == 0) return;

        uint baseBad = (scaled * borrowIndex) / RAY;


        totalScaledDebt -= scaled;
        ln.scaledDebt = 0;
        delete userLoan[borrower].scaledDebt;
        delete userLoan[borrower].lastUpdated;


        badDebt += baseBad;


        CollateralVault vault = _collateralVault();
        require (address(feeCollector) != address(0), "LP: Fee collector not set");
        uint n = configuredAssets.length;
        for (uint i = 0; i < n; i++) {
            address collateral = configuredAssets[i];
            uint amt = vault.userCollaterals(borrower, collateral);
            if (amt != 0) {
                vault.seizeCollateral(borrower, address(feeCollector), collateral, amt); 
            }
        }

        emit BadDebtRecognized(baseBad);
        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
    }

    function coverShortfall(uint amount) external {
        require(msg.sender == address(safetyModule), "LP:not SM");
        require(amount > 0, "LP:zero");


        uint cover = amount <= badDebt ? amount : badDebt;
        if (cover > 0) {
            badDebt -= cover;
            emit BadDebtCovered(cover, badDebt);
        }


        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
    }

    function writeOffBadDebtFromReserves(uint amount) external onlyPoolConfigurator {
        if (amount == 0) return;
        _accrue();


        uint cap = reservesAccrued < badDebt ? reservesAccrued : badDebt;
        if (cap == 0) return;


        uint writeOff = amount <= cap ? amount : cap;

        reservesAccrued -= writeOff;
        badDebt        -= writeOff;

        emit BadDebtWrittenOffFromReserves(writeOff, badDebt, reservesAccrued);
        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
    }




    function writeOffBadDebtWithHaircut(uint amount, string calldata reason) external onlyPoolConfigurator
    {
        require(amount > 0, "LP:zero");
        _accrue();

        uint writeOff = amount <= badDebt ? amount : badDebt;
        if (writeOff == 0) return;

        badDebt -= writeOff;

        emit DepositorHaircutApplied(writeOff, badDebt, reason);
        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
    }
}

