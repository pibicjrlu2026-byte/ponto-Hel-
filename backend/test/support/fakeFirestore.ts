import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";

type Data = Record<string, unknown>;
/** Marca de FieldValue.delete() depois de resolver os sentinelas. */
const DELETED = Symbol("deleted");

type Filter = { field: string; op: "==" | "<" | ">"; value: unknown };

const getPath = (data: Data | undefined, path: string): unknown =>
  path.split(".").reduce<unknown>((value, key) => (value as Data | undefined)?.[key], data);

function setPath(data: Data, path: string, value: unknown): void {
  const keys = path.split(".");
  const last = keys.pop()!;
  const parent = keys.reduce((obj, key) => (obj[key] = { ...(obj[key] as Data | undefined) }), data);
  parent[last] = value;
}

/** Números e Timestamps comparáveis; campo ausente nunca entra (como no Firestore). */
const comparable = (v: unknown): number | null => (typeof v === "number" ? v : v instanceof Timestamp ? v.toMillis() : null);

function matches(actual: unknown, f: Filter): boolean {
  if (f.op === "==") return actual === f.value;
  const a = comparable(actual);
  const b = comparable(f.value);
  return a !== null && b !== null && (f.op === "<" ? a < b : a > b);
}

const directChild = (parent: string) => (key: string) => key.startsWith(`${parent}/`) && !key.slice(parent.length + 1).includes("/");
/** Documento cuja coleção imediata se chama `id`, em qualquer nível. */
const inGroup = (id: string) => (key: string) => key.split("/").at(-2) === id;

/**
 * Firestore em memória com só o que os repositórios usam. Troca
 * serverTimestamp() por um Timestamp do relógio do teste.
 */
export class FakeFirestore {
  readonly store = new Map<string, Data>();
  private nextId = 0;
  private transactionTail: Promise<void> = Promise.resolve();
  constructor(private readonly nowMs: () => number) {}

  asFirestore(): Firestore {
    return this as unknown as Firestore;
  }

  async getAll(...refs: { path: string }[]) { return refs.map((ref) => this.snapshot(ref.path)); }

  doc(path: string) {
    const db = this;
    return {
      id: path.slice(path.lastIndexOf("/") + 1),
      path,
      async get() { return db.snapshot(path); },
      async set(data: Data, options?: { merge?: boolean }) {
        const previous = options?.merge ? db.store.get(path) : undefined;
        db.store.set(path, { ...previous, ...db.resolve(data, previous) });
      },
      async create(data: Data) {
        if (db.store.has(path)) throw Object.assign(new Error("ALREADY_EXISTS"), { code: 6 });
        db.store.set(path, db.resolve(data));
      },
      async update(data: Data) {
        if (!db.store.has(path)) throw Object.assign(new Error("NOT_FOUND"), { code: 5 });
        const next = { ...db.store.get(path)! };
        for (const [key, value] of Object.entries(db.resolve(data))) {
          if (value === DELETED) delete next[key];
          else setPath(next, key, value);
        }
        db.store.set(path, next);
      },
      async delete() { db.store.delete(path); },
    };
  }

  collection(path: string) {
    return this.query(path, [], Infinity);
  }

  collectionGroup(id: string) {
    return this.query(`*group*/${id}`, [], Infinity, inGroup(id));
  }

  batch() {
    const ops: (() => Promise<void>)[] = [];
    return {
      create: (ref: ReturnType<FakeFirestore["doc"]>, data: Data) => ops.push(() => ref.create(data)),
      delete: (ref: ReturnType<FakeFirestore["doc"]>) => ops.push(() => ref.delete()),
      set: (ref: ReturnType<FakeFirestore["doc"]>, data: Data) => ops.push(() => ref.set(data)),
      update: (ref: ReturnType<FakeFirestore["doc"]>, data: Data) => ops.push(() => ref.update(data)),
      commit: async () => { for (const op of ops) await op(); },
    };
  }

  /** Transação sequencial: lê na hora e aplica as escritas no fim (o suficiente para um processo só). */
  async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    const previous = this.transactionTail;
    let release!: () => void;
    this.transactionTail = new Promise<void>((resolve) => { release = resolve; });
    await previous;
    try {
    const ops: (() => Promise<void>)[] = [];
    const tx = {
      get: (ref: ReturnType<FakeFirestore["doc"]>) => ref.get(),
      create: (ref: ReturnType<FakeFirestore["doc"]>, data: Data) => void ops.push(() => ref.create(data)),
      delete: (ref: ReturnType<FakeFirestore["doc"]>) => void ops.push(() => ref.delete()),
      set: (ref: ReturnType<FakeFirestore["doc"]>, data: Data, options?: { merge?: boolean }) => void ops.push(() => ref.set(data, options)),
      update: (ref: ReturnType<FakeFirestore["doc"]>, data: Data) => void ops.push(() => ref.update(data)),
    };
    const result = await fn(tx);
    for (const op of ops) await op();
    return result;
    } finally {
      release();
    }
  }

  private query(path: string, filters: Filter[], max: number, inScope: (key: string) => boolean = directChild(path), order: string | null = null) {
    const db = this;
    return {
      doc: (id = `auto-${db.nextId++}`) => db.doc(`${path}/${id}`),
      add: async (data: Data) => db.doc(`${path}/auto-${db.nextId++}`).set(data),
      where: (field: string, op: "==" | "<" | ">", value: unknown) => db.query(path, [...filters, { field, op, value }], max, inScope, order),
      limit: (n: number) => db.query(path, filters, n, inScope, order),
      orderBy: (field: string, _direction: "asc") => db.query(path, filters, max, inScope, field),
      async get() {
        const docs = [...db.store.keys()]
          .filter(inScope)
          .map((key) => db.snapshot(key))
          .filter((snap) => filters.every((f) => matches(snap.get(f.field), f)))
          .sort((a, b) => (order ? Number(comparable(a.get(order))) - Number(comparable(b.get(order))) : 0))
          .slice(0, max);
        return { docs };
      },
    };
  }

  private snapshot(path: string) {
    const data = this.store.get(path);
    return {
      id: path.slice(path.lastIndexOf("/") + 1),
      exists: data !== undefined,
      data: () => data,
      get: (field: string) => getPath(data, field),
      ref: this.doc(path),
    };
  }

  private resolve(data: Data, previous?: Data): Data {
    const sentinel = (k: string, v: FieldValue) => {
      if (v.isEqual(FieldValue.delete())) return DELETED;
      if (v.isEqual(FieldValue.increment(1))) return (Number(previous?.[k]) || 0) + 1;
      return Timestamp.fromMillis(this.nowMs());
    };
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v instanceof FieldValue ? sentinel(k, v) : v]));
  }
}
