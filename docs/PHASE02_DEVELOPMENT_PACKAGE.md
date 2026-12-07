# Phase 02 Deliverable: Prototype Design, Architecture & Evidence Package

**Project Title:** Blockchain-Based Event Ticket Verification System (*TicketChain*)  
**Course:** Blockchain Technology and Applications (Section D1)  
**Department:** Department of AI/DS, School of Artificial Intelligence, University of Management and Technology (UMT)  
**Instructor:** Fatima Tariq  
**Group Members:** Ikram Ullah (`F2023376208`), Mohib Ullah (`F2023376225`), M. Junaid Gulzar (`F2023376258`)

---

## 1. System Architecture & End-to-End Workflow
- **Architecture:** 4-layer Consortium EVM design connecting Participants -> 3-Tab React/MetaMask/QR Client -> `EventTicketVerification.sol` -> Off-Chain Privacy Layer (`docs/diagrams/fig1_system_architecture.png`).
- **Workflow:** Organizer Setup -> Multi-Partner Ticket Issuance & QR Delivery -> Gate Read-Only Check & Atomic `verifyAndUseTicket()` (`isUsed = true`) -> Deterministic Fake/Duplicate Rejection (`docs/diagrams/fig2_workflow_sequence.png`).

## 2. Blockchain Type, Participants & On/Off-Chain Storage
- **Blockchain Type:** Consortium / Role-Permissioned EVM Architecture (Hardhat EVM Chain 31337 locally; compatible with Sepolia / PoA consortium networks).
- **Roles:** `onlyOrganizer` (event creation & partner/verifier authorization), `onlyPartner` (ticket issuance up to `maxTickets`), `onlyVerifier` (atomic single-use gate check-in), and public/attendee read-only `verifyTicket()`.
- **On-Chain vs. Off-Chain (`docs/diagrams/fig3_onchain_offchain_model.png`):** On-chain stores `EventInfo`, `Ticket` state (`isUsed`, `issuer`, `owner`, timestamps), and audit events. Off-chain stores QR PNG renders and synthetic attendee labels for privacy and gas savings.

## 3. Automated Tests, Gas Report & Database Benchmark
- **5/5 Hardhat Tests Passed:** `blockchain/test/EventTicketVerification.test.js` (also verified against `--network localhost` with identical gas metrics).
- **Gas Report (`Solidity 0.8.24`):** Deploy `3,319,209`, `addPartner` `75,093`, `addVerifier` `75,043`, `createEvent` `218,465`, `issueTicket` `255,691` avg (`229,063` bench), `verifyAndUseTicket` `85,103` (`68,319` bench).
- **50-Cycle Benchmark vs. SQLite (`docs/diagrams/fig4_benchmark_charts.png`):** In-process EVM `1.40 ms` issue / `0.74 ms` verify / `1.16 ms` check-in vs. SQLite `0.0033 ms` / `0.0018 ms` / `0.0022 ms`; 50/50 duplicate replays rejected.

## 4. Interactive Prototype UI & Disclosure
- **Updated Screenshots:** `docs/diagrams/ui_1_ledger.png` (Tickets & Ledger), `ui_2_issue.png` (Issue & Roles with Live QR Preview), `ui_3_gate_valid.png` (Gate Verifier Valid), and `ui_4_gate_duplicate.png` (Duplicate Replay Revert) are embedded in `deliverables/Phase02_Prototype_Documentation.pdf`, `Phase03_Final_Project_Report.pdf`/`.docx`, and `Phase04_Academic_Poster_A1.pdf`/`.png`.
- **Synthetic Data & AI Tool Usage Disclosure:** All events, attendee wallets, and ticket IDs in this prototype use synthetic local test data. Automated code scaffolding, UI refinement, diagram drafting, and documentation formatting were assisted by AI tools under full student review and verification for technical accuracy.
