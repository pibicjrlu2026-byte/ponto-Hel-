/**
 * Publica a versão 1 da formação básica a partir de src/modules/training/content.
 * Usa a conta de serviço (FIREBASE_SERVICE_ACCOUNT); quem roda já é a equipe,
 * por isso a checagem de admins/{uid} é dispensada aqui. Não faz nada se já
 * houver um protocolo publicado: versões seguintes saem por POST /api/admin/training/publish.
 * Uso: npx tsx scripts/seed-training.ts
 */
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { FcmPushSender } from "../src/modules/devices/infra/fcmPushSender.js";
import { FirestoreDeviceRepository } from "../src/modules/devices/infra/firestoreDeviceRepository.js";
import { NotifyUser } from "../src/modules/devices/notifyUser.js";
import { PROTOCOL_V1 } from "../src/modules/training/content/protocolo-v1.js";
import { FirestorePartnerTrainingRepository } from "../src/modules/training/infra/firestorePartnerTrainingRepository.js";
import { FirestoreProtocolRepository } from "../src/modules/training/infra/firestoreProtocolRepository.js";
import { FirestoreTrainingEventLog } from "../src/modules/training/infra/firestoreTrainingEventLog.js";
import { FirestoreTeamRepository } from "../src/modules/team/infra/firestoreTeamRepository.js";
import { PublishProtocolVersion } from "../src/modules/training/publishProtocolVersion.js";
import { systemClock } from "../src/shared/clock.js";
import { adminApp } from "../src/shared/firebase/adminApp.js";

const SEED_ACTOR = "seed-script";

const app = adminApp();
if (!app) {
  console.error("FIREBASE_SERVICE_ACCOUNT não configurada.");
  process.exit(1);
}
const db = getFirestore(app);
const protocols = new FirestoreProtocolRepository(db);
const existing = await protocols.current();
if (existing) {
  console.log(`Já existe o protocolo versão ${existing.version}; nada a fazer.`);
  process.exit(0);
}
const publishVersion = new PublishProtocolVersion(
  { isAdmin: async () => true },
  protocols,
  new FirestorePartnerTrainingRepository(db),
  new FirestoreTrainingEventLog(db),
  new NotifyUser(new FirestoreDeviceRepository(db), new FcmPushSender(getMessaging(app))),
  new FirestoreTeamRepository(db),
  systemClock,
);
const result = await publishVersion.execute(SEED_ACTOR, PROTOCOL_V1);
console.log(`Protocolo versão ${result.version} publicado (hash ${result.contentHash.slice(0, 12)}).`);
