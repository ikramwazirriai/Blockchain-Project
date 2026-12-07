import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download } from "lucide-react";
import { copyText } from "../utils/blockchain";

interface QRCodeViewProps {
  value: string;
  filename?: string;
  size?: number;
  label?: string;
  showCopyPayload?: boolean;
}

export const QRCodeView: React.FC<QRCodeViewProps> = ({
  value,
  filename = "ticket-qr.png",
  size = 180,
  label,
  showCopyPayload = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    if (!value) return;
    if (canvasRef.current) {
      QRCode.toCanvas(
        canvasRef.current,
        value,
        {
          width: size,
          margin: 2,
          errorCorrectionLevel: "M",
          color: { dark: "#0f172a", light: "#ffffff" },
        },
        () => {}
      );
    }
    QRCode.toDataURL(
      value,
      {
        width: 360,
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: "#0f172a", light: "#ffffff" },
      },
      (err, url) => {
        if (!err && active) setDataUrl(url);
      }
    );
    return () => {
      active = false;
    };
  }, [value, size]);

  const handleCopy = async () => {
    if (await copyText(value)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="qr-frame">
      <canvas ref={canvasRef} width={size} height={size} />
      {label && (
        <span className="mono" style={{ fontSize: "0.73rem", color: "#475569" }}>
          {label}
        </span>
      )}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
        {dataUrl && (
          <a
            href={dataUrl}
            download={filename}
            className="btn btn-outline btn-sm"
            style={{ textDecoration: "none" }}
          >
            <Download size={13} /> PNG
          </a>
        )}
        {showCopyPayload && (
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void handleCopy()}>
            {copied ? <Check size={13} color="#059669" /> : <Copy size={13} />}
            {copied ? "Copied" : "JSON"}
          </button>
        )}
      </div>
    </div>
  );
};
