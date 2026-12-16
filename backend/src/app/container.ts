import { ManageSessions } from "../modules/account/sessions.js";
import { FirestoreSessionStore } from "../modules/account/infra/firestoreSessionStore.js";
import { DecideVisit, ListRegistry, RegisterPoint, ReportRegistry } from "../modules/pointRegistry/registry.js";
import { PointAdminService } from "../modules/pointRegistry/pointAdmin.js";
import { FirestoreInternalPointRepository, MappedPlacesProvider } from "../modules/pointRegistry/infra/firestorePointAdmin.js";
import { FirestoreRegistryStore } from "../modules/pointRegistry/infra/firestoreRegistryStore.js";
import type { App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getMessaging, type Messaging } from "firebase-admin/messaging";
import { DecidePoint } from "../modules/accreditation/decidePoint.js";
import { DecideEdit } from "../modules/accreditation/decideEdit.js";
import { SavePoint } from "../modules/accreditation/savePoint.js";
import { ResubmitPoint } from "../modules/accreditation/resubmitPoint.js";
import { FirestoreAccreditationRepository } from "../modules/accreditation/infra/firestoreAccreditationRepository.js";
import { ClearHistory } from "../modules/account/clearHistory.js";
import { DeleteAccount } from "../modules/account/deleteAccount.js";
import { GetProfile } from "../modules/account/getProfile.js";
import { RegisterAccount } from "../modules/accountRegistration/registerAccount.js";
import { ManageLoginDocument } from "../modules/account/loginDocument.js";
import { FirestoreLoginDocumentStore } from "../modules/account/infra/firestoreLoginDocumentStore.js";
import { UpdateCompanyDocument } from "../modules/accountRegistration/updateCompanyDocument.js";
import { FirestoreAccountRegistrationStore, FirestoreCompanyDocumentStore } from "../modules/accountRegistration/infra/firestoreAccountRegistrationStore.js";
import { FirestoreAdminDirectory, FirestoreStaffDirectory } from "../modules/account/infra/firestoreAdminDirectory.js";
import { FirestorePersonalDataStore } from "../modules/account/infra/firestorePersonalDataStore.js";
import { FirestoreProfileRepository } from "../modules/account/infra/firestoreProfileRepository.js";
import { CancelAlerts } from "../modules/alerts/cancelAlerts.js";
import { JustifyCancellation, SuspiciousCancellations } from "../modules/alerts/cancellation.js";
import { FirestoreCancellationStore } from "../modules/alerts/infra/firestoreCancellationStore.js";
import { NominatimAddress } from "../modules/alerts/infra/nominatimAddress.js";
import { CreateAlerts } from "../modules/alerts/createAlerts.js";
import { DispatchNotifications } from "../modules/alerts/dispatchNotifications.js";
import { ListSentAlerts } from "../modules/alerts/listSentAlerts.js";
import { FirestoreAlertRepository } from "../modules/alerts/infra/firestoreAlertRepository.js";
import { FirestoreNotificationLog } from "../modules/alerts/infra/firestoreNotificationLog.js";
import { FcmPushSender } from "../modules/devices/infra/fcmPushSender.js";
import { FirestoreDeviceRepository } from "../modules/devices/infra/firestoreDeviceRepository.js";
import { NotifyUser } from "../modules/devices/notifyUser.js";
import { RegisterDevice } from "../modules/devices/registerDevice.js";
import { RemoveDevice } from "../modules/devices/removeDevice.js";
import { FirestoreLastLocationRepository } from "../modules/locations/infra/firestoreLastLocationRepository.js";
import { IngestLocations } from "../modules/locations/ingestLocations.js";
import { FirestoreInsightsSource, FirestoreUsageCounter } from "../modules/insights/infra/firestoreInsightsSource.js";
import { ExportTerritorialBase, GetMetrics, RecordUsage } from "../modules/insights/useCases.js";
import { GetPublicPoint } from "../modules/points/getPublicPoint.js";
import { FirestorePointsReader } from "../modules/points/infra/firestorePointsReader.js";
import { RestPointsReader } from "../modules/points/infra/restPointsReader.js";
import { ListPublicPoints } from "../modules/points/listPublicPoints.js";
import { CachedRouteProvider } from "../modules/route/infra/cachedRouteProvider.js";
import { OsrmRouteProvider } from "../modules/route/infra/osrmRouteProvider.js";
import { PlanWalkingRoute } from "../modules/route/planWalkingRoute.js";
import { ApplyRetention } from "../modules/retention/applyRetention.js";
import { FirestoreRetentionStore } from "../modules/retention/infra/firestoreRetentionStore.js";
import { GetSafetyCode } from "../modules/safetyCode/getSafetyCode.js";
import { FirestorePointSecrets } from "../modules/safetyCode/infra/firestorePointSecrets.js";
import { FirestoreSafetyCodeAccess } from "../modules/safetyCode/infra/firestoreSafetyCodeAccess.js";
import { GetTrainingProtocol } from "../modules/training/getTrainingProtocol.js";
import { CheckAnswer } from "../modules/training/checkAnswer.js";
import { FirestorePartnerTrainingRepository } from "../modules/training/infra/firestorePartnerTrainingRepository.js";
import { FirestoreProtocolRepository } from "../modules/training/infra/firestoreProtocolRepository.js";
import { FirestoreTrainingEventLog } from "../modules/training/infra/firestoreTrainingEventLog.js";
import { PublishProtocolVersion } from "../modules/training/publishProtocolVersion.js";
import { RetireProtocol } from "../modules/training/retireProtocol.js";
import { TrainingSeal } from "../modules/training/trainingSeal.js";
import { RecordModuleProgress } from "../modules/training/recordModuleProgress.js";
import { SubmitTraining } from "../modules/training/submitTraining.js";
import { FirestoreFieldworkStore, FirestoreResearcherCodeStore } from "../modules/fieldwork/infra/firestoreFieldworkStore.js";
import { GetProtocolForStaff } from "../modules/training/getProtocolForStaff.js";
import { ManageProtocolLibrary } from "../modules/training/library.js";
import { FirestoreProtocolLibrary } from "../modules/training/infra/firestoreProtocolLibrary.js";
import { RedeemInvite } from "../modules/invites/redeemInvite.js";
import { FirestoreInviteRepository } from "../modules/invites/infra/firestoreInviteRepository.js";
import { ListPreparingShops, ListShopStages } from "../modules/fieldwork/listShopStages.js";
import { ManagePointAccess } from "../modules/pointAccess/pointAccess.js";
import { FirestorePointAccessStore } from "../modules/pointAccess/infra/firestorePointAccessStore.js";
import { ManageDrafts } from "../modules/pointRegistry/drafts.js";
import { FirestoreDraftStore } from "../modules/pointRegistry/infra/firestoreDraftStore.js";
import { ConfirmVerificationCode } from "../modules/emailVerification/confirmVerificationCode.js";
import { GetVerificationStatus } from "../modules/emailVerification/getVerificationStatus.js";
import { FirestoreEmailVerificationStore } from "../modules/emailVerification/infra/firestoreEmailVerificationStore.js";
import { SendVerificationCode } from "../modules/emailVerification/sendVerificationCode.js";
import { ConfirmPasswordReset } from "../modules/passwordReset/confirmPasswordReset.js";
import { FirebaseLoginAccounts } from "../modules/passwordReset/infra/firebaseLoginAccounts.js";
import { FirestoreRecoveryStore } from "../modules/passwordReset/infra/firestoreRecoveryStore.js";
import { emailSenderFromEnv } from "../modules/passwordReset/infra/smtpEmailSender.js";
import { ManageRecoveryEmail } from "../modules/passwordReset/manageRecoveryEmail.js";
import type { EmailSender } from "../modules/passwordReset/ports.js";
import { RequestPasswordReset } from "../modules/passwordReset/requestPasswordReset.js";
import { passwordResetPageUrl, serviceAccount } from "../shared/config.js";
import { FirestoreUserAdminStore } from "../modules/userAdmin/infra/firestoreUserAdminStore.js";
import { ManageUsers } from "../modules/userAdmin/userAdmin.js";
import { systemClock, type Clock } from "../shared/clock.js";
import { adminApp } from "../shared/firebase/adminApp.js";
import { RestAdminAuth, type AdminAuth } from "../shared/firebase/restAdminAuth.js";
import { HttpError } from "../shared/http/httpError.js";
import { territories } from "../shared/territory/config.js";
import { PrefixInviteRoleResolver } from "../modules/invites/inviteRoleResolver.js";
import { HmacIdentityFingerprint } from "../modules/authentication/identityFingerprint.js";
import { FirestoreCompanyRepository } from "../modules/companyAdmin/infra/firestoreCompanyRepository.js";
import { ListCompanies, ResolveLocation } from "../modules/companyAdmin/companyUseCases.js";
import { CoordinateInputStrategy, ManualAddressGeocodingStrategy } from "../modules/companyAdmin/locationStrategies.js";

/** Fora da função: o cache vale entre pedidos da mesma instância. */
const walkingRoutes = new CachedRouteProvider(new OsrmRouteProvider(), systemClock);

/** Rotas sem login: leem só dados públicos e não precisam da conta de serviço. */
export function publicServices() {
  const points = new RestPointsReader();
  return {
    listPoints: new ListPublicPoints(points, systemClock),
    getPoint: new GetPublicPoint(points, systemClock),
    planRoute: new PlanWalkingRoute(walkingRoutes),
  };
}

export type { AdminAuth };

const authMissing = async (): Promise<never> => {
  throw new Error("Firebase Auth não configurado");
};
/** Sem o Auth do Admin (testes de composição), excluir conta falha antes de apagar o login. */
const noAuth: AdminAuth = { createUser: authMissing, deleteUser: authMissing, getUserByEmail: authMissing, updateUser: authMissing, revokeRefreshTokens: authMissing, setDisabled: authMissing, lookupMany: authMissing };

export function createServerServices(
  db: Firestore,
  messaging: Pick<Messaging, "sendEachForMulticast">,
  clock: Clock = systemClock,
  auth: AdminAuth = noAuth,
  mailer: EmailSender = emailSenderFromEnv(),
) {
  const profiles = new FirestoreProfileRepository(db);
  const alerts = new FirestoreAlertRepository(db);
  const cancellations = new FirestoreCancellationStore(db);
  const locations = new FirestoreLastLocationRepository(db);
  const devices = new FirestoreDeviceRepository(db);
  const notifier = new NotifyUser(devices, new FcmPushSender(messaging));
  const protocols = new FirestoreProtocolRepository(db);
  const partners = new FirestorePartnerTrainingRepository(db);
  const trainingEvents = new FirestoreTrainingEventLog(db);
  // Equipe (admins e pesquisadoras) consulta e cuida dos protocolos; decidir pontos é só da administração.
  const admins = new FirestoreStaffDirectory(db);
  const accountAdmins = new FirestoreAdminDirectory(db);
  const trainingSeal = new TrainingSeal(protocols, partners);
  const publishProtocol = new PublishProtocolVersion(admins, protocols, partners, trainingEvents, notifier, clock);
  const personalData = new FirestorePersonalDataStore(db);
  const clearHistory = new ClearHistory(personalData);
  const recovery = new FirestoreRecoveryStore(db);
  const logins = new FirebaseLoginAccounts(auth);
  const insights = new FirestoreInsightsSource(db);
  const emailVerification = new FirestoreEmailVerificationStore(db);
  const fieldwork = new FirestoreFieldworkStore(db);
  const identityFingerprint = new HmacIdentityFingerprint(serviceAccount()?.private_key ?? process.env.FIREBASE_SERVICE_ACCOUNT ?? "local-development-only");
  const companies = new FirestoreCompanyRepository(db);
  const locationResolvers = [new CoordinateInputStrategy(), new ManualAddressGeocodingStrategy()] as const;
  const registryStore = new FirestoreRegistryStore(db);
  const registryAccess = { isStaff: (uid: string) => admins.isAdmin(uid), isAdmin: (uid: string) => accountAdmins.isAdmin(uid) };
  const resolveLocation = new ResolveLocation(locationResolvers);
  const territory = territories.default.id;
  const loginDocuments = new FirestoreLoginDocumentStore(db);
  const pointAccess = new ManagePointAccess(registryAccess, new FirestorePointAccessStore(db), auth, identityFingerprint, clock, territory, loginDocuments);
  const draftStore = new FirestoreDraftStore(db);
  return {
    sessions: new ManageSessions(new FirestoreSessionStore(db), auth, clock),
    registerPoint: new RegisterPoint(registryAccess, registryStore, resolveLocation, clock, territory, pointAccess, draftStore),
    pointAccess,
    pointDrafts: new ManageDrafts(registryAccess, draftStore, clock),
    decideVisit: new DecideVisit(registryAccess, registryStore, clock),
    listRegistry: new ListRegistry(registryAccess, registryStore),
    pointAdmin: new PointAdminService(registryAccess, new FirestoreInternalPointRepository(db), new MappedPlacesProvider(db), clock),
    reportRegistry: new ReportRegistry(registryAccess, registryStore, clock, territories.default.timeZone),
    getProfile: new GetProfile(profiles),
    registerAccount: new RegisterAccount(new FirestoreAccountRegistrationStore(db), clock, new PrefixInviteRoleResolver(), identityFingerprint, { territory, locator: resolveLocation }),
    loginDocument: new ManageLoginDocument(loginDocuments, profiles, new FirestoreCompanyDocumentStore(db), accountAdmins),
    updateCompanyDocument: new UpdateCompanyDocument(profiles, new FirestoreCompanyDocumentStore(db)),
    createAlerts: new CreateAlerts(profiles, new FirestorePointsReader(db), alerts, locations, clock),
    cancelAlerts: new CancelAlerts(alerts, cancellations, clock),
    justifyCancellation: new JustifyCancellation(cancellations),
    suspiciousCancellations: new SuspiciousCancellations(accountAdmins, cancellations, new NominatimAddress(), clock),
    listSentAlerts: new ListSentAlerts(alerts, clock),
    clearHistory,
    deleteAccount: new DeleteAccount(personalData, clearHistory, auth),
    dispatchNotifications: new DispatchNotifications(notifier, new FirestoreNotificationLog(db)),
    ingestLocations: new IngestLocations(locations, alerts, clock),
    getSafetyCode: new GetSafetyCode(new FirestorePointSecrets(db), new FirestoreSafetyCodeAccess(db), clock),
    registerDevice: new RegisterDevice(devices),
    removeDevice: new RemoveDevice(devices),
    getTraining: new GetTrainingProtocol(trainingSeal, trainingEvents, clock),
    submitTraining: new SubmitTraining(protocols, partners, trainingEvents, clock),
    recordTrainingProgress: new RecordModuleProgress(protocols, partners, trainingEvents, clock),
    checkTrainingAnswer: new CheckAnswer(protocols, partners),
    getProtocolForStaff: new GetProtocolForStaff(admins, protocols),
    publishProtocol,
    protocolLibrary: new ManageProtocolLibrary(admins, new FirestoreProtocolLibrary(db), protocols, publishProtocol, new RetireProtocol(admins, protocols, partners, trainingSeal), clock),
    savePoint: new SavePoint(new FirestoreAccreditationRepository(db), clock, territory, resolveLocation),
    decideEdit: new DecideEdit(accountAdmins, profiles, new FirestoreAccreditationRepository(db), notifier, clock),
    resubmitPoint: new ResubmitPoint(new FirestoreAccreditationRepository(db), clock),
    decidePoint: new DecidePoint(accountAdmins, profiles, new FirestoreAccreditationRepository(db), trainingSeal, notifier, clock),
    applyRetention: new ApplyRetention(new FirestoreRetentionStore(db), clock),
    exportBase: new ExportTerritorialBase(admins, insights, territories, clock),
    getMetrics: new GetMetrics(admins, insights, territories, clock),
    recordUsage: new RecordUsage(new FirestoreUsageCounter(db), territories, clock),
    recoveryEmail: new ManageRecoveryEmail(recovery, profiles, clock),
    requestPasswordReset: new RequestPasswordReset(logins, recovery, mailer, clock, passwordResetPageUrl()),
    confirmPasswordReset: new ConfirmPasswordReset(logins, recovery, clock),
    sendVerificationCode: new SendVerificationCode(profiles, emailVerification, mailer, clock),
    confirmVerificationCode: new ConfirmVerificationCode(emailVerification, clock),
    verificationStatus: new GetVerificationStatus(emailVerification, clock),
    listShopStages: new ListShopStages(fieldwork, clock),
    listPreparingShops: new ListPreparingShops(fieldwork, clock),
    /** Admin ou pesquisadora (registro de operações do painel). */
    isStaff: (uid: string) => admins.isAdmin(uid),
    isAdmin: (uid: string) => accountAdmins.isAdmin(uid),
    // Administração (só admins/): contas, níveis de acesso e códigos de pesquisadora.
    manageUsers: new ManageUsers(new FirestoreAdminDirectory(db), new FirestoreUserAdminStore(db), auth, recovery, clock, identityFingerprint),
    listCompanies: new ListCompanies(companies),
    resolveLocation,
    redeemInvite: new RedeemInvite(new PrefixInviteRoleResolver(), new FirestoreInviteRepository(db), clock),
  };
}

export type ServerServices = ReturnType<typeof createServerServices>;

/** null quando a conta de serviço não está configurada na Vercel. */
export function serverServices(): ServerServices | null {
  const app = adminApp();
  return app ? createServerServices(getFirestore(app), getMessaging(app), systemClock, adminAuth(app)) : null;
}

/** Firebase Auth pela API REST, com o token da conta de serviço do app Admin. */
function adminAuth(app: App): AdminAuth {
  const credential = app.options.credential;
  const projectId = app.options.projectId ?? serviceAccount()?.project_id;
  if (!credential || !projectId) return noAuth;
  return new RestAdminAuth(projectId, credential);
}

export function requireServerServices(): ServerServices {
  const services = serverServices();
  if (!services) throw new HttpError(503, "Serviço não configurado", { configured: false });
  return services;
}
