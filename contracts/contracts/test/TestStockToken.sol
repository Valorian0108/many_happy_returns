// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "../interfaces/IPolicyRegistry.sol";

/// @title TestStockToken
/// @notice Test fixture, NOT a product contract. Deployed five times with
///         different symbols on Base Sepolia, where no B20 stock tokens exist.
///         Models the transfer surface of a B20: enforces the three transfer
///         policy scopes and the transfer pause at transfer time, the way a
///         B20 does, reading the registry passed to its constructor.
/// @dev Fidelity rules, from COMPLETE-BUILD-GUIDE section 4:
///      - policyId returns the stored id per scope; unset scopes return 0,
///        the allow-all sentinel. Selector 0xdb3de624.
///      - isPaused returns the transfer pause flag for feature 0 only.
///        Selector 0xbc61e733.
///      - uiMultiplier defaults to 1e18. That is a deliberate simplification:
///        NVDAc on mainnet is 1.00053793957637e18, so on Sepolia at least one
///        token must be set to a non-1 multiplier with setUiMultiplier.
///      - decimals is 8, like the live stock tokens.
///      - approve is NOT gated, matching a B20.
///      - It reverts with the real B20 errors, PolicyForbids and ContractPaused.
///      - Mint and the setters are deployer only.
contract TestStockToken is ERC20 {
    bytes32 public constant TRANSFER_SENDER_POLICY =
        0xb81736c875ab819dd97f59f2a6542cfb731ad52b4ae15a6f24df2fb02b0327f5;
    bytes32 public constant TRANSFER_RECEIVER_POLICY =
        0x8a4b3fa2d8b921852bc0089c6ef0958aa6961897be36fd731330fe2cd23f8363;
    bytes32 public constant TRANSFER_EXECUTOR_POLICY =
        0x10be5173aff2a44e748bd9acd8b19fe34689581398a9db7ba2fb671e786ff7d8;

    /// @dev PausableFeature ordinal of TRANSFER is 0, per Base's B20Constants.
    uint8 public constant TRANSFER_PAUSE_FEATURE = 0;

    // The real B20 errors, for fidelity and for the stricter-token tests.
    // The gate checks first, so the UI should never see these.
    error ContractPaused(uint8 feature);
    error PolicyForbids(bytes32 policyScope, uint64 policyId);
    error NotDeployer();
    error ZeroAddress();

    address public immutable registry;
    address public immutable deployer;

    mapping(bytes32 => uint64) private policies;
    bool private transferPaused;
    uint256 private multiplier = 1e18;

    modifier onlyDeployer() {
        if (msg.sender != deployer) revert NotDeployer();
        _;
    }

    /// @param registry_ on Sepolia the real registry
    ///        0x8453000000000000000000000000000000000002. Locally the mock.
    ///        There is no other registry path.
    constructor(
        string memory name_,
        string memory symbol_,
        address registry_
    ) ERC20(name_, symbol_) {
        if (registry_ == address(0)) revert ZeroAddress();
        registry = registry_;
        deployer = msg.sender;
    }

    function decimals() public pure override returns (uint8) {
        return 8;
    }

    /// @notice Selector 0xdb3de624, the one live stock tokens answer.
    function policyId(bytes32 scope) external view returns (uint64) {
        return policies[scope];
    }

    /// @notice Selector 0xbc61e733. Only feature 0 (TRANSFER) can be paused
    ///         on this fixture; other features return false.
    function isPaused(uint8 feature) external view returns (bool) {
        return feature == TRANSFER_PAUSE_FEATURE && transferPaused;
    }

    /// @notice Selector 0xa60bf13d. Defaults to 1e18; see setUiMultiplier.
    function uiMultiplier() external view returns (uint256) {
        return multiplier;
    }

    function setPolicy(bytes32 scope, uint64 id) external onlyDeployer {
        policies[scope] = id;
    }

    function setTransferPaused(bool paused) external onlyDeployer {
        transferPaused = paused;
    }

    /// @notice Test control. Set a non-1 multiplier on at least one Sepolia
    ///         token so the frontend conversion is proven against a real
    ///         non-1 value. Do not assume 1e18 anywhere.
    function setUiMultiplier(uint256 m) external onlyDeployer {
        if (m == 0) revert ZeroAddress();
        multiplier = m;
    }

    function mint(address to, uint256 amount) external onlyDeployer {
        _mint(to, amount);
    }

    /// @dev Enforcement runs on transfers only, not on mint (from == 0),
    ///      matching the fixture's scope: it models the transfer surface.
    ///      msg.sender inside _update is the original caller, so the executor
    ///      check covers transferFrom callers exactly like Denim does.
    function _update(address from, address to, uint256 value) internal virtual override {
        if (from != address(0)) {
            _enforceTransferPolicy(from, to, msg.sender);
        }
        super._update(from, to, value);
    }

    function _enforceTransferPolicy(address from, address to, address executor) internal view {
        if (transferPaused) revert ContractPaused(TRANSFER_PAUSE_FEATURE);
        _checkScope(TRANSFER_SENDER_POLICY, from);
        _checkScope(TRANSFER_RECEIVER_POLICY, to);
        _checkScope(TRANSFER_EXECUTOR_POLICY, executor);
    }

    function _checkScope(bytes32 scope, address account) private view {
        uint64 id = policies[scope];
        if (!IPolicyRegistry(registry).isAuthorized(id, account)) {
            revert PolicyForbids(scope, id);
        }
    }
}
