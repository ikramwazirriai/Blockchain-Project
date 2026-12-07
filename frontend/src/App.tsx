import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  TicketPlus,
  UserCheck,
  Wallet,
} from "lucide-react";
import { GateTab } from "./components/GateTab";
import { IssueTab } from "./components/IssueTab";
import { LedgerTab } from "./components/LedgerTab";
import type {
  AuditLogItem,
  EventRecord,
  GateScanItem,
  IssueTxReceipt,
  TicketRecord,
  VerifyResult,
} from "./types/ticket";
import {
  CONTRACT_ADDRESS,
  CONTRACT_CHAIN_ID,
  DEMO_ACCOUNTS,
  NETWORK_NAME,
  type WalletMode,
  copyText,
  extractErrorMessage,
  fetchLogs,
  getContractContext,
  parseEvent,
  parseTicket,
  parseVerifyResult,
  shortAddr,
  switchToContractNetworkInMetaMask,
} from "./utils/blockchain";

type ActiveTab = "issue" | "gate" | "ledger";

function compactPersonaLabel(label: string): string {
  if (label.startsWith("Organizer")) return "Organizer";
  if (label.startsWith("Partner A")) return "Partner A";
  if (label.startsWith("Partner B")) return "Partner B";
  if (label.startsWith("Gate Scanner")) return "Gate 1";
  return label;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("ledger");
  const [walletMode, setWalletMode] = useState<WalletMode>("local");
  const [localAddress, setLocalAddress] = useState(DEMO_ACCOUNTS[0]?.address || "");
  const [signerAddress, setSignerAddress] = useState(DEMO_ACCOUNTS[0]?.address || "");
  const [chainId, setChainId] = useState(CONTRACT_CHAIN_ID);
  const [blockNumber, setBlockNumber] = useState(0);
  const [connected, setConnected] = useState(false);
  const [connError, setConnError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const [events, setEvents] = useState<EventRecord[]>([]);
  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [partners, setPartners] = useState<string[]>([]);
  const [verifiers, setVerifiers] = useState<string[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const [isOrganizer, setIsOrganizer] = useState(false);
  const [isPartner, setIsPartner] = useState(false);
  const [isVerifier, setIsVerifier] = useState(false);

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [gateTicketId, setGateTicketId] = useState("");
  const [issueEventId, setIssueEventId] = useState<number | undefined>(undefined);
  const [scanHistory, setScanHistory] = useState<GateScanItem[]>([]);
  const [showGuide, setShowGuide] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    if (await copyText(value)) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    }
  };

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const ctx = await getContractContext(walletMode, localAddress);
      setConnected(true);
      setConnError("");
      setSignerAddress(ctx.signerAddress);
      setChainId(ctx.chainId);
      setBlockNumber(ctx.blockNumber);

      if (ctx.chainId !== CONTRACT_CHAIN_ID) {
        setConnError(`Wrong network (${ctx.chainId}). Expected ${CONTRACT_CHAIN_ID}.`);
        return;
      }

      const [orgAddr, hasPartner, hasVerifier, rawEvents, rawTickets, partnerArr, verifierArr] =
        await Promise.all([
          ctx.contract.organizer(),
          ctx.contract.authorizedPartners(ctx.signerAddress),
          ctx.contract.authorizedVerifiers(ctx.signerAddress),
          ctx.contract.getAllEvents(),
          ctx.contract.getAllTickets(),
          ctx.contract.getPartnerList(),
          ctx.contract.getVerifierList(),
        ]);

      setIsOrganizer(String(orgAddr).toLowerCase() === ctx.signerAddress.toLowerCase());
      setIsPartner(Boolean(hasPartner));
      setIsVerifier(Boolean(hasVerifier));

      setEvents((rawEvents as unknown[][]).map(parseEvent));
      setTickets((rawTickets as unknown[][]).map(parseTicket));
      setPartners(partnerArr as string[]);
      setVerifiers(verifierArr as string[]);
      setAuditLogs(await fetchLogs(ctx.provider, ctx.contract));
    } catch (err) {
      setConnected(false);
      setConnError(
        CONTRACT_CHAIN_ID === 31337
          ? "Local EVM node offline (expected http://127.0.0.1:8545)."
          : `${NETWORK_NAME} RPC is unavailable. ${extractErrorMessage(err)}`
      );
    } finally {
      setRefreshing(false);
    }
  }, [walletMode, localAddress]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleMetaMask = async () => {
    try {
      if (!window.ethereum) {
        setToast({ type: "error", text: "MetaMask not found." });
        return;
      }
      await window.ethereum.request({ method: "eth_requestAccounts" });
      await switchToContractNetworkInMetaMask();
      setWalletMode("metamask");
    } catch (err) {
      setToast({ type: "error", text: extractErrorMessage(err) });
    }
  };

  const selectDemoRole = (role: "ORGANIZER" | "PARTNER" | "VERIFIER" | "ATTENDEE") => {
    const match = DEMO_ACCOUNTS.find((a) => a.role === role);
    if (match) {
      if (CONTRACT_CHAIN_ID === 31337) setWalletMode("local");
      setLocalAddress(match.address);
    }
  };

  const getWriteContractContext = async () => {
    if (CONTRACT_CHAIN_ID !== 31337 && walletMode !== "metamask") {
      throw new Error(`Connect MetaMask to sign transactions on ${NETWORK_NAME}.`);
    }
    return getContractContext(walletMode, localAddress);
  };

  const handleCreateEvent = async (name: string, venue: string, dateUnix: number, maxTickets: number) => {
    setBusy(true);
    try {
      const { contract } = await getWriteContractContext();
      const tx = await contract.createEvent(name, venue, dateUnix, maxTickets);
      const receipt = await tx.wait();
      setToast({
        type: "success",
        text: `Event "${name}" created (Block #${receipt.blockNumber}).`,
      });
      await refresh();
    } catch (err) {
      setToast({ type: "error", text: extractErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleAddPartner = async (address: string) => {
    setBusy(true);
    try {
      const { contract } = await getWriteContractContext();
      const tx = await contract.addPartner(address);
      await tx.wait();
      setToast({ type: "success", text: `Partner ${shortAddr(address)} authorized.` });
      await refresh();
    } catch (err) {
      setToast({ type: "error", text: extractErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleAddVerifier = async (address: string) => {
    setBusy(true);
    try {
      const { contract } = await getWriteContractContext();
      const tx = await contract.addVerifier(address);
      await tx.wait();
      setToast({ type: "success", text: `Verifier ${shortAddr(address)} authorized.` });
      await refresh();
    } catch (err) {
      setToast({ type: "error", text: extractErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleIssueTicket = async (
    ticketId: string,
    eventId: number,
    owner: string,
    tier: string
  ): Promise<IssueTxReceipt | null> => {
    setBusy(true);
    try {
      const { contract } = await getWriteContractContext();
      const tx = await contract.issueTicket(ticketId, eventId, owner, tier);
      const receipt = await tx.wait();
      setToast({
        type: "success",
        text: `Minted ${ticketId} (Tx: ${shortAddr(receipt.hash)}).`,
      });
      await refresh();
      return {
        ok: true,
        ticketId,
        eventId,
        tier,
        owner,
        txHash: receipt.hash,
        blockNumber: Number(receipt.blockNumber),
        gasUsed: receipt.gasUsed.toString(),
      };
    } catch (err) {
      setToast({ type: "error", text: extractErrorMessage(err) });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyReadOnly = async (ticketId: string): Promise<VerifyResult | null> => {
    try {
      const { contract } = await getContractContext(walletMode, localAddress);
      const raw = await contract.verifyTicket(ticketId);
      return parseVerifyResult(raw as unknown[]);
    } catch (err) {
      setToast({ type: "error", text: extractErrorMessage(err) });
      return null;
    }
  };

  const handleMarkUsed = async (ticketId: string) => {
    setBusy(true);
    try {
      const { contract } = await getWriteContractContext();
      const tx = await contract.verifyAndUseTicket(ticketId);
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed.toString();
      const message = `${ticketId} checked in (Gas: ${gasUsed}).`;
      setScanHistory((prev) => [
        {
          id: `${Date.now()}`,
          time: new Date().toLocaleTimeString(),
          ticketId,
          outcome: "ALLOWED",
          message,
          txHash: receipt.hash,
          gasUsed,
        },
        ...prev,
      ]);
      await refresh();
      return { ok: true, message, txHash: receipt.hash };
    } catch (err) {
      const message = extractErrorMessage(err);
      setScanHistory((prev) => [
        {
          id: `${Date.now()}`,
          time: new Date().toLocaleTimeString(),
          ticketId,
          outcome: "REJECTED",
          message,
        },
        ...prev,
      ]);
      return { ok: false, message: `Reverted: ${message}` };
    } finally {
      setBusy(false);
    }
  };

  const goToGate = (tid: string) => {
    setGateTicketId(tid);
    setActiveTab("gate");
  };

  const goToIssueForEvent = (eventId: number) => {
    setIssueEventId(eventId);
    setActiveTab("issue");
  };

  const roles = [
    isOrganizer ? "ORGANIZER" : null,
    isPartner ? "PARTNER" : null,
    isVerifier ? "VERIFIER" : null,
  ].filter(Boolean) as string[];

  return (
    <div>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-icon">
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="brand-title">
                TicketChain
                <span className="brand-tag">EVM</span>
              </div>
              <div className="brand-subtitle">UMT · Smart Contract &amp; QR Ticketing</div>
            </div>
          </div>

          <div className="wallet-controls">
            <div className="pill-dark mono" title="Network status">
              <span className={`dot ${connected ? "dot-green" : "dot-red"}`} />
              {connected ? `Chain ${chainId} · #${blockNumber}` : "Offline"}
            </div>

            <button
              type="button"
              className="pill-dark clickable mono"
              onClick={() => void handleCopy("contract", CONTRACT_ADDRESS)}
              title={`Copy contract: ${CONTRACT_ADDRESS}`}
            >
              {copiedKey === "contract" ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
              {shortAddr(CONTRACT_ADDRESS)}
            </button>

            <button
              type="button"
              className={`btn btn-sm ${showGuide ? "btn-primary" : "btn-ghost"}`}
              onClick={() => setShowGuide((v) => !v)}
            >
              <Compass size={14} /> Tour
            </button>

            <button
              type="button"
              className="btn btn-sm"
              style={{
                background: walletMode === "metamask" ? "#f59e0b" : "#2563eb",
                color: "#fff",
              }}
              onClick={() => (walletMode === "local" ? void handleMetaMask() : setWalletMode("local"))}
              title={
                walletMode === "local"
                  ? "Connect MetaMask to sign transactions"
                  : "Switch back to read-only demo mode"
              }
            >
              <Wallet size={14} />
              {walletMode === "local"
                ? CONTRACT_CHAIN_ID === 31337
                  ? "MetaMask"
                  : "Connect Wallet"
                : CONTRACT_CHAIN_ID === 31337
                  ? "Demo"
                  : "Read Only"}
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void refresh()}
              title="Refresh"
            >
              <RefreshCw size={14} className={refreshing ? "spin" : ""} />
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        {/* Compact Signer & Persona Switcher */}
        <section className="signer-deck" aria-label="Signer and Roles">
          <div className="signer-deck-top">
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: "0.82rem" }}>
              <UserCheck size={15} color="#2563eb" />
              <span style={{ color: "#64748b", fontWeight: 600 }}>Signer:</span>
              <span className="mono" style={{ fontWeight: 700 }}>
                {shortAddr(signerAddress)}
              </span>
              <button
                type="button"
                className="icon-copy-btn"
                onClick={() => void handleCopy("signer", signerAddress)}
                title={`Copy full address: ${signerAddress}`}
              >
                {copiedKey === "signer" ? <Check size={12} color="#059669" /> : <Copy size={12} />}
              </button>
            </div>

            <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
              {roles.length > 0 ? (
                roles.map((r) => (
                  <span key={r} className="badge badge-valid mono">
                    {r}
                  </span>
                ))
              ) : (
                <span className="badge badge-neutral mono">ATTENDEE</span>
              )}
            </div>
          </div>

          {walletMode === "local" && (
            <div className="persona-strip">
              {DEMO_ACCOUNTS.map((acc) => {
                const active = acc.address.toLowerCase() === localAddress.toLowerCase();
                return (
                  <button
                    key={`${acc.role}:${acc.address}`}
                    type="button"
                    className={`persona-chip ${active ? "active" : ""}`}
                    onClick={() => setLocalAddress(acc.address)}
                    title={`${acc.label} (${acc.address})`}
                  >
                    <span>{compactPersonaLabel(acc.label)}</span>
                    <span className="persona-chip-role mono">{acc.role}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Collapsible 4-Step Demo Tour */}
        {showGuide && (
          <section className="demo-guide">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <strong style={{ fontSize: "0.9rem" }}>Quick Demo Flow</strong>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowGuide(false)}>
                Hide
              </button>
            </div>
            <div className="demo-steps-grid">
              <button
                type="button"
                className="demo-step-btn"
                onClick={() => {
                  selectDemoRole("ORGANIZER");
                  setActiveTab("ledger");
                }}
              >
                <div className="mono" style={{ fontSize: "0.7rem", color: "#2563eb", fontWeight: 700 }}>
                  1 · LEDGER
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.82rem", marginTop: 2 }}>Browse Events &amp; QRs</div>
              </button>
              <button
                type="button"
                className="demo-step-btn"
                onClick={() => {
                  selectDemoRole("PARTNER");
                  setActiveTab("issue");
                }}
              >
                <div className="mono" style={{ fontSize: "0.7rem", color: "#2563eb", fontWeight: 700 }}>
                  2 · ISSUE
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.82rem", marginTop: 2 }}>Mint as Partner A</div>
              </button>
              <button
                type="button"
                className="demo-step-btn"
                onClick={() => {
                  selectDemoRole("VERIFIER");
                  goToGate(tickets.find((t) => !t.isUsed)?.ticketId || "TKT-1002");
                }}
              >
                <div className="mono" style={{ fontSize: "0.7rem", color: "#059669", fontWeight: 700 }}>
                  3 · CHECK-IN
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.82rem", marginTop: 2 }}>Admit Valid Ticket</div>
              </button>
              <button
                type="button"
                className="demo-step-btn"
                onClick={() => {
                  selectDemoRole("VERIFIER");
                  goToGate(tickets.find((t) => t.isUsed)?.ticketId || "TKT-1001");
                }}
              >
                <div className="mono" style={{ fontSize: "0.7rem", color: "#dc2626", fontWeight: 700 }}>
                  4 · REPLAY
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.82rem", marginTop: 2 }}>Test Duplicate Revert</div>
              </button>
            </div>
          </section>
        )}

        {connError && (
          <div className="alert alert-error">
            <AlertCircle size={17} />
            <div>{connError}</div>
          </div>
        )}

        {toast && (
          <div className={`alert ${toast.type === "success" ? "alert-success" : "alert-error"}`}>
            {toast.type === "success" ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
            <div style={{ flex: 1 }}>{toast.text}</div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setToast(null)}>
              Close
            </button>
          </div>
        )}

        <nav className="nav-tabs" aria-label="Workspace Tabs">
          <button
            type="button"
            className={`tab-btn ${activeTab === "ledger" ? "active" : ""}`}
            onClick={() => setActiveTab("ledger")}
          >
            <Activity size={16} /> Tickets &amp; Ledger
            <span className="tab-count mono">{tickets.length}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "issue" ? "active" : ""}`}
            onClick={() => setActiveTab("issue")}
          >
            <TicketPlus size={16} /> Issue &amp; Roles
            <span className="tab-count mono">{events.length}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "gate" ? "active" : ""}`}
            onClick={() => setActiveTab("gate")}
          >
            <ScanLine size={16} /> Gate Verifier
            {scanHistory.length > 0 && <span className="tab-count mono">{scanHistory.length}</span>}
          </button>
        </nav>

        {activeTab === "ledger" && (
          <LedgerTab
            events={events}
            tickets={tickets}
            partners={partners}
            verifiers={verifiers}
            auditLogs={auditLogs}
            onGoToGate={goToGate}
            onGoToIssue={goToIssueForEvent}
          />
        )}

        {activeTab === "issue" && (
          <IssueTab
            events={events}
            demoAccounts={DEMO_ACCOUNTS}
            walletMode={walletMode}
            isOrganizer={isOrganizer}
            isPartner={isPartner}
            busy={busy}
            preferredEventId={issueEventId}
            onSelectDemoRole={selectDemoRole}
            onCreateEvent={handleCreateEvent}
            onAddPartner={handleAddPartner}
            onAddVerifier={handleAddVerifier}
            onIssueTicket={handleIssueTicket}
            onGoToGate={goToGate}
          />
        )}

        {activeTab === "gate" && (
          <GateTab
            tickets={tickets}
            incomingTicketId={gateTicketId}
            walletMode={walletMode}
            isVerifier={isVerifier}
            busy={busy}
            onSelectDemoRole={selectDemoRole}
            onVerifyReadOnly={handleVerifyReadOnly}
            onMarkUsed={handleMarkUsed}
            scanHistory={scanHistory}
          />
        )}
      </main>
    </div>
  );
}
