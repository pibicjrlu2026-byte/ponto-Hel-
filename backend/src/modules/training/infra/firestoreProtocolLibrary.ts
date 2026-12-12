import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { LibraryEntry, ProtocolLibraryRepository } from "../library.js";

/** protocolLibrary/{id}: protocolos da equipe, com gabarito. As regras negam o app; só o servidor lê e grava. */
export class FirestoreProtocolLibrary implements ProtocolLibraryRepository {
  constructor(private readonly db: Firestore) {}

  private static from(id: string, d: FirebaseFirestore.DocumentData): LibraryEntry {
    const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : typeof v === "number" ? v : 0);
    return { ...(d as LibraryEntry), id, createdAt: ms(d.createdAt), updatedAt: ms(d.updatedAt) };
  }

  async list(): Promise<LibraryEntry[]> {
    const snap = await this.db.collection("protocolLibrary").get();
    return snap.docs.map((d) => FirestoreProtocolLibrary.from(d.id, d.data()));
  }

  async get(id: string): Promise<LibraryEntry | null> {
    const d = await this.db.doc(`protocolLibrary/${id}`).get();
    return d.exists ? FirestoreProtocolLibrary.from(d.id, d.data()!) : null;
  }

  async save(entry: LibraryEntry): Promise<void> {
    const { id, ...rest } = entry;
    await this.db.doc(`protocolLibrary/${id}`).set({ ...rest, createdAt: Timestamp.fromMillis(entry.createdAt), updatedAt: Timestamp.fromMillis(entry.updatedAt) });
  }

  async remove(id: string): Promise<void> {
    await this.db.doc(`protocolLibrary/${id}`).delete();
  }
}
