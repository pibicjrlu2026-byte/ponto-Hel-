import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { AccountRegistrationStore, CompanyDocumentStore, NewAccount } from "../ports.js";
import { RegistrationRejectedError } from "../registrationError.js";
import { redeemCodeInTransaction } from "../../fieldwork/infra/redeemCodeTransaction.js";
import { redeemAdminInviteInTransaction } from "./redeemAdminInviteTransaction.js";

export class FirestoreAccountRegistrationStore implements AccountRegistrationStore {
  constructor(private readonly db: Firestore) {}

  async register(account: NewAccount): Promise<void> {
    if (account.adminInviteCode && (account.role !== "user" || account.documentKind !== "cpf" || account.researcherCode)) {
      throw new RegistrationRejectedError("invalid_admin_invite");
    }
    const userRef = this.db.doc(`users/${account.uid}`);
    const companyRef = this.db.doc(`companies/${account.uid}`);
    await this.db.runTransaction(async (transaction) => {
      const current = await transaction.get(userRef);
      if (current.exists && current.get("role") !== account.role) throw new RegistrationRejectedError("account_conflict");

      if (account.adminInviteCode) {
        if (current.exists) throw new RegistrationRejectedError("account_conflict");
        const redemption = await redeemAdminInviteInTransaction(this.db, transaction, {
          uid: account.uid,
          name: account.name,
          code: account.adminInviteCode,
          cpf: account.document,
          at: account.at,
        });
        if (redemption === "invalid") throw new RegistrationRejectedError("invalid_admin_invite");
      }

      if (account.researcherCode) {
        const redemption = await redeemCodeInTransaction(this.db, transaction, {
          uid: account.uid,
          name: account.name,
          code: account.researcherCode,
          at: account.at,
          profileRole: current.exists ? current.get("role") : account.role,
        });
        if (redemption === "invalid" || redemption === "not_personal_account") {
          throw new RegistrationRejectedError("invalid_researcher_code");
        }
      }

      if (!current.exists) {
        transaction.create(userRef, {
          name: account.name,
          role: account.role,
          consentVersion: "2026-12",
          consentAt: Timestamp.fromMillis(account.at),
          createdAt: Timestamp.fromMillis(account.at),
        });
      }
      if (account.role === "company" && account.documentKind === "cnpj") {
        transaction.set(companyRef, { cnpj: account.document });
      }
    });
  }
}

export class FirestoreCompanyDocumentStore implements CompanyDocumentStore {
  constructor(private readonly db: Firestore) {}

  async set(uid: string, cnpj: string | null): Promise<void> {
    const ref = this.db.doc(`companies/${uid}`);
    if (cnpj) await ref.set({ cnpj });
    else await ref.delete();
  }
}
