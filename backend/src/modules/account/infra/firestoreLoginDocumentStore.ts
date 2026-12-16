import type { Firestore } from "firebase-admin/firestore";
import { AccessCodeCipher } from "../../userAdmin/infra/accessCodeCipher.js";
import type { LoginDocumentStore } from "../loginDocument.js";

/** users/{uid}/private/document: cifrado, só o servidor lê; sai junto com a conta na exclusão. */
export class FirestoreLoginDocumentStore implements LoginDocumentStore {
  private readonly cipher: AccessCodeCipher;
  constructor(private readonly db: Firestore, keyMaterial?: string) {
    this.cipher = new AccessCodeCipher(keyMaterial);
  }

  private ref(uid: string) {
    return this.db.doc(`users/${uid}/private/document`);
  }

  async get(uid: string) {
    return this.cipher.decrypt((await this.ref(uid).get()).get("value"));
  }

  async save(uid: string, digits: string) {
    await this.ref(uid).set({ value: this.cipher.encrypt(digits) });
  }
}
