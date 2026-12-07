import React, { useEffect, useState } from "react";
import {
  CalendarPlus,
  Check,
  Copy,
  QrCode,
  ScanLine,
  ShieldPlus,
  Shuffle,
  TicketPlus,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import type { DemoAccount, EventRecord, IssueTxReceipt } from "../types/ticket";
import {
  type WalletMode,
  copyText,
  getAccountLabel,
  isValidEthAddress,
  makeQrText,
  shortAddr,
} from "../utils/blockchain";
import { QRCodeView } from "./QRCodeView";

interface IssueTabProps {
  events: EventRecord[];
  demoAccounts: DemoAccount[];
  walletMode: WalletMode;
  isOrganizer: boolean;
  isPartner: boolean;
  busy: boolean;
  preferredEventId?: number;
  onSelectDemoRole: (role: "ORGANIZER" | "PARTNER" | "VERIFIER" | "ATTENDEE") => void;
  onCreateEvent: (name: string, venue: string, dateUnix: number, maxTickets: number) => Promise<void>;
  onAddPartner: (address: string) => Promise<void>;
  onAddVerifier: (address: string) => Promise<void>;
  onIssueTicket: (
    ticketId: string,
    eventId: number,
    owner: string,
    tier: string
  ) => Promise<IssueTxReceipt | null>;
  onGoToGate: (ticketId: string) => void;
}

const randomTicketId = () => `TKT-${Math.floor(1000 + Math.random() * 9000)}`;

export const IssueTab: React.FC<IssueTabProps> = ({
  events,
  demoAccounts,
  walletMode,
  isOrganizer,
  isPartner,
  busy,
  preferredEventId,
  onSelectDemoRole,
  onCreateEvent,
  onAddPartner,
  onAddVerifier,
  onIssueTicket,
  onGoToGate,
}) => {
  const [eventId, setEventId] = useState<number>(preferredEventId || events[0]?.id || 1);
  const [ticketId, setTicketId] = useState(randomTicketId);
  const [tier, setTier] = useState("VIP Pass");
  const [owner, setOwner] = useState(demoAccounts.find((a) => a.role === "ATTENDEE")?.address || "");

  const [evtName, setEvtName] = useState("UMT Hackathon 2026");
  const [evtVenue, setEvtVenue] = useState("UMT Auditorium, Lahore");
  const [evtDate, setEvtDate] = useState("2026-12-26T10:00");
  const [evtCap, setEvtCap] = useState(100);

  const [partnerAddr, setPartnerAddr] = useState("");
  const [verifierAddr, setVerifierAddr] = useState("");
  const [issuedReceipt, setIssuedReceipt] = useState<IssueTxReceipt | null>(null);
  const [copiedTx, setCopiedTx] = useState(false);

  useEffect(() => {
    if (preferredEventId && events.some((e) => e.id === preferredEventId)) {
      setEventId(preferredEventId);
    } else if (events.length > 0 && !events.some((e) => e.id === eventId)) {
      setEventId(events[0].id);
    }
  }, [preferredEventId, events, eventId]);

  const selectedEvent = events.find((e) => e.id === Number(eventId));
  const ownerValid = isValidEthAddress(owner);
  const remainingSeats = selectedEvent ? Math.max(0, selectedEvent.maxTickets - selectedEvent.issuedCount) : 0;
  const capacityPct =
    selectedEvent && selectedEvent.maxTickets > 0
      ? Math.min(100, Math.round((selectedEvent.issuedCount / selectedEvent.maxTickets) * 100))
      : 0;

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerValid || !ticketId.trim()) return;
    const receipt = await onIssueTicket(ticketId.trim(), Number(eventId), owner.trim(), tier);
    if (receipt) {
      setIssuedReceipt(receipt);
      setTicketId(randomTicketId());
    }
  };

  const handleCreateEvt = async (e: React.FormEvent) => {
    e.preventDefault();
    const unix = Math.floor(new Date(evtDate).getTime() / 1000);
    await onCreateEvent(
      evtName.trim(),
      evtVenue.trim(),
      Number.isNaN(unix) ? Math.floor(Date.now() / 1000) + 86400 : unix,
      Number(evtCap)
    );
  };

  const partnerValid = !partnerAddr.trim() || isValidEthAddress(partnerAddr);
  const verifierValid = !verifierAddr.trim() || isValidEthAddress(verifierAddr);

  return (
    <div className="animate-in" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="grid-2">
        {/* Issue Ticket */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <TicketPlus size={17} color="#2563eb" /> Issue Ticket
            </h2>
            <span className="badge badge-used">Partner</span>
          </div>

          {!isPartner && (
            <div className="alert alert-warning" style={{ fontSize: "0.8rem", alignItems: "center" }}>
              <div style={{ flex: 1 }}>Partner or Organizer role required.</div>
              {walletMode === "local" && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onSelectDemoRole("PARTNER")}>
                  <Wallet size={13} /> Use Partner A
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleIssue}>
            <div className="form-group">
              <label className="form-label">
                <span>Event</span>
                {selectedEvent && (
                  <span className="mono" style={{ fontSize: "0.73rem", color: "#2563eb" }}>
                    {remainingSeats}/{selectedEvent.maxTickets} left
                  </span>
                )}
              </label>
              <select className="select" value={eventId} onChange={(e) => setEventId(Number(e.target.value))}>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    #{ev.id} — {ev.name} ({ev.issuedCount}/{ev.maxTickets})
                  </option>
                ))}
              </select>
              {selectedEvent && (
                <div className="progress-track" style={{ marginTop: 4 }}>
                  <div className="progress-fill" style={{ width: `${Math.max(capacityPct, 3)}%` }} />
                </div>
              )}
            </div>

            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label">
                  <span>Ticket ID</span>
                  <button
                    type="button"
                    className="icon-copy-btn"
                    onClick={() => setTicketId(randomTicketId())}
                    title="Random ID"
                  >
                    <Shuffle size={11} /> Random
                  </button>
                </label>
                <input
                  className="input mono"
                  value={ticketId}
                  onChange={(e) => setTicketId(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Tier</label>
                <select className="select" value={tier} onChange={(e) => setTier(e.target.value)}>
                  <option value="VIP Pass">VIP Pass</option>
                  <option value="Student Pass">Student Pass</option>
                  <option value="General Admission">General Admission</option>
                  <option value="Front Row">Front Row</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                <span>Attendee</span>
                <span style={{ fontSize: "0.72rem", color: ownerValid ? "#059669" : "#dc2626" }}>
                  {ownerValid ? "Valid" : "Invalid 0x"}
                </span>
              </label>
              <div style={{ display: "flex", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
                {demoAccounts
                  .filter((a) => a.role === "ATTENDEE")
                  .map((a) => (
                    <button
                      type="button"
                      key={a.address}
                      className={`btn btn-sm ${owner.toLowerCase() === a.address.toLowerCase() ? "btn-primary" : "btn-outline"}`}
                      onClick={() => setOwner(a.address)}
                      title={a.address}
                    >
                      {a.label}
                    </button>
                  ))}
              </div>
              <input
                className={`input mono ${owner && !ownerValid ? "input-invalid" : ""}`}
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                required
              />
            </div>

            {ticketId.trim() && (
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 14,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: 1, minWidth: 150 }}>
                  <div className="detail-label">Live QR Preview</div>
                  <div className="mono" style={{ fontWeight: 800, fontSize: "0.96rem", marginTop: 2 }}>
                    {ticketId.trim()}
                  </div>
                  <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#0f172a" }}>
                    {selectedEvent?.name || `Event #${eventId}`}
                  </div>
                  <div style={{ fontSize: "0.74rem", color: "#475569", marginTop: 2 }}>
                    {tier} · {getAccountLabel(owner) || shortAddr(owner)}
                  </div>
                </div>
                <QRCodeView value={makeQrText(ticketId.trim(), Number(eventId))} size={98} filename={`${ticketId.trim()}.png`} />
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%" }}
              disabled={busy || !isPartner || events.length === 0 || !ownerValid || !ticketId.trim()}
            >
              <TicketPlus size={16} /> {busy ? "Minting..." : "Mint Ticket & QR"}
            </button>
          </form>
        </div>

        {/* Create Event */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <CalendarPlus size={17} color="#2563eb" /> Create Event
            </h2>
            <span className="badge badge-violet">Organizer</span>
          </div>

          {!isOrganizer && (
            <div className="alert alert-warning" style={{ fontSize: "0.8rem", alignItems: "center" }}>
              <div style={{ flex: 1 }}>Organizer role required.</div>
              {walletMode === "local" && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onSelectDemoRole("ORGANIZER")}>
                  <Wallet size={13} /> Use Organizer
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleCreateEvt}>
            <div className="form-group">
              <label className="form-label">Name</label>
              <input className="input" value={evtName} onChange={(e) => setEvtName(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Venue</label>
              <input className="input" value={evtVenue} onChange={(e) => setEvtVenue(e.target.value)} required />
            </div>
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Date</label>
                <input
                  type="datetime-local"
                  className="input"
                  value={evtDate}
                  onChange={(e) => setEvtDate(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Capacity</label>
                <input
                  type="number"
                  min={1}
                  className="input"
                  value={evtCap}
                  onChange={(e) => setEvtCap(Number(e.target.value))}
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%" }}
              disabled={busy || !isOrganizer}
            >
              <CalendarPlus size={16} /> {busy ? "Creating..." : "Create Event"}
            </button>
          </form>
        </div>
      </div>

      {/* Add Partner & Verifier */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <UserPlus size={17} color="#2563eb" /> Add Partner
            </h2>
            <span className="badge badge-violet">Organizer</span>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className={`input mono ${!partnerValid ? "input-invalid" : ""}`}
              placeholder="0x..."
              value={partnerAddr}
              onChange={(e) => setPartnerAddr(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy || !isOrganizer || !isValidEthAddress(partnerAddr)}
              onClick={async () => {
                await onAddPartner(partnerAddr.trim());
                setPartnerAddr("");
              }}
            >
              Add
            </button>
          </div>
          {!partnerValid && (
            <div style={{ fontSize: "0.74rem", color: "#dc2626", marginTop: 6 }}>Invalid 0x address.</div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ShieldPlus size={17} color="#059669" /> Add Verifier
            </h2>
            <span className="badge badge-violet">Organizer</span>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className={`input mono ${!verifierValid ? "input-invalid" : ""}`}
              placeholder="0x..."
              value={verifierAddr}
              onChange={(e) => setVerifierAddr(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-emerald btn-sm"
              disabled={busy || !isOrganizer || !isValidEthAddress(verifierAddr)}
              onClick={async () => {
                await onAddVerifier(verifierAddr.trim());
                setVerifierAddr("");
              }}
            >
              Add
            </button>
          </div>
          {!verifierValid && (
            <div style={{ fontSize: "0.74rem", color: "#dc2626", marginTop: 6 }}>Invalid 0x address.</div>
          )}
        </div>
      </div>

      {/* Minted Receipt Modal */}
      {issuedReceipt && (
        <div className="modal-backdrop" onClick={() => setIssuedReceipt(null)}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h3 className="card-title">
                <QrCode size={17} color="#2563eb" /> Minted: {issuedReceipt.ticketId}
              </h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setIssuedReceipt(null)}>
                <X size={14} />
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <QRCodeView
                value={makeQrText(issuedReceipt.ticketId, issuedReceipt.eventId)}
                filename={`${issuedReceipt.ticketId}.png`}
                size={200}
                label={`${issuedReceipt.ticketId} · ${issuedReceipt.tier}`}
                showCopyPayload
              />

              <div className="detail-grid">
                <div>
                  <div className="detail-label">Block</div>
                  <div className="mono" style={{ fontWeight: 700 }}>
                    #{issuedReceipt.blockNumber}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Gas</div>
                  <div className="mono" style={{ fontWeight: 700 }}>
                    {issuedReceipt.gasUsed}
                  </div>
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <div className="detail-label">Tx Hash</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="mono" style={{ fontSize: "0.73rem", wordBreak: "break-all" }}>
                      {issuedReceipt.txHash}
                    </span>
                    {issuedReceipt.txHash && (
                      <button
                        type="button"
                        className="icon-copy-btn"
                        onClick={async () => {
                          if (issuedReceipt.txHash && (await copyText(issuedReceipt.txHash))) {
                            setCopiedTx(true);
                            setTimeout(() => setCopiedTx(false), 1500);
                          }
                        }}
                      >
                        {copiedTx ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: "100%" }}
                onClick={() => {
                  const tid = issuedReceipt.ticketId;
                  setIssuedReceipt(null);
                  onGoToGate(tid);
                }}
              >
                <ScanLine size={16} /> Verify at Gate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
