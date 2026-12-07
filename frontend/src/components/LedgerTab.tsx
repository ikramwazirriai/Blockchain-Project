import React, { useMemo, useState } from "react";
import {
  Activity,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Maximize2,
  ScanLine,
  Search,
  Shield,
  Ticket,
  TicketPlus,
  Users,
  X,
} from "lucide-react";
import type { AuditLogItem, EventRecord, TicketRecord } from "../types/ticket";
import { copyText, formatTime, getAccountLabel, makeQrText, shortAddr } from "../utils/blockchain";
import { QRCodeView } from "./QRCodeView";

interface LedgerTabProps {
  events: EventRecord[];
  tickets: TicketRecord[];
  partners: string[];
  verifiers: string[];
  auditLogs: AuditLogItem[];
  onGoToGate: (ticketId: string) => void;
  onGoToIssue: (eventId: number) => void;
}

export const LedgerTab: React.FC<LedgerTabProps> = ({
  events,
  tickets,
  partners,
  verifiers,
  auditLogs,
  onGoToGate,
  onGoToIssue,
}) => {
  const [ticketQuery, setTicketQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "VALID" | "USED">("ALL");
  const [eventFilter, setEventFilter] = useState<string>("ALL");
  const [auditFilter, setAuditFilter] = useState<string>("ALL");

  const [selectedTicket, setSelectedTicket] = useState<TicketRecord | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const usedCount = tickets.filter((t) => t.isUsed).length;
  const validCount = tickets.length - usedCount;
  const totalCapacity = events.reduce((sum, e) => sum + e.maxTickets, 0);
  const checkInRate = tickets.length > 0 ? Math.round((usedCount / tickets.length) * 100) : 0;

  const handleCopy = async (id: string, value: string) => {
    if (await copyText(value)) {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    }
  };

  const filteredTickets = useMemo(() => {
    const q = ticketQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter === "VALID" && t.isUsed) return false;
      if (statusFilter === "USED" && !t.isUsed) return false;
      if (eventFilter !== "ALL" && String(t.eventId) !== eventFilter) return false;
      if (!q) return true;
      const evtName = events.find((e) => e.id === t.eventId)?.name || "";
      const ownerLabel = getAccountLabel(t.owner) || "";
      const issuerLabel = getAccountLabel(t.issuer) || "";
      return (
        t.ticketId.toLowerCase().includes(q) ||
        t.tier.toLowerCase().includes(q) ||
        t.owner.toLowerCase().includes(q) ||
        t.issuer.toLowerCase().includes(q) ||
        evtName.toLowerCase().includes(q) ||
        ownerLabel.toLowerCase().includes(q) ||
        issuerLabel.toLowerCase().includes(q)
      );
    });
  }, [tickets, ticketQuery, statusFilter, eventFilter, events]);

  const auditEventTypes = useMemo(() => {
    const set = new Set(auditLogs.map((l) => l.eventName));
    return ["ALL", ...Array.from(set)];
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    if (auditFilter === "ALL") return auditLogs;
    return auditLogs.filter((l) => l.eventName === auditFilter);
  }, [auditLogs, auditFilter]);

  const selectedTicketEvent = selectedTicket
    ? events.find((e) => e.id === selectedTicket.eventId)
    : undefined;

  return (
    <div className="animate-in" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Compact KPIs */}
      <div className="grid-4">
        <div className="card kpi-card">
          <div className="kpi-top">
            <div className="kpi-label">Events</div>
            <div className="kpi-icon" style={{ background: "#eff6ff", color: "#2563eb" }}>
              <Calendar size={17} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: "#2563eb" }}>
            {events.length}
          </div>
          <div className="kpi-sub">Cap: {totalCapacity}</div>
        </div>

        <div className="card kpi-card" style={{ cursor: "pointer" }} onClick={() => setStatusFilter("ALL")}>
          <div className="kpi-top">
            <div className="kpi-label">Issued</div>
            <div className="kpi-icon" style={{ background: "#f8fafc", color: "#0f172a" }}>
              <Ticket size={17} />
            </div>
          </div>
          <div className="kpi-value">{tickets.length}</div>
          <div className="kpi-sub">{validCount} valid</div>
        </div>

        <div className="card kpi-card" style={{ cursor: "pointer" }} onClick={() => setStatusFilter("USED")}>
          <div className="kpi-top">
            <div className="kpi-label">Checked In</div>
            <div className="kpi-icon" style={{ background: "#ecfdf5", color: "#059669" }}>
              <CheckCircle2 size={17} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: "#059669" }}>
            {usedCount}
          </div>
          <div className="kpi-sub">{checkInRate}% rate</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <div className="kpi-label">Nodes</div>
            <div className="kpi-icon" style={{ background: "#f5f3ff", color: "#7c3aed" }}>
              <Shield size={17} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: "#7c3aed" }}>
            {partners.length + verifiers.length}
          </div>
          <div className="kpi-sub">
            {partners.length} Partners · {verifiers.length} Gates
          </div>
        </div>
      </div>

      {/* Events + Consortium */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Calendar size={17} color="#2563eb" /> Events
            </h2>
            <span className="badge badge-neutral mono">{events.length}</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Issued</th>
                  <th>Used</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => {
                  const pct = ev.maxTickets > 0 ? Math.min(100, Math.round((ev.issuedCount / ev.maxTickets) * 100)) : 0;
                  return (
                    <tr key={ev.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span className="badge badge-neutral mono">#{ev.id}</span>
                          <strong>{ev.name}</strong>
                        </div>
                        <div style={{ fontSize: "0.74rem", color: "#64748b", marginTop: 2 }}>{ev.venue}</div>
                      </td>
                      <td style={{ minWidth: 110 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.74rem", marginBottom: 4 }}>
                          <span className="mono" style={{ fontWeight: 700 }}>
                            {ev.issuedCount}/{ev.maxTickets}
                          </span>
                          <span style={{ color: "#64748b" }}>{pct}%</span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${Math.max(pct, ev.issuedCount > 0 ? 4 : 0)}%` }} />
                        </div>
                      </td>
                      <td style={{ color: "#059669", fontWeight: 700 }} className="mono">
                        {ev.usedCount}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => onGoToIssue(ev.id)}>
                          <TicketPlus size={13} /> Issue
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Users size={17} color="#2563eb" /> Partners &amp; Gates
            </h2>
            <span className="badge badge-violet mono">Consortium</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: "0.82rem" }}>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 6, color: "#475569", fontSize: "0.75rem", textTransform: "uppercase" }}>
                Issuers ({partners.length})
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {partners.map((p) => {
                  const label = getAccountLabel(p);
                  return (
                    <div
                      key={p}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        padding: "7px 10px",
                        borderRadius: 8,
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {label && <strong>{label}</strong>}
                        <span className="mono" style={{ fontSize: "0.76rem", color: "#475569" }}>
                          {shortAddr(p)}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="icon-copy-btn"
                        onClick={() => void handleCopy(`partner-${p}`, p)}
                        title={p}
                      >
                        {copiedId === `partner-${p}` ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div style={{ fontWeight: 700, marginBottom: 6, color: "#065f46", fontSize: "0.75rem", textTransform: "uppercase" }}>
                Verifiers ({verifiers.length})
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {verifiers.map((v) => {
                  const label = getAccountLabel(v);
                  return (
                    <div
                      key={v}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        padding: "7px 10px",
                        borderRadius: 8,
                        background: "#ecfdf5",
                        border: "1px solid #a7f3d0",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {label && <strong>{label}</strong>}
                        <span className="mono" style={{ fontSize: "0.76rem", color: "#065f46" }}>
                          {shortAddr(v)}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="icon-copy-btn"
                        onClick={() => void handleCopy(`verifier-${v}`, v)}
                        title={v}
                      >
                        {copiedId === `verifier-${v}` ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* QR Passes */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Ticket size={17} color="#2563eb" /> QR Passes ({filteredTickets.length})
          </h2>
        </div>

        <div className="filter-bar">
          <div className="search-wrap">
            <Search size={14} className="search-icon" />
            <input
              className="input search-input"
              placeholder="Search ID, tier, event, address..."
              value={ticketQuery}
              onChange={(e) => setTicketQuery(e.target.value)}
            />
          </div>

          <div className="seg-group" role="group" aria-label="Ticket Status Filter">
            {(["ALL", "VALID", "USED"] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={`seg-btn ${statusFilter === st ? "active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === "ALL" ? `All (${tickets.length})` : st === "VALID" ? `Valid (${validCount})` : `Used (${usedCount})`}
              </button>
            ))}
          </div>

          <select
            className="select"
            style={{ width: "auto", minWidth: 170 }}
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            aria-label="Filter by Event"
          >
            <option value="ALL">All Events</option>
            {events.map((ev) => (
              <option key={ev.id} value={String(ev.id)}>
                #{ev.id} {ev.name}
              </option>
            ))}
          </select>
        </div>

        {filteredTickets.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "#64748b", background: "#f8fafc", borderRadius: 10 }}>
            No matching passes.
          </div>
        ) : (
          <div className="grid-3">
            {filteredTickets.map((t) => {
              const evt = events.find((e) => e.id === t.eventId);
              const ownerLabel = getAccountLabel(t.owner);
              return (
                <div
                  key={t.ticketId}
                  className="ticket-pass"
                  style={{ borderTopColor: t.isUsed ? "#2563eb" : "#059669" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <div>
                      <div className="mono" style={{ fontWeight: 800, fontSize: "0.98rem" }}>
                        {t.ticketId}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>{t.tier}</div>
                    </div>
                    <span className={`badge ${t.isUsed ? "badge-used" : "badge-valid"}`}>
                      {t.isUsed ? "USED" : "VALID"}
                    </span>
                  </div>

                  <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "#0f172a" }}>
                    {evt?.name || `Event #${t.eventId}`}
                  </div>

                  <div style={{ fontSize: "0.74rem", color: "#475569" }}>
                    <span className="mono">{ownerLabel || shortAddr(t.owner)}</span> · Issuer{" "}
                    <span className="mono">{shortAddr(t.issuer)}</span>
                    {t.isUsed && (
                      <div style={{ color: "#1d4ed8", fontWeight: 600, marginTop: 2 }}>
                        {formatTime(t.usedAt)}
                      </div>
                    )}
                  </div>

                  <div className="ticket-divider" />

                  <QRCodeView
                    value={makeQrText(t.ticketId, t.eventId)}
                    filename={`${t.ticketId}.png`}
                    size={132}
                    showCopyPayload
                  />

                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => setSelectedTicket(t)}
                    >
                      <Maximize2 size={13} /> Inspect
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onGoToGate(t.ticketId)}
                    >
                      <ScanLine size={13} /> Gate
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Audit Trail */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Activity size={17} color="#2563eb" /> Audit Trail ({filteredLogs.length})
          </h2>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            {auditEventTypes.map((type) => (
              <button
                key={type}
                type="button"
                className={`btn btn-sm ${auditFilter === type ? "btn-primary" : "btn-outline"}`}
                onClick={() => setAuditFilter(type)}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Block</th>
                <th>Event</th>
                <th>Details</th>
                <th>Tx</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((l) => (
                <tr
                  key={l.id}
                  className="row-interactive"
                  onClick={() => setSelectedLog(l)}
                  title="Inspect transaction"
                >
                  <td className="mono" style={{ fontWeight: 700 }}>
                    #{l.blockNumber}
                  </td>
                  <td>
                    <span className="badge badge-neutral mono">{l.eventName}</span>
                  </td>
                  <td>{l.summary}</td>
                  <td className="mono" style={{ color: "#2563eb", fontWeight: 600 }}>
                    {shortAddr(l.txHash)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pass Modal */}
      {selectedTicket && (
        <div className="modal-backdrop" onClick={() => setSelectedTicket(null)}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h3 className="card-title">
                <Ticket size={17} color="#2563eb" /> {selectedTicket.ticketId}
              </h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedTicket(null)}>
                <X size={14} />
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <QRCodeView
                value={makeQrText(selectedTicket.ticketId, selectedTicket.eventId)}
                filename={`${selectedTicket.ticketId}.png`}
                size={200}
                label={makeQrText(selectedTicket.ticketId, selectedTicket.eventId)}
                showCopyPayload
              />

              <div className="detail-grid">
                <div>
                  <div className="detail-label">Event</div>
                  <div style={{ fontWeight: 700 }}>{selectedTicketEvent?.name || `#${selectedTicket.eventId}`}</div>
                </div>
                <div>
                  <div className="detail-label">Status</div>
                  <div>
                    <span className={`badge ${selectedTicket.isUsed ? "badge-used" : "badge-valid"}`}>
                      {selectedTicket.isUsed ? "USED" : "VALID"}
                    </span>{" "}
                    <strong>{selectedTicket.tier}</strong>
                  </div>
                </div>
                <div>
                  <div className="detail-label">Owner</div>
                  <div className="mono" style={{ fontSize: "0.73rem", wordBreak: "break-all" }}>
                    {selectedTicket.owner}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Issuer</div>
                  <div className="mono" style={{ fontSize: "0.73rem", wordBreak: "break-all" }}>
                    {selectedTicket.issuer}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Issued</div>
                  <div>{formatTime(selectedTicket.issuedAt)}</div>
                </div>
                <div>
                  <div className="detail-label">Check-In</div>
                  <div>
                    {selectedTicket.isUsed
                      ? `${formatTime(selectedTicket.usedAt)} (${shortAddr(selectedTicket.verifiedBy)})`
                      : "Pending"}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: "100%" }}
                onClick={() => {
                  const id = selectedTicket.ticketId;
                  setSelectedTicket(null);
                  onGoToGate(id);
                }}
              >
                <ScanLine size={16} /> Verify at Gate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Modal */}
      {selectedLog && (
        <div className="modal-backdrop" onClick={() => setSelectedLog(null)}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h3 className="card-title">
                <Activity size={17} color="#2563eb" /> Tx Receipt
              </h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedLog(null)}>
                <X size={14} />
              </button>
            </div>

            <div className="detail-grid" style={{ gridTemplateColumns: "1fr" }}>
              <div>
                <div className="detail-label">Event</div>
                <span className="badge badge-used mono">{selectedLog.eventName}</span>
              </div>
              <div>
                <div className="detail-label">Block</div>
                <div className="mono" style={{ fontWeight: 700 }}>
                  #{selectedLog.blockNumber}
                </div>
              </div>
              <div>
                <div className="detail-label">Summary</div>
                <div style={{ fontWeight: 600 }}>{selectedLog.summary}</div>
              </div>
              <div>
                <div className="detail-label">Tx Hash</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="mono" style={{ fontSize: "0.74rem", wordBreak: "break-all" }}>
                    {selectedLog.txHash}
                  </span>
                  <button
                    type="button"
                    className="icon-copy-btn"
                    onClick={() => void handleCopy("modal-tx", selectedLog.txHash)}
                  >
                    {copiedId === "modal-tx" ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
