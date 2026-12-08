/** Monta os casos de uso com as implementações reais (composição em um só lugar). */
import { AdminRepos, adminApp, FcmPushSender, systemClock } from "../infra/firebaseAdmin.js";
import { RestPointsReader } from "../infra/firestoreRest.js";
import { CreateAlerts, DispatchNotifications } from "../services/alerts.js";
import { RegisterDevice } from "../services/devices.js";
import { IngestLocations } from "../services/locations.js";
import { ListPublicPoints } from "../services/points.js";

export function publicServices() {
  return { listPoints: new ListPublicPoints(new RestPointsReader()) };
}

/** null quando a conta de serviço não está configurada na Vercel. */
export function privateServices() {
  const app = adminApp();
  if (!app) return null;
  const repos = new AdminRepos(app);
  return {
    repos,
    createAlerts: new CreateAlerts(repos, repos, repos, repos, systemClock),
    dispatch: new DispatchNotifications(repos, new FcmPushSender(app), repos),
    ingest: new IngestLocations(repos, repos, systemClock),
    registerDevice: new RegisterDevice(repos),
  };
}
