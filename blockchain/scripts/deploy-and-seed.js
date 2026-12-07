const fs = require("fs");
const path = require("path");
const { ethers, network } = require("hardhat");

async function main() {
  const signers = await ethers.getSigners();
  const organizer = signers[0];
  if (!organizer) throw new Error("No deployer is configured for this network.");

  // Remote demo deployments use one MetaMask wallet for every writable role;
  // the organizer is also authorized as a partner and verifier by the contract.
  const partnerA = signers[1] || organizer;
  const partnerB = signers[2] || organizer;
  const gate1 = signers[3] || organizer;
  const attendee1 = signers[4] || { address: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65" };
  const attendee2 = signers[5] || { address: "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc" };

  let contract;
  let contractAddress;
  let deployReceipt;

  if (process.env.EXISTING_CONTRACT_ADDRESS) {
    contractAddress = ethers.getAddress(process.env.EXISTING_CONTRACT_ADDRESS.trim());
    if ((await ethers.provider.getCode(contractAddress)) === "0x") {
      throw new Error(`No contract found at EXISTING_CONTRACT_ADDRESS ${contractAddress}`);
    }
    contract = await ethers.getContractAt("EventTicketVerification", contractAddress, organizer);
    const existingOrganizer = await contract.organizer();
    if (existingOrganizer.toLowerCase() !== organizer.address.toLowerCase()) {
      throw new Error("EXISTING_CONTRACT_ADDRESS is controlled by a different organizer wallet.");
    }
    console.log("Resuming demo seeding on existing contract:", contractAddress);
  } else {
    console.log("Deploying simplified EventTicketVerification to:", network.name);
    const Factory = await ethers.getContractFactory("EventTicketVerification");
    contract = await Factory.connect(organizer).deploy();
    deployReceipt = await contract.deploymentTransaction().wait();
    contractAddress = await contract.getAddress();
  }
  const chainId = Number((await ethers.provider.getNetwork()).chainId);

  const txRecords = deployReceipt
    ? [
        {
          action: "Deploy Contract",
          actor: "Organizer Admin",
          txHash: deployReceipt.hash,
          blockNumber: Number(deployReceipt.blockNumber),
          gasUsed: deployReceipt.gasUsed.toString(),
        },
      ]
    : [];

  async function recordTx(action, actor, txPromise) {
    const tx = await txPromise;
    const receipt = await tx.wait();
    txRecords.push({
      action,
      actor,
      txHash: receipt.hash,
      blockNumber: Number(receipt.blockNumber),
      gasUsed: receipt.gasUsed.toString(),
    });
  }

  for (const [label, partner] of [["Partner A", partnerA], ["Partner B", partnerB]]) {
    if (!(await contract.authorizedPartners(partner.address))) {
      await recordTx(`Authorize ${label}`, "Organizer", contract.connect(organizer).addPartner(partner.address));
    }
  }
  if (!(await contract.authorizedVerifiers(gate1.address))) {
    await recordTx("Authorize Gate Scanner", "Organizer", contract.connect(organizer).addVerifier(gate1.address));
  }

  const event1Date = Math.floor(Date.now() / 1000) + 86400 * 14;
  const event2Date = Math.floor(Date.now() / 1000) + 86400 * 28;

  await recordTx(
    "Create Event #1 (UMT Tech Summit 2026)",
    "Organizer",
    contract.connect(organizer).createEvent("UMT Tech Summit 2026", "UMT Main Auditorium, Lahore", event1Date, 200)
  );
  await recordTx(
    "Create Event #2 (Lahore Cultural Night)",
    "Organizer",
    contract.connect(organizer).createEvent("Lahore Cultural Night", "Alhamra Arts Council, Lahore", event2Date, 150)
  );

  // Seed 4 synthetic tickets (1 already used, 3 valid)
  await recordTx(
    "Issue TKT-1001",
    "Partner A (BookMe.pk)",
    contract.connect(partnerA).issueTicket("TKT-1001", 1, attendee1.address, "VIP Pass")
  );
  await recordTx(
    "Check-In TKT-1001",
    "Gate Scanner 1",
    contract.connect(gate1).verifyAndUseTicket("TKT-1001")
  );
  await recordTx(
    "Issue TKT-1002",
    "Partner B (UMT Box Office)",
    contract.connect(partnerB).issueTicket("TKT-1002", 1, attendee1.address, "Student Pass")
  );
  await recordTx(
    "Issue TKT-1003",
    "Partner A (BookMe.pk)",
    contract.connect(partnerA).issueTicket("TKT-1003", 1, attendee2.address, "General Admission")
  );
  await recordTx(
    "Issue TKT-2001",
    "Partner B (UMT Box Office)",
    contract.connect(partnerB).issueTicket("TKT-2001", 2, attendee2.address, "Front Row")
  );

  const artifact = require("../artifacts/contracts/EventTicketVerification.sol/EventTicketVerification.json");

  const demoAccounts = [
    { label: "Organizer (Admin)", role: "ORGANIZER", address: organizer.address },
    { label: "Partner A: BookMe.pk", role: "PARTNER", address: partnerA.address },
    { label: "Partner B: UMT Box Office", role: "PARTNER", address: partnerB.address },
    { label: "Gate Scanner 1", role: "VERIFIER", address: gate1.address },
    { label: "Attendee 1", role: "ATTENDEE", address: attendee1.address },
    { label: "Attendee 2", role: "ATTENDEE", address: attendee2.address },
  ];

  const deploymentPayload = {
    networkName: network.name,
    chainId,
    contractAddress,
    fromBlock: txRecords.length
      ? Math.min(...txRecords.map((record) => record.blockNumber))
      : Number(deployReceipt?.blockNumber || 0),
    deployedAt: new Date().toISOString(),
    rpcUrl: network.name === "sepolia" ? "https://ethereum-sepolia.publicnode.com" : "http://127.0.0.1:8545",
    chainName: network.name === "sepolia" ? "Ethereum Sepolia Testnet" : "Hardhat Local EVM",
    currencySymbol: network.name === "sepolia" ? "SepoliaETH" : "ETH",
    blockExplorerUrl: network.name === "sepolia" ? "https://sepolia.etherscan.io" : "",
    abi: artifact.abi,
    demoAccounts,
  };

  const frontendDir = path.resolve(__dirname, "../../frontend/src/contracts");
  fs.mkdirSync(frontendDir, { recursive: true });
  fs.writeFileSync(path.join(frontendDir, "deployment.json"), JSON.stringify(deploymentPayload, null, 2));

  const reportsDir = path.resolve(__dirname, "../reports");
  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(
    path.join(reportsDir, "seed-transactions.json"),
    JSON.stringify({ contractAddress, chainId, networkName: network.name, txRecords }, null, 2)
  );

  console.log("Contract ready at:", contractAddress, "Chain ID:", chainId);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
