import type { Firestore } from "firebase-admin/firestore";
import type { AdminDirectory } from "../ports.js";

export class FirestoreAdminDirectory implements AdminDirectory {
  constructor(private readonly db: Firestore) {}

  async isAdmin(uid: string): Promise<boolean> {
    return (await this.db.doc(`admins/${uid}`).get()).exists;
  }
}

/**
 * Equipe do projeto para o painel de auditoria: admins e pesquisadoras
 * (decisão da coordenação: quem tem acesso de pesquisadora também libera e
 * bloqueia pontos, publica protocolos e vê indicadores).
 */
export class FirestoreStaffDirectory implements AdminDirectory {
  constructor(private readonly db: Firestore) {}

  async isAdmin(uid: string): Promise<boolean> {
    const [admin, researcher] = await Promise.all([this.db.doc(`admins/${uid}`).get(), this.db.doc(`researchers/${uid}`).get()]);
    return admin.exists || researcher.exists;
  }
}
