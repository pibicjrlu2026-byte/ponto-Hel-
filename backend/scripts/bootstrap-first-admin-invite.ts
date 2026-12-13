import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { bootstrapFirstAdminInvite } from "../src/modules/userAdmin/adminBootstrap.js";
import { FirestoreAdminBootstrapStore } from "../src/modules/userAdmin/infra/firestoreAdminBootstrapStore.js";

const PROJECT_ID = "ponto-helo";
const CONFIRMATION = "BOOTSTRAP FIRST ADMIN";

function gcloud(args: string[]): string {
  return execFileSync("gcloud", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

async function main(): Promise<void> {
  const selectedProject = gcloud(["config", "get-value", "project"]);
  const configuredProject = process.env.GOOGLE_CLOUD_PROJECT ?? process.env.GCLOUD_PROJECT ?? selectedProject;
  if (selectedProject !== PROJECT_ID || configuredProject !== PROJECT_ID) {
    throw new Error(`Projeto incorreto. Selecione explicitamente ${PROJECT_ID} no Cloud Shell.`);
  }
  if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error("O bootstrap de produção não pode usar emuladores.");
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    throw new Error("Use a ADC da pessoa autenticada no Cloud Shell; chaves de conta de serviço não são aceitas.");
  }

  const operatorAccount = gcloud(["auth", "list", "--filter=status:ACTIVE", "--format=value(account)"]);
  if (!operatorAccount || operatorAccount.includes("\n")) throw new Error("Não foi possível identificar um único operador Google ativo.");

  const input = createInterface({ input: stdin, output: stdout });
  try {
    const cpf = await input.question("CPF que receberá o convite (não será salvo em texto): ");
    const confirmation = await input.question(`Digite ${CONFIRMATION} para confirmar o projeto ${PROJECT_ID}: `);
    if (confirmation !== CONFIRMATION) throw new Error("Confirmação não corresponde; nenhuma alteração foi feita.");

    const app = initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });
    const store = new FirestoreAdminBootstrapStore(getFirestore(app), operatorAccount);
    const invite = await bootstrapFirstAdminInvite(cpf, operatorAccount, store, Date.now());
    console.log(`Convite criado. Copie agora; ele é exibido somente uma vez.\n${invite.code}\nExpira em: ${new Date(invite.expiresAt).toISOString()}`);
  } finally {
    input.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Falha no bootstrap administrativo.");
  process.exitCode = 1;
});
