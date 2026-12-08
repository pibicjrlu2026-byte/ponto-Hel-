import { ALERT_RADIUS_KM, alertId, notificationFor } from "../domain/alerts.js";
import { checkFix, type Fix } from "../domain/location.js";
import { nearest } from "../domain/points.js";
import type { AlertsStore, Clock, DevicesStore, LocationStore, NewAlert, NotificationLog, PointsReader, ProfilesReader, PushSender } from "../domain/ports.js";

export class AlertError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export type CreateAlertsInput = { uid: string; key: string; fix: Fix; includeContacts: boolean; includeNearestPoint: boolean };
export type CreateAlertsResult = { created: NewAlert[]; repeated: number; nearestPointId: string | null };

/**
 * Cria o pedido de ajuda no servidor: valida a localização, escolhe o ponto
 * aprovado mais próximo (até 5 km) e os contatos que aceitaram convite.
 */
export class CreateAlerts {
  constructor(
    private readonly profiles: ProfilesReader,
    private readonly points: PointsReader,
    private readonly alerts: AlertsStore,
    private readonly locations: LocationStore,
    private readonly clock: Clock,
  ) {}

  async execute(input: CreateAlertsInput): Promise<CreateAlertsResult> {
    const profile = await this.profiles.get(input.uid);
    if (!profile) throw new AlertError(403, "Perfil não encontrado");
    const problem = checkFix(input.fix, this.clock.now(), await this.locations.last(input.uid));
    if (problem && problem !== "fora_de_ordem") throw new AlertError(422, `Localização recusada (${problem})`);
    await this.locations.save(input.uid, input.fix);

    const targets: { toType: "company" | "contact"; toUid: string }[] = [];
    let nearestPointId: string | null = null;
    if (input.includeNearestPoint) {
      const [closest] = nearest(await this.points.listApproved(), input.fix, ALERT_RADIUS_KM, 1);
      if (closest && closest.id !== input.uid) {
        nearestPointId = closest.id;
        targets.push({ toType: "company", toUid: closest.id });
      }
    }
    if (input.includeContacts) {
      for (const c of await this.profiles.contactsOf(input.uid)) if (c !== input.uid) targets.push({ toType: "contact", toUid: c });
    }
    if (targets.length === 0) throw new AlertError(404, "Nenhum ponto aprovado por perto nem contato de confiança");

    const created: NewAlert[] = [];
    let repeated = 0;
    for (const t of targets) {
      const alert: NewAlert = { id: alertId(input.key, t.toUid), fromUid: input.uid, fromName: profile.name, ...t, lat: input.fix.lat, lng: input.fix.lng };
      if (await this.alerts.createIfAbsent(alert)) created.push(alert);
      else repeated++;
    }
    return { created, repeated, nearestPointId };
  }
}

/**
 * Envia as notificações dos alertas criados. Roda depois da resposta HTTP
 * (waitUntil), então o pedido de ajuda não espera o FCM. Tokens que o FCM
 * diz não existirem mais (app desinstalado) são apagados.
 */
export class DispatchNotifications {
  constructor(
    private readonly devices: DevicesStore,
    private readonly push: PushSender,
    private readonly log: NotificationLog,
  ) {}

  async execute(alerts: NewAlert[]): Promise<void> {
    for (const a of alerts) {
      const devices = await this.devices.list(a.toUid);
      if (devices.length === 0) {
        await this.log.record({ alertId: a.id, toUid: a.toUid, sent: 0, failed: 0, invalidated: 0 });
        continue;
      }
      const results = await this.push.send(
        devices.map((d) => d.token),
        { ...notificationFor(a.fromName, a.toType), data: { alertId: a.id, type: "alert" } },
      );
      const invalid = results.filter((r) => r.invalidToken);
      await Promise.all(invalid.map((r) => this.devices.removeToken(a.toUid, r.token)));
      await this.log.record({
        alertId: a.id,
        toUid: a.toUid,
        sent: results.filter((r) => r.ok).length,
        failed: results.filter((r) => !r.ok).length,
        invalidated: invalid.length,
      });
    }
  }
}
