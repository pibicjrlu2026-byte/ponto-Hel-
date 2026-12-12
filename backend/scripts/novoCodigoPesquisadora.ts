/**
 * Gera um novo código de pesquisadora e guarda só o hash em config/researcherCode.
 * O código anterior deixa de valer. Mostra o código uma única vez, no terminal.
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=conta-de-servico.json npx tsx scripts/novoCodigoPesquisadora.ts
 *   ... --desativar   (ninguém mais entra pelo código)
 */
import { randomBytes, randomInt } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { hashResearcherCode } from "../src/modules/fieldwork/researcherCode.js";

// Sem 0/O, 1/I/L: fácil de ditar e de digitar.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const block = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

const db = getFirestore(initializeApp());
const ref = db.doc("config/researcherCode");
if (process.argv.includes("--desativar")) {
  await ref.set({ active: false, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  console.log("Código de pesquisadora desativado.");
} else {
  const code = `PH-${block()}-${block()}`;
  const salt = randomBytes(16).toString("hex");
  await ref.set({ salt, hash: hashResearcherCode(salt, code), active: true, updatedAt: FieldValue.serverTimestamp() });
  console.log(`Novo código de pesquisadora: ${code}`);
}
