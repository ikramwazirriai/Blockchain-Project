// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title EventTicketVerification
 * @notice Simple, transparent smart contract for multi-partner event ticket
 *         registration, QR verification, and single-use duplicate prevention.
 */
contract EventTicketVerification {
    address public organizer;

    struct EventInfo {
        uint256 id;
        string name;
        string venue;
        uint256 eventDate;
        uint256 maxTickets;
        uint256 issuedCount;
        uint256 usedCount;
        bool exists;
    }

    struct Ticket {
        string ticketId;
        uint256 eventId;
        string tier;
        address issuer;
        address owner;
        bool isUsed;
        uint256 issuedAt;
        uint256 usedAt;
        address verifiedBy;
        bool exists;
    }

    uint256 public nextEventId = 1;
    uint256[] private eventIds;
    string[] private allTicketIds;

    mapping(uint256 => EventInfo) public events;
    mapping(string => Ticket) private tickets;

    mapping(address => bool) public authorizedPartners;
    mapping(address => bool) public authorizedVerifiers;
    address[] private partnerList;
    address[] private verifierList;

    event PartnerAdded(address indexed partner);
    event VerifierAdded(address indexed verifier);
    event EventCreated(uint256 indexed eventId, string name, string venue, uint256 maxTickets);
    event TicketIssued(string ticketId, uint256 indexed eventId, address indexed issuer, address indexed owner, string tier);
    event TicketVerifiedAndUsed(string ticketId, uint256 indexed eventId, address indexed verifiedBy, uint256 usedAt);

    modifier onlyOrganizer() {
        require(msg.sender == organizer, "Only organizer allowed");
        _;
    }

    modifier onlyPartner() {
        require(authorizedPartners[msg.sender], "Not an authorized ticket partner");
        _;
    }

    modifier onlyVerifier() {
        require(authorizedVerifiers[msg.sender], "Not an authorized gate verifier");
        _;
    }

    constructor() {
        organizer = msg.sender;
        // Organizer can also act as initial partner and verifier for convenience
        authorizedPartners[msg.sender] = true;
        authorizedVerifiers[msg.sender] = true;
        partnerList.push(msg.sender);
        verifierList.push(msg.sender);
    }

    function addPartner(address partner) external onlyOrganizer {
        require(partner != address(0), "Invalid address");
        require(!authorizedPartners[partner], "Already a partner");
        authorizedPartners[partner] = true;
        partnerList.push(partner);
        emit PartnerAdded(partner);
    }

    function addVerifier(address verifier) external onlyOrganizer {
        require(verifier != address(0), "Invalid address");
        require(!authorizedVerifiers[verifier], "Already a verifier");
        authorizedVerifiers[verifier] = true;
        verifierList.push(verifier);
        emit VerifierAdded(verifier);
    }

    function createEvent(
        string calldata name,
        string calldata venue,
        uint256 eventDate,
        uint256 maxTickets
    ) external onlyOrganizer returns (uint256 eventId) {
        require(bytes(name).length > 0, "Event name required");
        require(maxTickets > 0, "Capacity must be > 0");

        eventId = nextEventId++;
        events[eventId] = EventInfo({
            id: eventId,
            name: name,
            venue: venue,
            eventDate: eventDate,
            maxTickets: maxTickets,
            issuedCount: 0,
            usedCount: 0,
            exists: true
        });
        eventIds.push(eventId);

        emit EventCreated(eventId, name, venue, maxTickets);
    }

    function issueTicket(
        string calldata ticketId,
        uint256 eventId,
        address owner,
        string calldata tier
    ) external onlyPartner {
        EventInfo storage evt = events[eventId];
        require(evt.exists, "Event does not exist");
        require(evt.issuedCount < evt.maxTickets, "Event capacity reached");
        require(bytes(ticketId).length > 0, "Ticket ID required");
        require(!tickets[ticketId].exists, "Duplicate ticket ID");

        tickets[ticketId] = Ticket({
            ticketId: ticketId,
            eventId: eventId,
            tier: tier,
            issuer: msg.sender,
            owner: owner,
            isUsed: false,
            issuedAt: block.timestamp,
            usedAt: 0,
            verifiedBy: address(0),
            exists: true
        });

        evt.issuedCount += 1;
        allTicketIds.push(ticketId);

        emit TicketIssued(ticketId, eventId, msg.sender, owner, tier);
    }

    function verifyTicket(string calldata ticketId)
        external
        view
        returns (
            bool exists,
            bool isUsed,
            uint256 eventId,
            string memory eventName,
            string memory tier,
            address issuer,
            address owner,
            uint256 usedAt,
            address verifiedBy,
            string memory statusMessage
        )
    {
        Ticket storage t = tickets[ticketId];
        if (!t.exists) {
            return (false, false, 0, "", "", address(0), address(0), 0, address(0), "FAKE: Ticket not found on blockchain");
        }
        EventInfo storage evt = events[t.eventId];
        if (t.isUsed) {
            return (true, true, t.eventId, evt.name, t.tier, t.issuer, t.owner, t.usedAt, t.verifiedBy, "REJECTED: Ticket already used");
        }
        return (true, false, t.eventId, evt.name, t.tier, t.issuer, t.owner, 0, address(0), "VALID: Authentic and unused");
    }

    function verifyAndUseTicket(string calldata ticketId) external onlyVerifier {
        Ticket storage t = tickets[ticketId];
        require(t.exists, "Fake ticket: Not registered on blockchain");
        require(!t.isUsed, "Duplicate: Ticket already used");

        t.isUsed = true;
        t.usedAt = block.timestamp;
        t.verifiedBy = msg.sender;
        events[t.eventId].usedCount += 1;

        emit TicketVerifiedAndUsed(ticketId, t.eventId, msg.sender, block.timestamp);
    }

    function getAllEvents() external view returns (EventInfo[] memory list) {
        list = new EventInfo[](eventIds.length);
        for (uint256 i = 0; i < eventIds.length; i++) {
            list[i] = events[eventIds[i]];
        }
    }

    function getAllTickets() external view returns (Ticket[] memory list) {
        list = new Ticket[](allTicketIds.length);
        for (uint256 i = 0; i < allTicketIds.length; i++) {
            list[i] = tickets[allTicketIds[i]];
        }
    }

    function getPartnerList() external view returns (address[] memory) {
        return partnerList;
    }

    function getVerifierList() external view returns (address[] memory) {
        return verifierList;
    }
}
