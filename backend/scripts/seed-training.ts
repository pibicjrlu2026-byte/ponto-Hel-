/**
 * Publica o conteúdo vigente da formação básica (LATEST_PROTOCOL, em
 * src/modules/training/content) como nova versão. Usa a conta de serviço
 * (FIREBASE_SERVICE_ACCOUNT); quem roda já é a equipe, por isso a checagem de
 * admins/{uid} é dispensada aqui. Não faz nada se o conteúdo publicado já for
 * o mesmo. Quem concluiu a versão anterior ganha o prazo de atualização e é
 * avisado por push (PublishProtocolVersion). Também dá para publicar por
 * POST /api/admin/training/publish.
 * Uso: npx tsx scripts/seed-training.ts
 */
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { FcmPushSender } from "../src/modules/devices/infra/fcmPushSender.js";
import { FirestoreDeviceRepository } from "../src/modules/devices/infra/firestoreDeviceRepository.js";
import { NotifyUser } from "../src/modules/devices/notifyUser.js";
import { LATEST_PROTOCOL } from "../src/modules/training/content/protocolo-v2.js";
import { FirestorePartnerTrainingRepository } from "../src/modules/training/infra/firestorePartnerTrainingRepository.js";
import { FirestoreProtocolRepository } from "../src/modules/training/infra/firestoreProtocolRepository.js";
import { FirestoreTrainingEventLog } from "../src/modules/training/infra/firestoreTrainingEventLog.js";
import { FirestoreTeamRepository } from "../src/modules/team/infra/firestoreTeamRepository.js";
import { needsPublish } from "../src/modules/training/protocol.js";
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
if (!needsPublish(existing, LATEST_PROTOCOL)) {
  console.log(`O protocolo versão ${existing?.version} já tem este conteúdo; nada a fazer.`);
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
const result = await publishVersion.execute(SEED_ACTOR, LATEST_PROTOCOL);
console.log(`Protocolo versão ${result.version} publicado (hash ${result.contentHash.slice(0, 12)}).`);
