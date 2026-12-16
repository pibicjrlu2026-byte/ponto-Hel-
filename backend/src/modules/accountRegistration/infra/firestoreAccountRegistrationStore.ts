import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { AccountRegistrationStore, CompanyDocumentStore, NewAccount } from "../ports.js";
import { RegistrationRejectedError } from "../registrationError.js";
import { redeemCodeInTransaction } from "../../fieldwork/infra/redeemCodeTransaction.js";
import { redeemAdminInviteInTransaction } from "./redeemAdminInviteTransaction.js";

export class FirestoreAccountRegistrationStore implements AccountRegistrationStore {
  constructor(private readonly db: Firestore) {}

  async register(account: NewAccount): Promise<void> {
    if (account.accessCode?.kind === "admin" && (account.role !== "user" || account.documentKind !== "cpf")) {
      throw new RegistrationRejectedError("invalid_admin_invite");
    }
    const userRef = this.db.doc(`users/${account.uid}`);
    const establishmentRef = this.db.doc(`points/${account.uid}`);
    await this.db.runTransaction(async (transaction) => {
      const current = await transaction.get(userRef);
      if (current.exists && current.get("role") !== account.role) throw new RegistrationRejectedError("account_conflict");

      if (account.accessCode?.kind === "admin") {
        if (current.exists) throw new RegistrationRejectedError("account_conflict");
        const redemption = await redeemAdminInviteInTransaction(this.db, transaction, {
          uid: account.uid,
          name: account.name,
          code: account.accessCode.code,
          cpf: account.document,
          at: account.at,
        });
        if (redemption === "invalid") throw new RegistrationRejectedError("invalid_admin_invite");
      }

      if (account.accessCode?.kind === "researcher") {
        const redemption = await redeemCodeInTransaction(this.db, transaction, {
          uid: account.uid,
          name: account.name,
          code: account.accessCode.code,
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
          ...(account.identityFingerprint ? { identityFingerprint: account.identityFingerprint } : {}),
        });
      }
      const cnpj = account.role === "company" && account.documentKind === "cnpj" ? { cnpj: account.document } : {};
      if (account.role === "company" && !current.exists && account.point) {
        const { address, coordinates, territory } = account.point;
        transaction.set(establishmentRef, { name: account.name, ...(address ? { address } : {}), ...(coordinates ?? {}), ...cnpj, territory, status: "pending", createdAt: Timestamp.fromMillis(account.at) }, { merge: true });
      } else if ("cnpj" in cnpj) {
        transaction.set(establishmentRef, cnpj, { merge: true });
      }
    });
  }
}

export class FirestoreCompanyDocumentStore implements CompanyDocumentStore {
  constructor(private readonly db: Firestore) {}

  async set(uid: string, cnpj: string | null): Promise<"locked" | void> {
    const ref = this.db.doc(`points/${uid}`);
    return this.db.runTransaction(async (transaction) => {
      const current = await transaction.get(ref);
      if (cnpj) {
        const saved = current.data()?.cnpj;
        if (typeof saved === "string") return saved === cnpj ? undefined : "locked";
        transaction.set(ref, { cnpj }, { merge: true });
        return undefined;
      }
      if (typeof current.data()?.cnpj === "string") return "locked";
      return undefined;
    });
  }
}
