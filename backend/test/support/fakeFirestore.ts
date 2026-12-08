import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";

type Data = Record<string, unknown>;
type Filter = { field: string; op: "==" | "<"; value: unknown };

const getPath = (data: Data | undefined, path: string): unknown =>
  path.split(".").reduce<unknown>((value, key) => (value as Data | undefined)?.[key], data);

function setPath(data: Data, path: string, value: unknown): void {
  const keys = path.split(".");
  const last = keys.pop()!;
  const parent = keys.reduce((obj, key) => (obj[key] = { ...(obj[key] as Data | undefined) }), data);
  parent[last] = value;
}

const matches = (actual: unknown, f: Filter) =>
  f.op === "==" ? actual === f.value : typeof actual === "number" && actual < (f.value as number);

/**
 * Firestore em memória com só o que os repositórios usam. Troca
 * serverTimestamp() por um Timestamp do relógio do teste.
 */
export class FakeFirestore {
  readonly store = new Map<string, Data>();
  private nextId = 0;
  constructor(private readonly nowMs: () => number) {}

  asFirestore(): Firestore {
    return this as unknown as Firestore;
  }

  doc(path: string) {
    const db = this;
    return {
      id: path.slice(path.lastIndexOf("/") + 1),
      async get() { return db.snapshot(path); },
      async set(data: Data) { db.store.set(path, db.resolve(data)); },
      async create(data: Data) {
        if (db.store.has(path)) throw Object.assign(new Error("ALREADY_EXISTS"), { code: 6 });
        db.store.set(path, db.resolve(data));
      },
      async update(data: Data) {
        if (!db.store.has(path)) throw Object.assign(new Error("NOT_FOUND"), { code: 5 });
        const next = { ...db.store.get(path)! };
        for (const [key, value] of Object.entries(db.resolve(data))) setPath(next, key, value);
        db.store.set(path, next);
      },
      async delete() { db.store.delete(path); },
    };
  }

  collection(path: string) {
    return this.query(path, [], Infinity);
  }

  batch() {
    const ops: (() => Promise<void>)[] = [];
    return {
      create: (ref: ReturnType<FakeFirestore["doc"]>, data: Data) => ops.push(() => ref.create(data)),
      set: (ref: ReturnType<FakeFirestore["doc"]>, data: Data) => ops.push(() => ref.set(data)),
      update: (ref: ReturnType<FakeFirestore["doc"]>, data: Data) => ops.push(() => ref.update(data)),
      commit: async () => { for (const op of ops) await op(); },
    };
  }

  private query(path: string, filters: Filter[], max: number) {
    const db = this;
    return {
      doc: (id = `auto-${db.nextId++}`) => db.doc(`${path}/${id}`),
      add: async (data: Data) => db.doc(`${path}/auto-${db.nextId++}`).set(data),
      where: (field: string, op: "==" | "<", value: unknown) => db.query(path, [...filters, { field, op, value }], max),
      limit: (n: number) => db.query(path, filters, n),
      async get() {
        const docs = [...db.store.keys()]
          .filter((key) => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes("/"))
          .map((key) => db.snapshot(key))
          .filter((snap) => filters.every((f) => matches(snap.get(f.field), f)))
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

  private resolve(data: Data): Data {
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v instanceof FieldValue ? Timestamp.fromMillis(this.nowMs()) : v]));
  }
}
