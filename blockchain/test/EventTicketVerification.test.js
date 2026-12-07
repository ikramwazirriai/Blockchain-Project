const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("EventTicketVerification", function () {
  async function deployFixture() {
    const [organizer, partnerA, partnerB, gate1, gate2, attendee1, outsider] =
      await ethers.getSigners();

    const Factory = await ethers.getContractFactory("EventTicketVerification");
    const contract = await Factory.connect(organizer).deploy();
    await contract.waitForDeployment();

    await contract.connect(organizer).addPartner(partnerA.address);
    await contract.connect(organizer).addPartner(partnerB.address);
    await contract.connect(organizer).addVerifier(gate1.address);
    await contract.connect(organizer).addVerifier(gate2.address);

    const futureDate = Math.floor(Date.now() / 1000) + 86400 * 14;
    await contract
      .connect(organizer)
      .createEvent("UMT Tech Summit 2026", "UMT Main Auditorium", futureDate, 2);

    return { contract, organizer, partnerA, partnerB, gate1, gate2, attendee1, outsider };
  }

  it("sets organizer, authorized partners, and authorized verifiers", async function () {
    const { contract, organizer, partnerA, gate1, outsider } = await deployFixture();
    expect(await contract.organizer()).to.equal(organizer.address);
    expect(await contract.authorizedPartners(partnerA.address)).to.equal(true);
    expect(await contract.authorizedVerifiers(gate1.address)).to.equal(true);

    await expect(
      contract.connect(outsider).addPartner(outsider.address)
    ).to.be.revertedWith("Only organizer allowed");
  });

  it("allows multiple authorized partners to issue tickets up to event capacity", async function () {
    const { contract, partnerA, partnerB, attendee1 } = await deployFixture();

    await expect(
      contract.connect(partnerA).issueTicket("TKT-101", 1, attendee1.address, "VIP")
    ).to.emit(contract, "TicketIssued");

    await contract.connect(partnerB).issueTicket("TKT-102", 1, attendee1.address, "Student");

    // Event capacity is 2 -> 3rd ticket must fail
    await expect(
      contract.connect(partnerA).issueTicket("TKT-103", 1, attendee1.address, "General")
    ).to.be.revertedWith("Event capacity reached");
  });

  it("rejects duplicate ticket IDs and unauthorized ticket issuers", async function () {
    const { contract, partnerA, partnerB, attendee1, outsider } = await deployFixture();

    await contract.connect(partnerA).issueTicket("TKT-DUP-1", 1, attendee1.address, "VIP");

    await expect(
      contract.connect(partnerB).issueTicket("TKT-DUP-1", 1, attendee1.address, "VIP")
    ).to.be.revertedWith("Duplicate ticket ID");

    await expect(
      contract.connect(outsider).issueTicket("TKT-ROGUE", 1, attendee1.address, "VIP")
    ).to.be.revertedWith("Not an authorized ticket partner");
  });

  it("verifies authentic ticket, marks it used at gate, and rejects duplicate reuse", async function () {
    const { contract, partnerA, gate1, gate2, attendee1 } = await deployFixture();
    await contract.connect(partnerA).issueTicket("TKT-GATE-1", 1, attendee1.address, "VIP");

    // 1. Read-only check shows VALID
    const pre = await contract.verifyTicket("TKT-GATE-1");
    expect(pre.exists).to.equal(true);
    expect(pre.isUsed).to.equal(false);
    expect(pre.statusMessage).to.equal("VALID: Authentic and unused");

    // 2. Gate 1 checks in ticket
    await expect(contract.connect(gate1).verifyAndUseTicket("TKT-GATE-1")).to.emit(
      contract,
      "TicketVerifiedAndUsed"
    );

    // 3. Read-only check now shows REJECTED
    const post = await contract.verifyTicket("TKT-GATE-1");
    expect(post.isUsed).to.equal(true);
    expect(post.verifiedBy).to.equal(gate1.address);
    expect(post.statusMessage).to.equal("REJECTED: Ticket already used");

    // 4. Duplicate attempt at Gate 2 reverts
    await expect(
      contract.connect(gate2).verifyAndUseTicket("TKT-GATE-1")
    ).to.be.revertedWith("Duplicate: Ticket already used");
  });

  it("rejects fake unregistered tickets and unauthorized gate verifiers", async function () {
    const { contract, gate1, outsider } = await deployFixture();

    const fake = await contract.verifyTicket("TKT-FAKE-999");
    expect(fake.exists).to.equal(false);
    expect(fake.statusMessage).to.equal("FAKE: Ticket not found on blockchain");

    await expect(
      contract.connect(gate1).verifyAndUseTicket("TKT-FAKE-999")
    ).to.be.revertedWith("Fake ticket: Not registered on blockchain");

    await expect(
      contract.connect(outsider).verifyAndUseTicket("TKT-FAKE-999")
    ).to.be.revertedWith("Not an authorized gate verifier");
  });
});
