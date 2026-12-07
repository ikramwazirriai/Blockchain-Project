const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { ethers } = require("hardhat");

async function main() {
  const N = 50;
  const [organizer, partner, gate, attendee] = await ethers.getSigners();
  const Factory = await ethers.getContractFactory("EventTicketVerification");
  const contract = await Factory.connect(organizer).deploy();
  await contract.waitForDeployment();

  await (await contract.connect(organizer).addPartner(partner.address)).wait();
  await (await contract.connect(organizer).addVerifier(gate.address)).wait();
  const futureDate = Math.floor(Date.now() / 1000) + 86400 * 30;
  await (await contract.connect(organizer).createEvent("Benchmark Event", "Main Hall", futureDate, 500)).wait();

  const issueGas = [];
  const checkInGas = [];
  const ticketIds = [];

  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    const id = `BENCH-${i + 1}`;
    ticketIds.push(id);
    const tx = await contract.connect(partner).issueTicket(id, 1, attendee.address, "Standard");
    const r = await tx.wait();
    issueGas.push(Number(r.gasUsed));
  }
  const evmIssueMs = performance.now() - t0;

  const t1 = performance.now();
  for (let i = 0; i < N; i++) {
    const res = await contract.verifyTicket(ticketIds[i]);
    if (!res.exists || res.isUsed) throw new Error("Verify failed");
  }
  const evmVerifyMs = performance.now() - t1;

  const t2 = performance.now();
  for (let i = 0; i < N; i++) {
    const tx = await contract.connect(gate).verifyAndUseTicket(ticketIds[i]);
    const r = await tx.wait();
    checkInGas.push(Number(r.gasUsed));
  }
  const evmCheckInMs = performance.now() - t2;

  let dupRejectedCount = 0;
  const t3 = performance.now();
  for (let i = 0; i < N; i++) {
    try {
      await contract.connect(gate).verifyAndUseTicket(ticketIds[i]);
    } catch {
      dupRejectedCount++;
    }
  }
  const evmDupMs = performance.now() - t3;

  // SQLite Baseline
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE tickets (ticket_id TEXT PRIMARY KEY, event_id INTEGER, is_used INTEGER);
  `);
  const ins = db.prepare("INSERT INTO tickets VALUES (?, 1, 0)");
  const sel = db.prepare("SELECT is_used FROM tickets WHERE ticket_id = ?");
  const upd = db.prepare("UPDATE tickets SET is_used = 1 WHERE ticket_id = ? AND is_used = 0");

  const d0 = performance.now();
  for (let i = 0; i < N; i++) ins.run(ticketIds[i]);
  const dbIssueMs = performance.now() - d0;

  const d1 = performance.now();
  for (let i = 0; i < N; i++) sel.get(ticketIds[i]);
  const dbVerifyMs = performance.now() - d1;

  const d2 = performance.now();
  for (let i = 0; i < N; i++) upd.run(ticketIds[i]);
  const dbCheckInMs = performance.now() - d2;

  const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);

  const report = {
    sampleSize: N,
    timestamp: new Date().toISOString(),
    evm: {
      avgIssueGas: avg(issueGas),
      avgCheckInGas: avg(checkInGas),
      totalIssueMs: Number(evmIssueMs.toFixed(2)),
      avgIssueMs: Number((evmIssueMs / N).toFixed(2)),
      totalVerifyReadMs: Number(evmVerifyMs.toFixed(2)),
      avgVerifyReadMs: Number((evmVerifyMs / N).toFixed(2)),
      totalCheckInMs: Number(evmCheckInMs.toFixed(2)),
      avgCheckInMs: Number((evmCheckInMs / N).toFixed(2)),
      duplicateRejectionsConfirmed: dupRejectedCount,
      totalDupRejectMs: Number(evmDupMs.toFixed(2)),
    },
    sqliteDb: {
      totalIssueMs: Number(dbIssueMs.toFixed(2)),
      avgIssueMs: Number((dbIssueMs / N).toFixed(4)),
      totalVerifyReadMs: Number(dbVerifyMs.toFixed(2)),
      avgVerifyReadMs: Number((dbVerifyMs / N).toFixed(4)),
      totalCheckInMs: Number(dbCheckInMs.toFixed(2)),
      avgCheckInMs: Number((dbCheckInMs / N).toFixed(4)),
    },
  };

  const outPath = path.resolve(__dirname, "../reports/benchmark-results.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
