/**
 * Pontos de teste na parte alta de Maceió (issue #177), para ver o mapa por
 * proximidade sem cadastrar empresas de verdade.
 *
 * Uso (a partir de backend/):
 *   npx tsx scripts/seed-test-points.ts create --projeto <id-do-projeto> [--key caminho/conta.json]
 *   npx tsx scripts/seed-test-points.ts delete --projeto <id-do-projeto> [--key caminho/conta.json]
 *
 * - Conta de serviço: FIREBASE_SERVICE_ACCOUNT (base64, como na Vercel) ou --key
 *   com o JSON baixado do Firebase. Nunca coloque o arquivo no repositório.
 * - --projeto é obrigatório e precisa ser igual ao project_id da conta: evita
 *   rodar no projeto errado.
 * - Atenção: os pontos de teste aparecem no mapa público (app e site) para
 *   qualquer pessoa. Precisam ser removidos com "delete" antes do lançamento
 *   (issue #89).
 * - create: grava 8 pontos com nome terminado em " (teste)", aprovados
 *   (status "liberado" + registro em decisions) e com a formação da versão
 *   vigente (a formação precisa estar publicada: scripts/seed-training.ts).
 *   IDs fixos (teste-*): rodar de novo só atualiza.
 * - delete: apaga todo ponto com seed == "test-points-v1" (e as subcoleções).
 * - Não cria usuárias nem empresas no Firebase Auth: os pontos não têm dona.
 *   Alerta para eles é registrado sem push (não há aparelho cadastrado).
 * - Se uma nova versão da formação for publicada, eles ganham o prazo de
 *   atualização como qualquer ponto; rode "create" de novo para renovar.
 */
import { readFileSync } from "node:fs";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { FirestoreProtocolRepository } from "../src/modules/training/infra/firestoreProtocolRepository.js";
import { adminApp } from "../src/shared/firebase/adminApp.js";
import { serviceAccount } from "../src/shared/config.js";
import { territories } from "../src/shared/territory/config.js";
import { parseSeedArgs, TEST_POINTS, TEST_POINTS_SEED, testDecisionDoc, testPointDoc } from "./testPointsSeed.js";

const args = parseSeedArgs(process.argv.slice(2));
if (!args) {
  console.error("Uso: npx tsx scripts/seed-test-points.ts create|delete --projeto <id> [--key conta.json]");
  process.exit(1);
}
if (args.keyPath) process.env.FIREBASE_SERVICE_ACCOUNT = Buffer.from(readFileSync(args.keyPath, "utf8")).toString("base64");

const account = serviceAccount();
const app = adminApp();
if (!app || !account) {
  console.error("Conta de serviço não encontrada (FIREBASE_SERVICE_ACCOUNT ou --key).");
  process.exit(1);
}
if (!args.project || args.project !== account.project_id) {
  console.error(`Confirme o projeto com --projeto ${account.project_id} (a conta é desse projeto).`);
  process.exit(1);
}
const db = getFirestore(app);

if (args.command === "delete") {
  const snap = await db.collection("points").where("seed", "==", TEST_POINTS_SEED).get();
  for (const doc of snap.docs) await db.recursiveDelete(doc.ref);
  console.log(`${snap.size} ponto(s) de teste apagado(s) em ${account.project_id}.`);
  process.exit(0);
}

const protocol = await new FirestoreProtocolRepository(db).current();
if (!protocol) {
  console.error("Nenhuma formação publicada. Rode antes: npx tsx scripts/seed-training.ts");
  process.exit(1);
}
const ctx = { territory: territories.default.id, protocolVersion: protocol.version, now: Date.now(), timestamp: Timestamp.fromMillis };
const batch = db.batch();
for (const point of TEST_POINTS) {
  const ref = db.doc(`points/${point.id}`);
  batch.set(ref, testPointDoc(point, ctx));
  batch.set(ref.collection("decisions").doc("seed"), testDecisionDoc(ctx));
}
await batch.commit();
console.log(`${TEST_POINTS.length} pontos de teste gravados em ${account.project_id} (formação versão ${protocol.version}).`);
