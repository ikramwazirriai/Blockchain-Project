require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config({ path: require("path").join(__dirname, ".env") });

/** @type import('hardhat/config').HardhatUserConfig */
const networks = {
  hardhat: { chainId: 31337 },
  localhost: { url: "http://127.0.0.1:8545", chainId: 31337 },
};

const deployerPrivateKey = process.env.DEPLOYER_PRIVATE_KEY?.trim();
const normalizedDeployerKey = deployerPrivateKey
  ? deployerPrivateKey.startsWith("0x")
    ? deployerPrivateKey
    : `0x${deployerPrivateKey}`
  : undefined;

if (process.env.SEPOLIA_RPC_URL) {
  networks.sepolia = {
    url: process.env.SEPOLIA_RPC_URL,
    chainId: 11155111,
    accounts: normalizedDeployerKey ? [normalizedDeployerKey] : [],
  };
}

module.exports = {
  solidity: "0.8.24",
  networks,
  gasReporter: {
    enabled: process.env.REPORT_GAS === "true",
    currency: "USD",
  },
};
