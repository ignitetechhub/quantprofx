/**
 * Prisma-compatible data layer backed by MongoDB/Mongoose.
 *
 * The app was written against Prisma's client API (`db.user.findUnique`,
 * `db.follow.upsert`, compound uniques like `userId_traderId`, `include`,
 * `select`, `{ increment }`, `Prisma.DbNull`, …). Rather than rewrite 70+
 * call sites (and risk subtle regressions in money paths), this module
 * reimplements exactly the subset of that API on top of Mongoose.
 *
 * Semantics preserved:
 *  - `id` maps to Mongo `_id` (String ids, same UUID values as before).
 *  - BigInt columns are stored as BSON int64 and surfaced as JS bigint.
 *  - `include`/`select` relation keys match Prisma's field names
 *    case-insensitively (`User`/`user`, `Follow`/`follows`, …).
 *  - `updateMany` returns `{ count }` = number of matched documents.
 *  - `upsert` is two-step (update, else create) like Prisma's.
 */
import crypto from "node:crypto";
import mongoose from "mongoose";
import {
  MONGOOSE_MODELS,
  BIGINT_FIELDS,
  RELATIONS,
  COMPOUND_UNIQUES,
  ALT_ID_FIELDS,
  type ModelKey,
  type RelationMeta,
} from "./models";

/* --------------------------- connection --------------------------- */

let connPromise: Promise<typeof mongoose> | null = null;

export function connectDB(uri = process.env.MONGODB_URI): Promise<typeof mongoose> {
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!connPromise) {
    connPromise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 30_000,
        maxPoolSize: 10,
        // Dedicated database — never fall back to the driver's "test" default,
        // which on shared Atlas clusters can hold unrelated projects' data.
        dbName: process.env.MONGODB_DB_NAME || "prime-bot",
      })
      .then((m) => {
        console.log("✅ MongoDB connected");
        return m;
      })
      .catch((e) => {
        connPromise = null; // allow retry on next query
        throw e;
      });
  }
  return connPromise;
}

export async function disconnectDB(): Promise<void> {
  if (connPromise) {
    await mongoose.disconnect();
    connPromise = null;
  }
}

const ensureConnected = () => connectDB();

/* ---------------------------- Prisma stubs ------------------------ */

export const DB_NULL: unique symbol = Symbol("prisma.DbNull");
export const JSON_NULL: unique symbol = Symbol("prisma.JsonNull");

export namespace Prisma {
  export const DbNull = DB_NULL;
  export const JsonNull = JSON_NULL;
  export type InputJsonValue = string | number | boolean | null | InputJsonValue[] | { [key: string]: InputJsonValue };
  export type JsonValue = InputJsonValue;
}

/* ------------------------- value conversion ----------------------- */

type Raw = Record<string, any>;

function isLongLike(v: unknown): boolean {
  return (
    typeof v === "object" &&
    v !== null &&
    typeof (v as Raw).toString === "function" &&
    ((v as Raw).constructor?.name === "Long" || "low" in (v as Raw) || "high" in (v as Raw))
  );
}

function toBigIntLoose(v: unknown): bigint | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "bigint") return v;
  if (typeof v === "number") return BigInt(Math.trunc(v));
  if (isLongLike(v) || typeof v === "string") return BigInt(String(v));
  throw new Error(`cannot convert ${typeof v} to bigint`);
}

function normalizeDoc(modelKey: ModelKey, raw: any): any {
  if (raw === null || raw === undefined) return raw;
  const doc: Raw = { ...raw };
  const altId = ALT_ID_FIELDS[modelKey];
  doc.id = String(raw._id);
  if (altId) doc[altId] = String(raw._id);
  delete doc.__v;
  for (const f of BIGINT_FIELDS[modelKey]) {
    if (doc[f] !== null && doc[f] !== undefined) doc[f] = toBigIntLoose(doc[f]);
  }
  return doc;
}

/* ----------------------------- where ------------------------------ */

const OP_KEYS = new Set(["equals", "gt", "gte", "lt", "lte", "in", "notIn", "not", "contains", "startsWith", "endsWith"]);

function isOperatorObject(v: unknown): v is Raw {
  return (
    typeof v === "object" &&
    v !== null &&
    !Array.isArray(v) &&
    !(v instanceof Date) &&
    !isLongLike(v) &&
    Object.keys(v).every((k) => OP_KEYS.has(k))
  );
}

function translateScalar(field: string, value: unknown): unknown {
  if (value === Prisma.DbNull || value === Prisma.JsonNull) return null;
  return value;
}

function toMongoWhere(modelKey: ModelKey, where: Raw | undefined): Raw {
  const out: Raw = {};
  if (!where) return out;
  const altId = ALT_ID_FIELDS[modelKey];
  const compounds = COMPOUND_UNIQUES[modelKey] ?? {};

  for (const [k, v] of Object.entries(where)) {
    if (v === undefined) continue;
    // Relation filters ({ Follow: { some } }) are resolved separately.
    if (findRelation(modelKey, k)) continue;

    // Compound unique: { userId_traderId: { userId, traderId } }
    if (compounds[k] && typeof v === "object" && v !== null) {
      for (const part of compounds[k]) {
        const pv = (v as Raw)[part];
        if (pv !== undefined) out[part] = translateScalar(part, pv);
      }
      continue;
    }

    const field = k === "id" || (altId && k === altId) ? "_id" : k;

    if (isOperatorObject(v)) {
      const ops: Raw = {};
      if (v.equals !== undefined) Object.assign(ops, toMongoWhere(modelKey, { [field]: v.equals }));
      if (v.gt !== undefined) ops.$gt = translateScalar(field, v.gt);
      if (v.gte !== undefined) ops.$gte = translateScalar(field, v.gte);
      if (v.lt !== undefined) ops.$lt = translateScalar(field, v.lt);
      if (v.lte !== undefined) ops.$lte = translateScalar(field, v.lte);
      if (v.in !== undefined) ops.$in = (v.in as unknown[]).map((x) => translateScalar(field, x));
      if (v.notIn !== undefined) ops.$nin = (v.notIn as unknown[]).map((x) => translateScalar(field, x));
      if (v.not !== undefined) ops.$ne = translateScalar(field, v.not);
      if (v.startsWith !== undefined) ops.$regex = `^${String(v.startsWith).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`;
      if (v.endsWith !== undefined) ops.$regex = `${String(v.endsWith).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`;
      if (v.contains !== undefined)
        ops.$regex = String(v.contains).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out[field] = ops;
      continue;
    }

    out[field] = translateScalar(field, v);
  }
  return out;
}

function findRelation(modelKey: ModelKey, key: string): RelationMeta | undefined {
  const lower = key.toLowerCase();
  return RELATIONS[modelKey].find((r) => r.aliases.includes(lower));
}

/** Resolve relation filters like `{ Follow: { some: { active: true } } }`. */
async function resolveRelationFilters(modelKey: ModelKey, where: Raw | undefined): Promise<Raw> {
  const filter = toMongoWhere(modelKey, where);
  if (!where) return filter;
  for (const [k, v] of Object.entries(where)) {
    if (v === undefined || typeof v !== "object" || v === null) continue;
    const rel = findRelation(modelKey, k);
    if (!rel) continue;
    const sub = v as Raw;
    if ("some" in sub) {
      const childWhere = await resolveRelationFilters(rel.target, sub.some as Raw);
      const childModel = MONGOOSE_MODELS[rel.target];
      const ids =
        rel.side === "child"
          ? await childModel.find(childWhere).distinct(rel.fk)
          : (await childModel.find(childWhere).select({ [rel.fk]: 1 }).lean()).map((c: Raw) => c[rel.fk]);
      const unique = [...new Set(ids.map((i: unknown) => String(i)))];
      filter._id = { $in: unique };
    } else if ("every" in sub || "none" in sub) {
      throw new Error(`relation filter ${k}.${Object.keys(sub)[0]} is not supported`);
    } else {
      throw new Error(`unknown relation filter shape for ${k}`);
    }
  }
  return filter;
}

/* ---------------------------- update ------------------------------ */

function toMongoUpdate(data: Raw): Raw {
  const $set: Raw = {};
  const $inc: Raw = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    if (v === Prisma.DbNull || v === Prisma.JsonNull) {
      $set[k] = null;
      continue;
    }
    if (typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof Date) && "increment" in v) {
      $inc[k] = (v as Raw).increment;
      continue;
    }
    if (typeof v === "object" && v !== null && "set" in v && Object.keys(v).length === 1) {
      $set[k] = (v as Raw).set;
      continue;
    }
    $set[k] = v;
  }
  const update: Raw = {};
  if (Object.keys($set).length) update.$set = $set;
  if (Object.keys($inc).length) update.$inc = $inc;
  return update;
}

function mapCreateData(modelKey: ModelKey, data: Raw): Raw {
  const altId = ALT_ID_FIELDS[modelKey];
  const out: Raw = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    if (v === Prisma.DbNull || v === Prisma.JsonNull) {
      out[k] = null;
      continue;
    }
    if (k === "id" || (altId && k === altId)) {
      out._id = String(v);
      continue;
    }
    out[k] = v;
  }
  if (!out._id) out._id = crypto.randomUUID();
  return out;
}

/* --------------------------- projection --------------------------- */

function toProjection(modelKey: ModelKey, select: Raw | undefined): Raw | undefined {
  if (!select) return undefined;
  const altId = ALT_ID_FIELDS[modelKey];
  const proj: Raw = { _id: 1 };
  for (const [k, v] of Object.entries(select)) {
    if (!v) continue;
    const lower = k.toLowerCase();
    if (lower === "id" || (altId && lower === altId)) continue; // always included
    if (typeof v === "object") continue; // relation — resolved separately
    proj[k] = 1;
  }
  return proj;
}

/* ------------------------ relation resolution ---------------------- */

type Args = {
  where?: Raw;
  orderBy?: Raw;
  take?: number;
  skip?: number;
  select?: Raw;
  include?: Raw;
};

function mergeArgs(select: Raw | undefined, include: Raw | undefined): Raw | undefined {
  if (select && include) return { ...include, ...select };
  return select ?? include;
}

function toSort(orderBy: Raw | undefined): Raw {
  if (!orderBy) return {};
  const entries = Array.isArray(orderBy) ? orderBy : [orderBy];
  const sort: Raw = {};
  for (const e of entries) {
    for (const [k, v] of Object.entries(e)) {
      sort[k] = String(v).toLowerCase() === "desc" ? -1 : 1;
    }
  }
  return sort;
}

/** Attach include/select relations to already-fetched parent docs. */
async function attachRelations(modelKey: ModelKey, parents: any[], args: Args): Promise<any[]> {
  const spec = mergeArgs(args.select, args.include);
  if (!spec || parents.length === 0) return parents;

  for (const [key, sub] of Object.entries(spec)) {
    if (!sub) continue;
    const rel = findRelation(modelKey, key);
    // select can mix scalars and relations; only relation keys are attached.
    if (!rel) continue;
    const childArgs: Args = typeof sub === "object" ? (sub as Args) : {};

    // Fetch the related documents in one batched query per relation.
    const childWhere = await resolveRelationFilters(rel.target, childArgs.where);
    let childFilter: Raw;
    if (rel.side === "child") {
      // Children hold the fk: child.fk === parent.id
      childFilter = { ...childWhere, [rel.fk]: { $in: parents.map((p) => p.id) } };
    } else {
      // Parents hold the fk: parent.fk === child._id
      const fkValues = [...new Set(parents.map((p) => p[rel.fk]).filter((v) => v != null).map((v) => String(v)))];
      childFilter = { ...childWhere, _id: { $in: fkValues } };
    }

    const childProj = toProjection(rel.target, childArgs.select);
    if (childProj) {
      // Grouping and parent-side fk resolution need fk fields even when the
      // caller's select didn't ask for them.
      const childSpec = mergeArgs(childArgs.select, childArgs.include) ?? {};
      for (const [ck, cv] of Object.entries(childSpec)) {
        if (!cv) continue;
        const rel2 = findRelation(rel.target, ck);
        if (rel2 && rel2.side === "parent") childProj[rel2.fk] = 1;
      }
      if (rel.side === "child") childProj[rel.fk] = 1;
    }
    let query = MONGOOSE_MODELS[rel.target].find(childFilter, childProj);
    const sort = toSort(childArgs.orderBy);
    if (Object.keys(sort).length) query = query.sort(sort);
    if (childArgs.skip) query = query.skip(childArgs.skip);
    if (childArgs.take) query = query.limit(childArgs.take);
    const children = (await query.lean()).map((c: any) => normalizeDoc(rel.target, c));

    // Nested relations of children.
    if (children.length && mergeArgs(childArgs.select, childArgs.include)) {
      await attachRelations(rel.target, children, childArgs);
    }

    const byKey = new Map<string, any[]>();
    for (const c of children) {
      const key2 = rel.side === "child" ? String(c[rel.fk]) : String(c.id);
      const list = byKey.get(key2) ?? [];
      list.push(c);
      byKey.set(key2, list);
    }
    const aliases = new Set<string>([
      ...rel.aliases,
      key,
      rel.target, // e.g. `Trader` — Prisma names the field, callers read either case
      rel.target.charAt(0).toLowerCase() + rel.target.slice(1),
    ]);
    for (const p of parents) {
      const lookupKey = rel.side === "child" ? p.id : (p[rel.fk] != null ? String(p[rel.fk]) : null);
      const found = lookupKey != null ? (byKey.get(lookupKey) ?? []) : [];
      const value = rel.kind === "many" ? found : (found[0] ?? null);
      for (const alias of aliases) p[alias] = value;
    }
  }
  return parents;
}

/* --------------------------- the delegate -------------------------- */

function prismaNotFound(what: string): Error {
  const e = new Error(`Record to ${what} not found.`);
  (e as Raw).code = "P2025";
  return e;
}

function makeDelegate(modelKey: ModelKey) {
  const Model = MONGOOSE_MODELS[modelKey];

  async function readOne(filter: Raw, args: Args = {}, orThrow = false) {
    const raw = await Model.findOne(filter, toProjection(modelKey, args.select)).lean();
    if (!raw) {
      if (orThrow) throw prismaNotFound("find");
      return null;
    }
    const doc = normalizeDoc(modelKey, raw);
    await attachRelations(modelKey, [doc], args);
    return doc;
  }

  return {
    async findUnique(args: Args & { where: Raw }) {
      await ensureConnected();
      return readOne(await resolveRelationFilters(modelKey, args.where), args);
    },

    async findUniqueOrThrow(args: Args & { where: Raw }) {
      await ensureConnected();
      return readOne(await resolveRelationFilters(modelKey, args.where), args, true);
    },

    async findFirst(args: Args = {}) {
      await ensureConnected();
      const filter = await resolveRelationFilters(modelKey, args.where);
      const sort = toSort(args.orderBy);
      let query = Model.findOne(filter, toProjection(modelKey, args.select));
      if (Object.keys(sort).length) query = query.sort(sort);
      const raw = await query.lean();
      if (!raw) return null;
      const doc = normalizeDoc(modelKey, raw);
      await attachRelations(modelKey, [doc], args);
      return doc;
    },

    async findMany(args: Args = {}) {
      await ensureConnected();
      const filter = await resolveRelationFilters(modelKey, args.where);
      let query = Model.find(filter, toProjection(modelKey, args.select));
      const sort = toSort(args.orderBy);
      if (Object.keys(sort).length) query = query.sort(sort);
      if (args.skip) query = query.skip(args.skip);
      if (args.take) query = query.limit(args.take);
      const docs = (await query.lean()).map((d: any) => normalizeDoc(modelKey, d));
      // Fetching parents one-by-one for relations would be N+1; batch instead.
      if (docs.length && mergeArgs(args.select, args.include)) {
        await attachRelationsBatched(modelKey, docs, args);
      }
      return docs;
    },

    async create(args: { data: Raw; include?: Raw; select?: Raw }) {
      await ensureConnected();
      const raw = await Model.create(mapCreateData(modelKey, args.data));
      const doc = normalizeDoc(modelKey, raw.toObject());
      const relArgs = mergeArgs(args.select, args.include);
      if (relArgs) await attachRelations(modelKey, [doc], { include: relArgs });
      return doc;
    },

    async createMany(args: { data: Raw[]; skipDuplicates?: boolean }) {
      await ensureConnected();
      let count = 0;
      for (const d of args.data) {
        try {
          await Model.create(mapCreateData(modelKey, d));
          count += 1;
        } catch (e) {
          const dup = (e as Raw).code === 11000 || String((e as Error).message).includes("E11000");
          if (!dup || !args.skipDuplicates) throw e;
        }
      }
      return { count };
    },

    async update(args: Args & { where: Raw; data: Raw }) {
      await ensureConnected();
      const filter = await resolveRelationFilters(modelKey, args.where);
      const raw = await Model.findOneAndUpdate(filter, toMongoUpdate(args.data), { returnDocument: "after" }).lean();
      if (!raw) throw prismaNotFound("update");
      const doc = normalizeDoc(modelKey, raw);
      const relArgs = mergeArgs(args.select, args.include);
      if (relArgs) await attachRelations(modelKey, [doc], { include: relArgs });
      return doc;
    },

    async updateMany(args: { where: Raw; data: Raw }) {
      await ensureConnected();
      const filter = await resolveRelationFilters(modelKey, args.where);
      const res = await Model.updateMany(filter, toMongoUpdate(args.data));
      return { count: res.matchedCount };
    },

    /**
     * Prisma upsert semantics: apply `update` if a row matches, otherwise
     * insert `create` (retrying the read if a concurrent insert won).
     */
    async upsert(args: Args & { where: Raw; update: Raw; create: Raw; include?: Raw; select?: Raw }) {
      await ensureConnected();
      const filter = await resolveRelationFilters(modelKey, args.where);
      const mongoUpdate = toMongoUpdate(args.update);
      const updated = Object.keys(mongoUpdate).length
        ? await Model.findOneAndUpdate(filter, mongoUpdate, { returnDocument: "after" }).lean()
        : await Model.findOne(filter).lean();
      if (updated) {
        const doc = normalizeDoc(modelKey, updated);
        const relArgs = mergeArgs(args.select, args.include);
        if (relArgs) await attachRelations(modelKey, [doc], { include: relArgs });
        return doc;
      }
      try {
        const created = await Model.create(mapCreateData(modelKey, args.create));
        const doc = normalizeDoc(modelKey, created.toObject());
        const relArgs = mergeArgs(args.select, args.include);
        if (relArgs) await attachRelations(modelKey, [doc], { include: relArgs });
        return doc;
      } catch (e) {
        const dup = (e as Raw).code === 11000 || String((e as Error).message).includes("E11000");
        if (!dup) throw e;
        // Lost the race — return whatever the winner inserted.
        const doc = await readOne(filter, { select: args.select, include: args.include }, true);
        return doc;
      }
    },

    async delete(args: { where: Raw }) {
      await ensureConnected();
      const filter = await resolveRelationFilters(modelKey, args.where);
      const raw = await Model.findOneAndDelete(filter).lean();
      if (!raw) throw prismaNotFound("delete");
      return normalizeDoc(modelKey, raw);
    },

    async deleteMany(args: { where?: Raw } = {}) {
      await ensureConnected();
      const filter = await resolveRelationFilters(modelKey, args.where);
      const res = await Model.deleteMany(filter);
      return { count: res.deletedCount ?? 0 };
    },

    async count(args: { where?: Raw } = {}) {
      await ensureConnected();
      const filter = await resolveRelationFilters(modelKey, args.where);
      return Model.countDocuments(filter);
    },

    /** Supports the one shape the app uses: groupBy + _count._all. */
    async groupBy(args: { by: string[]; where?: Raw; _count?: Raw; _sum?: Raw; orderBy?: Raw }) {
      await ensureConnected();
      const filter = await resolveRelationFilters(modelKey, args.where);
      const rows = await Model.find(filter).lean();
      const groups = new Map<string, any[]>();
      for (const r of rows) {
        const key = JSON.stringify(args.by.map((f) => String((r as Raw)[f])));
        const list = groups.get(key) ?? [];
        list.push(r);
        groups.set(key, list);
      }
      return [...groups.values()].map((docs) => {
        const out: Raw = {};
        args.by.forEach((f, i) => {
          const first = docs[0] as Raw;
          out[f] = normalizeDoc(modelKey, first)[f];
        });
        if (args._count?._all) out._count = { _all: docs.length };
        return out;
      });
    },
  };
}

/**
 * Batched variant of attachRelations: one child query per relation for ALL
 * parents at once (findMany paths).
 */
async function attachRelationsBatched(modelKey: ModelKey, parents: any[], args: Args): Promise<void> {
  await attachRelations(modelKey, parents, args);
}

/* ------------------------- db-level methods ------------------------ */

type DelegatesMap = { [K in Uncapitalize<ModelKey>]: ReturnType<typeof makeDelegate> };

const delegates = {} as DelegatesMap;
for (const key of Object.keys(MONGOOSE_MODELS) as ModelKey[]) {
  const lower = (key.charAt(0).toLowerCase() + key.slice(1)) as Uncapitalize<typeof key>;
  delegates[lower] = makeDelegate(key);
}

export const db = {
  ...delegates,

  /** Used by health checks: `await db.$queryRaw\`SELECT 1\``. */
  async $queryRaw(_strings: TemplateStringsArray, ..._values: unknown[]): Promise<unknown[]> {
    await ensureConnected();
    await mongoose.connection.db!.command({ ping: 1 });
    return [{ ok: 1 }];
  },

  /** Raw SQL has no equivalent on MongoDB. */
  async $queryRawUnsafe(): Promise<never> {
    throw new Error("Raw SQL queries are not supported on MongoDB — use the typed delegates instead.");
  },

  async $connect(): Promise<void> {
    await ensureConnected();
  },

  async $disconnect(): Promise<void> {
    await disconnectDB();
  },

  async $transaction<T>(_fn: (tx: any) => Promise<T>): Promise<T> {
    throw new Error("Transactions are not supported by this shim — compose operations instead.");
  },
};

/**
 * Atomically claim up to `limit` PENDING rows by flipping them to PROCESSING
 * (oldest first). Replaces the Postgres `FOR UPDATE SKIP LOCKED` claim query.
 */
export async function claimPending(model: ModelKey, limit: number): Promise<string[]> {
  await ensureConnected();
  const Model = MONGOOSE_MODELS[model];
  const ids: string[] = [];
  for (let i = 0; i < limit; i += 1) {
    const doc = await Model.findOneAndUpdate(
      { status: "PENDING" },
      { $set: { status: "PROCESSING" } },
      { sort: { createdAt: 1 }, returnDocument: "after" },
    )
      .select({ _id: 1 })
      .lean();
    if (!doc) break;
    ids.push(String(doc._id));
  }
  return ids;
}

/** Ensure indexes (unique constraints) exist. Called once after connect. */
export async function ensureIndexes(): Promise<void> {
  await ensureConnected();
  await Promise.all(Object.values(MONGOOSE_MODELS).map((m) => m.init()));
}

/* ------------------- batched relation resolution ------------------- */
// attachRelations already batches per parent-set via $in; findMany passes all
// docs at once, so the N+1 problem is avoided by design.
