# Blockchain-Based Event Ticket Verification System (*TicketChain*)

**Course:** Blockchain Technology and Applications (Section D1)  
**University:** University of Management and Technology (UMT) — School of Artificial Intelligence, Department of AI/DS  
**Instructor:** Fatima Tariq  
**Group Members:**
- Ikram Ullah (`F2023376208`)
- Mohib Ullah (`F2023376225`)
- M. Junaid Gulzar (`F2023376258`)

---

## Project Overview

TicketChain is a streamlined, easy-to-understand Consortium EVM Blockchain-Based Event Ticket Verification System built to prevent counterfeit tickets, duplicate QR reuse at venue gates, and centralized single-vendor trust bottlenecks when multiple independent ticketing partners sell event passes.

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

## Quick Start

### One-Command Demo (Windows PowerShell)
```powershell
.\start-demo.ps1
```
Launches the local Hardhat EVM node (`http://127.0.0.1:8545`), deploys and seeds `EventTicketVerification.sol`, and starts the React app (`http://127.0.0.1:5173`, or the next available port such as `5174` if `5173` is already in use).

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
- **[deliverables/Phase03_Final_Project_Report.pdf](deliverables/Phase03_Final_Project_Report.pdf)** & **[Phase03_Final_Project_Report.docx](deliverables/Phase03_Final_Project_Report.docx)** — Final report (8 pages: Title Page + 6 content pages + IEEE References).
- **[deliverables/Phase04_Academic_Poster_A1.pdf](deliverables/Phase04_Academic_Poster_A1.pdf)** & **[Phase04_Academic_Poster_A1.png](deliverables/Phase04_Academic_Poster_A1.png)** — Print-ready A1 landscape academic poster.
- **[docs/diagrams/](docs/diagrams/)** — System architecture, workflow sequence, state lifecycle/privacy diagrams, benchmark chart, and UI screenshots.

---

## Synthetic Data & Academic Integrity Disclosure
All events, attendee wallet addresses, and ticket IDs in this repository use synthetic local test data. Automated code scaffolding, UI refinement, diagram drafting, and report formatting were assisted by AI tools under full student review, execution, and verification for technical accuracy.
