import type { Clock } from "../../shared/clock.js";
import type { ProfileRepository } from "../account/ports.js";
import { checkFix, type Fix } from "../locations/fix.js";
import type { LastLocationRepository } from "../locations/ports.js";
import { nearest, visibleOnMap } from "../points/point.js";
import type { PointsReader } from "../points/ports.js";
import { alertId, type NewAlert, type Recipient } from "./alert.js";
import type { AlertRepository } from "./ports.js";

export type AlertRejection = "profile_not_found" | "invalid_location" | "no_recipients";

export class AlertRejectedError extends Error {
  constructor(readonly reason: AlertRejection) {
    super(reason);
  }
}

export type CreateAlertsInput = {
  uid: string;
  key: string;
  fix: Fix;
  includeContacts: boolean;
  includeNearestPoint: boolean;
  /** Ponto escolhido no modo GPS (issue #107); vale se estiver no mapa. */
  destinationPointId?: string | null;
};
/** pointId: o ponto avisado (o destino do modo GPS ou o mais próximo). */
export type CreateAlertsResult = { created: NewAlert[]; repeated: number; pointId: string | null };

/**
 * Cria o pedido de ajuda no servidor: valida a localização, escolhe o ponto
 * (o que o app mostrou a ela ou o visível no mapa mais próximo) e os contatos que
 * aceitaram convite. Sem limite de distância: longe é melhor do que ninguém saber.
 */
export class CreateAlerts {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly points: PointsReader,
    private readonly alerts: AlertRepository,
    private readonly locations: LastLocationRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: CreateAlertsInput): Promise<CreateAlertsResult> {
    const profile = await this.profiles.get(input.uid);
    if (!profile) throw new AlertRejectedError("profile_not_found");
    await this.acceptLocation(input.uid, input.fix);

    const pointId = input.includeNearestPoint ? await this.pointId(input) : null;
    const recipients: Recipient[] = [
      ...(pointId ? [{ toType: "company" as const, toUid: pointId }] : []),
      ...(input.includeContacts ? await this.contacts(input.uid) : []),
    ];
    if (recipients.length === 0) throw new AlertRejectedError("no_recipients");

    const alerts = recipients.map((r): NewAlert => ({ ...r, id: alertId(input.key, r.toUid), fromUid: input.uid, fromName: profile.name, lat: input.fix.lat, lng: input.fix.lng }));
    const created: NewAlert[] = [];
    for (const alert of alerts) if (await this.alerts.createIfAbsent(alert)) created.push(alert);
    return { created, repeated: alerts.length - created.length, pointId };
  }

  /** Leitura fora de ordem é aceita: o pedido repetido pode trazer a mesma leitura. */
  private async acceptLocation(uid: string, fix: Fix): Promise<void> {
    const rejection = checkFix(fix, this.clock.now(), await this.locations.last(uid));
    if (rejection && rejection !== "fora_de_ordem") throw new AlertRejectedError("invalid_location");
    await this.locations.save(uid, fix);
  }

  /** O ponto que o app mostrou, se estiver no mapa; senão o ponto mais próximo. Nunca a própria conta. */
  private async pointId({ uid, fix, destinationPointId }: CreateAlertsInput): Promise<string | null> {
    const onMap = nearest(visibleOnMap(await this.points.listApproved(), this.clock.now()), fix, null, Infinity).filter((p) => p.id !== uid);
    const destination = destinationPointId ? onMap.find((p) => p.id === destinationPointId) : undefined;
    return (destination ?? onMap[0])?.id ?? null;
  }

  private async contacts(uid: string): Promise<Recipient[]> {
    return (await this.profiles.contactsOf(uid)).filter((c) => c !== uid).map((toUid) => ({ toType: "contact", toUid }));
  }
}
