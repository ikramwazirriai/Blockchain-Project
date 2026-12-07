import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import jsQR from "jsqr";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  FileUp,
  Lock,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Wallet,
  XCircle,
} from "lucide-react";
import type { GateScanItem, TicketRecord, VerifyResult } from "../types/ticket";
import { type WalletMode, copyText, formatTime, getAccountLabel, shortAddr } from "../utils/blockchain";

interface GateTabProps {
  tickets: TicketRecord[];
  incomingTicketId: string;
  walletMode: WalletMode;
  isVerifier: boolean;
  busy: boolean;
  onSelectDemoRole: (role: "ORGANIZER" | "PARTNER" | "VERIFIER" | "ATTENDEE") => void;
  onVerifyReadOnly: (ticketId: string) => Promise<VerifyResult | null>;
  onMarkUsed: (ticketId: string) => Promise<{ ok: boolean; message: string; txHash?: string }>;
  scanHistory: GateScanItem[];
}

export const GateTab: React.FC<GateTabProps> = ({
  tickets,
  incomingTicketId,
  walletMode,
  isVerifier,
  busy,
  onSelectDemoRole,
  onVerifyReadOnly,
  onMarkUsed,
  scanHistory,
}) => {
  const [ticketInput, setTicketInput] = useState(incomingTicketId || tickets[1]?.ticketId || "TKT-1002");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [txBanner, setTxBanner] = useState<{ ok: boolean; message: string; txHash?: string } | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [scanError, setScanError] = useState("");
  const [copiedTx, setCopiedTx] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const extractTicketId = (raw: string): string => {
    const trimmed = raw.trim();
    if (trimmed.startsWith("{")) {
      try {
        const obj = JSON.parse(trimmed) as { ticketId?: string };
        if (obj.ticketId) return obj.ticketId;
      } catch {
        // fall through
      }
    }
    return trimmed;
  };

  const checkTicket = async (rawValue: string) => {
    setTxBanner(null);
    setScanError("");
    const id = extractTicketId(rawValue);
    setTicketInput(id);
    if (!id) return;
    const res = await onVerifyReadOnly(id);
    setResult(res);
  };

  useEffect(() => {
    if (incomingTicketId) {
      void checkTicket(incomingTicketId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingTicketId]);

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) void scannerRef.current.stop().catch(() => {});
    };
  }, []);

  const decodeQrFile = (file: File) => {
    setScanError("");
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      try {
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const decoded = jsQR(data.data, data.width, data.height);
        if (decoded?.data) await checkTicket(decoded.data);
        else setScanError("No QR detected in image.");
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setScanError("Invalid image file.");
    };
    img.src = url;
  };

  const startCamera = async () => {
    setScanError("");
    try {
      const qr = new Html5Qrcode("simple-qr-reader");
      scannerRef.current = qr;
      setCameraOn(true);
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (text) => {
          await checkTicket(text);
          await stopCamera();
        },
        () => {}
      );
    } catch (err) {
      setCameraOn(false);
      setScanError(err instanceof Error ? `Camera unavailable (${err.message}).` : "Camera unavailable.");
    }
  };

  const stopCamera = async () => {
    try {
      if (scannerRef.current?.isScanning) await scannerRef.current.stop();
      scannerRef.current?.clear();
    } catch {
      // ignore
    } finally {
      setCameraOn(false);
    }
  };

  const handleUploadQr = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    decodeQrFile(file);
  };

  const handleDropQr = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) decodeQrFile(file);
  };

  const handleConfirmEntry = async () => {
    const res = await onMarkUsed(ticketInput.trim());
    setTxBanner(res);
    const updated = await onVerifyReadOnly(ticketInput.trim());
    setResult(updated);
  };

  const handleCopy = async (id: string, value: string) => {
    if (await copyText(value)) {
      setCopiedTx(id);
      setTimeout(() => setCopiedTx((prev) => (prev === id ? null : prev)), 1500);
    }
  };

  const allowedCount = scanHistory.filter((s) => s.outcome === "ALLOWED").length;
  const rejectedCount = scanHistory.filter((s) => s.outcome === "REJECTED").length;

  const verdictVariant = !result ? "" : result.exists && !result.isUsed ? "valid" : result.exists ? "used" : "fake";

  return (
    <div className="animate-in" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {!isVerifier && (
        <div className="alert alert-warning" style={{ alignItems: "center", fontSize: "0.82rem" }}>
          <AlertTriangle size={17} />
          <div style={{ flex: 1 }}>Gate Verifier role required for check-in.</div>
          {walletMode === "local" && (
            <button type="button" className="btn btn-emerald btn-sm" onClick={() => onSelectDemoRole("VERIFIER")}>
              <Wallet size={13} /> Use Gate 1
            </button>
          )}
        </div>
      )}

      <div className="grid-2">
        {/* Scanner */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ScanLine size={17} color="#2563eb" /> Gate Scanner
            </h2>
            <span className="badge badge-neutral">QR / ID</span>
          </div>

          <div
            className={`qr-dropzone ${dragging ? "dragging" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDropQr}
          >
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", marginBottom: 6 }}>
              {!cameraOn ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={startCamera}>
                  <Camera size={14} /> Webcam
                </button>
              ) : (
                <button type="button" className="btn btn-crimson btn-sm" onClick={stopCamera}>
                  Stop
                </button>
              )}
              <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()}>
                <FileUp size={14} /> Upload PNG
              </button>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleUploadQr} />
            </div>
            <div style={{ fontSize: "0.75rem", color: "#64748b" }}>Drop QR PNG, upload, or scan via webcam.</div>
          </div>

          <div id="simple-qr-reader" style={{ minHeight: cameraOn ? 220 : 0, marginBottom: cameraOn ? 12 : 0 }} />
          {scanError && (
            <div className="alert alert-warning" style={{ fontSize: "0.8rem" }}>
              {scanError}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Quick Select</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {tickets.slice(0, 8).map((t) => {
                const selected = ticketInput.trim().toUpperCase() === t.ticketId.toUpperCase();
                return (
                  <button
                    key={t.ticketId}
                    type="button"
                    className={`btn btn-sm mono ${selected ? "btn-primary" : "btn-outline"}`}
                    onClick={() => void checkTicket(t.ticketId)}
                  >
                    <span
                      className="dot"
                      style={{
                        width: 7,
                        height: 7,
                        background: t.isUsed ? (selected ? "#93c5fd" : "#2563eb") : "#10b981",
                      }}
                    />
                    {t.ticketId}
                  </button>
                );
              })}
              <button
                type="button"
                className={`btn btn-sm mono ${ticketInput.trim().toUpperCase() === "TKT-FAKE-999" ? "btn-crimson" : "btn-outline"}`}
                style={
                  ticketInput.trim().toUpperCase() === "TKT-FAKE-999"
                    ? undefined
                    : { color: "#dc2626", borderColor: "#fecaca" }
                }
                onClick={() => void checkTicket("TKT-FAKE-999")}
              >
                <ShieldAlert size={13} /> TKT-FAKE-999
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void checkTicket(ticketInput);
            }}
          >
            <div className="form-group">
              <label className="form-label">Ticket ID or QR JSON</label>
              <input
                className="input mono"
                value={ticketInput}
                onChange={(e) => setTicketInput(e.target.value)}
                placeholder="TKT-1002"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%" }}
              disabled={busy || !ticketInput.trim()}
            >
              <ShieldCheck size={16} /> Verify On-Chain
            </button>
          </form>
        </div>

        {/* Verdict */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ShieldCheck size={17} color="#059669" /> Verification Verdict
            </h2>
            {result && (
              <span
                className={`badge ${
                  verdictVariant === "valid" ? "badge-valid" : verdictVariant === "used" ? "badge-used" : "badge-danger"
                }`}
              >
                {verdictVariant === "valid" ? "VALID" : verdictVariant === "used" ? "USED" : "FAKE"}
              </span>
            )}
          </div>

          {txBanner && (
            <div className={`alert ${txBanner.ok ? "alert-success" : "alert-error shake-in"}`}>
              {txBanner.ok ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
              <div style={{ flex: 1 }}>
                <strong>{txBanner.message}</strong>
                {txBanner.txHash && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                    <span className="mono" style={{ fontSize: "0.73rem" }}>
                      {shortAddr(txBanner.txHash)}
                    </span>
                    <button
                      type="button"
                      className="icon-copy-btn"
                      onClick={() => txBanner.txHash && void handleCopy("banner-tx", txBanner.txHash)}
                    >
                      {copiedTx === "banner-tx" ? <Check size={11} color="#059669" /> : <Copy size={11} />}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {!result ? (
            <div
              style={{
                padding: 36,
                textAlign: "center",
                color: "#64748b",
                background: "#f8fafc",
                borderRadius: 12,
                border: "1px dashed #cbd5e1",
                fontSize: "0.86rem",
              }}
            >
              Select or scan a ticket to verify.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className={`verdict-box ${verdictVariant}`}>
                {verdictVariant === "valid" ? <CheckCircle2 size={22} /> : <XCircle size={22} />}
                <div>
                  <div style={{ fontWeight: 800, fontSize: "0.98rem" }}>{result.statusMessage}</div>
                  <div className="mono" style={{ fontSize: "0.8rem", fontWeight: 700, marginTop: 2 }}>
                    {ticketInput}
                  </div>
                </div>
              </div>

              {result.exists && (
                <div className="detail-grid">
                  <div>
                    <div className="detail-label">Event</div>
                    <div style={{ fontWeight: 700 }}>{result.eventName}</div>
                  </div>
                  <div>
                    <div className="detail-label">Tier</div>
                    <div style={{ fontWeight: 600 }}>{result.tier}</div>
                  </div>
                  <div>
                    <div className="detail-label">Partner</div>
                    <div style={{ fontWeight: 600 }}>{getAccountLabel(result.issuer) || shortAddr(result.issuer)}</div>
                  </div>
                  <div>
                    <div className="detail-label">Owner</div>
                    <div style={{ fontWeight: 600 }}>{getAccountLabel(result.owner) || shortAddr(result.owner)}</div>
                  </div>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <div className="detail-label">Check-In</div>
                    <div style={{ fontWeight: 600 }}>
                      {result.isUsed
                        ? `${formatTime(result.usedAt)} · ${getAccountLabel(result.verifiedBy) || shortAddr(result.verifiedBy)}`
                        : "Unused"}
                    </div>
                  </div>
                </div>
              )}

              {result.exists && !result.isUsed ? (
                <button
                  type="button"
                  className="btn btn-emerald"
                  disabled={busy || !isVerifier}
                  onClick={handleConfirmEntry}
                >
                  <CheckCircle2 size={16} /> {busy ? "Checking In..." : "Check In On-Chain"}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-crimson"
                  disabled={busy || !isVerifier}
                  onClick={handleConfirmEntry}
                >
                  <Lock size={16} /> {busy ? "Testing..." : "Test Replay Revert"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* History */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Scan History</h2>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span className="badge badge-valid mono">Allowed: {allowedCount}</span>
            <span className="badge badge-danger mono">Reverted: {rejectedCount}</span>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Ticket</th>
                <th>Status</th>
                <th>Result</th>
                <th>Tx</th>
              </tr>
            </thead>
            <tbody>
              {scanHistory.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", color: "#64748b" }}>
                    No check-ins this session.
                  </td>
                </tr>
              ) : (
                scanHistory.map((h) => (
                  <tr key={h.id}>
                    <td>{h.time}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {h.ticketId}
                    </td>
                    <td>
                      <span className={`badge ${h.outcome === "ALLOWED" ? "badge-valid" : "badge-danger"}`}>
                        {h.outcome}
                      </span>
                    </td>
                    <td>{h.message}</td>
                    <td className="mono" style={{ color: h.txHash ? "#2563eb" : "#dc2626", fontWeight: 600 }}>
                      {h.txHash ? shortAddr(h.txHash) : "Reverted"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
