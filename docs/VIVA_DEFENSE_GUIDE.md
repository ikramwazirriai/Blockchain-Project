# Viva Defense & Live Demo Guide — TicketChain

This guide is written specifically so every group member (**Ikram Ullah**, **Mohib Ullah**, **M. Junaid Gulzar**) can explain every part of the project clearly in 2–3 minutes and answer instructor questions confidently.

---

## 1. 30-Second Elevator Pitch
> "Ma'am, our project solves fake tickets and duplicate QR ticket reuse at event gates. When an event uses multiple independent ticket sellers and venue gate scanners, a normal database forces everyone to trust one central admin. In our Solidity smart contract (`EventTicketVerification.sol`), the Organizer creates the event and authorizes independent Partners and Gate Scanners. Partners register unique ticket IDs on the blockchain, attendees receive QR codes, and when a Gate Scanner verifies and checks in a ticket, the smart contract marks `isUsed = true` permanently. Any fake ID or second scan of the same QR code is automatically rejected by the smart contract."

---

## 2. Smart Contract Walkthrough (`EventTicketVerification.sol` — ~174 Lines)

You only need to know **3 mappings**, **3 modifiers**, and **5 core functions**:

### A. State Variables & Mappings
1. `address public organizer;` — Set in `constructor()` to whoever deployed the contract.
2. `mapping(address => bool) public authorizedPartners;` — Tracks which independent ticket agencies can issue tickets.
3. `mapping(address => bool) public authorizedVerifiers;` — Tracks which gate scanner wallets can mark tickets as used.
4. `mapping(uint256 => EventInfo) public events;` — Stores event name, venue, date, `maxTickets`, `issuedCount`, `usedCount`.
5. `mapping(string => Ticket) private tickets;` — Maps each unique `ticketId` (like `"TKT-1002"`) to its `Ticket` record (`eventId`, `tier`, `issuer`, `owner`, `isUsed`, `usedAt`, `verifiedBy`, `exists`).

### B. Access Modifiers
- `onlyOrganizer`: `require(msg.sender == organizer, "Only organizer allowed");`
- `onlyPartner`: `require(authorizedPartners[msg.sender], "Not an authorized ticket partner");`
- `onlyVerifier`: `require(authorizedVerifiers[msg.sender], "Not an authorized gate verifier");`

### C. Core Functions
1. `addPartner(address partner)` / `addVerifier(address verifier)` (`onlyOrganizer`) — Authorizes ticketing agencies and gate scanners.
2. `createEvent(name, venue, eventDate, maxTickets)` (`onlyOrganizer`) — Registers an event with a strict capacity cap.
3. `issueTicket(ticketId, eventId, owner, tier)` (`onlyPartner`) — Checks event exists, capacity is not full (`issuedCount < maxTickets`), and `ticketId` is not already taken (`!tickets[ticketId].exists`), then saves the ticket with `isUsed = false`.
4. `verifyTicket(ticketId)` (`view`, free read-only) — Checks whether the ticket exists and whether `isUsed` is true or false, returning a clear status message (`VALID`, `REJECTED`, or `FAKE`).
5. `verifyAndUseTicket(ticketId)` (`onlyVerifier`) — Checks `require(t.exists)` and `require(!t.isUsed)`, then sets `t.isUsed = true`, `t.usedAt = block.timestamp`, and `t.verifiedBy = msg.sender`.

---

## 3. Live 2-Minute Demo Script (Step-by-Step)

*(Tip: Click **Tour** in the top header to use the 4-step interactive demo shortcut bar!)*

1. **Start everything** with `.\start-demo.ps1` and open `http://127.0.0.1:5173` (or `5174` if `5173` is already in use).
2. **Tab 1 (`Tickets & Ledger`):** Show the 2 seeded events with capacity bars, 4 tickets (`TKT-1001` is `USED`, `TKT-1002` is `VALID`), search/status filters, **Inspect** pass modal, and clickable **Audit Trail** receipts.
3. **Tab 2 (`Issue & Roles`):**
   - Click the **Partner A** persona chip in the top deck (`PARTNER` badge activates, and `Create Event` shows `Organizer role required`).
   - Issue a new ticket (e.g. `TKT-9001`), point out the **Live QR Preview**, click **Mint Ticket & QR** -> show the transaction receipt modal (block, gas, tx hash) -> click **Verify at Gate**.
4. **Tab 3 (`Gate Verifier`):**
   - Click the **Gate 1** persona chip (`VERIFIER` badge).
   - Point out the green **`VALID: Authentic and unused`** verdict (or drop a downloaded QR PNG onto the dropzone).
   - Click **Check In On-Chain** -> show transaction hash & gas used (`~68k–85k` gas) and the `Allowed: 1` row in **Scan History**.
   - Immediately click **Test Replay Revert** -> show **`Reverted: Duplicate: Ticket already used`** and `Reverted: 1`!
   - Click **`TKT-FAKE-999`** -> show **`FAKE: Ticket not found on blockchain`**!

---

## 4. Likely Viva Questions & Crisp Answers

**Q1: Why use Blockchain instead of a normal SQL / MongoDB database?**  
*Answer:* "For a single organizer selling their own tickets, a normal database like SQLite or PostgreSQL is faster and cheaper (as our benchmark shows: `0.0033 ms` vs `1.40 ms` on local EVM). Blockchain becomes useful when **multiple independent ticketing partners and gate operators** share ticket inventory and must verify records independently without trusting one private database admin."

**Q2: What data is stored on-chain vs. off-chain, and why?**  
*Answer:* "On-chain we store only essential verification fields (`ticketId`, `eventId`, `tier`, `issuer`, `owner` wallet address, `isUsed`, timestamps). Off-chain we keep personal data like attendee names/emails and the visual QR PNG image. This protects user privacy and reduces blockchain gas costs."

**Q3: How does your contract stop duplicate ticket usage across two different entrance gates?**  
*Answer:* "Both gates interact with the exact same smart contract state. In `verifyAndUseTicket()`, the EVM executes transactions sequentially inside blocks. Gate 1's transaction sets `t.isUsed = true`. Even if Gate 2 scans a copy a millisecond later, the EVM checks `require(!t.isUsed)` and automatically reverts the second transaction."

**Q4: How are fake / counterfeit QR codes rejected?**  
*Answer:* "Only authorized partners (`onlyPartner`) can register a `ticketId` on-chain. If an attacker prints a fake QR with an unregistered ID, `verifyTicket()` and `verifyAndUseTicket()` detect `t.exists == false` and reject it immediately."

**Q5: What are the limitations of this prototype?**  
*Answer:* "First, deploying on public Ethereum Layer-1 mainnet would cost real gas fees per check-in, so a production system should use a Layer-2 rollup (like Polygon or Arbitrum) or a permissioned Proof-of-Authority consortium network. Second, if an attendee shares a screenshot of their QR code before arriving, the smart contract still guarantees only **one** person gets admitted, though preventing pre-arrival screenshot theft would require dynamic time-rotating QR signatures in future work."
