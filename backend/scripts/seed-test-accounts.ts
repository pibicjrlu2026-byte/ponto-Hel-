/**
 * Cria (ou apaga) as contas de teste de testAccounts.ts: login por CNPJ, perfil
 * de ponto de acolhimento e ponto aprovado, com a formação da versão vigente.
 *
 * Uso (a partir de backend/):
 *   SENHA_TESTE='...' npx tsx scripts/seed-test-accounts.ts create --projeto <id> --key caminho/conta.json
 *   npx tsx scripts/seed-test-accounts.ts delete --projeto <id> --key caminho/conta.json
 *
 * - A senha vem de SENHA_TESTE e nunca fica no repositório.
 * - Os pontos aparecem no mapa público com "cadastro de teste" no ramo. Apague com
 *   "delete" ao terminar.
 * - Rodar "create" de novo atualiza as mesmas contas. Uma conta que já exista e
 *   não seja de teste nunca é alterada.
 */
import { readFileSync } from "node:fs";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { FirestoreAccountRegistrationStore } from "../src/modules/accountRegistration/infra/firestoreAccountRegistrationStore.js";
import { RegisterAccount } from "../src/modules/accountRegistration/registerAccount.js";
import { loginIdFromDocument } from "../src/modules/authentication/documentId.js";
import { HmacIdentityFingerprint } from "../src/modules/authentication/identityFingerprint.js";
import { FirestoreProtocolRepository } from "../src/modules/training/infra/firestoreProtocolRepository.js";
import { serviceAccount } from "../src/shared/config.js";
import { adminApp } from "../src/shared/firebase/adminApp.js";
import { territories } from "../src/shared/territory/config.js";
import { TEST_ACCOUNTS, TEST_ACCOUNTS_SEED, testAccountDecision, testAccountPoint } from "./testAccounts.js";
import { parseSeedArgs } from "./testPointsSeed.js";

const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const args = parseSeedArgs(process.argv.slice(2)) ?? stop("Uso: npx tsx scripts/seed-test-accounts.ts create|delete --projeto <id> [--key conta.json]");
if (args.keyPath) process.env.FIREBASE_SERVICE_ACCOUNT = Buffer.from(readFileSync(args.keyPath, "utf8")).toString("base64");
const account = serviceAccount() ?? stop("Conta de serviço não encontrada (FIREBASE_SERVICE_ACCOUNT ou --key).");
const app = adminApp() ?? stop("Não foi possível abrir o Firebase com essa conta de serviço.");
if (args.project !== account.project_id) stop(`Confirme o projeto com --projeto ${account.project_id} (a conta é desse projeto).`);
const db = getFirestore(app);
const auth = getAuth(app);

if (args.command === "delete") {
  const snap = await db.collection("points").where("seed", "==", TEST_ACCOUNTS_SEED).get();
  for (const doc of snap.docs) {
    await db.recursiveDelete(doc.ref);
    await db.recursiveDelete(db.doc(`users/${doc.id}`));
    await auth.deleteUser(doc.id).catch((e: { code?: string }) => {
      if (e.code !== "auth/user-not-found") throw e;
    });
  }
  console.log(`${snap.size} conta(s) de teste apagada(s) em ${account.project_id}.`);
  process.exit(0);
}

const password = process.env.SENHA_TESTE ?? "";
if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) stop("Defina SENHA_TESTE com pelo menos 8 caracteres, letras e números.");
const protocol = (await new FirestoreProtocolRepository(db).current()) ?? stop("Nenhuma formação publicada. Rode antes: npx tsx scripts/seed-training.ts");
const ctx = { territory: territories.default.id, protocolVersion: protocol.version, now: Date.now(), timestamp: Timestamp.fromMillis };
const register = new RegisterAccount(new FirestoreAccountRegistrationStore(db), { now: () => ctx.now }, { resolve: () => null }, new HmacIdentityFingerprint(account.private_key));

for (const a of TEST_ACCOUNTS) {
  const email = loginIdFromDocument(a.cnpj);
  const existing = await auth.getUserByEmail(email).catch((e: { code?: string }) => {
    if (e.code === "auth/user-not-found") return null;
    throw e;
  });
  if (existing && (await db.doc(`points/${existing.uid}`).get()).get("seed") !== TEST_ACCOUNTS_SEED) stop(`O CNPJ ${a.cnpj} já tem uma conta que não é de teste. Nada foi alterado nela.`);
  const user = existing ? await auth.updateUser(existing.uid, { password }) : await auth.createUser({ email, password });
  const ref = db.doc(`points/${user.uid}`);
  // Marca primeiro: se algo falhar no meio, o "delete" ainda encontra a conta.
  await ref.set({ seed: TEST_ACCOUNTS_SEED }, { merge: true });
  await register.execute(user.uid, email, { name: a.name, role: "company", document: a.cnpj, consent: true });
  const batch = db.batch();
  batch.set(ref, testAccountPoint(a, ctx));
  batch.set(ref.collection("decisions").doc("seed"), testAccountDecision(ctx));
  await batch.commit();
  console.log(`✓ ${a.name}`);
}
console.log(`${TEST_ACCOUNTS.length} contas de teste prontas em ${account.project_id}.`);
