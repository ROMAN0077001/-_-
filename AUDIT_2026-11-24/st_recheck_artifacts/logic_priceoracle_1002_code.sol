abstract contract Authorizable {
    mapping (address => mapping (address => uint)) public record authorizations;

    bool internal bypassAuthorizations = false;

    
    error AuthorizableUnauthorizedAccount(address account);

    event AccountAuthorized(address indexed account);

    event AuthorizationUsed(address indexed account, uint authorizationsRemaining);

    function _authorize(address _target, address _account, uint _authorizations) internal {
        authorizations[_target][_account] += _authorizations;
    }

    function isAuthorized(address _account) external returns (bool) {
        if (bypassAuthorizations) {
            return true;
        } else {
            uint numAuthorizations = authorizations[msg.sender][_account];
            if (numAuthorizations > 0) {
                authorizations[msg.sender][_account]--;
                return true;
            } else {
                return false;
            }
        }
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






contract record AdminRegistry is Ownable {
    address[] public record admins;
    mapping (address => uint) public record adminMap;

    mapping (string => address[]) public record votes;
    mapping (string => mapping (address => uint)) public record votesMap;
    mapping (string => bool) public record currentIssues;

    mapping (address => mapping (string => mapping (address => bool))) public record whitelist;

    mapping (address => mapping (string => uint)) public record votingThresholds;

    uint public defaultVotingThresholdBps = 6000; 

    event IssueCreated(address sender, address creator, string issueId, address target, string func, variadic args);
    event IssueVoted(address sender, address voter, string issueId, address target, string func, variadic args);
    event IssueExecuted(address sender, address executor, string issueId, address target, string func, variadic args);
    event IssueDismissed(address sender, string issueId);

    bool public initialized = false;

    modifier onlyOnce() {
        require(!initialized, "AdminRegistry is already initialized");
        initialized = true;
        _;
    }

    constructor() Ownable(this) { }

    function initialize(address[] _initialAdmins) external onlyOnce {
        defaultVotingThresholdBps = 6000; 
        require(admins.length == 0, "AdminRegistry is already initialized");
        for (uint i = 0; i < _initialAdmins.length; i++) {
            require(_initialAdmins[i] != address(0), "Invalid admin address");
            admins.push(_initialAdmins[i]);
            adminMap[_initialAdmins[i]] = admins.length;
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
        require(votes[_issueId].length == 1, "Only issues with a single vote can be dismissed");
        require(votes[_issueId][0] == msg.sender, "Only the proposer can dismiss their issue");

        for (uint i = 0; i < votes[_issueId].length; i++) {
            votesMap[_issueId][votes[_issueId][i]] = 0;
            votes[_issueId][i] = address(0);
        }
        votes[_issueId].length = 0;
        delete currentIssues[_issueId];
        emit IssueDismissed(msg.sender, _issueId);
    }

    function castVoteOnIssue(address _target, string _func, variadic _args) public returns (bool, variadic) {
        if (adminMap[msg.sender] != 0 || adminMap[_target] != 0) {
            address sender = msg.sender;
            if (adminMap[msg.sender] == 0) {
                if (_target != tx.origin) {
                    bool authorizationGranted = false;
                    try {
                        authorizationGranted = Authorizable(_target).isAuthorized(msg.sender);
                    } catch {

                    }
                    require(authorizationGranted, "Cannot forge a vote on behalf of an admin without their consent");
                }
                sender = _target;
                _target = msg.sender;
            }
            string issueId = _getIssueId(_target, _func, _args);
            bool hasVoted = votesMap[issueId][sender] != 0;

            _createIssue(sender, issueId, _target, _func, _args);

            if (!hasVoted) {
                votes[issueId].push(sender);
                votesMap[issueId][sender] = votes[issueId].length;
                emit IssueVoted(msg.sender, sender, issueId, _target, _func, _args);
            }

            if (_shouldExecute(issueId, _target, _func, _args)) {
                variadic ret = _executeIssue(sender, issueId, _target, _func, _args);
                return (true, ret);
            } else {
                return (false, issueId);
            }
        } else {

            address sender = msg.sender;
            address target = _target;
            require(whitelist[target][_func][sender] || whitelist[sender][_func][target], "Only an admin or a whitelisted account can call castVoteOnIssue");
            if (!whitelist[target][_func][sender] && whitelist[sender][_func][target]) {
                sender = _target;
                target = msg.sender;
            }
            string issueId = _getIssueId(target, _func, _args);
            variadic ret = _executeIssue(sender, issueId, target, _func, _args);
            return (true, ret);
        }
    }

    function _shouldExecute(string _issueId, address _target, string _func, variadic _args) internal returns (bool) {
        uint issueVotes = votes[_issueId].length;

        uint votingThresholdBps = votingThresholds[_target][_func];
        if (votingThresholdBps == 0) votingThresholdBps = defaultVotingThresholdBps;

        return 10000 * issueVotes >= votingThresholdBps * admins.length;
    }

    function _createIssue(address _sender, string _issueId, address _target, string _func, variadic _args) internal {
        if(votes[_issueId].length == 0) {
            currentIssues[_issueId] = true;
            emit IssueCreated(msg.sender, _sender, _issueId, _target, _func, _args);
        }
    }

    function getIssueId(address _target, string _func, variadic _args) external returns (string) {
        return _getIssueId(_target, _func, _args);
    }

    function _getIssueId(address _target, string _func, variadic _args) internal returns (string) {
        return keccak256(_target, _func, _args);
    }

    function _executeIssue(address _sender, string _issueId, address _target, string _func, variadic _args) internal returns (variadic) {
        variadic ret = _target.call(_func, _args);
        for (uint i = 0; i < votes[_issueId].length; i++) {
            votesMap[_issueId][votes[_issueId][i]] = 0;
            votes[_issueId][i] = address(0);
        }
        votes[_issueId].length = 0;
        delete currentIssues[_issueId];
        emit IssueExecuted(msg.sender, _sender, _issueId, _target, _func, _args);
        return ret;
    }

    function _addAdmin(address _admin) external onlyOwner {
        require(_admin != address(0), "Invalid admin address");
        require(adminMap[_admin] == 0, "Account is already an admin");
        admins.push(_admin);
        adminMap[_admin] = admins.length;
    }

    function _removeAdmin(address _admin) external onlyOwner {
        require(admins.length > 1, "Cannot remove the last admin");
        uint index = adminMap[_admin];
        require(index > 0, "Account is not an admin");
        address swap = admins[admins.length - 1];
        admins[index - 1] = swap;
        adminMap[swap] = index;
        adminMap[_admin] = 0;
        admins[admins.length - 1] = address(0);
        admins.length -= 1;
    }

    function _swapAdmin(address _adminToReplace, address _admin) external onlyOwner {
        uint index = adminMap[_admin];
        require(index == 0, "Account is already an admin");
        index = adminMap[_adminToReplace];
        require(index > 0, "Caller is not an admin");
        address swap = admins[admins.length - 1];
        admins[index - 1] = _admin;
        adminMap[_admin] = index;
        adminMap[_adminToReplace] = 0;
    }

    function addWhitelist(address _target, string _func, address _user) external onlyOwner {
        if (_target == address(this)) {
            require(
                _func != "addWhitelist" &&
                _func != "removeWhitelist" &&
                _func != "_addAdmin" &&
                _func != "_createIssue" &&
                _func != "_executeIssue" &&
                _func != "_removeAdmin" &&
                _func != "_shouldExecute" &&
                _func != "_swapAdmin" &&
                _func != "setVotingThreshold" &&
                _func != "setDefaultVotingThresholdBps" &&
                _func != "createContract" &&
                _func != "createSaltedContract",
                "Cannot whitelist internal governance functions"
            );
        }
        whitelist[_target][_func][_user] = true;
    }

    function removeWhitelist(address _target, string _func, address _user) external onlyOwner {
        whitelist[_target][_func][_user] = false;
    }

    function setVotingThreshold(address _target, string _func, uint _votingThresholdBps) external onlyOwner {
        require(_votingThresholdBps > 0, "Voting threshold must be greater than 0");
        require(_votingThresholdBps <= 10000, "Voting threshold must be less than 100%");
        votingThresholds[_target][_func] = _votingThresholdBps;
    }

    function setDefaultVotingThresholdBps(uint _defaultVotingThresholdBps) external onlyOwner {
        require(_defaultVotingThresholdBps > 0, "Default voting threshold must be greater than 0");
        require(_defaultVotingThresholdBps <= 10000, "Default voting threshold must be less than 100%");
        defaultVotingThresholdBps = _defaultVotingThresholdBps;
    }

    function createContract(string _contractName, string _contractSrc, variadic _args) external onlyOwner returns (address) {
        return create(_contractName, _contractSrc, _args);
    }

    function createSaltedContract(string _salt, string _contractName, string _contractSrc, variadic _args) external onlyOwner returns (address) {
        return create2(_salt, _contractName, _contractSrc, _args);
    }
}






abstract contract Ownable is Context {
    address private _owner;

    
    error OwnableUnauthorizedAccount(address account);

    
    error OwnableInvalidOwner(address owner);

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    
    constructor(address initialOwner) {
        if (initialOwner == address(0)) {
            revert OwnableInvalidOwner(address(0));
        }
        _transferOwnership(initialOwner);
    }

    
    modifier onlyOwner() {
        try {
            _checkOwner();
            _;
        } catch {
            address myOwner = owner();
            AdminRegistry admin = AdminRegistry(myOwner);
            address sender = _msgSender();
            if (myOwner == this) {
                sender = this;
            }
            (bool didExecute, variadic ret) = admin.castVoteOnIssue(sender, msg.sig, msg.data);
            return ret;
        }
    }

    
    function owner() public view virtual returns (address) {
        return _owner;
    }

    
    function _checkOwner() internal view virtual {
        if (owner() != _msgSender()) {
            require(owner() == _msgSender(), string(owner()) + " does not match sender " + string(_msgSender()));
            revert OwnableUnauthorizedAccount(_msgSender());
        }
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

// SPDX-License-Identifier: MIT









contract record StablePool is Ownable {



    event Transfer(address indexed sender, address indexed receiver, uint value);

    event Approval(address indexed owner, address indexed spender, uint value);

    event Swap(address indexed sender, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut);

    event AddLiquidity(address indexed provider, uint[] tokenAmounts, uint[] fees, uint invariant, uint tokenSupply);

    event RemoveLiquidity(address indexed provider, uint[] tokenAmounts, uint[] fees, uint tokenSupply);

    event RemoveLiquidityOne(address indexed provider, uint tokenid, uint tokenamount, uint coinamount, uint tokensupply);

    event RemoveLiquidityImbalance(address indexed provider, uint[] tokenAmounts, uint[] fees, uint invariant, uint tokenSupply);

    event RampA(uint oldA, uint newA, uint initialTime, uint futureTime);

    event StopRampA(uint A, uint t);

    event ApplyNewFee(uint fee, uint offpegFeeMultiplier);

    event SetNewMATime(uint maExpTime, uint DMaTime);

    event CoinAdded(address indexed coin, uint assetType, uint rateMultiplier, address oracle, uint initialAmount, uint lpMinted);

    uint constant MAX_COINS = 8;

    uint constant PRECISION = 1e18;

    PoolFactory private poolFactory;

    Token[] public record coins;

    uint[] assetTypes;

    bool private poolContainsRebasingTokens;

    mapping (address => uint) public record tokenBalances;

    mapping (address => uint) public record adminBalances;

    uint constant FEE_DENOMINATOR = 1e10;

    uint public fee;

    uint public offpegFeeMultiplier;

    uint public constant adminFee = 5e9;

    uint constant MAX_FEE = 5e9;

    uint constant A_PRECISION = 100;

    uint constant MAX_A = 1e6;

    uint constant MAX_A_CHANGE = 10;

    uint public initialA;

    uint public futureA;

    uint public initialATime;

    uint public futureATime;

    uint constant MIN_RAMP_TIME = 86400;

    mapping (address => uint) public record rateMultipliers;

    mapping (address => PriceOracle) public record rateOracles;

    address public usdst;

    uint[] callAmount;

    uint[] scaleFactor;

    uint[] lastPricesPacked;

    uint lastDPacked;

    uint public maExpTime;

    uint public DMaTime;

    uint maLastTime;

    uint constant ORACLE_BIT_MASK = ((1<<32) - 1) * (256**28);

    Token public tokenA; 

    Token public tokenB; 

    Token public lpToken;


    decimal public aToBRatio;


    decimal public bToARatio;


    uint public tokenABalance;


    uint public tokenBBalance;

    bool public isStable = true;

    bool public isPaused = false;

    bool public isDisabled = false;



    bool private locked;

    modifier nonReentrant() {
        require(!locked, "REENTRANT");
        locked = true;
        _;
        locked = false;
    }


    modifier onlyPoolFactory() {
        require(
            msg.sender == address(poolFactory)
            || msg.sender == owner(), 
            "Caller is not PoolFactory");
        _;
    }

    modifier whenNotPaused() {
        require(!isPaused, "Pool is paused");
        _;
    }

    modifier whenNotDisabled() {
        require(!isDisabled, "Pool is disabled");
        _;
    }



    function setPaused(bool _isPaused) external onlyOwner {
        require(!isDisabled, "Pool pause cannot be set while isDisabled = true");
        isPaused = _isPaused;
    }

    function setDisabled(bool _isDisabled) external onlyOwner {
        isPaused = _isDisabled ? true : isPaused;
        isDisabled = _isDisabled;
    }

    function setUsdst(address _usdst) external onlyOwner {
        require(_usdst != address(0), "Zero address");
        usdst = _usdst;
    }



    constructor(address initialOwner) Ownable(initialOwner) {}







    function initialize(
        uint _a,
        uint _fee,
        uint _offpegFeeMultiplier,
        uint _maExpTime,
        address[] _coins,
        uint[] _rateMultipliers,
        uint[] _assetTypes,
        address[] _oracles,
        address _lpTokenAddr
    ) external virtual onlyOwner {
        _initialize(_a, _fee, _offpegFeeMultiplier, _maExpTime, _coins, _rateMultipliers, _assetTypes, _oracles, _lpTokenAddr);
    }

    function _initialize(
        uint _a,
        uint _fee,
        uint _offpegFeeMultiplier,
        uint _maExpTime,
        address[] _coins,
        uint[] _rateMultipliers,
        uint[] _assetTypes,
        address[] _oracles,
        address _lpTokenAddr
    ) internal {
        require(_lpTokenAddr != address(0), "Zero lpToken address");
        require(_coins.length >= 2, "Pool must have at least 2 tokens");

        for (uint i = 0; i < _coins.length; i++) {
            require(_coins[i] != address(0), "Zero token address");
            coins.push(Token(_coins[i]));
            assetTypes.push(_assetTypes[i]);
            poolContainsRebasingTokens = poolContainsRebasingTokens || (_assetTypes[i] == 2);
            tokenBalances[_coins[i]] = 0;
            adminBalances[_coins[i]] = 0;
            rateMultipliers[_coins[i]] = _rateMultipliers[i];
        }
        tokenA = Token(_coins[0]);
        tokenB = Token(_coins[1]);
        tokenABalance = 0;
        tokenBBalance = 0;
        aToBRatio = 0.0;
        bToARatio = 0.0;
        lpToken = Token(_lpTokenAddr);
        isStable = true;
        isPaused = false;
        isDisabled = false;

        poolFactory = PoolFactory(msg.sender);

        uint a = _a * A_PRECISION;
        initialA = a;
        futureA = a;
        fee = _fee;
        offpegFeeMultiplier = _offpegFeeMultiplier;

        require(_maExpTime != 0, "maExpTime cannot be 0");
        maExpTime = _maExpTime;
        DMaTime = 62324; 
        maLastTime = pack2(block.timestamp, block.timestamp);

        for (uint j = 0; j < coins.length; j++) {
            callAmount[j] = 0;
            scaleFactor[j] = 0;

            if (j < coins.length - 1) {
                lastPricesPacked.push(pack2(1e18, 1e18));
            }

            rateOracles[address(coins[j])] = PriceOracle(_oracles[j]);
        }
    }

    function _transferIn(uint coinIndex, uint dx, address sender, bool expectOptimisticTransfer) internal returns (uint) {
        require(coinIndex < coins.length, "Invalid coin index");
        address tokenAddr = address(coins[coinIndex]);
        uint _dx = ERC20(tokenAddr).balanceOf(this);

        if(expectOptimisticTransfer) {
            _dx = _dx - tokenBalances[tokenAddr];
            require(_dx >= dx, "Cannot transfer ??");
        } else {
            require(dx > 0, "Must transfer in more than 0 tokens");
            ERC20(tokenAddr).transferFrom(sender, this, dx);
            _dx = ERC20(tokenAddr).balanceOf(this) - _dx;
        }

        tokenBalances[tokenAddr] += _dx;
        if (coinIndex == 0) {
            tokenABalance += _dx;
        } else if (coinIndex == 1) {
            tokenBBalance += _dx;
        }

        return _dx;
    }

    function _transferOut(uint coinIndex, uint amount, address receiver) internal {
        require(receiver != address(0), "Cannot transfer to address 0");
        require(coinIndex < coins.length, "Invalid coin index");
        address tokenAddr = address(coins[coinIndex]);
        if (!poolContainsRebasingTokens) {
            tokenBalances[tokenAddr] -= amount;
            ERC20(tokenAddr).transfer(receiver, amount);
        } else {
            uint coinBalance = ERC20(tokenAddr).balanceOf(this);
            ERC20(tokenAddr).transfer(receiver, amount);
            tokenBalances[tokenAddr] = coinBalance - amount;
        }
        if (coinIndex == 0) {
            tokenABalance = tokenBalances[tokenAddr];
        } else if (coinIndex == 1) {
            tokenBBalance = tokenBalances[tokenAddr];
        }
    }

    function _storedRates() internal view returns (uint[]) {
        uint[] rates;
        for (uint i = 0; i < coins.length; i++) {
            address tokenAddr = address(coins[i]);
            uint oraclePrice = PRECISION;
            if (assetTypes[i] == 3) {
                require(usdst != address(0), "USDST address not set");
                uint xRate = uint(address(tokenAddr).call("exchangeRate"));
                address underlying = address(address(tokenAddr).call("asset"));
                if (address(rateOracles[tokenAddr]) != address(0) && underlying != usdst) {
                    oraclePrice = xRate * rateOracles[tokenAddr].getAssetPrice(underlying) / PRECISION;
                } else {
                    oraclePrice = xRate;
                }
            } else if (address(rateOracles[tokenAddr]) != address(0)) {
                oraclePrice = rateOracles[tokenAddr].getAssetPrice(tokenAddr);
            }
            rates.push(rateMultipliers[tokenAddr] * oraclePrice / PRECISION);
        }
        return rates;
    }

    function updateRateMultipliers(uint[] _rates) external onlyOwner {
        _updateRateMultipliers(_rates);
    }

    function updatePeg(uint _peg) external onlyOwner {
        uint[] rates = [0, _peg];
        for (uint i = 2; i < coins.length; i++) {
            rates.push(0);
        }
        _updateRateMultipliers(rates);
    }

    function _updateRateMultipliers(uint[] _rates) internal {
        for (uint i = 0; i < coins.length; i++) {
            if (_rates[i] != 0) {
                address tokenAddr = address(coins[i]);
                rateMultipliers[tokenAddr] = _rates[i];
            }
        }
    }

    function updateRateOraclesGeneral(address[] _oracles) external onlyOwner {
        _updateRateOraclesGeneral(_oracles);
    }

    function updateRateOracles(address _oracleA, address _oracleB) external onlyOwner {
        address[] oracles = [_oracleA, _oracleB];
        for (uint i = 2; i < coins.length; i++) {
            oracles.push(address(0xffffffffffffffffffffffffffffffffffffffff));
        }
        _updateRateOraclesGeneral(oracles);
    }

    function _updateRateOraclesGeneral(address[] _oracles) internal {
        for (uint i = 0; i < coins.length; i++) {
            if (_oracles[i] != address(0xffffffffffffffffffffffffffffffffffffffff)) { 
                address tokenAddr = address(coins[i]);
                rateOracles[tokenAddr] = _oracles[i];
            }
        }
    }

    function _balances() internal view returns (uint[]) {
        uint[] result;
        for (uint i = 0; i < coins.length; i++) {
            address tokenAddr = address(coins[i]);
            if (poolContainsRebasingTokens) {
                result.push(ERC20(tokenAddr).balanceOf(this) - adminBalances[tokenAddr]);
            } else {
                result.push(tokenBalances[tokenAddr] - adminBalances[tokenAddr]);
            }
        }
        return result;
    }

    function exchange(uint i, uint j, uint _dx, uint _minDy, address _receiver) external whenNotPaused nonReentrant returns (uint) {
        address receiver = _receiver == address(0) ? msg.sender : _receiver;
        return _exchange(msg.sender, i, j, _dx, _minDy, receiver, false);
    }

    function swap(
        bool isAToB,
        uint256 amountIn,
        uint256 minAmountOut,
        uint256 deadline
    ) external whenNotPaused nonReentrant returns (uint) {
        require(amountIn > 0 && minAmountOut > 0, "Invalid input");
        require(block.timestamp <= deadline, "EXPIRED");
        uint i = isAToB ? 0 : 1;
        uint j = isAToB ? 1 : 0;
        return _exchange(msg.sender, i, j, amountIn, minAmountOut, msg.sender, false);
    }

    function exchangeReceived(uint i, uint j, uint _dx, uint _minDy, address _receiver) external whenNotPaused nonReentrant returns (uint) {
        require(!poolContainsRebasingTokens, "Cannot call exchangeReceived when the pool contains rebasing tokens");
        address receiver = _receiver == address(0) ? msg.sender : _receiver;
        return _exchange(msg.sender, i, j, _dx, _minDy, receiver, true);
    }

    function addLiquidityGeneral(uint[] _amounts, uint _minMintAmount, address _receiver) external whenNotPaused nonReentrant returns (uint) {
        return _addLiquidityGeneral(_amounts, _minMintAmount, _receiver);
    }

    function _addLiquidityGeneral(uint[] _amounts, uint _minMintAmount, address _receiver) internal returns (uint) {
        address receiver = _receiver == address(0) ? msg.sender : _receiver;
        uint amp = _A();

        uint[] rates = _storedRates();
        uint[] oldBalances = _balances();
        uint d0 = getDMem(rates, oldBalances, amp);
        uint256 totalSupply = lpToken.totalSupply();

        uint[] newBalances;
        for(uint j = 0; j < coins.length; j++) {
            newBalances.push(oldBalances[j]);
            if(_amounts[j] > 0) {
                newBalances[j] += _transferIn(
                    j,
                    _amounts[j],
                    msg.sender,
                    false
                );
            } else {
                require(totalSupply != 0, "Cannot supply 0 when the pool is empty");
            }
        }

        uint d1 = getDMem(rates, newBalances, amp);

        require(d1 > d0, "D decreased after depositing tokens");

        uint[] fees;
        uint mintAmount = 0;

        if (totalSupply > 0) {
            uint idealBalance = 0;
            uint difference = 0;
            uint newBalance = 0;

            uint ys = (d0 + d1) / coins.length;
            uint xs = 0;
            uint dynamicFee_i = 0;

            uint baseFee = (fee * coins.length) / (4 * (coins.length - 1));

            for (uint k = 0; k < coins.length; k++) {
                idealBalance = d1 * oldBalances[k] / d0;
                difference = 0;
                newBalance = newBalances[k];

                if (idealBalance > newBalance) {
                    difference = idealBalance - newBalance;
                } else {
                    difference = newBalance - idealBalance;
                }

                xs = (oldBalances[k] * newBalance) / PRECISION;
                dynamicFee_i = _dynamicFee(xs, ys, baseFee);
                fees.push((dynamicFee_i * difference) / FEE_DENOMINATOR);
                adminBalances[address(coins[k])] += (fees[k] * adminFee) / FEE_DENOMINATOR;
                newBalances[k] -= fees[k];
            }

            uint[] xp = _xpMem(rates, newBalances);
            d1 = getD(xp, amp);
            mintAmount = (totalSupply * (d1 - d0)) / d0;
        } else {
            mintAmount = d1;
            lastDPacked = pack2(d1, d1);
            uint[2] maLastTimeUnpacked = unpack2(maLastTime);
            if (maLastTimeUnpacked[1] < block.timestamp) {
                maLastTimeUnpacked[1] = block.timestamp;
                maLastTime = pack2(maLastTimeUnpacked[0], maLastTimeUnpacked[1]);
            }
        }

        require(mintAmount >= _minMintAmount, "Slippage screwed you");

        totalSupply += mintAmount;
        lpToken.mint(receiver, mintAmount);

        uint[] xpFinal = _xpMem(rates, newBalances);
        _updateRatios(rates, xpFinal, amp, d1);

        emit Transfer(address(0), receiver, mintAmount);
        emit AddLiquidity(msg.sender, _amounts, fees, d1, totalSupply);

        return mintAmount;
    }

    function addLiquidity(
        uint256 tokenBAmount,
        uint256 maxTokenAAmount,
        uint256 deadline
    ) external whenNotPaused nonReentrant returns (uint256) {
        require(tokenBAmount > 0 && maxTokenAAmount > 0, "Invalid inputs");
        require(block.timestamp <= deadline, "EXPIRED");
        uint[] amounts;
        for (uint i = 0; i < coins.length; i++) {
            amounts.push(0);
        }
        amounts[0] = maxTokenAAmount;
        amounts[1] = tokenBAmount;
        return _addLiquidityGeneral(amounts, 1, msg.sender);
    }

    function addLiquiditySingleToken(
        bool isAToB,
        uint256 amountIn,
        uint256 deadline
    ) external whenNotPaused nonReentrant returns (uint256 liquidityMinted) {
        require(amountIn > 0, "Invalid input");
        require(block.timestamp <= deadline, "EXPIRED");
        require(lpToken.totalSupply() > 0, "POOL_EMPTY");
        uint[] amounts;
        for (uint i = 0; i < coins.length; i++) {
            amounts.push(0);
        }
        if (isAToB) {
            amounts[0] = amountIn;
        } else {
            amounts[1] = amountIn;
        }

        return _addLiquidityGeneral(amounts, 1, msg.sender);
    }

    function removeliquidityOneCoin(uint _burnAmount, uint i, uint _minReceived, address _receiver) external whenNotDisabled nonReentrant returns (uint) {
        require(i < coins.length, "Cannot remove 0 liquidity");
        require(_burnAmount > 0, "Cannot remove 0 liquidity");
        address receiver = _receiver == address(0) ? msg.sender : _receiver;
        uint dy = 0;
        uint fee = 0;
        uint[] xp;
        uint amp = 0;
        uint d = 0;

        (dy, fee, xp, amp, d) = _calcWithdrawOneCoin(_burnAmount, i);

        require(dy >= _minReceived, "Not enough coins removed");

        adminBalances[address(coins[i])] += (fee * adminFee) / FEE_DENOMINATOR;

        lpToken.burn(receiver, _burnAmount);

        _transferOut(i, dy, receiver);

        emit RemoveLiquidityOne(msg.sender, i, _burnAmount, dy, lpToken.totalSupply());

        upkeepOracles(xp, amp, d);
        _updateRatios(_storedRates(), xp, amp, d);

        return dy;
    }

    function removeLiquidityImbalance(uint[] _amounts, uint _maxBurnAmount, address _receiver) external whenNotDisabled nonReentrant returns (uint) {
        address receiver = _receiver == address(0) ? msg.sender : _receiver;
        uint amp = _A();
        uint[] rates = _storedRates();
        uint[] oldBalances = _balances();
        uint[] newBalances = _balances();
        uint d0 = getDMem(rates, oldBalances, amp);
        for (uint j = 0; j < coins.length; j++) {
            if (_amounts[j] > 0) {
                newBalances[j] -= _amounts[j];
                _transferOut(j, _amounts[j], receiver);
            }
        }

        uint d1 = getDMem(rates, newBalances, amp);
        uint baseFee = (fee * coins.length) / (4 * (coins.length - 1));
        uint ys = (d0 + d1) / coins.length;

        uint[] fees;
        uint dynamicFee = 0;
        uint xs = 0;
        uint idealBalance = 0;
        uint difference = 0;
        uint newBalance = 0;

        for (uint k = 0; k < coins.length; k++) {
            idealBalance = (d1 * oldBalances[k]) / d0;
            difference = 0;
            newBalance = newBalances[k];

            if (idealBalance > newBalance) {
                difference = idealBalance - newBalance;
            } else {
                difference = newBalance - idealBalance;
            }

            xs = (rates[k] * (oldBalances[k] + newBalance)) / PRECISION;
            dynamicFee = _dynamicFee(xs, ys, baseFee);
            fees.push((dynamicFee * difference) / FEE_DENOMINATOR);

            adminBalances[address(coins[k])] += (fees[k] * adminFee) / FEE_DENOMINATOR;
            newBalances[k] -= fees[k];
        }

        d1 = getDMem(rates, newBalances, amp);
        upkeepOracles(_xpMem(rates, newBalances), amp, d1);

        uint totalSupply = lpToken.totalSupply();
        uint burnAmount = (((d0 - d1) * totalSupply) / d0) + 1;
        require(burnAmount > 1, "Zero tokens burned");
        require(burnAmount <= _maxBurnAmount, "Slippage screwed you");

        lpToken.burn(msg.sender, burnAmount);

        uint[] xp = _xpMem(rates, _balances());
        _updateRatios(rates, xp, amp, d1);

        emit RemoveLiquidityImbalance(
            msg.sender,
            _amounts,
            fees,
            d1,
            totalSupply - burnAmount
        );

        return burnAmount;
    }

    function removeLiquidity(
        uint256 lpTokenAmount,
        uint256 minTokenBAmount,
        uint256 minTokenAAmount,
        uint256 deadline
    ) external whenNotDisabled returns (uint256, uint256) {
        require(lpTokenAmount > 0 && minTokenBAmount > 0 && minTokenAAmount > 0, "Invalid inputs");
        require(block.timestamp <= deadline, "EXPIRED");
        uint256 totalLiquidity = lpToken.totalSupply();
        require(totalLiquidity > 0, "No liquidity");
        uint[] minAmounts;
        for (uint i = 0; i < coins.length; i++) {
            minAmounts.push(0);
        }
        minAmounts[0] = minTokenAAmount;
        minAmounts[1] = minTokenBAmount;
        uint[] rets = _removeLiquidityGeneral(lpTokenAmount, minAmounts, msg.sender, true);
        return (rets[1], rets[0]);
    }

    function removeLiquidityGeneral(uint _burnAmount, uint[] _minAmounts, address _receiver, bool _claimAdminFees) external whenNotDisabled nonReentrant returns (uint[]) {
        return _removeLiquidityGeneral(_burnAmount, _minAmounts, _receiver, _claimAdminFees);
    }

    function _removeLiquidityGeneral(uint _burnAmount, uint[] _minAmounts, address _receiver, bool _claimAdminFees) internal returns (uint[]) {
        address receiver = _receiver == address(0) ? msg.sender : _receiver;
        uint totalSupply = lpToken.totalSupply();
        require(_burnAmount > 0, "Invalid burn amount");
        require(_minAmounts.length == coins.length, "Invalid array length for _minAmounts");

        uint[] amounts;
        uint[] fees;

        uint value = 0;
        for (uint i = 0; i < coins.length; i++) {
            value = (tokenBalances[address(coins[i])] * _burnAmount) / totalSupply;
            require(value >= _minAmounts[i], "Withdrawal resulted in fewer coins than expected");
            amounts.push(value);
            _transferOut(i, value, receiver);
            fees.push(0);
        }
        lpToken.burn(msg.sender, _burnAmount);

        uint[2] maLastTimeUnpacked = unpack2(maLastTime);
        uint lastDPackedCurrent = lastDPacked;
        uint oldD = lastDPackedCurrent & ((1<<128) - 1);
        uint newD = oldD - (oldD * _burnAmount / totalSupply);
        lastDPacked = pack2(
            newD,
            _calcMovingAverage(
                lastDPackedCurrent,
                DMaTime,
                maLastTimeUnpacked[1]
            )
        );

        if (maLastTimeUnpacked[1] < block.timestamp) {
            maLastTimeUnpacked[1] = block.timestamp;
            maLastTime = pack2(maLastTimeUnpacked[0], maLastTimeUnpacked[1]);
        }

        emit RemoveLiquidity(
            msg.sender,
            amounts,
            fees,
            totalSupply - _burnAmount
        );

        if (_claimAdminFees) {
            _withdrawAdminFees();
        }

        uint[] rates = _storedRates();
        uint[] xp = _xpMem(rates, _balances());
        _updateRatios(rates, xp, _A(), newD);

        return amounts;
    }

    function withdrawAdminFees() external nonReentrant {
        _withdrawAdminFees();
    }

    function _dynamicFee(uint xpi, uint xpj, uint _fee) internal view returns (uint) {
        uint _offpegFeeMultiplier = offpegFeeMultiplier;
        if (_offpegFeeMultiplier <= FEE_DENOMINATOR) {
            return _fee;
        }

        uint xps2 = (xpi + xpj) * (xpi + xpj);
        return (_offpegFeeMultiplier * _fee) / ((((_offpegFeeMultiplier - FEE_DENOMINATOR) * 4 * xpi * xpj) / xps2) + FEE_DENOMINATOR);
    }

    function __exchange(uint x, uint[] _xp, uint[] rates, uint i, uint j) internal returns (uint, uint, uint) {
        uint amp = _A();
        uint d = getD(_xp, amp);
        uint y = getY(i, j, x, _xp, amp, d);

        uint dy = _xp[j] - y - 1;
        uint dyFee = (dy * _dynamicFee((_xp[i] + x) / 2, (_xp[j] + y) / 2, fee)) / FEE_DENOMINATOR;

        dy = ((dy - dyFee) * PRECISION) / rates[j];

        adminBalances[address(coins[j])] += ((dyFee * adminFee / FEE_DENOMINATOR) * PRECISION) / rates[j];

        uint[] xp;
        for (uint z = 0; z < _xp.length; z++) {
            xp.push(_xp[z]);
        }
        xp[i] = x;
        xp[j] = y;
        upkeepOracles(xp, amp, d);

        return (dy, amp, d);
    }

    function _exchange(address sender, uint i, uint j, uint _dx, uint _minDy, address _receiver, bool expectOptimisticTransfer) internal returns (uint) {
        require(i < coins.length && j < coins.length, "Coin index out of range");
        require(i != j, "Cannot exchange a coin with itself");
        require(_dx > 0, "Cannot exchange 0 coins");

        uint[] rates = _storedRates();
        uint[] oldBalances = _balances();
        uint[] xp = _xpMem(rates, oldBalances);

        uint dx = _transferIn(i, _dx, sender, expectOptimisticTransfer);

        uint x = xp[i] + ((dx * rates[i]) / PRECISION);
        (uint dy, uint amp, uint d) = __exchange(x, xp, rates, i, j);
        require(dy >= _minDy, "Exchange resulted in fewer coins than expected");

        _transferOut(j, dy, _receiver);

        xp = _xpMem(rates, _balances());
        _updateRatios(rates, xp, amp, d);

        emit Swap(msg.sender, address(coins[i]), address(coins[j]), dx, dy);

        return dy;
    }

    function _withdrawAdminFees() internal {
        address feeReceiver = poolFactory.feeCollector();
        if (feeReceiver == address(0)) {
            return;
        }

        for (uint i = 0; i < coins.length; i++) {
            if (adminBalances[address(coins[i])] > 0) {
                _transferOut(i, adminBalances[address(coins[i])], feeReceiver);
                adminBalances[address(coins[i])] = 0;
            }
        }
    }

    function getY(uint i, uint j, uint x, uint[] xp, uint _amp, uint _d) internal view returns (uint) {
        require(i != j, "getY: Same coin");
        require(i >= 0, "getY: i below zero");
        require(i < coins.length, "getY: i above coins.length");
        require(j >= 0, "getY: j below zero");
        require(j < coins.length, "getY: j above coins.length");

        uint amp = _amp;
        uint d = _d;

        uint s_ = 0;
        uint _x = 0;
        uint y_prev = 0;
        uint c = d;
        uint ann = amp * coins.length;

        for (uint _i = 0; _i < coins.length; _i++) {
            if (_i == i) {
                _x = x;
            } else if (_i != j) {
                _x = xp[_i];
            } else {
                continue;
            }

            s_ += _x;
            c = (c * d) / (_x * coins.length);
        }

        c = (c * d * A_PRECISION) / (ann * coins.length);
        uint b = s_ + ((d * A_PRECISION) / ann);
        uint y = d;

        for (uint _j = 0; _j < 256; _j++) {
            y_prev = y;
            y = ((y*y) + c) / (2 * y + b - d);

            if (y > y_prev) {
                if (y - y_prev <= 1) {
                    return y;
                }
            } else {
                if (y_prev - y <= 1) {
                    return y;
                }
            }
        }

        revert("getY did not converge after 256 iterations");
        return 0; 
    }

    function getD(uint[] _xp, uint _amp) internal view returns (uint) {
        uint s = 0;
        for (uint x = 0; x < _xp.length; x++) {
            if (_xp[x] == 0) return 0;
            s += _xp[x];
        }
        if (s == 0) {
            return 0;
        }

        uint d = s;
        uint ann = _amp * coins.length;

        for (uint i = 0; i < 256; i++) {
            uint d_p = d;
            for (uint y = 0; y < _xp.length; y++) {
                d_p = (d_p * d) / _xp[y];
            }
            d_p /= (coins.length ** coins.length);
            uint dPrev = d;

            d = (
                ((ann * s / A_PRECISION) + d_p * coins.length) * d
                /
                ((((ann - A_PRECISION) * d) / A_PRECISION) + ((coins.length + 1) * d_p))
            );

            if (d > dPrev) {
                if (d - dPrev <= 1) {
                    return d;
                }
            } else {
                if (dPrev - d <= 1) {
                    return d;
                }
            }
        }

        revert("getD did not converge after 256 iterations");
        return 0; 
    }

    function getYD(uint a, uint i, uint[] xp, uint d) internal view returns (uint) {
        require(i >= 0, "getYD: i below zero");
        require(i < coins.length, "getYD: i above coins.length");

        uint s_ = 0;
        uint _x = 0;
        uint yPrev = 0;
        uint c = d;
        uint ann = a * coins.length;

        for (uint _i = 0; _i < coins.length; _i++) {
            if (_i != i) {
                _x = xp[_i];
            } else {
                continue;
            }

            s_ += _x;
            c = (c * d) / (_x * coins.length);
        }

        c = c * d * A_PRECISION / (ann * coins.length);
        uint b = s_ + (d * A_PRECISION / ann);
        uint y = d;

        for (uint _j = 0; _j < 256; _j++) {
            yPrev = y;
            y = (y*y + c) / (2 * y + b - d);

            if (y > yPrev) {
                if (y - yPrev <= 1) {
                    return y;
                }
            } else {
                if (yPrev - y <= 1) {
                    return y;
                }
            }
        }

        revert("getYD did not converge after 256 iterations");
        return 0; 
    }

    function _A() internal view returns (uint) {
        uint t1 = futureATime;
        uint a1 = futureA;

        if (block.timestamp < t1) {
            uint a0 = initialA;
            uint t0 = initialATime;

            if (a1 > a0) {
                return a0 + (((a1 - a0) * (block.timestamp - t0)) / (t1 - t0));
            } else {
                return a0 - (((a0 - a1) * (block.timestamp - t0)) / (t1 - t0));
            }
        } else {
            return a1;
        }
    }

    function _xpMem(uint[] _rates, uint[] _balances) internal view returns (uint[]) {
        uint[] result;
        for (uint i = 0; i < coins.length; i++) {
            result.push((_rates[i] * _balances[i]) / PRECISION);
        }

        return result;
    }

    function getDMem(uint[] _rates, uint[] _balances, uint _amp) internal view returns (uint) {
        uint[] xp = _xpMem(_rates, _balances);
        return getD(xp, _amp);
    }

    function _calcWithdrawOneCoin(uint _burnAmount, uint i) internal view returns (uint, uint, uint[], uint, uint) {
        uint amp = _A();
        uint[] rates = _storedRates();
        uint[] balances;
        for (uint _b = 0; _b < coins.length; _b++) {
            balances.push(tokenBalances[address(coins[_b])]);
        }
        uint[] xp = _xpMem(rates, balances);
        uint d0 = getD(xp, amp);

        uint totalSupply = lpToken.totalSupply();
        uint d1 = d0 - _burnAmount * d0 / totalSupply;
        uint newY = getYD(amp, i, xp, d1);

        uint baseFee = (fee * coins.length) / (4 * (coins.length - 1));
        uint[] xpReduced = xp;
        uint ys = (d0 + d1) / (2 * coins.length);

        uint dxExpected = 0;
        uint xpJ = 0;
        uint xAvg = 0;
        uint dynamicFee = 0;

        for (uint j = 0; j < coins.length; j++) {
            dxExpected = 0;
            xpJ = xp[j];

            if (j == i) {
                dxExpected = (xpJ * d1) / (d0 - newY);
                xAvg = (xpJ + newY) / 2;
            } else {
                dxExpected = xpJ - (xpJ * d1 / d0);
                xAvg = xpJ;
            }

            dynamicFee = _dynamicFee(xAvg, ys, baseFee);
            xpReduced[j] = xpJ - ((dynamicFee * dxExpected) / FEE_DENOMINATOR);
        }

        uint dy = xpReduced[i] - getYD(amp, i, xpReduced, d1);
        uint dy0 = (xp[i] - newY) * PRECISION / rates[i];
        dy = ((dy - 1) * PRECISION) / rates[i];

        xp[i] = newY;

        return (dy, dy0 - dy, xp, amp, d1);
    }

    function pack2(uint p1, uint p2) internal pure returns (uint) {
        require(p1 < 1 << 128, "p1 greater than 2^128");
        require(p2 < 1 << 128, "p2 greater than 2^128");
        return p1 | (p2 << 128);
    }

    function unpack2(uint p) internal pure returns (uint[2]) {
        return [p & ((1<<128) - 1), p >> 128];
    }

    function _getP(uint[] xp, uint amp, uint d) internal view returns (uint[]) {
        uint[] p;
        bool anyZero = false;
        for (uint x = 0; x < coins.length; x++) {
            p.push(0);
            if (xp[x] == 0) {
                anyZero = true;
            }
        }

        if (anyZero) {
            return p;
        }

        uint ann = amp * coins.length;
        uint dr = d / (coins.length * coins.length);

        for (uint i = 0; i < coins.length; i++) {
            dr = (dr * d) / xp[i];
        }

        uint xp0A = (ann * xp[0]) / A_PRECISION;

        for (uint j = 0; j < coins.length; j++) {
            p[j] = 1e18 * (xp0A + (dr * xp[0] / xp[j])) / (xp0A + dr);
        }

        return p;
    }

    function upkeepOracles(uint[] xp, uint amp, uint d) internal {
        uint[2] maLastTimeUnpacked = unpack2(maLastTime);
        uint[] lastPricesPackedCurrent = lastPricesPacked;
        uint[] lastPricesPackedNew = lastPricesPackedCurrent;
        uint[] spotPrice = _getP(xp, amp, d);
        for (uint i = 0; i < coins.length - 1; i++) {
            if (spotPrice[i] != 0) {
                lastPricesPackedNew[i] = pack2(
                    spotPrice[i] < 2e18 ? spotPrice[i] : 2e18,
                    _calcMovingAverage(
                        lastPricesPackedCurrent[i],
                        maExpTime,
                        maLastTimeUnpacked[0]
                    )
                );
            }
        }

        lastPricesPacked = lastPricesPackedNew;

        uint lastDPackedCurrent = lastDPacked;
        lastDPacked = pack2(
            d,
            _calcMovingAverage(
                lastDPackedCurrent,
                DMaTime,
                maLastTimeUnpacked[1]
            )
        );

        if (maLastTimeUnpacked[0] < block.timestamp) {
            maLastTimeUnpacked[0] = block.timestamp;
        }
        if (maLastTimeUnpacked[1] < block.timestamp) {
            maLastTimeUnpacked[1] = block.timestamp;
        }

        maLastTime = pack2(maLastTimeUnpacked[0], maLastTimeUnpacked[1]);
    }

    function _calcMovingAverage(uint packedValue, uint averagingWindow, uint _maLastTime) internal view returns (uint) {
        uint lastSpotValue = packedValue & ((1 << 128) - 1);
        uint lastEmaValue = packedValue >> 128;

        if (_maLastTime < block.timestamp) {
            uint alpha = exp(
                -int(((block.timestamp - _maLastTime) * 1e18) / averagingWindow)
            );
            return (lastSpotValue * (1e18 - alpha) + lastEmaValue * alpha) / 1e18;
        }
        return lastEmaValue;
    }

    function _updateRatios(uint[] rates, uint[] xp, uint amp, uint d) internal {
        uint[] ps = _getP(xp, amp, d);
        decimal priceA = decimal(ps[0] * rates[0]).truncate(18);
        decimal priceB = decimal(ps[1] * rates[1]).truncate(18);
        aToBRatio = priceB == 0.0 ? 0.0 : priceA / priceB;
        bToARatio = priceA == 0.0 ? 0.0 : priceB / priceA;
    }

    function lastPrice(uint i) external view returns (uint) {
        return lastPricesPacked[i] & ((1 << 128) - 1);
    }

    function emaPrice(uint i) external view returns (uint) {
        return lastPricesPacked[i] >> 128;
    }

    function getP(uint i) external view returns (uint) {
        uint amp = _A();
        uint[] xp = _xpMem(_storedRates(), _balances());
        uint d = getD(xp, amp);
        return _getP(xp, amp, d)[i];
    }

    function priceOracle(uint i) external view nonReentrant returns (uint) {
        return _calcMovingAverage(lastPricesPacked[i], maExpTime, maLastTime & ((1 << 128) - 1));
    }

    function dOracle() external view nonReentrant returns (uint) {
        return _calcMovingAverage(lastDPacked, DMaTime, maLastTime >> 128);
    }

    function exp(int x) internal pure returns (uint) {
        int value = x;
        if (x <= -41446531673892822313) return 0;
        require(x < 135305999368893231589, "wad_exp overflow");

        value = (x << 78) / (5 ** 18);

        int k = (((value << 96) / 54916777467707473351141471128) + (1 << 95)) >> 96;
        value = value - (k * 54916777467707473351141471128);

        int y = (((value + 1346386616545796478920950773328) * value) >> 96) + 57155421227552351082224309758442;
        int p = ((((((y + value) - 94201549194550492254356042504812) * y) >> 96)
          + 28719021644029726153956944680412240) * value) + (4385272521454847904659076985693276 << 96);

        int q = (((value - 2855989394907223263936484059900) * value) >> 96) + 50020603652535783019961831881945;
        q = ((q * value) >> 96) - 533845033583426703283633433725380;
        q = ((q * value) >> 96) + 3604857256930695427073651918091429;
        q = ((q * value) >> 96) - 14423608567350463180887372962807573;
        q = ((q * value) >> 96) + 26449188498355588339934803723976023;

        int r = p / q;

        return (uint(r) * 3822833074963236453042738258902158003155416615667) >> uint(195 - k);
    }

    function rampA(uint _futureA, uint _futureTime) onlyOwner {
        require(block.timestamp >= initialATime + MIN_RAMP_TIME, "Not time to ramp A yet");
        require(_futureTime >= block.timestamp + MIN_RAMP_TIME, "Insufficient time");

        uint _initialA = _A();
        uint _futureAp = _futureA * A_PRECISION;

        require(_futureA > 0 && _futureA < MAX_A, "Future A cannot exceed MAX_A");
        if (_futureAp < _initialA) {
            require(_futureAp * MAX_A_CHANGE >= _initialA, "futureAp is too small");
        } else {
            require(_futureAp <= _initialA * MAX_A_CHANGE, "futureAp is too big");
        }

        initialA = _initialA;
        futureA = _futureAp;
        initialATime = block.timestamp;
        futureATime = _futureTime;

        emit RampA(_initialA, _futureAp, block.timestamp, _futureTime);
    }

    function stopRampA() external onlyOwner {
        uint currentA = _A();
        initialA = currentA;
        futureA = currentA;
        initialATime = block.timestamp;
        futureATime = block.timestamp;

        emit StopRampA(currentA, block.timestamp);
    }

    function setNewFee(uint _newFee, uint _newOffpegFeeMultiplier) external onlyOwner {
        require(_newFee <= MAX_FEE, "Cannot set fee higher than MAX_FEE");
        fee = _newFee;

        require(_newOffpegFeeMultiplier * _newFee <= MAX_FEE * FEE_DENOMINATOR, "Offpeg multiplier exceeds maximum");
        offpegFeeMultiplier = _newOffpegFeeMultiplier;

        emit ApplyNewFee(_newFee, _newOffpegFeeMultiplier);
    }

    function setMaExpTime(uint _maExpTime, uint _DMaTime) external onlyOwner {
        require(_maExpTime * _DMaTime > 0, "0 in input values");

        maExpTime = _maExpTime;
        DMaTime = _DMaTime;

        emit SetNewMATime(_maExpTime, _DMaTime);
    }











    function addCoin(
        address _coin,
        uint _rateMultiplier,
        uint _assetType,
        address _oracle,
        uint _initialAmount,
        address _depositor
    ) external onlyPoolFactory nonReentrant returns (uint) {
        require(coins.length < MAX_COINS, "Max coins reached");
        require(_coin != address(0), "Zero token address");
        require(_initialAmount > 0, "Initial amount must be > 0");
        require(_depositor != address(0), "Zero depositor address");
        require(_rateMultiplier > 0, "Rate multiplier must be > 0");


        for (uint i = 0; i < coins.length; i++) {
            require(address(coins[i]) != _coin, "Coin already in pool");
        }


        uint totalSupply = lpToken.totalSupply();
        require(totalSupply > 0, "Pool must have existing liquidity");

        uint existingValue = 0;
        for (uint i = 0; i < coins.length; i++) {
            address tokenAddr = address(coins[i]);
            uint balance = tokenBalances[tokenAddr] - adminBalances[tokenAddr];
            existingValue += (balance * rateMultipliers[tokenAddr]) / PRECISION;
        }
        require(existingValue > 0, "Pool has no value");


        coins.push(Token(_coin));
        assetTypes.push(_assetType);
        poolContainsRebasingTokens = poolContainsRebasingTokens || (_assetType == 2);
        tokenBalances[_coin] = 0;
        adminBalances[_coin] = 0;
        rateMultipliers[_coin] = _rateMultiplier;
        rateOracles[_coin] = PriceOracle(_oracle);


        callAmount.push(0);
        scaleFactor.push(0);
        lastPricesPacked.push(pack2(1e18, 1e18));


        uint dx = _transferIn(coins.length - 1, _initialAmount, _depositor, false);


        uint newValue = (dx * _rateMultiplier) / PRECISION;
        uint mintAmount = (totalSupply * newValue) / existingValue;
        require(mintAmount > 0, "Deposit too small to mint LP tokens");

        lpToken.mint(_depositor, mintAmount);


        uint amp = _A();
        uint[] rates = _storedRates();
        uint[] balances = _balances();
        uint[] xp = _xpMem(rates, balances);
        uint d = getD(xp, amp);

        lastDPacked = pack2(d, d);
        uint[2] maLastTimeUnpacked = unpack2(maLastTime);
        if (maLastTimeUnpacked[1] < block.timestamp) {
            maLastTimeUnpacked[1] = block.timestamp;
            maLastTime = pack2(maLastTimeUnpacked[0], maLastTimeUnpacked[1]);
        }

        upkeepOracles(xp, amp, d);
        _updateRatios(rates, xp, amp, d);

        emit CoinAdded(_coin, _assetType, _rateMultiplier, _oracle, dx, mintAmount);

        return mintAmount;
    }




    function getPoolFactory() external view returns (address) {
        return address(poolFactory);
    }


    function getNumCoins() external view returns (uint) {
        return coins.length;
    }



    function getAssetType(uint i) external view returns (uint) {
        require(i < coins.length, "Invalid coin index");
        return assetTypes[i];
    }



    function computeInvariant() external view returns (uint) {
        uint amp = _A();
        uint[] rates = _storedRates();
        uint[] balances = _balances();
        uint[] xp = _xpMem(rates, balances);
        return getD(xp, amp);
    }





    function migrateAllTokens(address receiver) external onlyPoolFactory {
        require(receiver != address(0), "Cannot migrate to address 0");
        _withdrawAdminFees();
        for (uint i = 0; i < coins.length; i++) {
            address tokenAddr = address(coins[i]);
            uint balance = tokenBalances[tokenAddr];
            if (balance > 0) {
                _transferOut(i, balance, receiver);
            }
        }
    }




    function syncAfterMigration() external onlyPoolFactory {
        for (uint i = 0; i < coins.length; i++) {
            address tokenAddr = address(coins[i]);
            uint balance = ERC20(tokenAddr).balanceOf(address(this));
            tokenBalances[tokenAddr] = balance;
            if (i == 0) tokenABalance = balance;
            else if (i == 1) tokenBBalance = balance;
        }

        uint amp = _A();
        uint[] rates = _storedRates();
        uint[] balances = _balances();
        uint[] xp = _xpMem(rates, balances);
        uint d = getD(xp, amp);

        lastDPacked = pack2(d, d);
        uint[2] maLastTimeUnpacked = unpack2(maLastTime);
        if (maLastTimeUnpacked[1] < block.timestamp) {
            maLastTimeUnpacked[1] = block.timestamp;
            maLastTime = pack2(maLastTimeUnpacked[0], maLastTimeUnpacked[1]);
        }

        _updateRatios(rates, xp, amp, d);
        upkeepOracles(xp, amp, d);
    }
}











contract record PoolFactory is Ownable {




    event NewPool(address tokenA, address tokenB, address pool);


    event PoolsMigrated(address oldFactory, address newFactory, uint256 poolCount);


    event PoolsMerged(address[] oldPools, address newPool);


    event AdminRegistryUpdated(address newRegistry);


    event TokenFactoryUpdated(address newFactory);


    event FeeCollectorsUpdated(address newFeeCollector);


    event FeeParametersUpdated(uint256 newSwapFeeRate, uint256 newLpSharePercent);


    event PoolFeeParametersUpdated(address poolAddress, uint256 newSwapFeeRate, uint256 newLpSharePercent);




    mapping(address => mapping(address => address)) public record pools;


    address[] public record allPools;


    address public adminRegistry;


    address public tokenFactory;


    address public feeCollector;


    uint256 public swapFeeRate;


    uint256 public lpSharePercent;

    address public poolImplementation;
    address public stablePoolImplementation;





    constructor(address initialOwner) Ownable(initialOwner) { }





    function initialize(address _tokenFactory, address _adminRegistry, address _feeCollector) external onlyOwner {
        require(_adminRegistry != address(0), "Zero admin registry address");
        require(_tokenFactory  != address(0), "Zero token factory address");
        require(_feeCollector  != address(0), "Zero fee collector address");

        adminRegistry = _adminRegistry;
        tokenFactory = _tokenFactory;
        feeCollector = _feeCollector;
        swapFeeRate = 30;
        lpSharePercent = 7000;

        emit FeeParametersUpdated(swapFeeRate, lpSharePercent);
        emit FeeCollectorsUpdated(feeCollector);
        emit AdminRegistryUpdated(adminRegistry);
        emit TokenFactoryUpdated(tokenFactory);
    }






    modifier tokensActive(address tokenA, address tokenB) {
        require(TokenFactory(tokenFactory).isTokenActive(tokenA) && TokenFactory(tokenFactory).isTokenActive(tokenB), "Token not active");
        _;
    }




    function setAdminRegistry(address _adminRegistry) external onlyOwner {
        require(_adminRegistry != address(0), "Zero admin registry address");
        address oldRegistry = address(adminRegistry);
        adminRegistry = _adminRegistry;
        emit AdminRegistryUpdated(_adminRegistry);
    }


    function setTokenFactory(address _tokenFactory) external onlyOwner {
        require(_tokenFactory != address(0), "Zero token factory address");
        address oldFactory = address(tokenFactory);
        tokenFactory = _tokenFactory;
        emit TokenFactoryUpdated(_tokenFactory);
    }



    function setFeeCollector(address newFeeCollector) external onlyOwner {
        require(newFeeCollector != address(0), "Zero fee collector address");
        address oldFeeCollector = feeCollector;
        feeCollector = newFeeCollector;

        emit FeeCollectorsUpdated(newFeeCollector);
    }




    function setFeeParameters(
        uint256 newSwapFeeRate,
        uint256 newLpSharePercent
    ) external onlyOwner {
        require(newSwapFeeRate > 0 && newSwapFeeRate <= 1000, "Invalid swap fee rate"); 
        require(newLpSharePercent > 0 && newLpSharePercent <= 10000, "Invalid LP share percent"); 

        swapFeeRate = newSwapFeeRate;
        lpSharePercent = newLpSharePercent;

        emit FeeParametersUpdated(newSwapFeeRate, newLpSharePercent);
    }







    function setPoolFeeParameters(
        address poolAddress,
        uint256 newSwapFeeRate,
        uint256 newLpSharePercent
    ) external onlyOwner {
        require(poolAddress != address(0), "Zero pool address");
        require(newSwapFeeRate > 0 && newSwapFeeRate <= 1000, "Invalid swap fee rate"); 
        require(newLpSharePercent > 0 && newLpSharePercent <= 10000, "Invalid LP share percent"); 


        require(address(Pool(poolAddress).poolFactory()) == address(this), "Pool does not belong to this factory");


        Pool(poolAddress).setFeeParameters(newSwapFeeRate, newLpSharePercent);

        emit PoolFeeParametersUpdated(poolAddress, newSwapFeeRate, newLpSharePercent);
    }





    function syncPools(address[] pools) external onlyOwner {
        address[] memory targetPools = pools;
        if (targetPools.length == 0) {
            targetPools = allPools;
        }
        for (uint256 i = 0; i < targetPools.length; i++) {
            Pool(targetPools[i]).sync();
        }
    }






    function skimPools(address[] pools, address to) external onlyOwner {
        address[] memory targetPools = pools;
        if (targetPools.length == 0) {
            targetPools = allPools;
        }
        for (uint256 i = 0; i < targetPools.length; i++) {
            Pool(targetPools[i]).skim(to);
        }
    }





    function createPool(address tokenA, address tokenB) external tokensActive(tokenA, tokenB) onlyOwner returns (address pool) {
        require(tokenA != address(0) && tokenB != address(0), "Zero address");
        require(tokenA != tokenB, "Identical addresses");
        require(pools[tokenA][tokenB] == address(0) && pools[tokenB][tokenA] == address(0), "Pool exists");


        string lpName = ERC20(tokenA).name() + "-" + ERC20(tokenB).name() + " LP Token";
        string lpSymbol = ERC20(tokenA).symbol() + "-" + ERC20(tokenB).symbol() + "-LP";

        address lpTokenAddress = TokenFactory(tokenFactory).createTokenWithInitialOwner(
            lpName,
            "Liquidity Provider Token",
            [],
            [],
            [],
            lpSymbol,
            0,
            18,
            this
        );


        _updatePoolImplementation();
        pool = address(new Proxy(poolImplementation, address(this)));
        Pool(pool).initialize(tokenA, tokenB, lpTokenAddress, address(this));
        address thisOwner = owner();
        Pool(pool).transferOwnership(thisOwner);
        Ownable(lpTokenAddress).transferOwnership(thisOwner);


        pools[tokenA][tokenB] = pool;
        pools[tokenB][tokenA] = pool; 
        allPools.push(pool);

        emit NewPool(tokenA, tokenB, pool);

        return pool;
    }



    function createStablePool(address tokenA, address tokenB) external tokensActive(tokenA, tokenB) onlyOwner returns (address pool) {
        require(tokenA != address(0) && tokenB != address(0), "Zero address");
        require(tokenA != tokenB, "Identical addresses");
        require(pools[tokenA][tokenB] == address(0) && pools[tokenB][tokenA] == address(0), "Pool exists");


        string lpName = ERC20(tokenA).name() + "-" + ERC20(tokenB).name() + " LP Token";
        string lpSymbol = ERC20(tokenA).symbol() + "-" + ERC20(tokenB).symbol() + "-LP";

        address lpTokenAddress = TokenFactory(tokenFactory).createTokenWithInitialOwner(
            lpName,
            "Liquidity Provider Token",
            [],
            [],
            [],
            lpSymbol,
            0,
            18,
            this
        );


        _updatePoolImplementation();
        _updateStablePoolImplementation();
        pool = address(new Proxy(poolImplementation, address(this)));
        Pool(pool).setFeeParameters(swapFeeRate, lpSharePercent); 
        Proxy(pool).setLogicContract(stablePoolImplementation);
        StablePool(pool).initialize(
            100,
            swapFeeRate * 1e6, 
            1e10,
            block.timestamp,
            [address(tokenA), address(tokenB)],
            [1e18, 1e18],
            [1, 1],
            [address(0), address(0)],
            lpTokenAddress
        );
        address thisOwner = owner();
        Ownable(pool).transferOwnership(thisOwner);
        Ownable(lpTokenAddress).transferOwnership(thisOwner);


        pools[tokenA][tokenB] = pool;
        pools[tokenB][tokenA] = pool; 
        allPools.push(pool);

        emit NewPool(tokenA, tokenB, pool);

        return pool;
    }



    function createMultiTokenStablePool(
        address[] tokens,
        uint[] rateMultipliers,
        uint[] assetTypes,
        address[] oracles
    ) external onlyOwner returns (address pool) {
        for (uint i = 0; i < tokens.length; i++) {
            require(tokens[i] != address(0), "Zero address");
            if (assetTypes[i] != 3) {
                require(TokenFactory(tokenFactory).isTokenActive(tokens[i]), "Token not active");
            }
            for (uint j = 0; j < tokens.length; j++) {
                if (i != j) {
                    require(tokens[i] != tokens[j], "Identical addresses");

                }
            }
        }


        string lpName = ERC20(tokens[0]).name() + "Multi-Token Stable LP Token";
        string lpSymbol = ERC20(tokens[0]).symbol() + "-MTSLP";

        address lpTokenAddress = TokenFactory(tokenFactory).createTokenWithInitialOwner(
            lpName,
            "Liquidity Provider Token",
            [],
            [],
            [],
            lpSymbol,
            0,
            18,
            this
        );


        _updatePoolImplementation();
        _updateStablePoolImplementation();
        pool = address(new Proxy(poolImplementation, address(this)));
        Pool(pool).setFeeParameters(swapFeeRate, lpSharePercent); 
        Proxy(pool).setLogicContract(stablePoolImplementation);
        StablePool(pool).initialize(
            100,
            swapFeeRate * 1e6, 
            1e10,
            block.timestamp,
            tokens,
            rateMultipliers,
            assetTypes,
            oracles,
            lpTokenAddress
        );
        address thisOwner = owner();
        Ownable(pool).transferOwnership(thisOwner);
        Ownable(lpTokenAddress).transferOwnership(thisOwner);

        for (uint i = 0; i < tokens.length; i++) {
            for (uint j = 0; j < tokens.length; j++) {
                if (i != j) {



                    emit NewPool(tokens[i], tokens[j], pool);
                }
            }
        }
        allPools.push(pool);

        return pool;
    }



    function transferPoolsToFactory(address newFactory) external onlyOwner {
        for (uint256 i = 0; i < allPools.length; i++) {
            address pool = allPools[i];
            if (pool != address(0)) {

                Pool(pool).transferPoolToFactory(newFactory);
            }
        }
        emit PoolsMigrated(address(this), newFactory, allPools.length);
    }



    function registerPoolsFromFactory(address[] poolAddresses) external onlyOwner {
        for (uint256 i = 0; i < poolAddresses.length; i++) {
            address pool = poolAddresses[i];


            require(address(Pool(pool).poolFactory()) == address(this), "Pool does not belong to this factory");


            Pool poolContract = Pool(pool);
            address tokenA = address(poolContract.tokenA());
            address tokenB = address(poolContract.tokenB());


            if (pools[tokenA][tokenB] == address(0) && pools[tokenB][tokenA] == address(0)) {
                pools[tokenA][tokenB] = pool;
                pools[tokenB][tokenA] = pool;
                allPools.push(pool);
            }
        }
        emit PoolsMigrated(address(0), address(this), poolAddresses.length);
    }









    function mergeStablePools(
        address[] poolAddresses,
        address[] allLpHolders,
        uint[] holdersPerPool
    ) external onlyOwner returns (address newPool) {
        require(poolAddresses.length >= 2, "Need at least 2 pools to merge");
        require(poolAddresses.length == holdersPerPool.length, "Mismatched array lengths");


        uint totalHolders = 0;
        for (uint i = 0; i < holdersPerPool.length; i++) {
            totalHolders += holdersPerPool[i];
        }
        require(totalHolders == allLpHolders.length, "holdersPerPool sum does not match allLpHolders length");


        address[] uniqueTokens;
        uint[] uniqueRateMultipliers;
        uint[] uniqueAssetTypes;
        address[] uniqueOracles;

        for (uint i = 0; i < poolAddresses.length; i++) {
            StablePool pool = StablePool(poolAddresses[i]);
            require(StablePool(poolAddresses[i]).getPoolFactory() == address(this), "Pool does not belong to this factory");

            uint numCoins = pool.getNumCoins();
            for (uint j = 0; j < numCoins; j++) {
                address tokenAddr = address(pool.coins(j));
                bool found = false;
                for (uint k = 0; k < uniqueTokens.length; k++) {
                    if (uniqueTokens[k] == tokenAddr) {
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    uniqueTokens.push(tokenAddr);
                    uniqueRateMultipliers.push(pool.rateMultipliers(tokenAddr));
                    uniqueAssetTypes.push(pool.getAssetType(j));
                    uniqueOracles.push(address(pool.rateOracles(tokenAddr)));
                }
            }
        }

        require(uniqueTokens.length >= 2, "Need at least 2 unique tokens");
        require(uniqueTokens.length <= 8, "Too many unique tokens (max 8)");



        uint[] poolValues;
        uint totalValue = 0;

        for (uint i = 0; i < poolAddresses.length; i++) {
            StablePool pool = StablePool(poolAddresses[i]);
            uint numCoins = pool.getNumCoins();
            uint value = 0;

            for (uint j = 0; j < numCoins; j++) {
                address tokenAddr = address(pool.coins(j));
                uint userBalance = pool.tokenBalances(tokenAddr) - pool.adminBalances(tokenAddr);

                for (uint k = 0; k < uniqueTokens.length; k++) {
                    if (uniqueTokens[k] == tokenAddr) {
                        value += (userBalance * uniqueRateMultipliers[k]) / 1e18;
                        break;
                    }
                }
            }

            require(value > 0, "Pool has no value to migrate");
            poolValues.push(value);
            totalValue += value;
        }



        string lpName = "Merged Stable LP Token";
        string lpSymbol = "MSLP";

        address lpTokenAddress = TokenFactory(tokenFactory).createTokenWithInitialOwner(
            lpName,
            "Liquidity Provider Token",
            [],
            [],
            [],
            lpSymbol,
            0,
            18,
            this
        );

        _updatePoolImplementation();
        _updateStablePoolImplementation();
        newPool = address(new Proxy(poolImplementation, address(this)));
        Pool(newPool).setFeeParameters(swapFeeRate, lpSharePercent);
        Proxy(newPool).setLogicContract(stablePoolImplementation);
        StablePool(newPool).initialize(
            100,
            swapFeeRate * 1e6,
            1e10,
            block.timestamp,
            uniqueTokens,
            uniqueRateMultipliers,
            uniqueAssetTypes,
            uniqueOracles,
            lpTokenAddress
        );

        address thisOwner = owner();
        Ownable(newPool).transferOwnership(thisOwner);



        for (uint i = 0; i < poolAddresses.length; i++) {
            StablePool(poolAddresses[i]).migrateAllTokens(address(this));
        }

        for (uint t = 0; t < uniqueTokens.length; t++) {
            uint balance = ERC20(uniqueTokens[t]).balanceOf(address(this));
            if (balance > 0) {
                ERC20(uniqueTokens[t]).transfer(newPool, balance);
            }
        }


        StablePool(newPool).syncAfterMigration();



        uint totalNewLP = StablePool(newPool).computeInvariant();
        require(totalNewLP > 0, "New pool invariant is zero");




        uint holderOffset = 0;
        for (uint i = 0; i < poolAddresses.length; i++) {
            StablePool pool = StablePool(poolAddresses[i]);
            Token oldLpToken = pool.lpToken();
            uint oldTotalSupply = oldLpToken.totalSupply();
            require(oldTotalSupply > 0, "Pool has no LP tokens");

            uint poolLPShare = (totalNewLP * poolValues[i]) / totalValue;

            for (uint h = 0; h < holdersPerPool[i]; h++) {
                address holder = allLpHolders[holderOffset + h];
                uint holderBalance = oldLpToken.balanceOf(holder);
                if (holderBalance > 0) {
                    uint holderNewLP = (poolLPShare * holderBalance) / oldTotalSupply;
                    if (holderNewLP > 0) {
                        Token(lpTokenAddress).mint(holder, holderNewLP);
                    }
                }
            }
            holderOffset += holdersPerPool[i];
        }


        Ownable(lpTokenAddress).transferOwnership(thisOwner);


        for (uint i = 0; i < poolAddresses.length; i++) {
            StablePool pool = StablePool(poolAddresses[i]);
            uint numCoins = pool.getNumCoins();
            for (uint j = 0; j < numCoins; j++) {
                for (uint k = j + 1; k < numCoins; k++) {
                    address tokenJ = address(pool.coins(j));
                    address tokenK = address(pool.coins(k));
                    if (pools[tokenJ][tokenK] == poolAddresses[i]) {
                        pools[tokenJ][tokenK] = address(0);
                    }
                    if (pools[tokenK][tokenJ] == poolAddresses[i]) {
                        pools[tokenK][tokenJ] = address(0);
                    }
                }
            }

            for (uint a = 0; a < allPools.length; a++) {
                if (allPools[a] == poolAddresses[i]) {
                    allPools[a] = allPools[allPools.length - 1];
                    allPools[allPools.length - 1] = address(0);
                    allPools.length--;
                    break;
                }
            }
        }


        for (uint i = 0; i < uniqueTokens.length; i++) {
            for (uint j = 0; j < uniqueTokens.length; j++) {
                if (i != j) {
                    pools[uniqueTokens[i]][uniqueTokens[j]] = newPool;
                    pools[uniqueTokens[j]][uniqueTokens[i]] = newPool;
                    if (i < j) {
                        emit NewPool(uniqueTokens[i], uniqueTokens[j], newPool);
                    }
                }
            }
        }
        allPools.push(newPool);

        emit PoolsMerged(poolAddresses, newPool);

        return newPool;
    }










    function addCoinToStablePool(
        address poolAddress,
        address _coin,
        uint _rateMultiplier,
        uint _assetType,
        address _oracle,
        uint _initialAmount,
        address _depositor
    ) external onlyOwner returns (uint mintAmount) {
        require(poolAddress != address(0), "Zero pool address");
        require(_coin != address(0), "Zero token address");
        require(TokenFactory(tokenFactory).isTokenActive(_coin), "Token not active");

        StablePool pool = StablePool(poolAddress);
        require(pool.getPoolFactory() == address(this), "Pool does not belong to this factory");

        mintAmount = pool.addCoin(_coin, _rateMultiplier, _assetType, _oracle, _initialAmount, _depositor);


        uint numCoins = pool.getNumCoins();
        for (uint i = 0; i < numCoins; i++) {
            address existingCoin = address(pool.coins(i));
            if (existingCoin != _coin) {
                pools[existingCoin][_coin] = poolAddress;
                pools[_coin][existingCoin] = poolAddress;
            }
        }

        emit NewPool(_coin, address(pool.coins(0)), poolAddress);

        return mintAmount;
    }

    function updatePoolImplementation() external onlyOwner {
        _updatePoolImplementation();
    }

    function _updatePoolImplementation() internal {
        address thisOwner = owner();
        poolImplementation = address(new Pool(address(thisOwner)));
    }

    function updateStablePoolImplementation() external onlyOwner {
        _updateStablePoolImplementation();
    }

    function _updateStablePoolImplementation() internal {
        address thisOwner = owner();
        stablePoolImplementation = address(new StablePool(address(thisOwner)));
    }
}


// SPDX-License-Identifier: MIT







contract record Pool is Ownable {









    event Swap(address sender, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut);





    event AddLiquidity(address provider, uint256 tokenBAmount, uint256 tokenAAmount);





    event RemoveLiquidity(address provider, uint256 tokenBAmount, uint256 tokenAAmount);





    event Skim(address to, uint256 tokenAAmount, uint256 tokenBAmount);




    event Sync(uint256 tokenABalance, uint256 tokenBBalance);




    PoolFactory public poolFactory;


    Token public tokenA;


    Token public tokenB;


    Token public lpToken;


    bool private locked;


    decimal public aToBRatio;


    decimal public bToARatio;


    uint public tokenABalance;


    uint public tokenBBalance;


    uint256 public swapFeeRate;


    uint256 public lpSharePercent;


    bool public zapSwapFeesEnabled = true;

    bool public isStable = false;

    bool public isPaused = false;

    bool public isDisabled = false;





    modifier nonReentrant() {
        require(!locked, "REENTRANT");
        locked = true;
        _;
        locked = false;
    }


    modifier onlyPoolFactory() {
        require(
            msg.sender == address(poolFactory)
            || msg.sender == owner(), 
            "Caller is not PoolFactory");
        _;
    }

    modifier whenNotPaused() {
        require(!isPaused, "Pool is paused");
        _;
    }

    modifier whenNotDisabled() {
        require(!isDisabled, "Pool is disabled");
        _;
    }

    modifier onlyActiveTokens() {
        require(_tokenFactory().isTokenActive(address(tokenA)), "TokenA is not active");
        require(_tokenFactory().isTokenActive(address(tokenB)), "TokenB is not active");
        _;
    }



    function setPaused(bool _isPaused) external onlyOwner {
        require(!isDisabled, "Pool pause cannot be set while isDisabled = true");
        isPaused = _isPaused;
    }

    function setDisabled(bool _isDisabled) external onlyOwner {
        isPaused = _isDisabled ? true : isPaused;
        isDisabled = _isDisabled;
    }



    function _tokenFactory() internal view returns (TokenFactory) { 
      return TokenFactory(address(PoolFactory(address(poolFactory)).tokenFactory())); 
    }



    function _feeCollector() internal view returns (address) {
        return PoolFactory(poolFactory).feeCollector();
    }



    function _swapFeeRate() internal view returns (uint256) {
        if (swapFeeRate == 0) {
            return PoolFactory(poolFactory).swapFeeRate();
        }
        return swapFeeRate;
    }



    function _lpSharePercent() internal view returns (uint256) {
        if (lpSharePercent == 0) {
            return PoolFactory(poolFactory).lpSharePercent();
        }
        return lpSharePercent;
    }



    constructor(address initialOwner) Ownable(initialOwner) {}







    function initialize(
        address tokenAAddr,
        address tokenBAddr,
        address lpTokenAddr,
        address poolFactoryAddr
    ) external onlyOwner {
        require(tokenAAddr != address(0), "Zero tokenA address");
        require(tokenBAddr != address(0), "Zero tokenB address");
        require(lpTokenAddr != address(0), "Zero lpToken address");
        require(poolFactoryAddr != address(0), "Zero pool factory address");

        poolFactory = PoolFactory(address(poolFactoryAddr));



        zapSwapFeesEnabled = true;
        isStable = false;
        isPaused = false;
        isDisabled = false;

        tokenA = Token(tokenAAddr);
        tokenB = Token(tokenBAddr);
        lpToken = Token(lpTokenAddr);
    }




    function sync() external onlyPoolFactory {
        tokenABalance = tokenA.balanceOf(address(this));
        tokenBBalance = tokenB.balanceOf(address(this));
        _updateRatios();
        emit Sync(tokenABalance, tokenBBalance);
    }



    function skim(address to) external onlyPoolFactory {
        require(to != address(0), "Invalid recipient");
        uint256 excessA = tokenA.balanceOf(address(this)) - tokenABalance;
        uint256 excessB = tokenB.balanceOf(address(this)) - tokenBBalance;

        if (excessA > 0) {
            require(tokenA.transfer(to, excessA), "TokenA skim failed");
        }
        if (excessB > 0) {
            require(tokenB.transfer(to, excessB), "TokenB skim failed");
        }

        emit Skim(to, excessA, excessB);
    }


    function _updateRatios() internal {
        aToBRatio = _getCurrentTokenRatio(true);
        bToARatio = _getCurrentTokenRatio(false);
    }




    function _updateStateVars(uint256 newTokenABalance, uint256 newTokenBBalance) internal {
        tokenABalance = newTokenABalance;
        tokenBBalance = newTokenBBalance;
        _updateRatios();
    }





    function _getCurrentTokenRatio(bool isAToB) internal view returns (decimal) {
        decimal tokenAReserve = decimal(tokenABalance);
        decimal tokenBReserve = decimal(tokenBBalance);

        if (tokenAReserve <= 0.000000000000000000 || tokenBReserve <= 0.000000000000000000) {
            return 0.000000000000000000;
        }

        if (isAToB) {
            return decimal((tokenBReserve * 1.000000000000000000) / tokenAReserve) / 1.000000000000000000;
        } else {
            return decimal((tokenAReserve * 1.000000000000000000) / tokenBReserve) / 1.000000000000000000;
        }
        return 0.000000000000000000;
    }










    function addLiquidity(
        uint256 tokenBAmount,
        uint256 maxTokenAAmount,
        uint256 deadline
    ) external whenNotPaused onlyActiveTokens returns (uint256) {
        require(tokenBAmount > 0 && maxTokenAAmount > 0, "Invalid inputs");
        require(block.timestamp <= deadline, "EXPIRED");

        uint256 totalLiquidity = lpToken.totalSupply();
        uint256 tokenAAmount;
        uint256 mintAmount;

        if (totalLiquidity > 0) {

            tokenAAmount = (tokenBAmount * tokenABalance) / tokenBBalance;
            require(maxTokenAAmount >= tokenAAmount, "Insufficient tokenA amount");

            uint256 mintAmountA = (tokenAAmount * totalLiquidity) / tokenABalance;
            uint256 mintAmountB = (tokenBAmount * totalLiquidity) / tokenBBalance;
            mintAmount = mintAmountA < mintAmountB ? mintAmountA : mintAmountB;
        } else {
            tokenAAmount = maxTokenAAmount;
            mintAmount = tokenBAmount;
        }

        lpToken.mint(msg.sender, mintAmount);
        require(tokenB.transferFrom(msg.sender, address(this), tokenBAmount), "TokenB transfer failed");
        require(tokenA.transferFrom(msg.sender, address(this), tokenAAmount), "TokenA transfer failed");

        _updateStateVars(tokenABalance + tokenAAmount, tokenBBalance + tokenBAmount);
        emit AddLiquidity(msg.sender, tokenBAmount, tokenAAmount);
        return mintAmount;
    }









    function removeLiquidity(
        uint256 lpTokenAmount,
        uint256 minTokenBAmount,
        uint256 minTokenAAmount,
        uint256 deadline
    ) external whenNotDisabled onlyActiveTokens returns (uint256, uint256) {
        require(lpTokenAmount > 0 && minTokenBAmount > 0 && minTokenAAmount > 0, "Invalid inputs");
        require(block.timestamp <= deadline, "EXPIRED");
        uint256 totalLiquidity = lpToken.totalSupply();
        require(totalLiquidity > 0, "No liquidity");
        uint256 tokenAReserve = tokenABalance;
        uint256 tokenBReserve = tokenBBalance;
        uint256 tokenBAmount = lpTokenAmount * tokenBReserve / totalLiquidity;
        uint256 tokenAAmount = lpTokenAmount * tokenAReserve / totalLiquidity;

        require(tokenBAmount >= minTokenBAmount && tokenAAmount >= minTokenAAmount, "Insufficient amounts");

        require(tokenB.transfer(msg.sender, tokenBAmount), "TokenB transfer failed");
        require(tokenA.transfer(msg.sender, tokenAAmount), "TokenA transfer failed");

        lpToken.burn(msg.sender, lpTokenAmount);
        _updateStateVars(tokenABalance - tokenAAmount, tokenBBalance - tokenBAmount);
        emit RemoveLiquidity(msg.sender, tokenBAmount, tokenAAmount);

        return (tokenBAmount, tokenAAmount);
    }









    function getInputPrice(
        uint256 inputAmount,
        uint256 inputReserve,
        uint256 outputReserve
    ) pure returns (uint256) {
        require(inputReserve > 0 && outputReserve > 0, "Invalid reserves");
        uint256 numerator = inputAmount * outputReserve;
        uint256 denominator = inputReserve + inputAmount;
        return numerator / denominator;
    }









    function swap(
        bool isAToB,
        uint256 amountIn,
        uint256 minAmountOut,
        uint256 deadline
    ) external whenNotPaused onlyActiveTokens nonReentrant returns (uint256 amountOut) {
        require(amountIn > 0 && minAmountOut > 0, "Invalid input");
        require(block.timestamp <= deadline, "EXPIRED");

        Token inputToken = isAToB ? tokenA : tokenB;
        Token outputToken = isAToB ? tokenB : tokenA;

        uint256 inputReserve = isAToB ? tokenABalance : tokenBBalance;
        uint256 outputReserve = isAToB ? tokenBBalance : tokenABalance;

        uint256 fee = (amountIn * _swapFeeRate()) / 10000;
        uint256 lpFee = (fee * _lpSharePercent()) / 10000;
        uint256 protocolFee = fee - lpFee;

        uint256 netInput = amountIn - fee;


        require(inputToken.transferFrom(msg.sender, address(this), amountIn), "Input transfer failed");


        require(inputToken.transfer(_feeCollector(), protocolFee), "Protocol fee transfer failed");

        amountOut = getInputPrice(netInput, inputReserve, outputReserve);
        require(amountOut >= minAmountOut, "Slippage check failed");

        require(outputToken.transfer(msg.sender, amountOut), "Output xfer failed");


        if (isAToB) {
            _updateStateVars(tokenABalance + amountIn - protocolFee, tokenBBalance - amountOut);
        } else {
            _updateStateVars(tokenABalance - amountOut, tokenBBalance + amountIn - protocolFee);
        }

        emit Swap(msg.sender, address(inputToken), address(outputToken), amountIn, amountOut);
    }




    function transferPoolToFactory(address newFactory) external onlyPoolFactory {
        require(newFactory != address(0), "Invalid factory address");
        poolFactory = PoolFactory(newFactory);
    }









    function setFeeParameters(
        uint256 newSwapFeeRate,
        uint256 newLpSharePercent
    ) external onlyPoolFactory {
        require(newSwapFeeRate > 0 && newSwapFeeRate <= 1000, "Invalid swap fee rate"); 
        require(newLpSharePercent > 0 && newLpSharePercent <= 10000, "Invalid LP share percent"); 

        swapFeeRate = newSwapFeeRate;
        lpSharePercent = newLpSharePercent;
    }





    function setZapSwapFeesEnabled(bool enabled) external onlyOwner {
        zapSwapFeesEnabled = enabled;
    }






    function _sqrt(uint256 y) internal pure returns (uint256 z) {
        if (y > 3) {
            z = y;
            uint256 x = y / 2 + 1;
            while (x < z) {
                z = x;
                x = (y / x + x) / 2;
            }
        } else if (y != 0) {
            z = 1;
        }
    }



    function _getOptimalSwapAmount(
        uint256 reserveIn,
        uint256 userIn,
        uint256 feeBps
    ) public internal returns (uint256) {
        require(feeBps < 10000, "Fee too high");
        uint256 a = 10000 - feeBps; 
        uint256 b = 10000;

        uint256 term1 = userIn * 4 * a * b;
        uint256 term2 = reserveIn * (a + b) * (a + b);
        uint256 term = _sqrt(reserveIn * (term1 + term2));
        uint256 numerator = term - reserveIn * (a + b);
        return numerator / (2 * a);
    }

    function addLiquiditySingleToken(
        bool isAToB,
        uint256 amountIn,
        uint256 deadline
    ) external whenNotPaused onlyActiveTokens returns (uint256 liquidityMinted) {
        require(amountIn > 0, "Invalid input");
        require(block.timestamp <= deadline, "EXPIRED");
        require(lpToken.totalSupply() > 0, "POOL_EMPTY");

        Token depositToken = isAToB ? tokenA : tokenB;


        uint256 reserveIn = isAToB ? tokenABalance : tokenBBalance;
        uint256 reserveOut = isAToB ? tokenBBalance : tokenABalance;
        uint256 feeBps = zapSwapFeesEnabled ? _swapFeeRate() : 0;
        uint256 swapAmount = _getOptimalSwapAmount(reserveIn, amountIn, feeBps);
        uint256 fee = zapSwapFeesEnabled ? (swapAmount * _swapFeeRate()) / 10000 : 0;
        uint256 lpFee = zapSwapFeesEnabled ? (fee * _lpSharePercent()) / 10000 : 0;
        uint256 protocolFee = fee - lpFee;
        uint256 netInput = swapAmount - fee;
        uint256 amountOut = getInputPrice(netInput, reserveIn, reserveOut);


        uint256 postA = isAToB ? (tokenABalance + swapAmount - protocolFee) : (tokenABalance - amountOut);
        uint256 postB = isAToB ? (tokenBBalance - amountOut) : (tokenBBalance + swapAmount - protocolFee);
        uint256 requiredA = isAToB ? (amountOut * postA) / postB : amountOut;
        uint256 requiredB = isAToB ? amountOut : (amountOut * postB) / postA;


        uint256 totalNeeded = isAToB ? (swapAmount + requiredA) : (swapAmount + requiredB);
        require(totalNeeded <= amountIn, "INSUFFICIENT_INPUT");
        require(depositToken.transferFrom(msg.sender, address(this), totalNeeded), "Transfer failed");
        if (zapSwapFeesEnabled && protocolFee > 0) {
            require(depositToken.transfer(_feeCollector(), protocolFee), "Fee failed");
        }


        uint256 totalLiquidity = lpToken.totalSupply();
        uint256 tokenAAmount = isAToB ? requiredA : amountOut;
        uint256 tokenBAmount = isAToB ? amountOut : requiredB;
        uint256 liquidityA = (tokenAAmount * totalLiquidity) / postA;
        uint256 liquidityB = (tokenBAmount * totalLiquidity) / postB;
        liquidityMinted = liquidityA < liquidityB ? liquidityA : liquidityB;
        require(liquidityMinted > 0, "Insufficient liquidity");
        lpToken.mint(msg.sender, liquidityMinted);


        if (isAToB) {
            _updateStateVars(tokenABalance + totalNeeded - protocolFee, tokenBBalance);
        } else {
            _updateStateVars(tokenABalance, tokenBBalance + totalNeeded - protocolFee);
        }

        emit AddLiquidity(msg.sender, tokenBAmount, tokenAAmount);
        return liquidityMinted;
    }

}






contract record MetalForge is Ownable {

    PriceOracle public oracle;
    address public treasurer;
    FeeCollector public feeCollector;
    Token public usdst;
    uint public WAD;





    event Initialized(address oracle, address treasurer, address feeCollector, address usdst);

    event OracleUpdated(address newOracle);
    event TreasurerUpdated(address newTreasurer);
    event FeeCollectorUpdated(address newFeeCollector);
    event UsdstUpdated(address newUsdst);

    event MetalConfigUpdated(address metalToken, bool isEnabled, uint mintCap, uint feeBps);
    event MintCapUpdated(address metalToken, uint newCap);
    event FeeBpsUpdated(address metalToken, uint newBps);
    event MetalToggled(address metalToken, bool isEnabled);

    event PayTokenUpdated(address payToken, bool isSupported);

    event MetalMinted(
        address buyer,
        address metalToken,
        address payToken,
        uint payAmount,
        uint metalAmount,
        uint metalPrice,
        uint feeAmount,
        uint totalMinted
    );





    struct MetalConfig {
        bool isEnabled;
        uint mintCap;
        uint feeBps;
    }

    mapping(address => MetalConfig) public record metalConfigs;
    mapping(address => bool) public record isSupportedPayToken;
    mapping(address => uint) public record totalMinted;






    constructor(address initialOwner) Ownable(initialOwner) {}

    function initialize(address _oracle, address _treasurer, address _feeCollector, address _usdst) external onlyOwner {
        require(_oracle != address(0), "MetalForge: invalid oracle address");
        require(_treasurer != address(0), "MetalForge: invalid treasurer address");
        require(_feeCollector != address(0), "MetalForge: invalid fee collector address");
        require(_usdst != address(0), "MetalForge: invalid usdst address");

        oracle = PriceOracle(_oracle);
        treasurer = _treasurer;
        feeCollector = FeeCollector(_feeCollector);
        usdst = Token(_usdst);
        WAD = 1e18;

        emit Initialized(_oracle, _treasurer, _feeCollector, _usdst);
    }





    function mintMetal(
        address metalToken,
        address payToken,
        uint payAmount,
        uint minMetalOut
    ) external {
        MetalConfig metalConfig = metalConfigs[metalToken];
        require(metalConfig.isEnabled, "MetalForge: metal is disabled");
        require(isSupportedPayToken[payToken], "MetalForge: payToken is not supported");
        require(payAmount > 0, "MetalForge: zero amount");

        uint feeAmount = (payAmount * metalConfig.feeBps) / 10000;
        uint principal = payAmount - feeAmount;

        uint fundsUSD;
        if (payToken == address(usdst)) {
            fundsUSD = principal;
        } else {
            uint payPrice = oracle.getAssetPrice(payToken);
            fundsUSD = (principal * payPrice) / WAD;
        }

        uint metalPrice = oracle.getAssetPrice(metalToken);
        uint metalAmount = (fundsUSD * WAD) / metalPrice;

        require(metalAmount >= minMetalOut, "MetalForge: slippage limit exceeded");
        require(totalMinted[metalToken] + metalAmount <= metalConfig.mintCap, "MetalForge: mintCap exceeded");

        totalMinted[metalToken] += metalAmount;

        IERC20(payToken).transferFrom(msg.sender, treasurer, principal);
        IERC20(payToken).transferFrom(msg.sender, address(feeCollector), feeAmount);
        Token(metalToken).mint(msg.sender, metalAmount);

        emit MetalMinted(
            msg.sender,
            metalToken,
            payToken,
            payAmount,
            metalAmount,
            metalPrice,
            feeAmount,
            totalMinted[metalToken]
        );
    }





    function setOracle(address _oracle) external onlyOwner {
        require(_oracle != address(0), "MetalForge: invalid oracle address");
        oracle = PriceOracle(_oracle);
        emit OracleUpdated(_oracle);
    }

    function setTreasurer(address _treasurer) external onlyOwner {
        require(_treasurer != address(0), "MetalForge: invalid treasurer address");
        treasurer = _treasurer;
        emit TreasurerUpdated(_treasurer);
    }

    function setFeeCollector(address _feeCollector) external onlyOwner {
        require(_feeCollector != address(0), "MetalForge: invalid fee collector address");
        feeCollector = FeeCollector(_feeCollector);
        emit FeeCollectorUpdated(_feeCollector);
    }

    function setUsdst(address _usdst) external onlyOwner {
        require(_usdst != address(0), "MetalForge: invalid usdst address");
        usdst = Token(_usdst);
        emit UsdstUpdated(_usdst);
    }
    function setMetalConfig(
        address _metalToken,
        bool _isEnabled,
        uint _mintCap,
        uint _feeBps
    ) external onlyOwner {
        require(_feeBps <= 10000, "MetalForge: feeBps exceeds 10,000");
        metalConfigs[_metalToken].isEnabled = _isEnabled;
        metalConfigs[_metalToken].mintCap = _mintCap;
        metalConfigs[_metalToken].feeBps = _feeBps;
        emit MetalConfigUpdated(_metalToken, _isEnabled, _mintCap, _feeBps);
    }

    function setPayToken(address _payToken, bool _isSupported) external onlyOwner {
        isSupportedPayToken[_payToken] = _isSupported;
        emit PayTokenUpdated(_payToken, _isSupported);
    }

    function setMintCap(address _metalToken, uint _mintCap) external onlyOwner {
        metalConfigs[_metalToken].mintCap = _mintCap;
        emit MintCapUpdated(_metalToken, _mintCap);
    }

    function setFeeBps(address _metalToken, uint _feeBps) external onlyOwner {
        require(_feeBps <= 10000, "MetalForge: feeBps exceeds 10,000");
        metalConfigs[_metalToken].feeBps = _feeBps;
        emit FeeBpsUpdated(_metalToken, _feeBps);
    }

    function setMetalEnabled(address _metalToken, bool _isEnabled) external onlyOwner {
        metalConfigs[_metalToken].isEnabled = _isEnabled;
        emit MetalToggled(_metalToken, _isEnabled);
    }


}








enum ActivityType {
    Position,  
    OneTime    
}

enum ActionType {
    Deposit,   
    Withdraw,  
    Occurred   
}

struct Action {
    address sourceContract; 
    string eventName;       
    address user;           
    uint256 amount;         
    uint256 blockNumber;    
    uint256 eventIndex;     
}

struct ActionableEvent {
    string eventName;    
    ActionType actionType; 
}

struct RewardsUserInfo {
    uint256 stake;       
    uint256 userIndex;   
}


struct Activity {
    string name;                 
    ActivityType activityType;   
    uint256 emissionRate;        
    address sourceContract;      
    ActionableEvent[] actionableEvents; 
    uint256 minAmount;           
    uint256 weightMultiplier;    
    bool directPayout;           
}


struct ActivityState {
    uint256 accRewardPerStake;   
    uint256 lastUpdateTime;      
    uint256 totalStake;          
}


contract record Rewards is Ownable {





    event ActivityIndexUpdated(uint256 indexed activityId, uint256 accRewardPerStake, uint256 totalStake);
    event UserStakeUpdated(uint256 indexed activityId, address indexed user, uint256 oldStake, uint256 newStake, uint256 pendingRewards);
    event ActivityAdded(uint256 indexed activityId, string name, uint256 emissionRate, address sourceContract);
    event EmissionRateUpdated(uint256 indexed activityId, uint256 oldRate, uint256 newRate);
    event SourceContractUpdated(uint256 indexed activityId, address oldSourceContract, address newSourceContract);
    event RewardsClaimed(address indexed user, uint256 amount);
    event DirectPayoutApplied(uint256 indexed activityId, address indexed user, uint256 amount);
    event MaxBatchSizeUpdated(uint256 oldMaxBatchSize, uint256 newMaxBatchSize);
    event ActivityMinAmountUpdated(uint256 indexed activityId, uint256 oldMinAmount, uint256 newMinAmount);
    event ActivityWeightUpdated(uint256 indexed activityId, uint256 oldWeight, uint256 newWeight);
    event SeasonAnnouncement(uint256 indexed seasonId, string seasonName, uint256 timestamp);
    event ActionProcessed(
        uint256 indexed activityId,
        address indexed user,
        address indexed sourceContract,
        string eventName,
        ActionType actionType,
        uint256 amount,
        uint256 blockNumber,
        uint256 eventIndex
    );
    event ActionFailed(
        address indexed sourceContract,
        address indexed user,
        string eventName,
        uint256 blockNumber,
        uint256 eventIndex,
        string reason
    );
    event ActivityNameUpdated(uint256 indexed activityId, string newName);






    uint256 public PRECISION_MULTIPLIER = 1e18;






    Token public rewardToken;


    mapping(uint256 => Activity) public record activities;


    mapping(uint256 => ActivityState) public record activityStates;


    uint256[] public activityIds;


    uint256 public nextActivityId = 1;


    uint256 public totalRewardsEmission;


    mapping(address => mapping(uint256 => RewardsUserInfo)) public record userInfo;


    mapping(address => uint256) public record unclaimedRewards;






    struct EventInfo {
        uint256 activityId;  
        ActionType actionType;
    }



    mapping(address => mapping(string => EventInfo)) public record sourceEventInfo;








    mapping(string => bool) public record processedEvents;


    uint256 public highestBlockSeen;






    uint256 public maxBatchSize = 100;


    uint256 public currentSeason = 1;





    constructor(address initialOwner) Ownable(initialOwner) { }

    function initialize(address _rewardToken) external onlyOwner {
        require(_rewardToken != address(0), "Invalid reward token address");
        rewardToken = Token(_rewardToken);
        PRECISION_MULTIPLIER = 1e18;
    }





    
    function massUpdateActivitiesIndices() public {
        for (uint256 i = 0; i < activityIds.length; i++) {
            _updateActivityIndex(activityIds[i]);
        }
    }

    
    function addPositionActivity(
        string  name,
        uint256 emissionRate,
        address sourceContract,
        ActionableEvent[]  actionableEvents
    ) external onlyOwner returns (uint256) {
        require(actionableEvents.length > 0, "At least one actionable event required");
        return _addActivity(name, ActivityType.Position, emissionRate, sourceContract, actionableEvents, false);
    }

    
    function addOneTimeActivity(
        string  name,
        uint256 emissionRate,
        address sourceContract,
        string  eventName
    ) external onlyOwner returns (uint256) {
        ActionableEvent[]  actionableEvents = new ActionableEvent[](1);
        actionableEvents[0] = ActionableEvent(eventName, ActionType.Occurred);
        return _addActivity(name, ActivityType.OneTime, emissionRate, sourceContract, actionableEvents, false);
    }

    
    function addOneTimeDirectPayoutActivity(
        string  name,
        address sourceContract,
        string  eventName
    ) external onlyOwner returns (uint256) {
        ActionableEvent[]  actionableEvents = new ActionableEvent[](1);
        actionableEvents[0] = ActionableEvent(eventName, ActionType.Occurred);
        return _addActivity(name, ActivityType.OneTime, 0, sourceContract, actionableEvents, true);
    }

    
    function addPositionActivitySimple(
        string  name,
        uint256 emissionRate,
        address sourceContract,
        string  depositEventName,
        string  withdrawEventName
    ) external onlyOwner returns (uint256) {
        ActionableEvent[]  actionableEvents = new ActionableEvent[](2);
        actionableEvents[0] = ActionableEvent(depositEventName, ActionType.Deposit);
        actionableEvents[1] = ActionableEvent(withdrawEventName, ActionType.Withdraw);
        return _addActivity(name, ActivityType.Position, emissionRate, sourceContract, actionableEvents, false);
    }

    
    function setEmissionRate(uint256 activityId, uint256 newEmissionRate) external onlyOwner {
        Activity storage activity = activities[activityId];
        require(activity.sourceContract != address(0), "Activity does not exist");


        _updateActivityIndex(activityId);

        uint256 oldRate = activity.emissionRate;
        activity.emissionRate = newEmissionRate;


        totalRewardsEmission = totalRewardsEmission - oldRate + newEmissionRate;

        emit EmissionRateUpdated(activityId, oldRate, newEmissionRate);
    }

    
    function setActivityName(uint256 activityId, string newName) external onlyOwner {
        Activity storage activity = activities[activityId];
        require(activity.sourceContract != address(0), "Activity does not exist");
        activity.name = newName;
        emit ActivityNameUpdated(activityId, newName);
    }

    
    function setSourceContract(uint256 activityId, address newSourceContract) external onlyOwner {
        Activity storage activity = activities[activityId];
        require(activity.sourceContract != address(0), "Activity does not exist");
        require(newSourceContract != address(0), "Invalid source contract address");

        address oldSourceContract = activity.sourceContract;


        for (uint256 removeIdx = 0; removeIdx < activity.actionableEvents.length; removeIdx++) {
            string  evt = activity.actionableEvents[removeIdx].eventName;
            delete sourceEventInfo[oldSourceContract][evt].activityId;
            delete sourceEventInfo[oldSourceContract][evt].actionType;
        }


        for (uint256 checkIdx = 0; checkIdx < activity.actionableEvents.length; checkIdx++) {
            string  evt = activity.actionableEvents[checkIdx].eventName;
            EventInfo storage existing = sourceEventInfo[newSourceContract][evt];
            require(
                existing.activityId == 0 || existing.activityId == activityId,
                "Event already used by another activity for this sourceContract"
            );
        }


        activity.sourceContract = newSourceContract;


        for (uint256 j = 0; j < activity.actionableEvents.length; j++) {
            ActionableEvent  ae = activity.actionableEvents[j];
            sourceEventInfo[newSourceContract][ae.eventName] = EventInfo(activityId, ae.actionType);
        }

        emit SourceContractUpdated(activityId, oldSourceContract, newSourceContract);
    }

    
    function setMaxBatchSize(uint256 newMaxBatchSize) external onlyOwner {
        require(newMaxBatchSize > 0, "Batch size must be greater than 0");

        uint256 oldMaxBatchSize = maxBatchSize;
        maxBatchSize = newMaxBatchSize;

        emit MaxBatchSizeUpdated(oldMaxBatchSize, newMaxBatchSize);
    }

    
    function setActivityMinAmount(uint256 activityId, uint256 newMinAmount) external onlyOwner {
        Activity storage activity = activities[activityId];
        require(activity.sourceContract != address(0), "Activity does not exist");

        uint256 oldMinAmount = activity.minAmount;
        activity.minAmount = newMinAmount;

        emit ActivityMinAmountUpdated(activityId, oldMinAmount, newMinAmount);
    }

    
    function setActivityWeight(uint256 activityId, uint256 newWeight) external onlyOwner {
        Activity storage activity = activities[activityId];
        require(activity.sourceContract != address(0), "Activity does not exist");
        require(activity.activityType == ActivityType.OneTime, "Only for OneTime activities");
        require(newWeight > 0, "Weight must be > 0");

        uint256 oldWeight = activity.weightMultiplier;
        activity.weightMultiplier = newWeight;

        emit ActivityWeightUpdated(activityId, oldWeight, newWeight);
    }

    
    function announceNewSeason(string  seasonName) external onlyOwner {



        massUpdateActivitiesIndices();


        currentSeason++;

        emit SeasonAnnouncement(currentSeason, seasonName, block.timestamp);
    }

    
    function setPositionActivityEvents(
        uint256 activityId,
        ActionableEvent[]  newActionableEvents
    ) external onlyOwner {
        Activity storage activity = activities[activityId];
        require(activity.sourceContract != address(0), "Activity does not exist");
        require(activity.activityType == ActivityType.Position, "Only for Position activities");

        ActivityState storage state = activityStates[activityId];
        require(state.totalStake == 0, "Cannot change events while activity has stakes");
        require(newActionableEvents.length > 0, "At least one actionable event required");

        address sourceContract = activity.sourceContract;


        for (uint256 evtIdx = 0; evtIdx < newActionableEvents.length; evtIdx++) {
            EventInfo storage existingInfo = sourceEventInfo[sourceContract][newActionableEvents[evtIdx].eventName];
            require(
                existingInfo.activityId == 0 || existingInfo.activityId == activityId,
                "Event name already exists for this source contract"
            );
        }


        for (uint256 typeIdx = 0; typeIdx < newActionableEvents.length; typeIdx++) {
            require(
                newActionableEvents[typeIdx].actionType == ActionType.Deposit ||
                newActionableEvents[typeIdx].actionType == ActionType.Withdraw,
                "Position activity cannot use Occurred action type"
            );
        }


        for (uint256 oldIdx = 0; oldIdx < activity.actionableEvents.length; oldIdx++) {
            delete sourceEventInfo[sourceContract][activity.actionableEvents[oldIdx].eventName].activityId;
            delete sourceEventInfo[sourceContract][activity.actionableEvents[oldIdx].eventName].actionType;
        }



        activity.actionableEvents = newActionableEvents;


        for (uint256 j = 0; j < newActionableEvents.length; j++) {
            sourceEventInfo[sourceContract][newActionableEvents[j].eventName] = EventInfo(activityId, newActionableEvents[j].actionType);
        }
    }

    
    function setPositionActivityEventsSimple(
        uint256 activityId,
        string depositEventName,
        string withdrawEventName
    ) external onlyOwner {
        Activity storage activity = activities[activityId];
        require(activity.sourceContract != address(0), "Activity does not exist");
        require(activity.activityType == ActivityType.Position, "Only for Position activities");

        ActivityState storage state = activityStates[activityId];
        require(state.totalStake == 0, "Cannot change events while activity has stakes");

        address sourceContract = activity.sourceContract;


        EventInfo storage depositInfo = sourceEventInfo[sourceContract][depositEventName];
        require(
            depositInfo.activityId == 0 || depositInfo.activityId == activityId,
            "Deposit event name already exists for this source contract"
        );
        EventInfo storage withdrawInfo = sourceEventInfo[sourceContract][withdrawEventName];
        require(
            withdrawInfo.activityId == 0 || withdrawInfo.activityId == activityId,
            "Withdraw event name already exists for this source contract"
        );


        for (uint256 oldIdx = 0; oldIdx < activity.actionableEvents.length; oldIdx++) {
            delete sourceEventInfo[sourceContract][activity.actionableEvents[oldIdx].eventName].activityId;
            delete sourceEventInfo[sourceContract][activity.actionableEvents[oldIdx].eventName].actionType;
        }


        ActionableEvent[] newActionableEvents = new ActionableEvent[](2);
        newActionableEvents[0] = ActionableEvent(depositEventName, ActionType.Deposit);
        newActionableEvents[1] = ActionableEvent(withdrawEventName, ActionType.Withdraw);


        activity.actionableEvents = newActionableEvents;


        sourceEventInfo[sourceContract][depositEventName] = EventInfo(activityId, ActionType.Deposit);
        sourceEventInfo[sourceContract][withdrawEventName] = EventInfo(activityId, ActionType.Withdraw);
    }

    
    function setOneTimeActivityEvent(
        uint256 activityId,
        string  newEventName
    ) external onlyOwner {
        Activity storage activity = activities[activityId];
        require(activity.sourceContract != address(0), "Activity does not exist");
        require(activity.activityType == ActivityType.OneTime, "Only for OneTime activities");

        ActivityState storage state = activityStates[activityId];
        require(state.totalStake == 0, "Cannot change events while activity has stakes");
        require(bytes(newEventName).length > 0, "Event name cannot be empty");

        address sourceContract = activity.sourceContract;


        EventInfo storage existingInfo = sourceEventInfo[sourceContract][newEventName];
        require(
            existingInfo.activityId == 0 || existingInfo.activityId == activityId,
            "Event name already exists for this source contract"
        );


        string  oldEventName = activity.actionableEvents[0].eventName;
        delete sourceEventInfo[sourceContract][oldEventName].activityId;
        delete sourceEventInfo[sourceContract][oldEventName].actionType;


        activity.actionableEvents[0].eventName = newEventName;


        sourceEventInfo[sourceContract][newEventName] = EventInfo(activityId, ActionType.Occurred);
    }

    
    function claimRewards(uint256[] calldata activityIdsToSettle) external {
        address user = msg.sender;


        for (uint256 i = 0; i < activityIdsToSettle.length; i++) {
            _settlePendingRewards(activityIdsToSettle[i], user);
        }


        uint256 totalRewards = unclaimedRewards[user];
        require(totalRewards > 0, "No rewards to claim");


        require(rewardToken.balanceOf(address(this)) >= totalRewards, "Insufficient reward tokens");


        unclaimedRewards[user] = 0;
        rewardToken.transfer(user, totalRewards);

        emit RewardsClaimed(user, totalRewards);
    }

    
    function claimAllRewards() external {
        address user = msg.sender;


        for (uint256 i = 0; i < activityIds.length; i++) {
            _settlePendingRewards(activityIds[i], user);
        }


        uint256 totalRewards = unclaimedRewards[user];
        require(totalRewards > 0, "No rewards to claim");


        require(rewardToken.balanceOf(address(this)) >= totalRewards, "Insufficient reward tokens");


        unclaimedRewards[user] = 0;
        rewardToken.transfer(user, totalRewards);

        emit RewardsClaimed(user, totalRewards);
    }

    
    function handleAction(
        address sourceContract,
        string calldata eventName,
        address user,
        uint256 amount,
        uint256 blockNumber,
        uint256 eventIndex
    ) external onlyOwner {
        Action  action = Action({
            sourceContract: sourceContract,
            eventName: eventName,
            user: user,
            amount: amount,
            blockNumber: blockNumber,
            eventIndex: eventIndex
        });
        _handleAction(action);
    }

    
    function batchHandleAction(
        address[] calldata sourceContracts,
        string[] calldata eventNames,
        address[] calldata users,
        uint256[] calldata amounts,
        uint256[] calldata blockNumbers,
        uint256[] calldata eventIndexes
    ) external onlyOwner {

        if (maxBatchSize == 0) {
            maxBatchSize = 100;
        }
        require(sourceContracts.length <= maxBatchSize, "Batch too large");
        require(
            sourceContracts.length == eventNames.length &&
            eventNames.length == users.length &&
            users.length == amounts.length &&
            amounts.length == blockNumbers.length &&
            blockNumbers.length == eventIndexes.length,
            "Array length mismatch"
        );

        for (uint256 i = 0; i < sourceContracts.length; i++) {
            try {
                Action action = Action({
                    sourceContract: sourceContracts[i],
                    eventName: eventNames[i],
                    user: users[i],
                    amount: amounts[i],
                    blockNumber: blockNumbers[i],
                    eventIndex: eventIndexes[i]
                });
                _handleAction(action);
            } catch {
                emit ActionFailed(sourceContracts[i], users[i], eventNames[i], blockNumbers[i], eventIndexes[i], "Action failed");
            }
        }
    }





    
    function _addActivity(
        string  name,
        ActivityType activityType,
        uint256 emissionRate,
        address sourceContract,
        ActionableEvent[]  actionableEvents,
        bool directPayout
    ) internal returns (uint256) {
        require(sourceContract != address(0), "Invalid source contract address");
        require(bytes(name).length > 0, "Name cannot be empty");
        require(!directPayout || activityType == ActivityType.OneTime, "Direct payout only for OneTime");
        require(!directPayout || emissionRate == 0, "Direct payout must have zero emission rate");


        for (uint256 evtIdx = 0; evtIdx < actionableEvents.length; evtIdx++) {
            require(
                sourceEventInfo[sourceContract][actionableEvents[evtIdx].eventName].activityId == 0,
                "Event name already exists for this source contract"
            );
        }


        if (activityType == ActivityType.Position) {
            for (uint256 posIdx = 0; posIdx < actionableEvents.length; posIdx++) {
                require(
                    actionableEvents[posIdx].actionType == ActionType.Deposit ||
                    actionableEvents[posIdx].actionType == ActionType.Withdraw,
                    "Position activity cannot use Occurred action type"
                );
            }
        }

        if (activityType == ActivityType.OneTime) {
            for (uint256 oneIdx = 0; oneIdx < actionableEvents.length; oneIdx++) {
                require(
                    actionableEvents[oneIdx].actionType == ActionType.Occurred,
                    "OneTime activity must use Occurred action type"
                );
            }
        }



        if (nextActivityId == 0) {
            nextActivityId = 1;
        }
        uint256 activityId = nextActivityId;
        nextActivityId++;


        Activity storage activity = activities[activityId];
        activity.name = name;
        activity.activityType = activityType;
        activity.emissionRate = emissionRate;
        activity.sourceContract = sourceContract;
        activity.minAmount = 0; 
        activity.weightMultiplier = 1e18; 
        activity.directPayout = directPayout;


        ActivityState storage state = activityStates[activityId];
        state.accRewardPerStake = 0;
        state.lastUpdateTime = block.timestamp;
        state.totalStake = 0;


        for (uint256 regIdx = 0; regIdx < actionableEvents.length; regIdx++) {
            activity.actionableEvents.push(actionableEvents[regIdx]);
            sourceEventInfo[sourceContract][actionableEvents[regIdx].eventName] = EventInfo(activityId, actionableEvents[regIdx].actionType);
        }

        activityIds.push(activityId);


        totalRewardsEmission += emissionRate;

        emit ActivityAdded(activityId, name, emissionRate, sourceContract);

        return activityId;
    }

    
    function _handleAction(Action calldata action) internal {






        EventInfo storage eventInfo = sourceEventInfo[action.sourceContract][action.eventName];
        require(eventInfo.activityId != 0, "Activity not found for source/event");

        uint256 activityId = eventInfo.activityId;
        ActionType actionType = eventInfo.actionType;

        Activity storage activity = activities[activityId];      
        ActivityState storage state = activityStates[activityId]; 


        require(action.user != address(0), "Invalid user");





        if (activity.directPayout) {


            if (action.amount == 0) return;
            if (activity.minAmount > 0 && action.amount < activity.minAmount) return;

            unclaimedRewards[action.user] += action.amount;
            emit DirectPayoutApplied(activityId, action.user, action.amount);
            return;
        }








        string eventHash = keccak256(action.blockNumber, action.eventIndex);


        if (processedEvents[eventHash]) {

            return;
        }


        processedEvents[eventHash] = true;


        if (action.blockNumber > highestBlockSeen) {
            highestBlockSeen = action.blockNumber;
        }


        if (activity.activityType == ActivityType.OneTime) {
            require(actionType == ActionType.Occurred, "Invalid action for OneTime activity");
        }


        if (action.amount == 0) {


            return;
        }


        if (activity.minAmount > 0 && action.amount < activity.minAmount) {

            return;
        }






        if (actionType == ActionType.Deposit || actionType == ActionType.Withdraw) {
            require(activity.activityType == ActivityType.Position, "Only for Position activities");
        } else {
            require(activity.activityType == ActivityType.OneTime, "Only for OneTime activities");
        }


        emit ActionProcessed(
            activityId,
            action.user,
            action.sourceContract,
            action.eventName,
            actionType,
            action.amount,
            action.blockNumber,
            action.eventIndex
        );


        bool isIncrease = (actionType != ActionType.Withdraw);


        _updateActivityIndex(activityId);


        RewardsUserInfo storage userState = userInfo[action.user][activityId];
        uint256 oldStake = userState.stake;
        uint256 pendingRewards = 0;

        if (oldStake > 0) {

            uint256 indexDelta = state.accRewardPerStake - userState.userIndex;
            pendingRewards = (oldStake * indexDelta) / PRECISION_MULTIPLIER;

            if (pendingRewards > 0) {
                unclaimedRewards[action.user] += pendingRewards;
            }
        }


        uint256 newStake;

        if (activity.activityType == ActivityType.OneTime) {




            uint256 weighted = (action.amount * activity.weightMultiplier) / PRECISION_MULTIPLIER;
            newStake = oldStake + weighted;
        } else {

            if (isIncrease) {
                newStake = oldStake + action.amount;
            } else {


                if (oldStake >= action.amount) {
                    newStake = oldStake - action.amount;
                } else {


                    newStake = 0;
                }
            }
        }


        userState.stake = newStake;
        userState.userIndex = state.accRewardPerStake;


        state.totalStake = state.totalStake + newStake - oldStake;

        emit UserStakeUpdated(activityId, action.user, oldStake, newStake, pendingRewards);
    }

    
    function _settlePendingRewards(uint256 activityId, address user) internal {

        _updateActivityIndex(activityId);

        ActivityState storage state = activityStates[activityId];
        RewardsUserInfo storage userState = userInfo[user][activityId];
        uint256 userStake = userState.stake;

        if (userStake > 0) {

            uint256 indexDelta = state.accRewardPerStake - userState.userIndex;
            uint256 pending = (userStake * indexDelta) / PRECISION_MULTIPLIER;

            if (pending > 0) {
                unclaimedRewards[user] += pending;
            }


            userState.userIndex = state.accRewardPerStake;
        }
    }

    
    function _updateActivityIndex(uint256 activityId) internal {
        Activity storage activity = activities[activityId];      
        ActivityState storage state = activityStates[activityId]; 


        if (block.timestamp <= state.lastUpdateTime) {
            return;
        }


        if (state.totalStake == 0) {
            state.lastUpdateTime = block.timestamp;
            return;
        }


        uint256 dt = block.timestamp - state.lastUpdateTime;


        uint256 reward = activity.emissionRate * dt;


        state.accRewardPerStake += (reward * PRECISION_MULTIPLIER) / state.totalStake;
        state.lastUpdateTime = block.timestamp;

        emit ActivityIndexUpdated(activityId, state.accRewardPerStake, state.totalStake);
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


        mToken.mint(user, mintAmount);

        emit Deposited(user, amount, mintAmount);
    }

    function depositOnBehalfOf(address recipient, uint amount, uint mintAmount, address depositor) external onlyLendingPool {
        require(recipient != address(0) && amount > 0 && mintAmount > 0 && depositor != address(0), "Invalid deposit");
        require(address(mToken) != address(0), "mToken not set");

        address asset = _getAsset();


        require(IERC20(asset).transferFrom(depositor, address(this), amount), "Transfer failed");


        mToken.mint(recipient, mintAmount);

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


        mToken.burn(user, mTokenAmount);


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









    function stake(uint assetsIn, uint minSharesOut) external onlyActiveToken(asset) onlyActiveToken(sToken) returns (uint sharesOut) {
        require(assetsIn > 0, "SM:zero");
        uint s = totalShares();
        uint beforeBal = totalAssets();

        if (s == 0) {
            require(beforeBal == 0, "SM:init stray funds"); 
        } else {
            require(beforeBal > 0, "SM:price=0");  
        }

        uint256 bal = IERC20(asset).balanceOf(address(this));
        require(IERC20(asset).transferFrom(msg.sender, address(this), assetsIn), "SM: stake transfer failed");
        uint256 delta = IERC20(asset).balanceOf(address(this)) - bal;
        require(delta > 0, "SM:no delta");
        _managedAssets += delta;

        sharesOut = (s == 0) ? delta : (delta * s) / beforeBal;
        require(sharesOut > 0, "SM:dust");
        require(sharesOut >= minSharesOut, "SM:slippage");

        Token(sToken).mint(msg.sender, sharesOut);


        cooldownStart[msg.sender] = 0;

        emit Staked(msg.sender, delta, sharesOut);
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


        Token(sToken).burn(msg.sender, sharesIn);

        uint256 bal = IERC20(asset).balanceOf(address(this));
        require(IERC20(asset).transfer(msg.sender, assetsOut), "SM: redeem transfer failed");
        uint256 delta = bal - IERC20(asset).balanceOf(address(this));
        require(delta > 0, "SM:no delta");
        _managedAssets -= delta;

        if (IERC20(sToken).balanceOf(msg.sender) == 0) cooldownStart[msg.sender] = 0;

        emit Redeemed(msg.sender, sharesIn, delta);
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





    
    function depositLiquidity(uint amount) external onlyTokenFactory(borrowableAsset) {
        require(amount > 0, "Invalid amount");
        require(mToken != address(0), "mToken not set");


        _accrue();


        uint exchangeRate = getExchangeRate();
        require(exchangeRate > 0, "Invalid rate");
        uint mTokenAmount = (amount * 1e18) / exchangeRate;
        require(mTokenAmount > 0, "Mint calc");


        LiquidityPool(_liquidityPool()).deposit(amount, mTokenAmount, msg.sender);


        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
        emit Deposited(msg.sender, borrowableAsset, amount);
    }

    
    function depositLiquidityOnBehalfOf(address user, uint amount) external onlyTokenFactory(borrowableAsset) {
        require(mToken != address(0), "mToken not set");
        require(amount > 0, "Invalid amount");
        require(user != address(0), "Invalid user address");
        require(user != msg.sender, "Please call depositLiquidity instead");


        _accrue();


        uint exchangeRate = getExchangeRate();
        require(exchangeRate > 0, "Invalid rate");
        uint mTokenAmount = (amount * 1e18) / exchangeRate;
        require(mTokenAmount > 0, "Mint calc");


        LiquidityPool(_liquidityPool()).depositOnBehalfOf(user, amount, mTokenAmount, msg.sender);


        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
        emit DepositedOnBehalfOf(msg.sender, user, borrowableAsset, amount);
        emit Deposited(user, borrowableAsset, amount); 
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





    
    function supplyCollateral(address asset, uint amount) external onlyTokenFactory(asset) {
        require(amount > 0, "Invalid amount");


        AssetConfig memory config = assetConfigs[asset];
        require(config.ltv > 0, "Asset not configured as collateral");
        require(config.liquidationThreshold > 0, "Asset missing liquidation threshold");
        require(config.liquidationBonus >= 10000, "Asset missing liquidation bonus");



        CollateralVault(_collateralVault()).addCollateral(msg.sender, asset, amount);

        emit SuppliedCollateral(msg.sender, asset, amount);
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





    
    function borrow(uint amount) external whenNotPaused onlyTokenFactory(borrowableAsset) {
        require(amount > 0, "Invalid amount");


        _accrue();
        _checkDebtLimits(amount);


        uint maxBorrowAmount = calculateMaxBorrowingPower(msg.sender, address(0), 0);
        uint currentOwed = getUserDebt(msg.sender); 
        require(currentOwed + amount <= maxBorrowAmount, "Insufficient collateral for borrow");


        LoanInfo storage loan = userLoan[msg.sender];
        uint scaledAdd = (amount * RAY + borrowIndex - 1) / borrowIndex;
        require(scaledAdd > 0, "Insufficient loan amount");
        loan.scaledDebt += scaledAdd;
        loan.lastUpdated = block.timestamp;
        totalScaledDebt += scaledAdd;


        LiquidityPool(_liquidityPool()).borrow(amount, msg.sender);


        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
        emit Borrowed(msg.sender, borrowableAsset, amount);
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

    
    function borrowMax() external whenNotPaused onlyTokenFactory(borrowableAsset) returns (uint amountBorrowed) {

        _accrue();

        uint maxBorrowAmount = calculateMaxBorrowingPower(msg.sender, address(0), 0);
        uint currentOwed = getUserDebt(msg.sender);
        require(maxBorrowAmount > currentOwed, "No borrowing power");

        uint available = maxBorrowAmount - currentOwed;

        amountBorrowed = available > 1 ? (available - 1) : 0;
        require(amountBorrowed > 0, "No borrowing power");

        _checkDebtLimits(amountBorrowed);


        LoanInfo storage loan = userLoan[msg.sender];
        uint scaledAdd = (amountBorrowed * RAY + borrowIndex - 1) / borrowIndex;
        require(scaledAdd > 0, "Insufficient loan amount");
        loan.scaledDebt += scaledAdd;
        loan.lastUpdated = block.timestamp;
        totalScaledDebt += scaledAdd;


        LiquidityPool(_liquidityPool()).borrow(amountBorrowed, msg.sender);

        emit ExchangeRateUpdated(borrowableAsset, getExchangeRate());
        emit Borrowed(msg.sender, borrowableAsset, amountBorrowed);
        return amountBorrowed;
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







contract record PoolConfigurator is Ownable {

    LendingRegistry public registry;

    event AssetConfigured(address indexed asset, uint ltv, uint liquidationThreshold, uint liquidationBonus, uint interestRate, uint reserveFactor, uint perSecondFactorRAY);

    constructor(address initialOwner) Ownable(initialOwner) { }

    function initialize(address _registry) external onlyOwner {
        require(_registry != address(0), "Invalid registry");
        registry = LendingRegistry(_registry);
    }

    

    function initializeProtocol(
        address lendingPool,
        address liquidityPool,
        address collateralVault,
        address rateStrategy,
        address priceOracle,
        address tokenFactory,
        address[] calldata assets,
        uint[] calldata ltvs,
        uint[] calldata liquidationThresholds,
        uint[] calldata liquidationBonuses,
        uint[] calldata interestRates,
        uint[] calldata reserveFactors,
        uint[] calldata perSecondFactorsRAY,
        uint debtCeilingAssetUnits,
        uint debtCeilingUSD,
        uint safetyShareBps
    ) external onlyOwner {

        registry.setAllComponents(lendingPool, liquidityPool, collateralVault, rateStrategy, priceOracle);


        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.setTokenFactory(tokenFactory);


        pool.setDebtCeilings(debtCeilingAssetUnits, debtCeilingUSD);
        pool.setSafetyShareBps(safetyShareBps);


        if (assets.length > 0) {

            require(ltvs.length == assets.length, "LTVs length mismatch");
            require(liquidationThresholds.length == assets.length, "Liquidation thresholds length mismatch");
            require(liquidationBonuses.length == assets.length, "Liquidation bonuses length mismatch");
            require(interestRates.length == assets.length, "Interest rates length mismatch");
            require(reserveFactors.length == assets.length, "Reserve factors length mismatch");
            require(perSecondFactorsRAY.length == assets.length, "per-second factors length mismatch");

            for (uint i = 0; i < assets.length; i++) {
                pool.configureAsset(
                    assets[i],
                    ltvs[i],
                    liquidationThresholds[i],
                    liquidationBonuses[i],
                    interestRates[i],
                    reserveFactors[i],
                    perSecondFactorsRAY[i]
                );
                emit AssetConfigured(assets[i], ltvs[i], liquidationThresholds[i], liquidationBonuses[i], interestRates[i],reserveFactors[i],perSecondFactorsRAY[i]) ;
            }
        }
    }

    
    function configureAssets(
        address[] calldata assets,
        uint[] calldata ltvs,
        uint[] calldata liquidationThresholds,
        uint[] calldata liquidationBonuses,
        uint[] calldata interestRates,
        uint[] calldata reserveFactors,
        uint[] calldata perSecondFactorsRAY
    ) external onlyOwner {

        require(assets.length > 0, "No assets provided");
        require(ltvs.length == assets.length, "LTVs length mismatch");
        require(liquidationThresholds.length == assets.length, "Liquidation thresholds length mismatch");
        require(liquidationBonuses.length == assets.length, "Liquidation bonuses length mismatch");
        require(interestRates.length == assets.length, "Interest rates length mismatch");
        require(reserveFactors.length == assets.length, "Reserve factors length mismatch");
        require(perSecondFactorsRAY.length == assets.length, "per-second factors length mismatch");

        for (uint i = 0; i < assets.length; i++) {
            LendingPool pool = LendingPool(registry.getLendingPool());
            pool.configureAsset(
                assets[i],
                ltvs[i],
                liquidationThresholds[i],
                liquidationBonuses[i],
                interestRates[i],
                reserveFactors[i],
                perSecondFactorsRAY[i]
            );
            emit AssetConfigured(assets[i], ltvs[i], liquidationThresholds[i], liquidationBonuses[i], interestRates[i], reserveFactors[i], perSecondFactorsRAY[i]);
        }
    }

    
    function configureAsset(
        address asset,
        uint ltv,
        uint liquidationThreshold,
        uint liquidationBonus,
        uint interestRate,
        uint reserveFactor,
        uint perSecondFactorRAY
    ) external onlyOwner {
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.configureAsset(asset, ltv, liquidationThreshold, liquidationBonus, interestRate, reserveFactor, perSecondFactorRAY);
        emit AssetConfigured(asset, ltv, liquidationThreshold, liquidationBonus, interestRate, reserveFactor, perSecondFactorRAY);
    }

    
    function getAssetConfig(address asset) external view returns (uint, uint, uint, uint, uint, uint) {
        LendingPool pool = LendingPool(registry.getLendingPool());
        return pool.getAssetConfig(asset);
    }

    
    function setTokenFactory(address _tokenFactory) external onlyOwner {
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.setTokenFactory(_tokenFactory);
    }

    
    function setFeeCollector(address _feeCollector) external onlyOwner {
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.setFeeCollector(_feeCollector);
    }

    
    function setSafetyModule(address _safetyModule) external onlyOwner {
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.setSafetyModule(_safetyModule);
    }


    function setBorrowableAsset(address asset) external onlyOwner {
        require(asset != address(0), "Invalid asset address");
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.setBorrowableAsset(asset);
    }


    function setMToken(address mToken) external onlyOwner {
        require(mToken != address(0), "Invalid mToken address");
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.setMToken(mToken);
    }


    function setDebtCeilings(uint assetUnits, uint usdValue) external onlyOwner {
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.setDebtCeilings(assetUnits, usdValue);
    }


    function setSafetyShareBps(uint bps) external onlyOwner {
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.setSafetyShareBps(bps);
    }


    function setLendingPool(address _lendingPool) external onlyOwner {
        require(_lendingPool != address(0), "Invalid lendingPool address");
        registry.setLendingPool(_lendingPool);
    }
    function setLiquidityPool(address _liquidityPool) external onlyOwner {
        require(_liquidityPool != address(0), "Invalid liquidityPool address");
        registry.setLiquidityPool(_liquidityPool);
    }
    function setCollateralVault(address _collateralVault) external onlyOwner {
        require(_collateralVault != address(0), "Invalid collateralVault address");
        registry.setCollateralVault(_collateralVault);
    }
    function setRateStrategy(address _rateStrategy) external onlyOwner {
        require(_rateStrategy != address(0), "Invalid rateStrategy address");
        registry.setRateStrategy(_rateStrategy);
    }
    function setPriceOracle(address _priceOracle) external onlyOwner {
        require(_priceOracle != address(0), "Invalid priceOracle address");
        registry.setPriceOracle(_priceOracle);
    }

    
    function sweepReserves(uint amount) external onlyOwner {
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.sweepReserves(amount);
    }


    function writeOffBadDebtWithHaircut(uint amount, string calldata reason) external onlyOwner {
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.writeOffBadDebtWithHaircut(amount, reason);
    }


    function writeOffBadDebtFromReserves(uint amount) external onlyOwner {
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.writeOffBadDebtFromReserves(amount);
    }


    function recognizeBadDebt(address borrower) external onlyOwner {
        LendingPool pool = LendingPool(registry.getLendingPool());
        pool.recognizeBadDebt(borrower);
    }

}











contract record SaveUSDSTVault is ERC20, Ownable, Pausable {
    address public assetToken;
    bool public vaultInitialized;
    uint8 private _underlyingDecimals;
    uint256 private _managedAssets;

    event VaultInitialized(address indexed assetToken, string name, string symbol);
    event RewardNotified(address indexed sender, uint256 amount);
    event Deposit(address indexed caller, address indexed owner, uint256 assets, uint256 shares);
    event Withdraw(address indexed caller, address indexed receiver, address indexed owner, uint256 assets, uint256 shares);

    constructor(address initialOwner)
        Ownable(initialOwner)
        ERC20("", "")
    {}

    function initialize(address _assetToken, string name_, string symbol_) external onlyOwner {
        require(!vaultInitialized, "SaveUSDST: already initialized");
        require(_assetToken != address(0), "SaveUSDST: asset=0");
        require(_assetToken != address(this), "SaveUSDST: invalid asset");

        __ERC20_init(name_, symbol_);

        assetToken = _assetToken;
        _underlyingDecimals = _tryGetAssetDecimals(_assetToken);
        vaultInitialized = true;

        emit VaultInitialized(_assetToken, name_, symbol_);
    }

    function decimals() public view override returns (uint8) {
        if (!vaultInitialized) return 18;
        return _underlyingDecimals;
    }

    function asset() public view returns (address) {
        _requireInitialized();
        return assetToken;
    }

    function totalAssets() public view returns (uint256) {
        _requireInitialized();

        return _managedAssets;
    }

    function managedAssets() external view returns (uint256) {
        return totalAssets();
    }

    function convertToShares(uint256 assets) public view returns (uint256) {
        return _convertToShares(assets, false);
    }

    function convertToAssets(uint256 shares) public view returns (uint256) {
        return _convertToAssets(shares, false);
    }

    function maxDeposit(address) public view returns (uint256) {
        if (!vaultInitialized || paused()) return 0;
        return 2 ** 256 - 1;
    }

    function maxMint(address) public view returns (uint256) {
        if (!vaultInitialized || paused()) return 0;
        return 2 ** 256 - 1;
    }

    function maxWithdraw(address ownerAddress) public view returns (uint256) {
        if (!vaultInitialized || paused()) return 0;
        return _convertToAssets(balanceOf(ownerAddress), false);
    }

    function maxRedeem(address ownerAddress) public view returns (uint256) {
        if (!vaultInitialized || paused()) return 0;
        return balanceOf(ownerAddress);
    }

    function previewDeposit(uint256 assets) public view returns (uint256) {
        return _convertToShares(assets, false);
    }

    function previewMint(uint256 shares) public view returns (uint256) {
        return _convertToAssets(shares, true);
    }

    function previewWithdraw(uint256 assets) public view returns (uint256) {
        return _convertToShares(assets, true);
    }

    function previewRedeem(uint256 shares) public view returns (uint256) {
        return _convertToAssets(shares, false);
    }

    function deposit(uint256 assets, address receiver) external whenNotPaused returns (uint256 shares) {
        _requireInitialized();
        require(receiver != address(0), "SaveUSDST: receiver=0");
        shares = previewDeposit(assets);
        _deposit(_msgSender(), receiver, assets, shares);
    }

    function mint(uint256 shares, address receiver) external whenNotPaused returns (uint256 assets) {
        _requireInitialized();
        require(receiver != address(0), "SaveUSDST: receiver=0");
        assets = previewMint(shares);
        _deposit(_msgSender(), receiver, assets, shares);
    }

    function withdraw(uint256 assets, address receiver, address ownerAddress) external whenNotPaused returns (uint256 shares) {
        _requireInitialized();
        require(receiver != address(0), "SaveUSDST: receiver=0");
        require(assets <= maxWithdraw(ownerAddress), "SaveUSDST: withdraw exceeds max");

        shares = previewWithdraw(assets);
        _withdraw(_msgSender(), receiver, ownerAddress, assets, shares);
    }

    function redeem(uint256 shares, address receiver, address ownerAddress) external whenNotPaused returns (uint256 assets) {
        _requireInitialized();
        require(receiver != address(0), "SaveUSDST: receiver=0");
        require(shares <= maxRedeem(ownerAddress), "SaveUSDST: redeem exceeds max");

        assets = previewRedeem(shares);
        _withdraw(_msgSender(), receiver, ownerAddress, assets, shares);
    }

    function exchangeRate() external view returns (uint256) {
        _requireInitialized();
        if (totalSupply() == 0) return 1e18;
        return (_pricingAssets() * 1e18) / totalSupply();
    }


    function recordRewardTransfer(uint256 expectedAmount) external onlyOwner returns (uint256 credited) {
        _requireInitialized();
        require(expectedAmount > 0, "SaveUSDST: zero reward");
        require(totalSupply() > 0, "SaveUSDST: no shares");

        uint256 balance = IERC20(assetToken).balanceOf(address(this));
        require(balance >= _managedAssets + expectedAmount, "SaveUSDST: insufficient stray");

        credited = expectedAmount;
        _managedAssets += credited;
        emit RewardNotified(_msgSender(), credited);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function recoverStrayAssets(address to) external onlyOwner {
        _requireInitialized();
        require(to != address(0), "SaveUSDST: bad recipient");

        uint256 balance = IERC20(assetToken).balanceOf(address(this));
        require(balance >= _managedAssets, "SaveUSDST: balance underflow");
        uint256 stray = balance - _managedAssets;
        require(stray > 0, "SaveUSDST: no stray");

        require(IERC20(assetToken).transfer(to, stray), "SaveUSDST: stray transfer failed");
    }

    function rescueToken(address token, address to, uint256 amount) external onlyOwner {
        require(token != assetToken, "SaveUSDST: no asset rescue");
        require(to != address(0), "SaveUSDST: bad recipient");
        require(IERC20(token).transfer(to, amount), "SaveUSDST: rescue transfer failed");
    }

    function _deposit(address caller, address receiver, uint256 assets, uint256 shares) internal {
        require(assets > 0, "SaveUSDST: zero assets");
        require(shares > 0, "SaveUSDST: zero shares");

        require(totalSupply() == 0 || _pricingAssets() > 0, "SaveUSDST: insolvent");

        uint256 beforeBalance = IERC20(assetToken).balanceOf(address(this));
        require(IERC20(assetToken).transferFrom(caller, address(this), assets), "SaveUSDST: deposit transfer failed");
        uint256 delta = IERC20(assetToken).balanceOf(address(this)) - beforeBalance;
        require(delta > 0, "SaveUSDST: no deposit delta");

        if (totalSupply() == 0) {
            require(_managedAssets == 0, "SaveUSDST: bad init state");
        }


        if (delta != assets) {
            shares = _convertToShares(delta, false);
            require(shares > 0, "SaveUSDST: fee-on-transfer dust");
        }

        _managedAssets += delta;
        _mint(receiver, shares);

        emit Deposit(caller, receiver, delta, shares);
    }

    function _withdraw(address caller, address receiver, address ownerAddress, uint256 assets, uint256 shares) internal {
        require(assets > 0, "SaveUSDST: zero assets");
        require(shares > 0, "SaveUSDST: zero shares");

        if (caller != ownerAddress) {
            _spendAllowance(ownerAddress, caller, shares);
        }

        uint256 supplyBeforeBurn = totalSupply();
        uint256 managedAssetsBefore = _managedAssets;
        _burn(ownerAddress, shares);

        uint256 beforeBalance = IERC20(assetToken).balanceOf(address(this));
        require(IERC20(assetToken).transfer(receiver, assets), "SaveUSDST: withdraw transfer failed");
        uint256 delta = beforeBalance - IERC20(assetToken).balanceOf(address(this));
        require(delta > 0, "SaveUSDST: no withdraw delta");

        require(delta <= _managedAssets, "SaveUSDST: managed underflow");
        if (totalSupply() == 0) {

            _managedAssets = 0;
        } else {

            uint256 managedReduction = _mulDiv(shares, managedAssetsBefore, supplyBeforeBurn, false);
            require(managedReduction > 0, "SaveUSDST: zero managed reduction");
            require(managedReduction <= _managedAssets, "SaveUSDST: managed underflow");
            _managedAssets -= managedReduction;
        }

        emit Withdraw(caller, receiver, ownerAddress, delta, shares);
    }

    function _convertToShares(uint256 assets, bool roundUp) internal view returns (uint256) {
        _requireInitialized();
        uint256 supply = totalSupply();
        uint256 pricingAssets = _pricingAssets();
        if (assets == 0) return 0;
        if (supply == 0 || pricingAssets == 0) return assets;
        return _mulDiv(assets, supply, pricingAssets, roundUp);
    }

    function _convertToAssets(uint256 shares, bool roundUp) internal view returns (uint256) {
        _requireInitialized();
        uint256 supply = totalSupply();
        uint256 pricingAssets = _pricingAssets();
        if (shares == 0) return 0;
        if (supply == 0) return shares;
        if (pricingAssets == 0) return 0;
        return _mulDiv(shares, pricingAssets, supply, roundUp);
    }

    function _mulDiv(uint256 x, uint256 y, uint256 denominator, bool roundUp) internal pure returns (uint256) {
        require(denominator > 0, "SaveUSDST: div by zero");
        uint256 z = (x * y) / denominator;
        if (roundUp && ((x * y) % denominator) > 0) {
            z += 1;
        }
        return z;
    }

    function _requireInitialized() internal view {
        require(vaultInitialized, "SaveUSDST: not initialized");
    }

    function _pricingAssets() internal view returns (uint256) {
        uint256 pricingAssets = _managedAssets;
        uint256 liveBalance = IERC20(assetToken).balanceOf(address(this));

        if (liveBalance < pricingAssets) {
            pricingAssets = liveBalance;
        }
        return pricingAssets;
    }

    function _tryGetAssetDecimals(address token) internal view returns (uint8) {
        try IERC20Metadata(token).decimals() returns (uint8 tokenDecimals) {
            return tokenDecimals;
        } catch {
            return 18;
        }
    }
}


library BytesUtils {
    function fromHex(uint x) internal pure returns (uint) {
        if (x >= 0x30 && x <= 0x39) {
            return x - 0x30;
        } else if (x >= 0x61 && x <= 0x66) {
            return x - 0x57;
        } else {
            require(x >= 0x41 && x <= 0x46, "not a valid hex digit: " + string(x, 16));
            return x - 0x37;
        }
    }

    function toHex(uint x) internal pure returns (uint) {
        uint y = x & 0xf;
        if (y >= 0xa) {
            y += 0x27;
        }
        y += 0x30;
        return y;
    }

    function b16encode(bytes b) internal pure returns (bytes) {
        bytes dst = new bytes(2 * b.length);
        for (uint i = 0; i < b.length; i++) {
            dst[2*i] = toHex((b[i] >> 4) & 0xf);
            dst[2*i + 1] = toHex(b[i] & 0xf);
        }
        return dst;
    }

    function substring(bytes b, uint start, uint end) internal pure returns (bytes) {
        require(end > start, "substring: end index must be greater than starting index");
        require(end <= b.length, "substring: end index out of bounds");
        bytes ret = new bytes(end - start);
        for (uint i = start; i < end; i++) {
            ret[i - start] = b[i];
        }
        return ret;
    }

    function b16decode(bytes b) internal pure returns (bytes) {
        bool isEven = b.length % 2 == 0;
        uint offset = isEven ? 0 : 1;
        bytes dst = new bytes((b.length / 2) + offset);
        if (!isEven) {
            dst[0] = fromHex(b[0]);
        }
        for (uint i = offset; i < b.length; i += 2) {
            dst[i/2 + offset] = (fromHex(b[i]) << 4) | fromHex(b[i+1]);
        }
        return dst;
    }
}

library StringUtils {
    using BytesUtils for bytes;

    function toLower(string s) internal pure returns (string) {
        bytes b = bytes(s);
        for (uint i = 0; i < b.length; i++) {
            if (b[i] >= 0x41 && b[i] <= 0x5a) {
                b[i] = b[i] + 0x20;
            }
        }
        return string(b);
    }

    function toUpper(string s) internal pure returns (string) {
        bytes b = bytes(s);
        for (uint i = 0; i < b.length; i++) {
            if (b[i] >= 0x61 && b[i] <= 0x7a) {
                b[i] = b[i] - 0x20;
            }
        }
        return string(b);
    }

    function intercalate(string s, string[] strs) internal pure returns (string) {
        string r = "";
        for (uint i = 0; i < strs.length; i++) {
            if (i > 0) {
                r += s;
            }
            r += strs[i];
        }
        return r;
    }

    function substring(string s, uint start) internal pure returns (string) {
        return substring(s, start, s.length);
    }

    function substring(string s, uint start, uint end) internal pure returns (string) {
        require(end > start, "substring: end index must be greater than starting index");
        bytes b = bytes(s);
        bytes ret = new bytes(end - start);
        for (uint i = start; i < end; i++) {
            ret[i - start] = b[i];
        }
        return string(ret);
    }

    function normalizeHex(string s) internal pure returns (string) {
        string hexPart = substring(s,0,2) == "0x" ? substring(s,2) : s;
        return "0x" + string(bytes(hexPart).b16decode().b16encode());
    }
}


library BridgeTypes {
    enum BridgeStatus {
        NONE,         
        INITIATED,    

        PENDING_REVIEW, 

        COMPLETED,    
        ABORTED       
    }

    struct DepositInfo {
        BridgeStatus bridgeStatus; 
        address externalSender;    
        address externalToken;     
        uint256 requestedAt;       
        address stratoRecipient;   
        address stratoToken;       
        uint256 stratoTokenAmount; 
        uint256 timestamp;         
    }

    struct WithdrawalInfo {
        BridgeStatus bridgeStatus;   
        string custodyTxHash;        
        uint256 externalChainId;     
        address externalRecipient;   
        address externalToken;       
        uint256 externalTokenAmount; 
        uint256 requestedAt;         
        address stratoSender;        
        address stratoToken;         
        uint256 stratoTokenAmount;   
        uint256 timestamp;           
        bool    useHotWallet;        
    }

    struct ChainInfo {
        string  chainName;
        address custody;            
        address hotWallet;          
        address depositRouter;      
        bool    enabled;            
        uint256 lastProcessedBlock; 
    }

    struct AssetInfo {
        bool    enabled;          
        uint256 externalChainId;  
        uint256 externalDecimals; 
        string  externalName;     
        string  externalSymbol;   
        address externalToken;    
        uint256 maxPerWithdrawal; 
        address stratoToken;      
    }


    enum DepositAction {
        NONE,        
        AUTO_SAVE,   
        AUTO_FORGE   
    }


    struct DepositActionRequest {
        DepositAction action;     
        address       targetToken; 
    }
}













contract record MercataBridge is Ownable {


    using BridgeTypes for *;
    using StringUtils for string;

    
    
    



    event PauseToggled(bool depositsPaused, bool withdrawalsPaused);


    event TokenFactoryUpdated(address newFactory, address oldFactory);


    event LendingRegistryUpdated(address newRegistry, address oldRegistry);


    event USDSTAddressUpdated(address newAddress, address oldAddress);


    event ChainToggled(bool enabled, uint256 externalChainId);


    event AssetToggled(bool enabled, uint256 externalChainId, address externalToken);


    event HotWithdrawalThresholdUpdated(uint256 chainId, address token, uint256 newThreshold, uint256 oldThreshold);



    event DepositAborted(uint256 srcChainId, string srcTxHash);








    event DepositCompleted(uint256 externalChainId, address externalSender, string externalTxHash, address stratoRecipient, address stratoToken, uint256 stratoTokenAmount);








    event DepositInitiated(uint256 externalChainId, address externalSender, string externalTxHash, address stratoRecipient, address stratoToken, uint256 stratoTokenAmount);


    event DepositPendingReview(uint256 srcChainId, string srcTxHash);


    event WithdrawalAborted(uint256 withdrawalId);


    event WithdrawalCompleted(uint256 withdrawalId, address user, address stratoToken, uint256 stratoTokenAmount);


    event WithdrawalPending(string custodyTxHash, uint256 withdrawalId);









    event WithdrawalRequested(address dest, uint256 destChainId, uint256 externalTokenAmount, uint256 stratoTokenAmount, address token, address user, uint256 withdrawalId, bool useHotWallet);



    event ChainUpdated(string chainName, address custody, bool enabled, uint256 externalChainId, uint256 lastProcessedBlock, address router, address hotWallet);


    event LastProcessedBlockUpdated(uint256 externalChainId, uint256 lastProcessedBlock);


    event EmergencyBlockRollback(uint256 externalChainId, uint256 lastProcessedBlock);










    event AssetUpdated(bool enabled, uint256 externalChainId, uint256 externalDecimals, string externalName, string externalSymbol, address externalToken, uint256 maxPerWithdrawal, address stratoToken);


    event MetalForgeUpdated(address newForge, address oldForge);


    event DepositActionRequested(address user, uint256 externalChainId, string externalTxHash, DepositAction action, address targetToken);


    event AutoSaved(uint256 externalChainId, string externalTxHash, uint256 mintedAmount, uint256 mTokenAmount);


    event AutoForged(uint256 externalChainId, string externalTxHash, address payToken, uint256 payAmount, address metalToken, uint256 metalAmount);

    
    
    




    uint256 public DECIMAL_PLACES = 18;



    bool public depositsPaused;



    address public tokenFactory;


    address public lendingRegistry;


    address public metalForge;



    address public USDST_ADDRESS = address(0x937efa7e3a77e20bbdbd7c0d32b6514f368c1010);



    bool public withdrawalsPaused;



    uint256 public WITHDRAWAL_ABORT_DELAY = 172800;


    mapping (uint256 => mapping (address => uint256)) public hotWithdrawalThresholds;







    mapping(uint256 => mapping(string => DepositInfo)) public record deposits;



    mapping(address => mapping(uint256 => mapping(string => DepositActionRequest))) public record depositActionRequests;




    mapping(uint256 => WithdrawalInfo) public record withdrawals;



    uint256 public withdrawalCounter;





    mapping(uint256 => ChainInfo) public record chains;






    mapping(address => mapping(uint256 => AssetInfo)) public record assets;



    mapping(address => mapping(uint256 => mapping(address => bool))) public record assetRouteEnabled;


    
    
    


    modifier whenDepositsOpen() {
        require(!depositsPaused, "MB: deposits paused");
        _;
    }



    modifier whenWithdrawalsOpen() {
        require(!withdrawalsPaused, "MB: withdrawals paused");
        _;
    }

    
    
    

    
    constructor(
        address _owner
    ) Ownable(_owner) { }

    
    function initialize(
        address _tokenFactory,
        address _lendingRegistry,
        address _metalForge
    ) external onlyOwner {
        DECIMAL_PLACES = 18;
        USDST_ADDRESS = address(0x937efa7e3a77e20bbdbd7c0d32b6514f368c1010);
        WITHDRAWAL_ABORT_DELAY = 172800;

        setTokenFactory(_tokenFactory);
        setLendingRegistry(_lendingRegistry);
        setMetalForge(_metalForge);
    }


    
    function emergencySetLastProcessedBlock(
        uint256 externalChainId, uint256 lastProcessedBlock
    ) external onlyOwner {
        require(externalChainId > 0, "MB: invalid external chain id");
        ChainInfo chainInfo = chains[externalChainId];
        require(chainInfo.custody != address(0), "MB: chain missing");

        chainInfo.lastProcessedBlock = lastProcessedBlock;
        emit LastProcessedBlockUpdated(externalChainId, lastProcessedBlock);
        emit EmergencyBlockRollback(externalChainId, lastProcessedBlock);
    }

    
    function setAsset(
        bool enabled, uint256 externalChainId, uint256 externalDecimals, string externalName, string externalSymbol, address externalToken, uint256 maxPerWithdrawal, address stratoToken
    ) external onlyOwner {
        require(chains[externalChainId].custody != address(0), "MB: chain missing");
        require(externalName.length > 0, "MB: invalid external name");
        require(externalSymbol.length > 0, "MB: invalid external symbol");
        require(stratoToken != address(0), "MB: invalid strato token");
        require(externalDecimals <= DECIMAL_PLACES, "MB: decimals exceed max");
        assets[externalToken][externalChainId] = AssetInfo(enabled, externalChainId, externalDecimals, externalName, externalSymbol, externalToken, maxPerWithdrawal, stratoToken);
        emit AssetUpdated(enabled, externalChainId, externalDecimals, externalName, externalSymbol, externalToken, maxPerWithdrawal, stratoToken);
    }

    
    function setAssetMetadata(
        uint256 externalChainId, string externalName, string externalSymbol, address externalToken
    ) external onlyOwner {
        require(externalChainId > 0, "MB: invalid chain id");
        require(externalName.length > 0, "MB: invalid external name");
        require(externalSymbol.length > 0, "MB: invalid external symbol");
        require(chains[externalChainId].custody != address(0), "MB: chain missing");
        AssetInfo assetInfo = assets[externalToken][externalChainId];
        require(assetInfo.externalToken == externalToken, "MB: asset not found");
        assetInfo.externalName = externalName;
        assetInfo.externalSymbol = externalSymbol;
        emit AssetUpdated(assetInfo.enabled, externalChainId, assetInfo.externalDecimals, externalName, externalSymbol, externalToken, assetInfo.maxPerWithdrawal, assetInfo.stratoToken);
    }

    
    function setWithdrawalLimits(
        uint256 externalChainId, address externalToken, uint256 maxPerWithdrawal
    ) external onlyOwner {
        require(externalChainId > 0, "MB: invalid chain id");
        require(chains[externalChainId].custody != address(0), "MB: chain missing");
        AssetInfo assetInfo = assets[externalToken][externalChainId];
        require(assetInfo.externalToken == externalToken, "MB: asset not found");
        assetInfo.maxPerWithdrawal = maxPerWithdrawal;
        emit AssetUpdated(assetInfo.enabled, externalChainId, assetInfo.externalDecimals, assetInfo.externalName, assetInfo.externalSymbol, externalToken, maxPerWithdrawal, assetInfo.stratoToken);
    }

    
    function setChain(
        string chainName, address custody, address hotWallet, bool enabled, uint256 externalChainId, uint256 lastProcessedBlock, address router
    ) external onlyOwner {
        require(chainName.length > 0, "MB: invalid chain name");
        require(custody != address(0), "MB: zero custody address");
        require(externalChainId > 0, "MB: invalid external chain id");
        require(router != address(0), "MB: zero router address");
        chains[externalChainId] = ChainInfo(chainName, custody, hotWallet, router, enabled, lastProcessedBlock);
        emit ChainUpdated(chainName, custody, enabled, externalChainId, lastProcessedBlock, router, hotWallet);
    }

    
    function setLastProcessedBlock(
        uint256 externalChainId, uint256 lastProcessedBlock
    ) external onlyOwner {
        require(externalChainId > 0, "MB: invalid external chain id");
        ChainInfo chainInfo = chains[externalChainId];
        require(chainInfo.custody != address(0), "MB: chain missing");

        require(lastProcessedBlock >= chainInfo.lastProcessedBlock, "MB: cannot rollback block");

        chainInfo.lastProcessedBlock = lastProcessedBlock;
        emit LastProcessedBlockUpdated(externalChainId, lastProcessedBlock);
    }

    
    function setPause(bool _deposits, bool _withdrawals) external onlyOwner {
        depositsPaused    = _deposits;
        withdrawalsPaused = _withdrawals;
        emit PauseToggled(_deposits, _withdrawals);
    }

    
    function setTokenFactory(address newFactory) public onlyOwner {
        require(newFactory != address(0), "MB: zero");
        emit TokenFactoryUpdated(newFactory, tokenFactory);
        tokenFactory = newFactory;
    }

    
    function setLendingRegistry(address newLendingRegistry) public onlyOwner {
        require(newLendingRegistry != address(0), "MB: zero lending registry address");
        emit LendingRegistryUpdated(newLendingRegistry, lendingRegistry);
        lendingRegistry = newLendingRegistry;
    }

    
    function setMetalForge(address newMetalForge) public onlyOwner {
        require(newMetalForge != address(0), "MB: zero metal forge address");
        emit MetalForgeUpdated(newMetalForge, metalForge);
        metalForge = newMetalForge;
    }

    
    function setUSDSTAddress(address newUSDSTAddress) external onlyOwner {
        require(newUSDSTAddress != address(0), "MB: zero USDST address");
        emit USDSTAddressUpdated(newUSDSTAddress, USDST_ADDRESS);
        USDST_ADDRESS = newUSDSTAddress;
    }

    
    function toggleChain(uint256 externalChainId, bool enabled) external onlyOwner {
        require(externalChainId > 0, "MB: invalid chain id");
        require(chains[externalChainId].custody != address(0), "MB: chain not found");

        chains[externalChainId].enabled = enabled;
        emit ChainToggled(enabled, externalChainId);
    }

    
    function toggleAsset(address externalToken, uint256 externalChainId, bool enabled) external onlyOwner {
        require(externalChainId > 0, "MB: invalid chain id");
        require(assets[externalToken][externalChainId].externalChainId == externalChainId, "MB: asset not found");

        assets[externalToken][externalChainId].enabled = enabled;
        emit AssetToggled(enabled, externalChainId, externalToken);
    }

    
    function setAssetRoute(
        address externalToken,
        uint256 externalChainId,
        address targetStratoToken,
        bool enabled
    ) external onlyOwner {
        require(externalChainId > 0, "MB: invalid chain id");
        require(targetStratoToken != address(0), "MB: invalid target token");
        require(assets[externalToken][externalChainId].externalChainId == externalChainId, "MB: asset not found");
        if (enabled) {
            require(TokenFactory(tokenFactory).isTokenActive(targetStratoToken), "MB: inactive token");
        }
        assetRouteEnabled[externalToken][externalChainId][targetStratoToken] = enabled;
    }

    
    function setHotWithdrawalThreshold(uint256 chainId, address token, uint256 newThreshold) external onlyOwner {
        uint256 oldThreshold = hotWithdrawalThresholds[chainId][token];
        emit HotWithdrawalThresholdUpdated(chainId, token, newThreshold, oldThreshold);
        hotWithdrawalThresholds[chainId][token] = newThreshold;
    }


    
    function _burnFunds(address token, uint256 amount) internal returns (uint256 actualAmount) {
        uint256 balanceBefore = IERC20(token).balanceOf(address(this));
        Token(token).burn(address(this), amount);
        actualAmount = balanceBefore - IERC20(token).balanceOf(address(this));
        require(actualAmount > 0, "MB: no tokens burned");
    }

    
    function _escrowFunds(address token, address from, uint256 amount) internal returns (uint256 actualAmount) {
        uint256 balanceBefore = IERC20(token).balanceOf(address(this));
        require(IERC20(token).transferFrom(from, address(this), amount), "MB: transfer failed");
        actualAmount = IERC20(token).balanceOf(address(this)) - balanceBefore;
        require(actualAmount > 0, "MB: no tokens received");
    }

    
    function _mintFunds(address token, address to, uint256 amount) internal returns (uint256 actualAmount) {
        uint256 balanceBefore = IERC20(token).balanceOf(to);
        Token(token).mint(to, amount);
        actualAmount = IERC20(token).balanceOf(to) - balanceBefore;
        require(actualAmount > 0, "MB: no tokens minted");
    }

    
    function _refundFunds(address token, address to, uint256 amount) internal returns (uint256 actualAmount) {
        uint256 balanceBefore = IERC20(token).balanceOf(address(this));
        require(IERC20(token).transfer(to, amount), "MB: transfer failed");
        actualAmount = balanceBefore - IERC20(token).balanceOf(address(this));
        require(actualAmount > 0, "MB: no tokens sent");
    }

    function _requireRouteEnabled(
        address externalToken,
        uint256 externalChainId,
        address targetStratoToken
    ) internal view {
        require(targetStratoToken != address(0), "MB: invalid target token");
        AssetInfo a = assets[externalToken][externalChainId];
        require(a.stratoToken != address(0), "MB: asset missing");
        bool isDefaultRoute = targetStratoToken == a.stratoToken && a.enabled;
        bool isExplicitRoute = assetRouteEnabled[externalToken][externalChainId][targetStratoToken];
        require(isDefaultRoute || isExplicitRoute, "MB: route not enabled");
    }

    function _autoSave(DepositInfo d, uint256 externalChainId, string normalizedTxHash) internal {

        require(lendingRegistry != address(0), "MB: lending registry not set");

        LendingRegistry registry = LendingRegistry(lendingRegistry);
        LendingPool lendingPool = registry.lendingPool();
        LiquidityPool liquidityPool = registry.liquidityPool();
        IERC20 mToken = IERC20(lendingPool.mToken());


        require(d.stratoToken == lendingPool.borrowableAsset(), "MB: cannot autosave token");


        uint256 actualMintedAmount = _mintFunds(d.stratoToken, this, d.stratoTokenAmount);
        require(actualMintedAmount > 0, "MB: no tokens minted");


        IERC20(d.stratoToken).approve(address(liquidityPool), actualMintedAmount);
        uint balanceBefore = mToken.balanceOf(d.stratoRecipient);
        lendingPool.depositLiquidityOnBehalfOf(d.stratoRecipient, actualMintedAmount);
        uint mTokenAmount = mToken.balanceOf(d.stratoRecipient) - balanceBefore;
        require(mTokenAmount > 0, "MB: autosave failed");

        emit AutoSaved(externalChainId, normalizedTxHash, actualMintedAmount, mTokenAmount);
    }

    
    function _autoForge(DepositInfo d, uint256 externalChainId, string normalizedTxHash, address metalToken) internal {
        require(metalForge != address(0), "MB: metal forge not set");
        require(metalToken != address(0), "MB: invalid metal token");


        uint256 actualMintedAmount = _mintFunds(d.stratoToken, address(this), d.stratoTokenAmount);
        require(actualMintedAmount > 0, "MB: no tokens minted");


        IERC20(d.stratoToken).approve(metalForge, actualMintedAmount);


        uint256 metalBalanceBefore = IERC20(metalToken).balanceOf(address(this));
        MetalForge(metalForge).mintMetal(metalToken, d.stratoToken, actualMintedAmount, 0);
        uint256 metalAmount = IERC20(metalToken).balanceOf(address(this)) - metalBalanceBefore;
        require(metalAmount > 0, "MB: no metal minted");


        IERC20(metalToken).transfer(d.stratoRecipient, metalAmount);

        emit AutoForged(externalChainId, normalizedTxHash, d.stratoToken, actualMintedAmount, metalToken, metalAmount);
    }



    
    function deposit(
        uint256 externalChainId,
        address externalSender,
        address externalToken,
        uint256 externalTokenAmount,
        string externalTxHash,
        address stratoRecipient,
        address targetStratoToken
    ) public onlyOwner whenDepositsOpen {
        require(externalChainId > 0, "MB: invalid external chain id");
        require(externalSender != address(0), "MB: invalid external sender");
        require(externalTokenAmount > 0, "MB: invalid external token amount");
        require(externalTxHash.length > 0, "MB: invalid external tx hash");
        require(stratoRecipient != address(0), "MB: invalid strato recipient");
        require(chains[externalChainId].enabled, "MB: chain not enabled");



        string normalizedTxHash = externalTxHash.normalizeHex();
        require(deposits[externalChainId][normalizedTxHash].bridgeStatus == BridgeStatus.NONE, "MB: duplicate deposit");

        AssetInfo a = assets[externalToken][externalChainId];
        _requireRouteEnabled(externalToken, externalChainId, targetStratoToken);
        require(TokenFactory(tokenFactory).isTokenActive(targetStratoToken), "MB: inactive token");


        uint256 stratoTokenAmount = externalTokenAmount * (10 ** (DECIMAL_PLACES - a.externalDecimals));
        require(stratoTokenAmount > 0, "MB: invalid strato token amount");

        deposits[externalChainId][normalizedTxHash] = DepositInfo(
            BridgeStatus.INITIATED, externalSender, externalToken, block.timestamp, stratoRecipient, targetStratoToken, stratoTokenAmount, block.timestamp
        );

        emit DepositInitiated(externalChainId, externalSender, normalizedTxHash, stratoRecipient, targetStratoToken, stratoTokenAmount);
    }

    
    function depositBatch(
        uint256[] externalChainIds,
        address[] externalSenders,
        address[] externalTokens,
        uint256[] externalTokenAmounts,
        string[] externalTxHashes,
        address[] stratoRecipients,
        address[] targetStratoTokens
    ) external onlyOwner whenDepositsOpen {
        uint256 n = externalChainIds.length;
        require(
            n > 0 &&
            n == externalSenders.length &&
            n == externalTokens.length &&
            n == externalTokenAmounts.length &&
            n == externalTxHashes.length &&
            n == stratoRecipients.length &&
            n == targetStratoTokens.length,
            "MB: len"
        );
        for (uint256 i = 0; i < n; i++) {
            deposit(
                externalChainIds[i],
                externalSenders[i],
                externalTokens[i],
                externalTokenAmounts[i],
                externalTxHashes[i],
                stratoRecipients[i],
                targetStratoTokens[i]
            );
        }
    }

    
    function requestDepositAction(address user, uint externalChainId, string externalTxHash, uint action, address targetToken) external onlyOwner {
        require(user != address(0), "MB: invalid user");
        require(externalChainId > 0, "MB: invalid external chain id");
        require(chains[externalChainId].enabled, "MB: chain not enabled");
        require(externalTxHash.length > 0, "MB: invalid external tx hash");
        require(action != uint(DepositAction.NONE), "MB: invalid action");
        DepositAction _action = DepositAction(action);

        string normalizedTxHash = externalTxHash.normalizeHex();

        require(deposits[externalChainId][normalizedTxHash].bridgeStatus != BridgeStatus.COMPLETED, "MB: Already completed");
        depositActionRequests[user][externalChainId][normalizedTxHash] = DepositActionRequest(_action, targetToken);

        emit DepositActionRequested(user, externalChainId, normalizedTxHash, _action, targetToken);
    }

    
    function confirmDeposit(
        uint256 externalChainId, string externalTxHash
    ) public onlyOwner whenDepositsOpen {
        require(externalChainId > 0, "MB: invalid external chain id");
        require(chains[externalChainId].enabled, "MB: chain not enabled");
        require(externalTxHash.length > 0, "MB: invalid external tx hash");



        string normalizedTxHash = externalTxHash.normalizeHex();
        DepositInfo d = deposits[externalChainId][normalizedTxHash];
        require(d.bridgeStatus == BridgeStatus.INITIATED || d.bridgeStatus == BridgeStatus.PENDING_REVIEW, "MB: bad state");

        DepositActionRequest req = depositActionRequests[d.stratoRecipient][externalChainId][normalizedTxHash];
        if (req.action == DepositAction.AUTO_SAVE) {
            try {
                _autoSave(d, externalChainId, normalizedTxHash);
            }
            catch {
                uint256 actualMintedAmount = _mintFunds(d.stratoToken, d.stratoRecipient, d.stratoTokenAmount);
                require(actualMintedAmount > 0, "MB: no tokens minted");
            }
            delete depositActionRequests[d.stratoRecipient][externalChainId][normalizedTxHash];
        }
        else if (req.action == DepositAction.AUTO_FORGE) {
            try {
                _autoForge(d, externalChainId, normalizedTxHash, req.targetToken);
            }
            catch {
                uint256 actualMintedAmount = _mintFunds(d.stratoToken, d.stratoRecipient, d.stratoTokenAmount);
                require(actualMintedAmount > 0, "MB: no tokens minted");
            }
            delete depositActionRequests[d.stratoRecipient][externalChainId][normalizedTxHash];
        }
        else {
            uint256 actualMintedAmount = _mintFunds(d.stratoToken, d.stratoRecipient, d.stratoTokenAmount);
            require(actualMintedAmount > 0, "MB: no tokens minted");
        }

        d.bridgeStatus = BridgeStatus.COMPLETED;
        d.timestamp = block.timestamp;
        emit DepositCompleted(externalChainId, d.externalSender, normalizedTxHash, d.stratoRecipient, d.stratoToken, d.stratoTokenAmount);
    }

    
    function confirmDepositBatch(
        uint256[] externalChainIds, string[] externalTxHashes
    ) external onlyOwner whenDepositsOpen {
        uint256 n = externalChainIds.length;
        require(n > 0 && n == externalTxHashes.length, "MB: len");
        for (uint256 i = 0; i < n; i++) {
            confirmDeposit(externalChainIds[i], externalTxHashes[i]);
        }
    }

    
    function reviewDeposit(
        uint256 externalChainId, string externalTxHash
    ) public onlyOwner whenDepositsOpen {
        require(externalChainId > 0, "MB: invalid external chain id");
        require(chains[externalChainId].enabled, "MB: chain not enabled");
        require(externalTxHash.length > 0, "MB: invalid external tx hash");



        string normalizedTxHash = externalTxHash.normalizeHex();
        DepositInfo d = deposits[externalChainId][normalizedTxHash];
        require(d.bridgeStatus == BridgeStatus.INITIATED, "MB: bad state");

        d.bridgeStatus = BridgeStatus.PENDING_REVIEW;
        d.timestamp = block.timestamp;

        emit DepositPendingReview(externalChainId, normalizedTxHash);
    }

    
    function reviewDepositBatch(
        uint256[] externalChainIds, string[] externalTxHashes
    ) external onlyOwner whenDepositsOpen {
        uint256 n = externalChainIds.length;
        require(n > 0 && n == externalTxHashes.length, "MB: len");

        for (uint256 i = 0; i < n; i++) {
            reviewDeposit(externalChainIds[i], externalTxHashes[i]);
        }
    }

    
    function abortDeposit(
        uint256 externalChainId, string externalTxHash
    ) public onlyOwner {
        require(externalChainId > 0, "MB: invalid external chain id");
        require(chains[externalChainId].enabled, "MB: chain not enabled");
        require(externalTxHash.length > 0, "MB: invalid external tx hash");



        string normalizedTxHash = externalTxHash.normalizeHex();
        DepositInfo d = deposits[externalChainId][normalizedTxHash];
        require(d.bridgeStatus == BridgeStatus.PENDING_REVIEW, "MB: bad state");

        d.bridgeStatus = BridgeStatus.ABORTED;
        d.timestamp = block.timestamp;

        emit DepositAborted(externalChainId, normalizedTxHash);
    }

    
    function abortDepositBatch(
        uint256[] externalChainIds, string[] externalTxHashes
    ) external onlyOwner {
        uint256 n = externalChainIds.length;
        require(n > 0 && n == externalTxHashes.length, "MB: len");

        for (uint256 i = 0; i < n; i++) {
            abortDeposit(externalChainIds[i], externalTxHashes[i]);
        }
    }


    
    function requestWithdrawal(
        uint256 externalChainId,
        address externalRecipient,
        address externalToken,
        address stratoToken,
        uint256 stratoTokenAmount
    ) external whenWithdrawalsOpen returns (uint256 id) {
        require(externalChainId > 0, "MB: invalid external chain id");
        require(externalRecipient != address(0), "MB: invalid external recipient");
        require(stratoToken != address(0), "MB: invalid strato token");
        require(stratoTokenAmount > 0, "MB: invalid strato token amount");
        require(chains[externalChainId].enabled, "MB: chain not enabled");

        AssetInfo a = assets[externalToken][externalChainId];
        _requireRouteEnabled(externalToken, externalChainId, stratoToken);
        require(TokenFactory(tokenFactory).isTokenActive(stratoToken), "MB: inactive token");



        uint256 externalTokenAmount = stratoTokenAmount / (10 ** (DECIMAL_PLACES - a.externalDecimals));
        require(externalTokenAmount > 0, "MB: not enough external tokens");

        stratoTokenAmount = externalTokenAmount * (10 ** (DECIMAL_PLACES - a.externalDecimals));
        require(a.maxPerWithdrawal == 0 || stratoTokenAmount <= a.maxPerWithdrawal, "MB: per-withdrawal cap");
        stratoTokenAmount = _escrowFunds(stratoToken, msg.sender, stratoTokenAmount);
        require(stratoTokenAmount > 0, "MB: no tokens escrowed");



        externalTokenAmount = stratoTokenAmount / (10 ** (DECIMAL_PLACES - a.externalDecimals));
        require(externalTokenAmount > 0, "MB: invalid external token amount");

        id = ++withdrawalCounter;

        uint256 hotThreshold = hotWithdrawalThresholds[externalChainId][externalToken];
        bool useHotWallet = externalTokenAmount <= hotThreshold && chains[externalChainId].hotWallet != address(0);

        withdrawals[id] = WithdrawalInfo(
            BridgeStatus.INITIATED, "", externalChainId, externalRecipient, externalToken, externalTokenAmount, block.timestamp, msg.sender, stratoToken, stratoTokenAmount, block.timestamp, useHotWallet
        );

        emit WithdrawalRequested(externalRecipient, externalChainId, externalTokenAmount, stratoTokenAmount, stratoToken, msg.sender, id, useHotWallet);
    }

    
    function confirmWithdrawal(
        uint256 id, string custodyTxHash
    ) public onlyOwner whenWithdrawalsOpen {
        require(id > 0, "MB: invalid withdrawal id");
        require(custodyTxHash.length > 0, "MB: invalid custody tx hash");

        WithdrawalInfo w = withdrawals[id];
        require(w.bridgeStatus == BridgeStatus.INITIATED, "MB: bad state");

        w.bridgeStatus = BridgeStatus.PENDING_REVIEW;
        w.timestamp = block.timestamp;



        string normalizedCustodyTxHash = custodyTxHash.normalizeHex();
        w.custodyTxHash = normalizedCustodyTxHash;

        emit WithdrawalPending(normalizedCustodyTxHash, id);
    }

    
    function confirmWithdrawalBatch(
        uint256[] ids, string[] custodyTxHashes
    ) external onlyOwner whenWithdrawalsOpen {
        uint256 n = ids.length;
        require(n > 0 && n == custodyTxHashes.length, "MB: len");

        for (uint256 i = 0; i < n; i++) {
            confirmWithdrawal(ids[i], custodyTxHashes[i]);
        }
    }

    
    function finaliseWithdrawal(
        uint256 id
    ) public onlyOwner whenWithdrawalsOpen {
        require(id > 0, "MB: invalid withdrawal id");

        WithdrawalInfo w = withdrawals[id];
        require(w.bridgeStatus == BridgeStatus.PENDING_REVIEW, "MB: bad state");

        uint256 actualBurnedAmount = _burnFunds(w.stratoToken, w.stratoTokenAmount);
        require(actualBurnedAmount > 0, "MB: no tokens burned");

        w.bridgeStatus = BridgeStatus.COMPLETED;
        w.timestamp = block.timestamp;

        emit WithdrawalCompleted(id, w.stratoSender, w.stratoToken, w.stratoTokenAmount);
    }

    
    function finaliseWithdrawalBatch(
        uint256[] ids
    ) external onlyOwner whenWithdrawalsOpen {
        uint256 n = ids.length;
        require(n > 0, "MB: len");

        for (uint256 i = 0; i < n; i++) {
            finaliseWithdrawal(ids[i]);
        }
    }

    
    function abortWithdrawal(
        uint256 id
    ) public {
        require(id > 0, "MB: invalid withdrawal id");

        WithdrawalInfo w = withdrawals[id];
        uint256 currentTimestamp = block.timestamp;

        AdminRegistry admin = AdminRegistry(owner());
        if (admin.whitelist(address(this), "abortWithdrawal", msg.sender)) {
            require(w.bridgeStatus == BridgeStatus.INITIATED || w.bridgeStatus == BridgeStatus.PENDING_REVIEW, "MB: not abortable");
        }
        else {
            require(msg.sender == w.stratoSender, "MB: not sender");
            require(w.bridgeStatus == BridgeStatus.INITIATED, "MB: not abortable");
            require(currentTimestamp >= w.requestedAt + WITHDRAWAL_ABORT_DELAY, "MB: wait 48h");
        }

        w.bridgeStatus = BridgeStatus.ABORTED;
        w.timestamp = currentTimestamp;

        uint256 actualRefundedAmount = _refundFunds(w.stratoToken, w.stratoSender, w.stratoTokenAmount);
        require(actualRefundedAmount > 0, "MB: no tokens refunded");

        emit WithdrawalAborted(id);
    }

    
    function abortWithdrawalBatch(
        uint256[] ids
    ) external {
        uint256 n = ids.length;
        require(n > 0, "MB: len");

        for (uint256 i = 0; i < n; i++) {
            abortWithdrawal(ids[i]);
        }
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

            if (toReserve > 0) Token(_usdst()).mint(address(_cdpReserve()), toReserve);
            if (toCollector > 0) Token(_usdst()).mint(address(_feeCollector()), toCollector);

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

        Token(_usdst()).mint(msg.sender, amountUSD);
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

        Token(_usdst()).mint(msg.sender, amountMinted);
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

        Token(_usdst()).burn(msg.sender, owedForDelta);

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

        Token(_usdst()).burn(msg.sender, owed);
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


        Token(_usdst()).burn(msg.sender, owedForDelta);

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
        uint unitScale,
        bool pause
    ) public onlyOwner {
        require(asset != address(0), "CDPEngine: invalid asset");
        require(liquidationRatio >= WAD, "CDPEngine: LR too low");
        require(minCR >= liquidationRatio, "CDPEngine: minCR < LR");
        require(liquidationPenaltyBps >= 500 && liquidationPenaltyBps <= 3000, "penalty out of range");
        require(closeFactorBps >= 5000 && closeFactorBps <= 10000, "CDPEngine: close factor out of range");
        require(stabilityFeeRate >= RAY, "CDPEngine: stability fee too low");
        require(unitScale > 0, "CDPEngine: invalid unit scale");
        if (debtCeiling > 0) { require(debtFloor <= debtCeiling, "CDPEngine: debt floor above ceiling"); }

        CollateralConfig storage config = collateralConfigs[asset];
        config.liquidationRatio = liquidationRatio;
        config.minCR = minCR;
        config.liquidationPenaltyBps = liquidationPenaltyBps;
        config.closeFactorBps = closeFactorBps;
        config.stabilityFeeRate = stabilityFeeRate;
        config.debtFloor = debtFloor;
        config.debtCeiling = debtCeiling;
        config.unitScale = unitScale;
        config.isPaused = pause;

        if (!isSupportedAsset[asset]) { isSupportedAsset[asset] = true; }

        emit CollateralConfigured(
            asset,
            liquidationRatio,
            minCR,
            liquidationPenaltyBps,
            closeFactorBps,
            stabilityFeeRate,
            debtFloor,
            debtCeiling,
            unitScale,
            pause
        );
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
        uint[] calldata unitScales,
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
            unitScales.length == len &&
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
                unitScales[i],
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
        uint collateralUSD = unitScale == 0 ? 0 : (v.collateral * price) / unitScale;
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
        Token(_usdst()).burn(msg.sender, burnedUSDST);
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




contract Escrow is Ownable {
  struct Deposit {
    address sender;
    uint quantity;
    address[] tokens;
    uint[] amounts;
    uint expiry;
    address[] recipients;
  }



  mapping(address => Deposit) public deposits;
  mapping(address => mapping (address => bool)) public depositRecipients;

  event Deposited(address indexed ephemeralAddress, uint quantity, address[] indexed tokens, uint256[] amounts, address indexed sender, uint expiry);
  event Redeemed(address indexed ephemeralAddress, address[] indexed tokens, uint256[] amounts, address sender, address recipient);
  event Cancelled(address indexed ephemeralAddress, uint quantity, address[] indexed tokens, uint256[] amounts, address sender);

  constructor(address _initialOwner) Ownable(_initialOwner) { }

  uint public fee = 1e16;

  function deposit(address[] tokens, uint256[] amounts, address ephemeralAddress, uint expiry, uint quantity) external {
    require(ephemeralAddress != address(0), "ephemeral=0");
    require(expiry > 0, "expiry=0");
    require(quantity > 0, "quantity=0");

    Deposit storage d = deposits[ephemeralAddress];
    require(d.tokens.length == 0 && d.amounts.length == 0, "active deposit exists");

    for (uint i = 0; i < tokens.length; i++) {
        address token = tokens[i];
        require(token != address(0), "token=0");
        require(amounts[i] > 0, "amount=0");
        bool ok = IERC20(token).transferFrom(msg.sender, address(this), quantity * amounts[i]);
        require(ok, "transferFrom failed");
    }

    uint expiryTimestamp = block.timestamp + expiry;

    deposits[ephemeralAddress] = Deposit({
      sender: msg.sender,
      quantity: quantity,
      tokens: tokens,
      amounts: amounts,
      expiry: expiryTimestamp,
      recipients: []
    });

    emit Deposited(ephemeralAddress, quantity, tokens, amounts, msg.sender, expiryTimestamp);
  }

  function redemptionHash(
    address ephemeralAddress
  ) public pure returns (string) {
    return keccak256(
        "STRATO_ESCROW_REDEEM_V1",
        ephemeralAddress
    );
  }

  function redeem(
    address recipient,
    uint8 v,
    string r,
    string s
  ) external {
    string h = redemptionHash(recipient);
    address ephemeralAddress = recoverSigner(h, v, r, s);

    require(!depositRecipients[ephemeralAddress][recipient], "recipient has already redeemed this referral");
    Deposit storage d = deposits[ephemeralAddress];
    require(d.quantity > 0, "referral quantity is 0");
    require(d.sender != address(0) && d.tokens.length > 0 && d.amounts.length > 0, "no referral");

    address[] tokens = [];
    uint[] amounts = [];
    address sender = d.sender;

    for (uint i = 0; i < d.tokens.length; i++) {
        uint feeAmount = (d.amounts[i] * fee) / 1e18;
        bool ok = IERC20(d.tokens[i]).transfer(recipient, d.amounts[i] - feeAmount);
        bool feeOk = true;
        if (feeAmount > 0) {
            feeOk = IERC20(d.tokens[i]).transfer(msg.sender, feeAmount);
        }
        tokens.push(d.tokens[i]);
        amounts.push(d.amounts[i]);
        if (d.quantity == 1) {
          d.tokens[i] = address(0);
          d.amounts[i] = 0;
        }
        require(ok && feeOk, "transfer failed");
    }

    if (d.quantity == 1) {
        d.sender = address(0);
        d.tokens.length = 0;
        d.amounts.length = 0;
        d.expiry = 0;
        for (uint j = 0; j < d.recipients.length; j++) {
            depositRecipients[ephemeralAddress][d.recipients[j]] = false;
            d.recipients[j] = address(0);
        }
        d.recipients.length = 0;
    } else {
        d.recipients.push(recipient);
        depositRecipients[ephemeralAddress][recipient] = true;
    }
    d.quantity = d.quantity - 1;

    emit Redeemed(ephemeralAddress, tokens, amounts, sender, recipient);
  }

  function cancelDeposit(
    address ephemeralAddress
  ) external {
    Deposit storage d = deposits[ephemeralAddress];
    require(d.sender == msg.sender, "unauthorized cancellation request");
    require(d.tokens.length > 0 && d.amounts.length > 0, "no deposit");
    require(block.timestamp >= d.expiry, "deposit not eligible for cancellation yet");

    address[] tokens = [];
    uint[] amounts = [];
    address sender = d.sender;
    uint quantity = d.quantity;

    for (uint i = 0; i < d.tokens.length; i++) {
        bool ok = IERC20(d.tokens[i]).transfer(sender, quantity * d.amounts[i]);
        tokens.push(d.tokens[i]);
        amounts.push(d.amounts[i]);
        d.tokens[i] = address(0);
        d.amounts[i] = 0;
        require(ok, "transfer failed");
    }

    d.sender = address(0);
    d.tokens.length = 0;
    d.amounts.length = 0;
    d.expiry = 0;
    for (uint j = 0; j < d.recipients.length; j++) {
        depositRecipients[ephemeralAddress][d.recipients[j]] = false;
        d.recipients[j] = address(0);
    }
    d.quantity = 0;
    d.recipients.length = 0;

    emit Cancelled(ephemeralAddress, quantity, tokens, amounts, sender);
  }

  function recoverSigner(string digest, uint8 v, string r, string s) public pure returns (address) {
    if (v < 27) v += 27;
    require(v == 27 || v == 28, "bad v");

    address signer = ecrecover(digest, v, r, s);
    require(signer != address(0), "ecrecover failed");
    return signer;
  }

  function setFee(uint _fee) external onlyOwner {
    fee = _fee;
  }
}












contract record VaultFactory is Ownable {




    event NewVault(string name, string symbol, address vault);


    event VaultsMigrated(address oldFactory, address newFactory, uint256 vaultCount);


    event AdminRegistryUpdated(address newRegistry);


    event TokenFactoryUpdated(address newFactory);


    event PriceOracleUpdated(address newOracle);


    event DefaultBotExecutorUpdated(address newBotExecutor);




    mapping(string => address) public record vaultsByName;


    address[] public record allVaults;


    address public adminRegistry;


    address public tokenFactory;


    address public priceOracle;


    address public defaultBotExecutor;


    address public vaultImplementation;





    constructor(address initialOwner) Ownable(initialOwner) {}






    function initialize(
        address _tokenFactory,
        address _priceOracle,
        address _adminRegistry,
        address _defaultBotExecutor
    ) external onlyOwner {
        require(_adminRegistry != address(0), "Zero admin registry address");
        require(_tokenFactory != address(0), "Zero token factory address");
        require(_priceOracle != address(0), "Zero price oracle address");
        require(_defaultBotExecutor != address(0), "Zero bot executor address");

        adminRegistry = _adminRegistry;
        tokenFactory = _tokenFactory;
        priceOracle = _priceOracle;
        defaultBotExecutor = _defaultBotExecutor;

        emit AdminRegistryUpdated(adminRegistry);
        emit TokenFactoryUpdated(tokenFactory);
        emit PriceOracleUpdated(priceOracle);
        emit DefaultBotExecutorUpdated(defaultBotExecutor);
    }




    function setAdminRegistry(address _adminRegistry) external onlyOwner {
        require(_adminRegistry != address(0), "Zero admin registry address");
        adminRegistry = _adminRegistry;
        emit AdminRegistryUpdated(_adminRegistry);
    }


    function setTokenFactory(address _tokenFactory) external onlyOwner {
        require(_tokenFactory != address(0), "Zero token factory address");
        tokenFactory = _tokenFactory;
        emit TokenFactoryUpdated(_tokenFactory);
    }


    function setPriceOracle(address _priceOracle) external onlyOwner {
        require(_priceOracle != address(0), "Zero price oracle address");
        priceOracle = _priceOracle;
        emit PriceOracleUpdated(_priceOracle);
    }


    function setDefaultBotExecutor(address _defaultBotExecutor) external onlyOwner {
        require(_defaultBotExecutor != address(0), "Zero bot executor address");
        defaultBotExecutor = _defaultBotExecutor;
        emit DefaultBotExecutorUpdated(_defaultBotExecutor);
    }







    function createVault(
        string name,
        string symbol
    ) external onlyOwner returns (address vault) {
        require(vaultsByName[name] == address(0), "Vault name exists");


        _updateVaultImplementation();


        vault = address(new Proxy(vaultImplementation, address(this)));


        address shareTokenAddress = TokenFactory(tokenFactory).createTokenWithInitialOwner(
            name,
            "Vault share token representing proportional ownership of vault equity",
            [],
            [],
            [],
            symbol,
            0,  
            18, 
            this
        );


        Vault(vault).initialize(
            priceOracle,
            defaultBotExecutor,
            shareTokenAddress
        );


        address thisOwner = owner();
        Vault(vault).transferOwnership(thisOwner);
        Ownable(shareTokenAddress).transferOwnership(thisOwner);


        vaultsByName[name] = vault;
        allVaults.push(vault);

        emit NewVault(name, symbol, vault);

        return vault;
    }






    function createVaultWithBotExecutor(
        string name,
        string symbol,
        address botExecutor
    ) external onlyOwner returns (address vault) {
        require(vaultsByName[name] == address(0), "Vault name exists");
        require(botExecutor != address(0), "Zero bot executor address");


        _updateVaultImplementation();


        vault = address(new Proxy(vaultImplementation, address(this)));


        address shareTokenAddress = TokenFactory(tokenFactory).createTokenWithInitialOwner(
            name,
            "Vault share token representing proportional ownership of vault equity",
            [],
            [],
            [],
            symbol,
            0,  
            18, 
            this
        );


        Vault(vault).initialize(
            priceOracle,
            botExecutor,
            shareTokenAddress
        );


        address thisOwner = owner();
        Vault(vault).transferOwnership(thisOwner);
        Ownable(shareTokenAddress).transferOwnership(thisOwner);


        vaultsByName[name] = vault;
        allVaults.push(vault);

        emit NewVault(name, symbol, vault);

        return vault;
    }




    function getVault(string name) external view returns (address vault) {
        return vaultsByName[name];
    }



    function getVaultCount() external view returns (uint256 count) {
        return allVaults.length;
    }



    function getAllVaults() external view returns (address[] memory vaults) {
        return allVaults;
    }







    function registerVaultsFromFactory(address[] vaultAddresses, string[] vaultNames) external onlyOwner {
        require(vaultAddresses.length == vaultNames.length, "Array length mismatch");

        for (uint256 i = 0; i < vaultAddresses.length; i++) {
            address vault = vaultAddresses[i];
            string memory name = vaultNames[i];


            if (vaultsByName[name] == address(0)) {
                vaultsByName[name] = vault;
                allVaults.push(vault);
            }
        }

        emit VaultsMigrated(address(0), address(this), vaultAddresses.length);
    }




    function updateVaultImplementation() external onlyOwner {
        _updateVaultImplementation();
    }


    function _updateVaultImplementation() internal {
        address thisOwner = owner();
        vaultImplementation = address(new Vault(address(thisOwner)));
    }

}











contract record Vault is Ownable, Pausable {





    event Deposited(address indexed user, address indexed asset, uint amountIn, uint sharesMinted, uint depositValueUSD);
    event Withdrawn(address indexed user, uint sharesBurned, uint withdrawValueUSD);
    event WithdrawalPayout(address indexed user, address indexed asset, uint amount);
    event AssetAdded(address indexed asset);
    event AssetRemoved(address indexed asset);
    event MinReserveUpdated(address indexed asset, uint newMinReserve);
    event BotExecutorUpdated(address indexed newBotExecutor);
    event PriceOracleUpdated(address indexed newPriceOracle);


    uint public MIN_FIRST_DEPOSIT_USD;


    uint public WAD;


    bool private locked;






    VaultFactory public vaultFactory;


    address public shareToken;


    address[] public record supportedAssets;
    mapping(address => bool) public record isSupported;


    mapping(address => uint) public record minReserve;


    address public botExecutor;


    PriceOracle public priceOracle;





    constructor(address initialOwner) Ownable(initialOwner) {}

    
    function initialize(
        address _priceOracle,
        address _botExecutor,
        address _shareToken
    ) external onlyOwner {
        WAD = 1e18;
        MIN_FIRST_DEPOSIT_USD = 30000 * WAD; 

        require(_priceOracle != address(0), "Vault: invalid oracle");
        require(_botExecutor != address(0), "Vault: invalid bot executor");
        require(_shareToken != address(0), "Vault: invalid share token");


        priceOracle = PriceOracle(_priceOracle);
        botExecutor = _botExecutor;
        shareToken = _shareToken;
        vaultFactory = VaultFactory(msg.sender);

        emit PriceOracleUpdated(_priceOracle);
        emit BotExecutorUpdated(_botExecutor);
    }






    modifier onlySupportedAsset(address asset) {
        require(isSupported[asset], "Vault: asset not supported");
        _;
    }


    modifier nonReentrant() {
        require(!locked, "Vault: reentrant call");
        locked = true;
        _;
        locked = false;
    }





    
    function deposit(address assetIn, uint amountIn) external nonReentrant whenNotPaused onlySupportedAsset(assetIn) returns (uint sharesMinted) {
        require(shareToken != address(0), "Vault: not initialized");
        require(amountIn > 0, "Vault: zero amount");


        _checkDepositEligibility(assetIn);

        uint price = priceOracle.getAssetPrice(assetIn);
        require(price > 0, "Vault: invalid price");

        uint depositValueUSD = (amountIn * price) / WAD;

        uint currentSupply = IERC20(shareToken).totalSupply();


        if (currentSupply == 0) {
            require(depositValueUSD >= MIN_FIRST_DEPOSIT_USD, "Vault: first deposit too small");

            sharesMinted = depositValueUSD;
        } else {

            uint preDepositEquity = getTotalEquity();
            require(preDepositEquity > 0, "Vault: zero equity");
            sharesMinted = (depositValueUSD * currentSupply) / preDepositEquity;
        }

        require(sharesMinted > 0, "Vault: zero shares");


        bool success = IERC20(assetIn).transferFrom(msg.sender, address(botExecutor), amountIn);
        require(success, "Vault: transfer failed");


        Token(shareToken).mint(msg.sender, sharesMinted);

        emit Deposited(msg.sender, assetIn, amountIn, sharesMinted, depositValueUSD);

        return sharesMinted;
    }

    
    function _checkDepositEligibility(address assetIn) internal view {
        bool hasDeficit = false;
        bool assetIsDeficit = false;

        for (uint i = 0; i < supportedAssets.length; i++) {
            address asset = supportedAssets[i];
            uint balance = IERC20(asset).balanceOf(address(botExecutor));
            uint minRes = minReserve[asset];

            if (balance < minRes) {
                hasDeficit = true;
                if (asset == assetIn) {
                    assetIsDeficit = true;
                }
            }
        }


        if (hasDeficit) {
            require(assetIsDeficit, "Vault: must deposit deficit asset");
        }
    }





    
    function withdraw(uint amountUSD) external nonReentrant whenNotPaused returns (uint sharesBurned) {
        require(shareToken != address(0), "Vault: not initialized");
        require(amountUSD > 0, "Vault: zero amount");

        uint totalEquityVal = getTotalEquity();
        require(totalEquityVal > 0, "Vault: zero equity");

        uint currentSupply = IERC20(shareToken).totalSupply();
        require(currentSupply > 0, "Vault: no shares");


        sharesBurned = (amountUSD * currentSupply) / totalEquityVal;
        require(sharesBurned > 0, "Vault: zero shares to burn");
        require(IERC20(shareToken).balanceOf(msg.sender) >= sharesBurned, "Vault: insufficient shares");


        uint withdrawableEquity = getWithdrawableEquity();
        require(amountUSD <= withdrawableEquity, "Vault: insufficient withdrawable liquidity");


        Token(shareToken).burn(msg.sender, sharesBurned);


        _executeWithdrawalPayouts(amountUSD, withdrawableEquity);

        emit Withdrawn(msg.sender, sharesBurned, amountUSD);

        return sharesBurned;
    }

    
    function withdrawShares(uint sharesToBurn) external nonReentrant whenNotPaused returns (uint amountUSD) {
        require(shareToken != address(0), "Vault: not initialized");
        require(sharesToBurn > 0, "Vault: zero shares");
        require(IERC20(shareToken).balanceOf(msg.sender) >= sharesToBurn, "Vault: insufficient shares");

        uint totalEquityVal = getTotalEquity();
        require(totalEquityVal > 0, "Vault: zero equity");

        uint currentSupply = IERC20(shareToken).totalSupply();


        amountUSD = (sharesToBurn * totalEquityVal) / currentSupply;
        require(amountUSD > 0, "Vault: zero value");


        uint withdrawableEquity = getWithdrawableEquity();
        require(amountUSD <= withdrawableEquity, "Vault: insufficient withdrawable liquidity");


        Token(shareToken).burn(msg.sender, sharesToBurn);


        _executeWithdrawalPayouts(amountUSD, withdrawableEquity);

        emit Withdrawn(msg.sender, sharesToBurn, amountUSD);

        return amountUSD;
    }

    
    function _executeWithdrawalPayouts(uint amountUSD, uint withdrawableEquity) internal {
        require(withdrawableEquity > 0, "Vault: no withdrawable equity");

        for (uint i = 0; i < supportedAssets.length; i++) {
            address asset = supportedAssets[i];
            uint balance = IERC20(asset).balanceOf(address(botExecutor));
            uint minRes = minReserve[asset];


            uint withdrawable = 0;
            if (balance > minRes) {
                withdrawable = balance - minRes;
            }

            if (withdrawable == 0) {
                continue; 
            }


            uint price = priceOracle.getAssetPrice(asset);
            if (price == 0) {
                continue;
            }


            uint withdrawableUSD = (withdrawable * price) / WAD;




            uint payoutUSD = (amountUSD * withdrawableUSD) / withdrawableEquity;


            uint payout = (payoutUSD * WAD) / price;


            if (payout > withdrawable) {
                payout = withdrawable;
            }

            if (payout > 0) {
                bool success = IERC20(asset).transferFrom(address(botExecutor), msg.sender, payout);
                require(success, "Vault: transfer failed");
                emit WithdrawalPayout(msg.sender, asset, payout);
            }
        }
    }






    
    function getTotalEquity() public view returns (uint equity) {
        for (uint i = 0; i < supportedAssets.length; i++) {
            address asset = supportedAssets[i];
            uint balance = IERC20(asset).balanceOf(address(botExecutor));

            if (balance > 0) {
                uint price = priceOracle.getAssetPrice(asset);
                if (price > 0) {
                    equity += (balance * price) / WAD;
                }
            }
        }
        return equity;
    }

    
    function getWithdrawableEquity() public view returns (uint withdrawableEquity) {
        for (uint i = 0; i < supportedAssets.length; i++) {
            address asset = supportedAssets[i];
            uint balance = IERC20(asset).balanceOf(address(botExecutor));
            uint minRes = minReserve[asset];

            if (balance > minRes) {
                uint withdrawable = balance - minRes;
                uint price = priceOracle.getAssetPrice(asset);
                if (price > 0) {
                    withdrawableEquity += (withdrawable * price) / WAD;
                }
            }
        }
        return withdrawableEquity;
    }

    
    function getNAVPerShare() public view returns (uint navPerShare) {
        if (shareToken == address(0)) {
            return WAD;
        }
        uint supply = IERC20(shareToken).totalSupply();
        if (supply == 0) {
            return WAD; 
        }
        uint equity = getTotalEquity();
        return (equity * WAD) / supply;
    }



    
    function getWithdrawableBalance(address asset) public view returns (uint withdrawable) {
        require(isSupported[asset], "Vault: asset not supported");
        uint balance = IERC20(asset).balanceOf(address(botExecutor));
        uint minRes = minReserve[asset];

        if (balance > minRes) {
            return balance - minRes;
        }
        return 0;
    }

    
    function getSupportedAssets() external view returns (address[] memory assets) {
        return supportedAssets;
    }


    
    function getAssetInfo(address asset) external view returns (
        uint balance,
        uint minRes,
        uint withdrawable,
        uint price
    ) {
        require(isSupported[asset], "Vault: asset not supported");
        balance = IERC20(asset).balanceOf(address(botExecutor));
        minRes = minReserve[asset];
        withdrawable = balance > minRes ? balance - minRes : 0;
        price = priceOracle.getAssetPrice(asset);
    }

    

    
    function getDeficitAssets() external view returns (address[] memory deficitAssets) {

        uint count = 0;
        for (uint i = 0; i < supportedAssets.length; i++) {
            address asset = supportedAssets[i];
            uint balance = IERC20(asset).balanceOf(address(botExecutor));
            if (balance < minReserve[asset]) {
                count++;
            }
        }

        deficitAssets = new address[](count);
        uint idx = 0;
        for (uint j = 0; j < supportedAssets.length; j++) {
            address asset = supportedAssets[j];
            uint balance = IERC20(asset).balanceOf(address(botExecutor));
            if (balance < minReserve[asset]) {
                deficitAssets[idx] = asset;
                idx++;
            }
        }

        return deficitAssets;
    }

    
    function getUserValue(address user) external view returns (uint valueUSD) {
        if (shareToken == address(0)) {
            return 0;
        }
        uint userShares = IERC20(shareToken).balanceOf(user);
        if (userShares == 0) {
            return 0;
        }
        return (userShares * getNAVPerShare()) / WAD;
    }





    
    function addSupportedAsset(address asset) external onlyOwner {
        require(asset != address(0), "Vault: invalid asset");
        require(!isSupported[asset], "Vault: asset already supported");

        isSupported[asset] = true;
        supportedAssets.push(asset);

        emit AssetAdded(asset);
    }

    
    function removeSupportedAsset(address asset) external onlyOwner {
        require(isSupported[asset], "Vault: asset not supported");
        require(IERC20(asset).balanceOf(address(botExecutor)) == 0, "Vault: asset has balance");

        isSupported[asset] = false;


        for (uint i = 0; i < supportedAssets.length; i++) {
            if (supportedAssets[i] == asset) {
                address lastAsset = supportedAssets[supportedAssets.length - 1];
                supportedAssets[i] = lastAsset;
                supportedAssets[supportedAssets.length - 1] = address(0);
                supportedAssets.length -= 1;
                break;
            }
        }


        minReserve[asset] = 0;

        emit AssetRemoved(asset);
    }

    
    function setMinReserve(address asset, uint newMinReserve) external onlyOwner onlySupportedAsset(asset) {
        minReserve[asset] = newMinReserve;
        emit MinReserveUpdated(asset, newMinReserve);
    }

    
    function setBotExecutor(address newBotExecutor) external onlyOwner {
        botExecutor = newBotExecutor;
        emit BotExecutorUpdated(newBotExecutor);
    }

    
    function setPriceOracle(address newPriceOracle) external onlyOwner {
        require(newPriceOracle != address(0), "Vault: invalid oracle");
        priceOracle = PriceOracle(newPriceOracle);
        emit PriceOracleUpdated(newPriceOracle);
    }


    
    function pause() external onlyOwner {
        _pause();
    }

    
    function unpause() external onlyOwner {
        _unpause();
    }





    
    function rescueToken(address token, address to, uint amount) external onlyOwner {
        require(to != address(0), "Vault: invalid recipient");
        bool success = IERC20(token).transfer(to, amount);
        require(success, "Vault: transfer failed");
    }
}


// SPDX-License-Identifier: MIT
















abstract contract ERC4626 is ERC20 {

    address private _asset;
    uint8 private _underlyingDecimals;

    bool private _erc4626Initialized;

    event Deposit(address indexed caller, address indexed owner, uint256 assets, uint256 shares);
    event Withdraw(address indexed caller, address indexed receiver, address indexed owner, uint256 assets, uint256 shares);

    error ERC4626ExceededMaxDeposit(address receiver, uint256 assets, uint256 max);
    error ERC4626ExceededMaxMint(address receiver, uint256 shares, uint256 max);
    error ERC4626ExceededMaxWithdraw(address owner, uint256 assets, uint256 max);
    error ERC4626ExceededMaxRedeem(address owner, uint256 shares, uint256 max);

    
    constructor(address asset_) {
        _underlyingDecimals = _tryGetAssetDecimals(asset_);
        _asset = asset_;
    }

    
    function __ERC4626_init(address asset_) internal {
        require(!_erc4626Initialized, "ERC4626: already initialized");
        _underlyingDecimals = _tryGetAssetDecimals(asset_);
        _asset = asset_;
        _erc4626Initialized = true;
    }


    function _tryGetAssetDecimals(address token) internal view returns (uint8) {
        if (token != address(0)) {
            try IERC20Metadata(token).decimals() returns (uint8 tokenDecimals) {
                return tokenDecimals;
            } catch {}
        }
        return 18;
    }

    
    function decimals() public view virtual override returns (uint8) { 
        return _underlyingDecimals + _decimalsOffset();
    }

    
    function asset() public view virtual returns (address) {
        return _asset;
    }

    
    function totalAssets() public view virtual returns (uint256) {
        return IERC20(asset()).balanceOf(address(this));
    }

    
    function convertToShares(uint256 assets) public view virtual returns (uint256) {
        return _convertToShares(assets, false);
    }

    
    function convertToAssets(uint256 shares) public view virtual returns (uint256) {
        return _convertToAssets(shares, false);
    }

    
    function maxDeposit(address) public view virtual returns (uint256) {
        return 2 ** 256 - 1; 
    }

    
    function maxMint(address) public view virtual returns (uint256) {
        return 2 ** 256 - 1; 
    }

    
    function maxWithdraw(address owner) public view virtual returns (uint256) {
        return previewRedeem(maxRedeem(owner));
    }

    
    function maxRedeem(address owner) public view virtual returns (uint256) {
        return balanceOf(owner);
    }

    
    function previewDeposit(uint256 assets) public view virtual returns (uint256) {
        return _convertToShares(assets, false);
    }

    
    function previewMint(uint256 shares) public view virtual returns (uint256) {
        return _convertToAssets(shares, true);
    }

    
    function previewWithdraw(uint256 assets) public view virtual returns (uint256) {
        return _convertToShares(assets, true);
    }

    
    function previewRedeem(uint256 shares) public view virtual returns (uint256) {
        return _convertToAssets(shares, false);
    }

    
    function deposit(uint256 assets, address receiver) public virtual returns (uint256) {
        uint256 maxAssets = maxDeposit(receiver);
        if (assets > maxAssets) {
            revert ERC4626ExceededMaxDeposit(receiver, assets, maxAssets);
        }

        uint256 shares = previewDeposit(assets);
        _deposit(_msgSender(), receiver, assets, shares);

        return shares;
    }

    
    function mint(uint256 shares, address receiver) public virtual returns (uint256) {
        uint256 maxShares = maxMint(receiver);
        if (shares > maxShares) {
            revert ERC4626ExceededMaxMint(receiver, shares, maxShares);
        }

        uint256 assets = previewMint(shares);
        _deposit(_msgSender(), receiver, assets, shares);

        return assets;
    }

    
    function withdraw(uint256 assets, address receiver, address owner) public virtual returns (uint256) {
        uint256 maxAssets = maxWithdraw(owner);
        if (assets > maxAssets) {
            revert ERC4626ExceededMaxWithdraw(owner, assets, maxAssets);
        }

        uint256 shares = previewWithdraw(assets);
        _withdraw(_msgSender(), receiver, owner, assets, shares);

        return shares;
    }

    
    function redeem(uint256 shares, address receiver, address owner) public virtual returns (uint256) {
        uint256 maxShares = maxRedeem(owner);
        if (shares > maxShares) {
            revert ERC4626ExceededMaxRedeem(owner, shares, maxShares);
        }

        uint256 assets = previewRedeem(shares);
        _withdraw(_msgSender(), receiver, owner, assets, shares);

        return assets;
    }

    
    function _convertToShares(uint256 assets, bool roundUp) internal view virtual returns (uint256) {
        return _mulDiv(assets, totalSupply() + 10 ** _decimalsOffset(), totalAssets() + 1, roundUp);
    }

    
    function _convertToAssets(uint256 shares, bool roundUp) internal view virtual returns (uint256) {
        return _mulDiv(shares, totalAssets() + 1, totalSupply() + 10 ** _decimalsOffset(), roundUp);
    }

    
    function _deposit(address caller, address receiver, uint256 assets, uint256 shares) internal virtual {


        _transferIn(caller, assets);
        _mint(receiver, shares);

        emit Deposit(caller, receiver, assets, shares);
    }

    
    function _withdraw(
        address caller,
        address receiver,
        address owner,
        uint256 assets,
        uint256 shares
    ) internal virtual {
        if (caller != owner) {
            _spendAllowance(owner, caller, shares);
        }



        _burn(owner, shares);
        _transferOut(receiver, assets);

        emit Withdraw(caller, receiver, owner, assets, shares);
    }


    function _transferIn(address from, uint256 assets) internal virtual {
        require(IERC20(asset()).transferFrom(from, address(this), assets), "ERC4626: transferIn failed");
    }


    function _transferOut(address to, uint256 assets) internal virtual {
        require(IERC20(asset()).transfer(to, assets), "ERC4626: transferOut failed");
    }

    function _decimalsOffset() internal view virtual returns (uint8) {
        return 0;
    }


    function _mulDiv(uint256 x, uint256 y, uint256 denominator, bool roundUp) internal pure returns (uint256) {
        require(denominator > 0, "ERC4626: div by zero");
        uint256 z = (x * y) / denominator;
        if (roundUp && ((x * y) % denominator) > 0) {
            z += 1;
        }
        return z;
    }
}












contract record YieldVault is ERC4626, Ownable, Pausable {
    uint256 public deployedAssets;
    bool public vaultInitialized;

    event VaultInitialized(address indexed asset, string name, string symbol);
    event CapitalDeployed(address indexed to, uint256 assets, uint256 totalDeployed);
    event CapitalReturned(address indexed from, uint256 assets, uint256 totalDeployed);
    event StrategyGainReported(uint256 profit, uint256 newTotalAssets);
    event StrategyLossReported(uint256 loss, uint256 newTotalAssets);

    constructor(address initialOwner)
        Ownable(initialOwner)
        ERC4626(address(0))
    {}

    function initialize(
        address asset_,
        string name_,
        string symbol_
    ) external onlyOwner {
        require(!vaultInitialized, "YieldVault: already initialized");
        require(asset_ != address(0), "YieldVault: asset=0");
        require(asset_ != address(this), "YieldVault: invalid asset");

        __ERC20_init(name_, symbol_);
        __ERC4626_init(asset_);
        vaultInitialized = true;
        deployedAssets = 0;

        emit VaultInitialized(asset_, name_, symbol_);
    }



    function totalAssets() public view override returns (uint256) {
        if (!vaultInitialized) return 0;
        return IERC20(asset()).balanceOf(address(this)) + deployedAssets;
    }

    function maxDeposit(address receiver) public view override returns (uint256) {
        if (!vaultInitialized || paused()) return 0;
        return super.maxDeposit(receiver);
    }

    function maxMint(address receiver) public view override returns (uint256) {
        if (!vaultInitialized || paused()) return 0;
        return super.maxMint(receiver);
    }

    function maxWithdraw(address ownerAddr) public view override returns (uint256) {
        if (!vaultInitialized || paused()) return 0;
        uint256 ownerMax = _convertToAssets(balanceOf(ownerAddr), false);
        uint256 idle = IERC20(asset()).balanceOf(address(this));
        return ownerMax < idle ? ownerMax : idle;
    }

    function maxRedeem(address ownerAddr) public view override returns (uint256) {
        if (!vaultInitialized || paused()) return 0;
        uint256 ownerShares = balanceOf(ownerAddr);
        uint256 idle = IERC20(asset()).balanceOf(address(this));
        uint256 idleShares = _convertToShares(idle, false);
        return ownerShares < idleShares ? ownerShares : idleShares;
    }











    function deposit(uint256 assets, address receiver) public override whenNotPaused returns (uint256) {
        _requireInitialized();
        require(assets <= maxDeposit(receiver), "ERC4626: deposit exceeds max");
        uint256 shares = previewDeposit(assets);
        _deposit(_msgSender(), receiver, assets, shares);
        return shares;
    }

    function mint(uint256 shares, address receiver) public override whenNotPaused returns (uint256) {
        _requireInitialized();
        require(shares <= maxMint(receiver), "ERC4626: mint exceeds max");
        uint256 assets = previewMint(shares);
        _deposit(_msgSender(), receiver, assets, shares);
        return assets;
    }

    function withdraw(uint256 assets, address receiver, address ownerAddr) public override whenNotPaused returns (uint256) {
        _requireInitialized();
        require(assets <= maxWithdraw(ownerAddr), "ERC4626: withdraw exceeds max");
        uint256 shares = previewWithdraw(assets);
        _withdraw(_msgSender(), receiver, ownerAddr, assets, shares);
        return shares;
    }

    function redeem(uint256 shares, address receiver, address ownerAddr) public override whenNotPaused returns (uint256) {
        _requireInitialized();
        require(shares <= maxRedeem(ownerAddr), "ERC4626: redeem exceeds max");
        uint256 assets = previewRedeem(shares);
        _withdraw(_msgSender(), receiver, ownerAddr, assets, shares);
        return assets;
    }



    function deployCapital(address to, uint256 assets) external onlyOwner {
        _requireInitialized();
        require(to != address(0), "YieldVault: to=0");
        require(assets > 0, "YieldVault: zero deploy");
        uint256 idle = IERC20(asset()).balanceOf(address(this));
        require(idle >= assets, "YieldVault: insufficient idle");

        deployedAssets += assets;
        require(IERC20(asset()).transfer(to, assets), "YieldVault: deploy failed");

        emit CapitalDeployed(to, assets, deployedAssets);
    }

    function returnCapital(address from, uint256 assets) external onlyOwner {
        _requireInitialized();
        require(from != address(0), "YieldVault: from=0");
        require(assets > 0, "YieldVault: zero return");
        require(assets <= deployedAssets, "YieldVault: exceeds deployed");

        deployedAssets -= assets;
        require(IERC20(asset()).transferFrom(from, address(this), assets), "YieldVault: return failed");

        emit CapitalReturned(from, assets, deployedAssets);
    }

    function reportStrategyGain(uint256 profit) external onlyOwner {
        _requireInitialized();
        require(profit > 0, "YieldVault: zero gain");

        deployedAssets += profit;

        emit StrategyGainReported(profit, totalAssets());
    }

    function reportStrategyLoss(uint256 loss) external onlyOwner {
        _requireInitialized();
        require(loss > 0, "YieldVault: zero loss");
        require(loss <= deployedAssets, "YieldVault: loss exceeds deployed");

        deployedAssets -= loss;

        emit StrategyLossReported(loss, totalAssets());
    }



    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }



    function exchangeRate() external view returns (uint256) {
        _requireInitialized();
        if (totalSupply() == 0) return 1e18;
        return (totalAssets() * 1e18) / totalSupply();
    }

    function _requireInitialized() internal view {
        require(vaultInitialized, "YieldVault: not initialized");
    }
}

































































contract record Mercata is Authorizable {
    RateStrategy public rateStrategy;
    PriceOracle public priceOracle;
    CollateralVault public collateralVault;
    LiquidityPool public liquidityPool;
    LendingPool public lendingPool;
    PoolConfigurator public poolConfigurator;
    LendingRegistry public lendingRegistry;
    MercataBridge public mercataBridge;
    PoolFactory public poolFactory;
    TokenFactory public tokenFactory;
    FeeCollector public feeCollector;
    AdminRegistry public adminRegistry;
    CDPEngine public cdpEngine;
    CDPVault public cdpVault;
    CDPRegistry public cdpRegistry;
    CDPReserve public cdpReserve;
    SafetyModule public safetyModule;
    SaveUSDSTVault public saveUSDSTVault;
    Rewards public rewards;
    Token public cataToken;
    Escrow public escrow;
    MetalForge public metalForge;

    constructor() public {

        address implOwnerIgnored = address("deadbeef");


        address adminRegistryImpl = address(new AdminRegistry());
        adminRegistry = AdminRegistry(address(new Proxy(adminRegistryImpl, this)));
        adminRegistry.initialize([this]); 
        Ownable(address(adminRegistry)).transferOwnership(address(adminRegistry));


        address feeCollectorImpl = address(new FeeCollector(implOwnerIgnored));
        feeCollector = FeeCollector(address(new Proxy(feeCollectorImpl, this)));
        Ownable(feeCollector).transferOwnership(address(adminRegistry));


        address tokenFactoryImpl = address(new TokenFactory(implOwnerIgnored));
        tokenFactory = TokenFactory(address(new Proxy(tokenFactoryImpl, this)));
        Ownable(tokenFactory).transferOwnership(address(adminRegistry));

        address poolFactoryImpl = address(new PoolFactory(implOwnerIgnored));
        poolFactory = PoolFactory(address(new Proxy(poolFactoryImpl, this)));
        poolFactory.initialize(address(tokenFactory), address(adminRegistry), address(feeCollector));
        Ownable(poolFactory).transferOwnership(address(adminRegistry));
        adminRegistry.castVoteOnIssue(address(adminRegistry), "addWhitelist", address(tokenFactory), "createTokenWithInitialOwner", address(poolFactory));


        address lendingRegistryImpl = address(new LendingRegistry(implOwnerIgnored));
        lendingRegistry = LendingRegistry(address(new Proxy(lendingRegistryImpl, this)));
        Ownable(lendingRegistry).transferOwnership(address(adminRegistry));

        address collateralVaultImpl = address(new CollateralVault(implOwnerIgnored));
        collateralVault = CollateralVault(address(new Proxy(collateralVaultImpl, this)));
        collateralVault.initialize(address(lendingRegistry));
        Ownable(collateralVault).transferOwnership(address(adminRegistry));

        address liquidityPoolImpl = address(new LiquidityPool(implOwnerIgnored));
        liquidityPool = LiquidityPool(address(new Proxy(liquidityPoolImpl, this)));
        liquidityPool.initialize(address(lendingRegistry));
        Ownable(liquidityPool).transferOwnership(address(adminRegistry));

        address rateStrategyImpl = address(new RateStrategy());
        rateStrategy = RateStrategy(address(new Proxy(rateStrategyImpl, this)));
        Ownable(address(rateStrategy)).transferOwnership(address(adminRegistry));

        address priceOracleImpl = address(new PriceOracle(implOwnerIgnored));
        priceOracle = PriceOracle(address(new Proxy(priceOracleImpl, this)));
        priceOracle.initialize();
        Ownable(priceOracle).transferOwnership(address(adminRegistry));

        address poolConfiguratorImpl = address(new PoolConfigurator(implOwnerIgnored));
        poolConfigurator = PoolConfigurator(address(new Proxy(poolConfiguratorImpl, this)));
        poolConfigurator.initialize(address(lendingRegistry));
        Ownable(poolConfigurator).transferOwnership(address(adminRegistry));

        address safetyModuleImpl = address(new SafetyModule(implOwnerIgnored));
        safetyModule = SafetyModule(address(new Proxy(safetyModuleImpl, this)));
        safetyModule.initialize(address(lendingRegistry), address(tokenFactory));
        Ownable(safetyModule).transferOwnership(address(adminRegistry));

        address lendingPoolImpl = address(new LendingPool(implOwnerIgnored));
        lendingPool = LendingPool(address(new Proxy(lendingPoolImpl, this)));
        lendingPool.initialize(address(lendingRegistry), address(poolConfigurator), address(tokenFactory), address(feeCollector), address(safetyModule));
        Ownable(lendingPool).transferOwnership(address(adminRegistry));

        adminRegistry.castVoteOnIssue(address(adminRegistry), "addWhitelist", address(lendingRegistry), "setLendingPool", address(poolConfigurator));
        adminRegistry.castVoteOnIssue(address(adminRegistry), "addWhitelist", address(lendingRegistry), "setLiquidityPool", address(poolConfigurator));
        adminRegistry.castVoteOnIssue(address(adminRegistry), "addWhitelist", address(lendingRegistry), "setCollateralVault", address(poolConfigurator));
        adminRegistry.castVoteOnIssue(address(adminRegistry), "addWhitelist", address(lendingRegistry), "setRateStrategy", address(poolConfigurator));
        adminRegistry.castVoteOnIssue(address(adminRegistry), "addWhitelist", address(lendingRegistry), "setPriceOracle", address(poolConfigurator));
        adminRegistry.castVoteOnIssue(address(adminRegistry), "addWhitelist", address(lendingRegistry), "setAllComponents", address(poolConfigurator));
        authorizations[address(adminRegistry)][address(poolConfigurator)] = 1;
        poolConfigurator.initializeProtocol(address(lendingPool),address(liquidityPool),address(collateralVault),address(rateStrategy),address(priceOracle),address(tokenFactory),[],[],[],[],[],[],[],0,0,1000);


        address mercataBridgeImpl = address(new MercataBridge(implOwnerIgnored));
        mercataBridge = MercataBridge(address(new Proxy(mercataBridgeImpl, this)));


        cataToken = Token(address(0x2680dc6693021cd3fefb84351570874fbef8332a));


        address rewardsImpl = address(new Rewards(implOwnerIgnored));
        rewards = Rewards(address(new Proxy(rewardsImpl, this)));
        rewards.initialize(address(cataToken));
        Ownable(rewards).transferOwnership(address(0x000000000000000000000000000000000000100c));


        address saveUSDSTVaultImpl = address(new SaveUSDSTVault(implOwnerIgnored));
        saveUSDSTVault = SaveUSDSTVault(address(new Proxy(saveUSDSTVaultImpl, this)));
        saveUSDSTVault.initialize(address(0x937efa7e3a77e20bbdbd7c0d32b6514f368c1010), "Save USDST", "saveUSDST");
        Ownable(saveUSDSTVault).transferOwnership(address(0x000000000000000000000000000000000000100c));


        address cdpRegistryImpl = address(new CDPRegistry(implOwnerIgnored));
        cdpRegistry = CDPRegistry(address(new Proxy(cdpRegistryImpl, this)));

        address cdpVaultImpl = address(new CDPVault(implOwnerIgnored));
        cdpVault = CDPVault(address(new Proxy(cdpVaultImpl, this)));
        cdpVault.initialize(address(cdpRegistry));
        Ownable(cdpVault).transferOwnership(address(adminRegistry));

        address cdpEngineImpl = address(new CDPEngine(implOwnerIgnored));
        cdpEngine = CDPEngine(address(new Proxy(cdpEngineImpl, this)));
        cdpEngine.initialize(address(cdpRegistry));
        Ownable(cdpEngine).transferOwnership(address(adminRegistry));

        address cdpReserveImpl = address(new CDPReserve(implOwnerIgnored));
        cdpReserve = CDPReserve(address(new Proxy(cdpReserveImpl, this)));
        cdpReserve.initialize(address(cdpRegistry));
        Ownable(cdpReserve).transferOwnership(address(adminRegistry));

        cdpRegistry.setAllComponents(address(cdpVault), address(cdpEngine), address(priceOracle), address(0x937efa7e3a77e20bbdbd7c0d32b6514f368c1010), address(tokenFactory), address(feeCollector), address(cdpReserve));
        Ownable(cdpRegistry).transferOwnership(address(adminRegistry));

        address escrowImpl = address(new Escrow(implOwnerIgnored));
        escrow = Escrow(address(new Proxy(escrowImpl, this)));
        Ownable(escrow).transferOwnership(address(adminRegistry));

        address metalForgeImpl = address(new MetalForge(implOwnerIgnored));
        metalForge = MetalForge(address(new Proxy(metalForgeImpl, this)));
        metalForge.initialize(
            address(0x0000000000000000000000000000000000001002),
            address(0x141e73dc8d2dbbda4fba3797527d22be4b2c4744),
            address(0x000000000000000000000000000000000000100d),
            address(0x937efa7e3a77e20bbdbd7c0d32b6514f368c1010)
        );
        Ownable(metalForge).transferOwnership(address(0x000000000000000000000000000000000000100c));

        mercataBridge.initialize(address(tokenFactory), address(lendingRegistry), address(metalForge));
        Ownable(mercataBridge).transferOwnership(address(adminRegistry));

        adminRegistry.swapAdmin(this, msg.sender);
    }
}

