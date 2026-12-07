export interface DemoAccount {
  label: string;
  role: "ORGANIZER" | "PARTNER" | "VERIFIER" | "ATTENDEE";
  address: string;
}

export interface EventRecord {
  id: number;
  name: string;
  venue: string;
  eventDate: number;
  maxTickets: number;
  issuedCount: number;
  usedCount: number;
}

export interface TicketRecord {
  ticketId: string;
  eventId: number;
  tier: string;
  issuer: string;
  owner: string;
  isUsed: boolean;
  issuedAt: number;
  usedAt: number;
  verifiedBy: string;
}

export interface VerifyResult {
  exists: boolean;
  isUsed: boolean;
  eventId: number;
  eventName: string;
  tier: string;
  issuer: string;
  owner: string;
  usedAt: number;
  verifiedBy: string;
  statusMessage: string;
}

export interface AuditLogItem {
  id: string;
  eventName: string;
  summary: string;
  blockNumber: number;
  txHash: string;
}

export interface GateScanItem {
  id: string;
  time: string;
  ticketId: string;
  outcome: "ALLOWED" | "REJECTED";
  message: string;
  txHash?: string;
  gasUsed?: string;
}

export interface IssueTxReceipt {
  ok: boolean;
  ticketId: string;
  eventId: number;
  tier: string;
  owner: string;
  txHash?: string;
  blockNumber?: number;
  gasUsed?: string;
}
