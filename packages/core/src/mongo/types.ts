/** Model types hand-written to match the old @prisma/client exports. */

export type OrderStatus = "PENDING" | "PROCESSING" | "SUBMITTED" | "CONFIRMED" | "SKIPPED" | "FAILED";
export type Side = "BUY" | "SELL";
export type UserStatus = "ACTIVE" | "FROZEN";
export type WithdrawAsset = "SOL" | "USDT" | "BNB";
export type WithdrawalStatus = "PENDING" | "PROCESSING" | "SUBMITTED" | "CONFIRMED" | "FAILED";

export interface User {
  id: string;
  telegramId: bigint;
  username: string | null;
  status: UserStatus;
  pinHash: string | null;
  createdAt: Date;
  balanceBnb: bigint;
  balanceSol: bigint;
  balanceUsdt: bigint;
  /** Multi-step bot flow state (withdraw / set-pin / copytrade). */
  pending?: unknown;
  // relations (present when include/select requested)
  wallet?: Wallet | null;
  Wallet?: Wallet | null;
  follows?: Follow[];
  Follow?: Follow[];
  [key: string]: any;
}

export interface Wallet {
  id: string;
  userId: string;
  address: string;
  encrypted: unknown;
  evmAddress: string | null;
  evmEncrypted: unknown;
  lastKnownLamports: bigint;
  lastKnownUsdt: bigint;
  lastKnownEvmNative: bigint;
  createdAt: Date;
  user?: User;
  User?: User;
  [key: string]: any;
}

export interface Trader {
  id: string;
  address: string;
  label: string;
  active: boolean;
  createdAt: Date;
  follows?: Follow[];
  Follow?: Follow[];
  leaderSwaps?: LeaderSwap[];
  [key: string]: any;
}

export interface Follow {
  id: string;
  userId: string;
  traderId: string;
  active: boolean;
  paper: boolean;
  buyLamports: bigint;
  maxLamports: bigint;
  slippageBps: number;
  copyBuys: boolean;
  copySells: boolean;
  strictSafety: boolean;
  createdAt: Date;
  startedAt: Date | null;
  statusMessageId: bigint | null;
  user?: User;
  User?: User;
  trader?: Trader;
  Trader?: Trader;
  copyOrders?: CopyOrder[];
  livePositions?: LivePosition[];
  paperPositions?: PaperPosition[];
  [key: string]: any;
}

export interface LeaderSwap {
  id: string;
  signature: string;
  traderId: string;
  side: Side;
  tokenMint: string;
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  blockTime: Date;
  createdAt: Date;
  trader?: Trader;
  Trader?: Trader;
  copyOrders?: CopyOrder[];
  [key: string]: any;
}

export interface CopyOrder {
  id: string;
  followId: string;
  swapId: string;
  leaderSignature: string;
  side: Side;
  tokenMint: string;
  paper: boolean;
  status: OrderStatus;
  inAmountRaw: string | null;
  outAmountRaw: string | null;
  requestId: string | null;
  txSignature: string | null;
  skipReason: string | null;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
  follow?: Follow;
  Follow?: Follow;
  swap?: LeaderSwap;
  LeaderSwap?: LeaderSwap;
  [key: string]: any;
}

export interface LivePosition {
  id: string;
  followId: string;
  tokenMint: string;
  amountRaw: string;
  costLamports: bigint;
  createdAt: Date;
  updatedAt: Date;
  follow?: Follow;
  Follow?: Follow;
  [key: string]: any;
}

export interface PaperPosition {
  id: string;
  followId: string;
  tokenMint: string;
  amountRaw: string;
  costLamports: bigint;
  createdAt: Date;
  follow?: Follow;
  Follow?: Follow;
  [key: string]: any;
}

export interface Withdrawal {
  id: string;
  userId: string;
  toAddress: string;
  status: WithdrawalStatus;
  txSignature: string | null;
  error: string | null;
  createdAt: Date;
  amountRaw: bigint;
  asset: WithdrawAsset;
  approvedAt: Date | null;
  approvedBy: string | null;
  note: string | null;
  user?: User;
  User?: User;
  [key: string]: any;
}

export interface LedgerEntry {
  id: string;
  userId: string;
  asset: WithdrawAsset;
  deltaRaw: bigint;
  balanceAfter: bigint;
  reason: string;
  refId: string | null;
  createdAt: Date;
  user?: User;
  User?: User;
  [key: string]: any;
}

export interface Setting {
  id: string;
  key: string;
  value: string;
  [key: string]: any;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  meta: unknown;
  createdAt: Date;
  [key: string]: any;
}
