import { FieldPath, getFirestore, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { adminApp } from "../src/shared/firebase/adminApp.js";
import { cnpjToMergeFromLegacyCompany } from "../src/modules/points/mergeLegacyCompanyDocument.js";

const PAGE_SIZE = 200;
const apply = process.argv.includes("--apply");
const app = adminApp();

if (!app) {
  console.error("FIREBASE_SERVICE_ACCOUNT não configurada.");
  process.exit(1);
}

const db = getFirestore(app);
let cursor: QueryDocumentSnapshot | undefined;
let scanned = 0;
let changed = 0;
let unchanged = 0;

while (true) {
  let query = db.collection("companies").orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
  if (cursor) query = query.startAfter(cursor);
  const page = await query.get();
  if (page.empty) break;

  for (const legacy of page.docs) {
    scanned += 1;
    const ref = db.doc(`points/${legacy.id}`);
    try {
      const needsWrite = await db.runTransaction(async (transaction) => {
        const [legacyCurrent, current] = await Promise.all([transaction.get(legacy.ref), transaction.get(ref)]);
        if (!legacyCurrent.exists) return false;
        const cnpj = cnpjToMergeFromLegacyCompany(legacyCurrent.data() ?? {}, current.data() ?? {});
        if (!cnpj) return false;
        if (apply) transaction.set(ref, { cnpj }, { merge: true });
        return true;
      });
      if (needsWrite) changed += 1;
      else unchanged += 1;
    } catch (error) {
      console.error(`Não foi possível migrar companies/${legacy.id}:`, error);
      process.exit(1);
    }
  }

  cursor = page.docs[page.docs.length - 1];
  if (page.size < PAGE_SIZE) break;
}

console.log(`${apply ? "Migração aplicada" : "Simulação concluída"}: ${scanned} documentos; ${changed} ${apply ? "atualizados" : "seriam atualizados"}; ${unchanged} já unificados.`);
if (!apply) console.log("Revise os números e execute novamente com --apply para gravar. Os documentos antigos não são apagados.");
