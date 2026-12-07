import { ethers } from "ethers";
import deployment from "../contracts/deployment.json";
import type { AuditLogItem, DemoAccount, EventRecord, TicketRecord, VerifyResult } from "../types/ticket";

export const LOCAL_RPC_URL = "http://127.0.0.1:8545";
export const CONTRACT_ADDRESS = deployment.contractAddress;
export const CONTRACT_CHAIN_ID = deployment.chainId;
export const CONTRACT_ABI = deployment.abi;
export const DEMO_ACCOUNTS = deployment.demoAccounts as DemoAccount[];
export const NETWORK_RPC_URL = deployment.rpcUrl || LOCAL_RPC_URL;
export const NETWORK_NAME = deployment.chainName || "Hardhat Local EVM";
const DEPLOYMENT_FROM_BLOCK = deployment.fromBlock || 0;

export type WalletMode = "local" | "metamask";

declare global {
  interface Window {
    ethereum?: {
      isMetaMask?: boolean;
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
    };
  }
}

export function shortAddr(addr: string): string {
  if (!addr || addr === ethers.ZeroAddress) return "None";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function getAccountLabel(addr: string): string | null {
  if (!addr) return null;
  const match = DEMO_ACCOUNTS.find((a) => a.address.toLowerCase() === addr.toLowerCase());
  return match ? match.label : null;
}

export function isValidEthAddress(addr: string): boolean {
  return ethers.isAddress(addr.trim());
}

export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

export function formatTime(unixSec: number): string {
  if (!unixSec) return "—";
  return new Date(unixSec * 1000).toLocaleString();
}

export function makeQrText(ticketId: string, eventId: number): string {
  return JSON.stringify({ ticketId, eventId });
}

export async function getContractContext(mode: WalletMode, localAddress: string) {
  if (mode === "metamask") {
    if (!window.ethereum) throw new Error("MetaMask is not installed.");
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const network = await provider.getNetwork();
    const blockNumber = await provider.getBlockNumber();
    return {
      contract: new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer),
      provider,
      signerAddress: await signer.getAddress(),
      chainId: Number(network.chainId),
      blockNumber,
    };
  }

  const provider = new ethers.JsonRpcProvider(NETWORK_RPC_URL);
  const network = await provider.getNetwork();
  const blockNumber = await provider.getBlockNumber();
  if (CONTRACT_CHAIN_ID !== 31337) {
    return {
      contract: new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider),
      provider,
      signerAddress: localAddress,
      chainId: Number(network.chainId),
      blockNumber,
    };
  }

  const signer = await provider.getSigner(localAddress);
  return {
    contract: new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer),
    provider,
    signerAddress: localAddress,
    chainId: Number(network.chainId),
    blockNumber,
  };
}

export async function switchToContractNetworkInMetaMask(): Promise<void> {
  if (!window.ethereum) throw new Error("MetaMask not found.");
  const chainId = `0x${Number(CONTRACT_CHAIN_ID).toString(16)}`;
  const chainName = NETWORK_NAME;
  const rpcUrl = NETWORK_RPC_URL;
  const blockExplorerUrls = deployment.blockExplorerUrl ? [deployment.blockExplorerUrl] : undefined;
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId }],
    });
  } catch (err: unknown) {
    if ((err as { code?: number })?.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId,
            chainName,
            rpcUrls: [rpcUrl],
            nativeCurrency: {
              name: CONTRACT_CHAIN_ID === 11155111 ? "SepoliaETH" : "ETH",
              symbol: deployment.currencySymbol || "ETH",
              decimals: 18,
            },
            ...(blockExplorerUrls ? { blockExplorerUrls } : {}),
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

export function extractErrorMessage(err: unknown): string {
  const e = err as { reason?: string; shortMessage?: string; message?: string };
  return e?.reason || e?.shortMessage || e?.message || "Transaction failed";
}

export function parseEvent(raw: unknown[]): EventRecord {
  return {
    id: Number(raw[0]),
    name: String(raw[1]),
    venue: String(raw[2]),
    eventDate: Number(raw[3]),
    maxTickets: Number(raw[4]),
    issuedCount: Number(raw[5]),
    usedCount: Number(raw[6]),
  };
}

export function parseTicket(raw: unknown[]): TicketRecord {
  return {
    ticketId: String(raw[0]),
    eventId: Number(raw[1]),
    tier: String(raw[2]),
    issuer: String(raw[3]),
    owner: String(raw[4]),
    isUsed: Boolean(raw[5]),
    issuedAt: Number(raw[6]),
    usedAt: Number(raw[7]),
    verifiedBy: String(raw[8]),
  };
}

export function parseVerifyResult(raw: unknown[]): VerifyResult {
  return {
    exists: Boolean(raw[0]),
    isUsed: Boolean(raw[1]),
    eventId: Number(raw[2]),
    eventName: String(raw[3]),
    tier: String(raw[4]),
    issuer: String(raw[5]),
    owner: String(raw[6]),
    usedAt: Number(raw[7]),
    verifiedBy: String(raw[8]),
    statusMessage: String(raw[9]),
  };
}

export async function fetchLogs(
  provider: ethers.Provider,
  contract: ethers.Contract
): Promise<AuditLogItem[]> {
  const logs = await provider.getLogs({
    address: CONTRACT_ADDRESS,
    fromBlock: DEPLOYMENT_FROM_BLOCK,
    toBlock: "latest",
  });
  const items: AuditLogItem[] = [];

  for (const log of logs) {
    try {
      const parsed = contract.interface.parseLog({ topics: [...log.topics], data: log.data });
      if (!parsed) continue;
      let summary = "";
      if (parsed.name === "EventCreated") {
        summary = `Event #${parsed.args[0]} "${parsed.args[1]}" created (Cap: ${parsed.args[3]})`;
      } else if (parsed.name === "PartnerAdded") {
        summary = `Authorized Ticket Partner ${shortAddr(String(parsed.args[0]))}`;
      } else if (parsed.name === "VerifierAdded") {
        summary = `Authorized Gate Verifier ${shortAddr(String(parsed.args[0]))}`;
      } else if (parsed.name === "TicketIssued") {
        summary = `Issued ${parsed.args[0]} for Event #${parsed.args[1]} (${parsed.args[4]})`;
      } else if (parsed.name === "TicketVerifiedAndUsed") {
        summary = `Verified & marked USED: ${parsed.args[0]} by ${shortAddr(String(parsed.args[2]))}`;
      }
      items.push({
        id: `${log.transactionHash}-${log.index}`,
        eventName: parsed.name,
        summary,
        blockNumber: log.blockNumber,
        txHash: log.transactionHash,
      });
    } catch {
      // skip
    }
  }
  return items.reverse();
}
