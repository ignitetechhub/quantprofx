/**
 * Data layer entry point. Backed by MongoDB via the Prisma-compatible shim
 * in ./mongo/shim — the `db` object exposes the same query API the app was
 * written against, so call sites did not need to change.
 */
export { db, connectDB, disconnectDB, claimPending, ensureIndexes, Prisma } from "./mongo/shim";
// Low-level models, for one-off scripts (PG→Mongo migration) that need raw
// upserts without going through the Prisma-compatible delegates.
export { MONGOOSE_MODELS, type ModelKey } from "./mongo/models";
