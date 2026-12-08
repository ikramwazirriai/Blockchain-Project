# Blockchain-Based Event Ticket Verification System (*TicketChain*)

**Course:** Blockchain Technology and Applications (Section D1)  
**University:** University of Management and Technology (UMT) — School of Artificial Intelligence, Department of AI/DS  
**Instructor:** Fatima Tariq  
**Group Members:**
- Ikram Ullah (`F2023376208`)
- Mohib Ullah (`F2023376225`)
- M. Junaid Gulzar (`F2023376258`)

**GitHub Repository:** [https://github.com/ikramwazirriai/Blockchain-Project](https://github.com/ikramwazirriai/Blockchain-Project)  
**Live Demo:** [https://blockchain-project-98uk.netlify.app/](https://blockchain-project-98uk.netlify.app/)

---

## Project Overview

TicketChain is a streamlined, easy-to-understand Consortium EVM Blockchain-Based Event Ticket Verification System built to prevent counterfeit tickets, duplicate QR reuse at venue gates, and centralized single-vendor trust bottlenecks when multiple independent ticketing partners sell event passes.

### Project Objectives
- Prevent counterfeit and duplicate event tickets with a shared blockchain record.
- Allow authorized ticketing partners to issue tickets and gate verifiers to check them.
- Enforce single-use entry through an atomic on-chain check-in.
- Demonstrate the system with a local EVM and a public Sepolia testnet deployment.

### Core Features
- **Clean Smart Contract (`EventTicketVerification.sol`, ~174 lines):**
  - Clear role modifiers (`onlyOrganizer`, `onlyPartner`, `onlyVerifier`) backed by explicit address mappings.
  - Event creation with capacity limits (`createEvent`) and multi-partner ticket issuance (`issueTicket`).
  - Public read-only authenticity check (`verifyTicket`) and atomic single-use gate check-in (`verifyAndUseTicket`).
  - Deterministic rejection of duplicate check-ins (`"Duplicate: Ticket already used"`) and unregistered fake tickets (`"Fake ticket: Not registered on blockchain"`).
- **3-Tab Interactive React + TypeScript Web App (`frontend/`):**
  - **Tickets & Ledger:** Interactive KPI cards, Event capacity progress bars with `Issue` shortcuts, Consortium Partner/Gate copy controls, searchable/filterable QR Ticket Passes (`PNG` & `JSON` copy + `Inspect` lightbox modal), and clickable Audit Trail tx receipts.
  - **Issue & Roles:** Create events, authorize partners/verifiers with live address validation, and mint unique tickets with real-time **Live QR Preview** and on-chain gas/tx receipt modal.
  - **Gate Verifier:** Drag-and-drop QR PNG dropzone + upload (`jsqr`), live webcam QR scan (`html5-qrcode`), status-coded quick-select ticket chips, fake ticket check (`TKT-FAKE-999`), single-use check-in, and duplicate EVM revert testing with session telemetry.
  - **One-Click Persona Deck & Demo Tour:** Supports **MetaMask (EIP-1193)** AND instant **Demo Signer** persona chips (`Organizer`, `Partner A`, `Partner B`, `Gate 1`, `Attendee 1/2`), plus a collapsible 4-step **Tour** walkthrough.

---

## Technologies and Dependencies

- **Smart contract:** Solidity, Hardhat, and ethers.js
- **Frontend:** React, TypeScript, Vite, and lucide-react
- **Blockchain connection:** ethers.js with MetaMask (EIP-1193) or the read-only Sepolia RPC
- **QR tickets:** `qrcode`, `jsqr`, and `html5-qrcode`
- **Development tools:** Node.js and npm

Install Node.js with npm first. The `blockchain/package-lock.json` and `frontend/package-lock.json` files pin the project dependencies. From the repository root, install them with:

```powershell
cd blockchain
npm ci
cd ..\frontend
npm ci
cd ..
```

After installing dependencies, start the local demo with `.\start-demo.ps1` from the repository root. The script expects PowerShell and starts the local Hardhat node, deploys and seeds the demo contract, and runs the frontend. For Sepolia setup, follow the separate test-wallet instructions below.

---

## Quick Start

### One-Command Demo (Windows PowerShell)
```powershell
.\start-demo.ps1
```
Launches the local Hardhat EVM node (`http://127.0.0.1:8545`), deploys and seeds `EventTicketVerification.sol`, and starts the React app (`http://127.0.0.1:5173`, or the next available port such as `5174` if `5173` is already in use).

### Public Presentation Demo (Sepolia)
Sepolia is Ethereum's recommended public testnet for application development. The public Netlify app can read it through the public RPC endpoint; MetaMask on Sepolia is required to sign changes. The demo deploy script uses the organizer wallet for organizer, partner, and gate actions, while sample attendees remain synthetic addresses.

1. Create a dedicated test wallet for this demo and request Sepolia test ETH from an [Ethereum.org listed faucet](https://ethereum.org/developers/docs/networks/#sepolia). Do not use a wallet that holds real funds.
2. In `blockchain`, copy `.env.example` to `.env` and set `DEPLOYER_PRIVATE_KEY` to that test wallet's private key. Keep `.env` local; never commit or share it. The Sepolia RPC URL is prefilled with the public endpoint listed in [MetaMask's network documentation](https://docs.metamask.com/embedded-wallets/connect-blockchain/evm/ethereum/).
3. Run these commands from the repository root:

   ```powershell
   cd blockchain
   npm ci
   npm run deploy:sepolia
   ```

   The script deploys the contract and seeds sample events/tickets using Sepolia test ETH. It writes the real contract address and Sepolia settings to `frontend/src/contracts/deployment.json`.
4. Commit and push the generated `deployment.json` to `main`; Netlify then rebuilds the live app. Connect MetaMask to Sepolia and click **Connect Wallet** to demonstrate organizer, ticket issuing, and gate check-in transactions.

This flow publishes transactions to a public testnet and consumes faucet test ETH. It is for presentations only, not production funds or real tickets.

### Individual Commands
```powershell
# Run 5 smart contract unit tests + gas report
cd blockchain
$env:REPORT_GAS="true"
npx hardhat test
# (Or run against an already running local node: npx hardhat test --network localhost)

# Run 50-cycle Hardhat EVM vs. SQLite benchmark
cd blockchain
npx hardhat run scripts/benchmark-vs-db.js
```

---

## Deliverables & Documentation
- **[docs/VIVA_DEFENSE_GUIDE.md](docs/VIVA_DEFENSE_GUIDE.md)** — Plain-English contract walkthrough, 2-minute live demo script, and viva Q&A.
- **[deliverables/Phase02_Prototype_Documentation.pdf](deliverables/Phase02_Prototype_Documentation.pdf)** — Phase 02 architecture, workflow, tests, benchmark, disclosure, and live screenshots (5 pages).
- **[deliverables/Phase03_Final_Project_Report.pdf](deliverables/Phase03_Final_Project_Report.pdf)** — Final report (8 pages: Title Page + 6 content pages + IEEE References).
- **[deliverables/Phase04_Academic_Poster_A1.pdf](deliverables/Phase04_Academic_Poster_A1.pdf)** & **[Phase04_Academic_Poster_A1.png](deliverables/Phase04_Academic_Poster_A1.png)** — Print-ready A1 landscape academic poster.
- **[docs/diagrams/](docs/diagrams/)** — System architecture, workflow sequence, on-chain/off-chain model, benchmark chart, and UI screenshots.

## Project Screenshots

These screenshots show the interface screens included with the project:

![TicketChain event ledger and ticket dashboard](docs/diagrams/ui_1_ledger.png)

![TicketChain ticket issuance form](docs/diagrams/ui_2_issue.png)

![TicketChain successful QR gate verification](docs/diagrams/ui_3_gate_valid.png)

![TicketChain duplicate ticket rejection](docs/diagrams/ui_4_gate_duplicate.png)

---

## Synthetic Data & Academic Integrity Disclosure
All events, attendee wallet addresses, and ticket IDs in this repository use synthetic local test data. Automated code scaffolding, UI refinement, diagram drafting, and report formatting were assisted by AI tools under full student review, execution, and verification for technical accuracy.
