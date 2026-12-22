import mongoose from "mongoose";

const { Schema } = mongoose;

/** Prisma enum values, kept as plain strings (matches Postgres enum values). */
export const ORDER_STATUSES = ["PENDING", "PROCESSING", "SUBMITTED", "CONFIRMED", "SKIPPED", "FAILED"] as const;
export const SIDES = ["BUY", "SELL"] as const;
export const USER_STATUSES = ["ACTIVE", "FROZEN"] as const;
export const WITHDRAW_ASSETS = ["SOL", "USDT", "BNB"] as const;
export const WITHDRAWAL_STATUSES = ["PENDING", "PROCESSING", "SUBMITTED", "CONFIRMED", "FAILED"] as const;

const base = { versionKey: false as const };

// NB: deliberately NOT generic — `mongoose.model<T>(...)` inside a generic
// function makes tsc's checker explode (OOM); the models are consumed via
// `Model<any>` in the shim anyway.
function defineModel(name: string, schema: mongoose.Schema): mongoose.Model<any> {
  // Guard against tsx-watch double registration.
  return (mongoose.models[name] as mongoose.Model<any>) ?? mongoose.model<any>(name, schema);
}

/* ----------------------------- User ----------------------------- */

const userSchema = new Schema(
  {
    _id: { type: String, required: true },
    telegramId: { type: Schema.Types.BigInt, required: true, unique: true },
    username: { type: String, default: null },
    status: { type: String, enum: [...USER_STATUSES], default: "ACTIVE" },
    pinHash: { type: String, default: null },
    createdAt: { type: Date, default: () => new Date() },
    balanceBnb: { type: Schema.Types.BigInt, default: 0n },
    balanceSol: { type: Schema.Types.BigInt, default: 0n },
    balanceUsdt: { type: Schema.Types.BigInt, default: 0n },
    // Conversation state for the bot's multi-step flows (withdraw / set-pin /
    // copytrade address). Not present in the old Postgres schema but long
    // intended by the bot code (flows.ts `setPending`).
    pending: { type: Schema.Types.Mixed, default: null },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: false } },
);

/* ----------------------------- Wallet ---------------------------- */

const walletSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, unique: true },
    address: { type: String, required: true, unique: true },
    encrypted: { type: Schema.Types.Mixed, required: true },
    evmAddress: { type: String, default: null, unique: true, sparse: true },
    evmEncrypted: { type: Schema.Types.Mixed, default: null },
    lastKnownLamports: { type: Schema.Types.BigInt, default: 0n },
    lastKnownUsdt: { type: Schema.Types.BigInt, default: 0n },
    lastKnownEvmNative: { type: Schema.Types.BigInt, default: 0n },
    createdAt: { type: Date, default: () => new Date() },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: false } },
);

/* ----------------------------- Trader ---------------------------- */

const traderSchema = new Schema(
  {
    _id: { type: String, required: true },
    address: { type: String, required: true, unique: true },
    label: { type: String, default: "" },
    active: { type: Boolean, default: true },
    createdAt: { type: Date, default: () => new Date() },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: false } },
);

/* ----------------------------- Follow ---------------------------- */

const followSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true },
    traderId: { type: String, required: true },
    active: { type: Boolean, default: false },
    paper: { type: Boolean, default: false },
    buyLamports: { type: Schema.Types.BigInt, default: 50_000_000n },
    maxLamports: { type: Schema.Types.BigInt, default: 100_000_000n },
    slippageBps: { type: Number, default: 1000 },
    copyBuys: { type: Boolean, default: true },
    copySells: { type: Boolean, default: true },
    strictSafety: { type: Boolean, default: true },
    createdAt: { type: Date, default: () => new Date() },
    startedAt: { type: Date, default: null },
    statusMessageId: { type: Schema.Types.BigInt, default: null },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: false } },
);
followSchema.index({ userId: 1, traderId: 1 }, { unique: true });

/* ---------------------------- LeaderSwap ------------------------- */

const leaderSwapSchema = new Schema(
  {
    _id: { type: String, required: true },
    signature: { type: String, required: true, unique: true },
    traderId: { type: String, required: true },
    side: { type: String, enum: [...SIDES], required: true },
    tokenMint: { type: String, required: true },
    inputMint: { type: String, required: true },
    outputMint: { type: String, required: true },
    inAmount: { type: String, required: true },
    outAmount: { type: String, required: true },
    blockTime: { type: Date, required: true },
    createdAt: { type: Date, default: () => new Date() },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: false } },
);

/* ---------------------------- CopyOrder -------------------------- */

const copyOrderSchema = new Schema(
  {
    _id: { type: String, required: true },
    followId: { type: String, required: true },
    swapId: { type: String, required: true },
    leaderSignature: { type: String, required: true },
    side: { type: String, enum: [...SIDES], required: true },
    tokenMint: { type: String, required: true },
    paper: { type: Boolean, required: true },
    status: { type: String, enum: [...ORDER_STATUSES], default: "PENDING" },
    inAmountRaw: { type: String, default: null },
    outAmountRaw: { type: String, default: null },
    requestId: { type: String, default: null },
    txSignature: { type: String, default: null },
    skipReason: { type: String, default: null },
    error: { type: String, default: null },
    createdAt: { type: Date, default: () => new Date() },
    updatedAt: { type: Date, default: () => new Date() },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" } },
);
copyOrderSchema.index({ followId: 1, leaderSignature: 1 }, { unique: true });
copyOrderSchema.index({ status: 1, createdAt: -1 });

/* -------------------------- LivePosition ------------------------- */

const livePositionSchema = new Schema(
  {
    _id: { type: String, required: true },
    followId: { type: String, required: true },
    tokenMint: { type: String, required: true },
    amountRaw: { type: String, required: true },
    costLamports: { type: Schema.Types.BigInt, required: true },
    createdAt: { type: Date, default: () => new Date() },
    updatedAt: { type: Date, default: () => new Date() },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" } },
);
livePositionSchema.index({ followId: 1, tokenMint: 1 }, { unique: true });
livePositionSchema.index({ followId: 1 });

/* ------------------------- PaperPosition ------------------------- */

const paperPositionSchema = new Schema(
  {
    _id: { type: String, required: true },
    followId: { type: String, required: true },
    tokenMint: { type: String, required: true },
    amountRaw: { type: String, required: true },
    costLamports: { type: Schema.Types.BigInt, required: true },
    createdAt: { type: Date, default: () => new Date() },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: false } },
);
paperPositionSchema.index({ followId: 1, tokenMint: 1 }, { unique: true });

/* --------------------------- LedgerEntry ------------------------- */

const ledgerEntrySchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true },
    asset: { type: String, enum: [...WITHDRAW_ASSETS], required: true },
    deltaRaw: { type: Schema.Types.BigInt, required: true },
    balanceAfter: { type: Schema.Types.BigInt, required: true },
    reason: { type: String, required: true },
    refId: { type: String, default: null },
    createdAt: { type: Date, default: () => new Date() },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: false } },
);
ledgerEntrySchema.index({ userId: 1, createdAt: -1 });

/* ---------------------------- Withdrawal ------------------------- */

const withdrawalSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true },
    toAddress: { type: String, required: true },
    status: { type: String, enum: [...WITHDRAWAL_STATUSES], default: "PENDING" },
    txSignature: { type: String, default: null },
    error: { type: String, default: null },
    createdAt: { type: Date, default: () => new Date() },
    amountRaw: { type: Schema.Types.BigInt, required: true },
    asset: { type: String, enum: [...WITHDRAW_ASSETS], default: "SOL" },
    approvedAt: { type: Date, default: null },
    approvedBy: { type: String, default: null },
    note: { type: String, default: null },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: false } },
);
withdrawalSchema.index({ status: 1, createdAt: -1 });
withdrawalSchema.index({ userId: 1, asset: 1, createdAt: -1 });

/* ------------------------------ Setting -------------------------- */

// Prisma used `key` as the @id — Mongo uses _id = key.
const settingSchema = new Schema(
  {
    _id: { type: String, required: true },
    value: { type: String, required: true },
  },
  base,
);

/* ----------------------------- AuditLog -------------------------- */

const auditLogSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, default: null },
    action: { type: String, required: true },
    meta: { type: Schema.Types.Mixed, default: null },
    createdAt: { type: Date, default: () => new Date() },
  },
  { ...base, timestamps: { createdAt: "createdAt", updatedAt: false } },
);

/* ----------------------------- Registry -------------------------- */

export type ModelKey =
  | "User"
  | "Wallet"
  | "Trader"
  | "Follow"
  | "LeaderSwap"
  | "CopyOrder"
  | "LivePosition"
  | "PaperPosition"
  | "Withdrawal"
  | "LedgerEntry"
  | "Setting"
  | "AuditLog";

export const User = defineModel("User", userSchema);
export const Wallet = defineModel("Wallet", walletSchema);
export const Trader = defineModel("Trader", traderSchema);
export const Follow = defineModel("Follow", followSchema);
export const LeaderSwap = defineModel("LeaderSwap", leaderSwapSchema);
export const CopyOrder = defineModel("CopyOrder", copyOrderSchema);
export const LivePosition = defineModel("LivePosition", livePositionSchema);
export const PaperPosition = defineModel("PaperPosition", paperPositionSchema);
export const Withdrawal = defineModel("Withdrawal", withdrawalSchema);
export const LedgerEntry = defineModel("LedgerEntry", ledgerEntrySchema);
export const Setting = defineModel("Setting", settingSchema);
export const AuditLog = defineModel("AuditLog", auditLogSchema);

export const MONGOOSE_MODELS: Record<ModelKey, mongoose.Model<any>> = {
  User,
  Wallet,
  Trader,
  Follow,
  LeaderSwap,
  CopyOrder,
  LivePosition,
  PaperPosition,
  Withdrawal,
  LedgerEntry,
  Setting,
  AuditLog,
};

/** Fields stored as BSON int64; the shim converts to/from JS bigint. */
export const BIGINT_FIELDS: Record<ModelKey, string[]> = {
  User: ["telegramId", "balanceBnb", "balanceSol", "balanceUsdt"],
  Wallet: ["lastKnownLamports", "lastKnownUsdt", "lastKnownEvmNative"],
  Trader: [],
  Follow: ["buyLamports", "maxLamports", "statusMessageId"],
  LeaderSwap: [],
  CopyOrder: [],
  LivePosition: ["costLamports"],
  PaperPosition: ["costLamports"],
  Withdrawal: ["amountRaw"],
  LedgerEntry: ["deltaRaw", "balanceAfter"],
  Setting: [],
  AuditLog: [],
};

export type RelationMeta = {
  /** Lower-case aliases used to match include/select/where keys. */
  aliases: string[];
  target: ModelKey;
  kind: "one" | "many";
  /** Field holding the foreign key. */
  fk: string;
  /**
   * Where the foreign key lives:
   *  - "child":  children[fk] === parent.id   (e.g. Follow.userId → User)
   *  - "parent": parent[fk]   === child.id    (e.g. Follow.traderId → Trader)
   */
  side: "child" | "parent";
};

/** Relations per model, matching Prisma's relation fields (any casing). */
export const RELATIONS: Record<ModelKey, RelationMeta[]> = {
  User: [
    { aliases: ["wallet"], target: "Wallet", kind: "one", fk: "userId", side: "child" },
    { aliases: ["follow", "follows"], target: "Follow", kind: "many", fk: "userId", side: "child" },
  ],
  Wallet: [{ aliases: ["user"], target: "User", kind: "one", fk: "userId", side: "parent" }],
  Trader: [
    { aliases: ["follow", "follows"], target: "Follow", kind: "many", fk: "traderId", side: "child" },
    { aliases: ["leaderswap", "leaderswaps"], target: "LeaderSwap", kind: "many", fk: "traderId", side: "child" },
  ],
  Follow: [
    { aliases: ["user"], target: "User", kind: "one", fk: "userId", side: "parent" },
    { aliases: ["trader"], target: "Trader", kind: "one", fk: "traderId", side: "parent" },
    { aliases: ["copyorder", "copyorders"], target: "CopyOrder", kind: "many", fk: "followId", side: "child" },
    { aliases: ["liveposition", "livepositions"], target: "LivePosition", kind: "many", fk: "followId", side: "child" },
    { aliases: ["paperposition", "paperpositions"], target: "PaperPosition", kind: "many", fk: "followId", side: "child" },
  ],
  LeaderSwap: [
    { aliases: ["trader"], target: "Trader", kind: "one", fk: "traderId", side: "parent" },
    { aliases: ["copyorder", "copyorders"], target: "CopyOrder", kind: "many", fk: "swapId", side: "child" },
  ],
  CopyOrder: [
    { aliases: ["follow"], target: "Follow", kind: "one", fk: "followId", side: "parent" },
    { aliases: ["swap", "leaderswap"], target: "LeaderSwap", kind: "one", fk: "swapId", side: "parent" },
  ],
  LivePosition: [{ aliases: ["follow"], target: "Follow", kind: "one", fk: "followId", side: "parent" }],
  PaperPosition: [{ aliases: ["follow"], target: "Follow", kind: "one", fk: "followId", side: "parent" }],
  Withdrawal: [{ aliases: ["user"], target: "User", kind: "one", fk: "userId", side: "parent" }],
  LedgerEntry: [{ aliases: ["user"], target: "User", kind: "one", fk: "userId", side: "parent" }],
  Setting: [],
  AuditLog: [],
};

/** Compound unique keys Prisma encodes as `a_b` in `where`. */
export const COMPOUND_UNIQUES: Partial<Record<ModelKey, Record<string, string[]>>> = {
  Follow: { userId_traderId: ["userId", "traderId"] },
  LivePosition: { followId_tokenMint: ["followId", "tokenMint"] },
  PaperPosition: { followId_tokenMint: ["followId", "tokenMint"] },
};

/** Models whose "id" column is named differently (Prisma @id on `key`). */
export const ALT_ID_FIELDS: Partial<Record<ModelKey, string>> = {
  Setting: "key",
};
