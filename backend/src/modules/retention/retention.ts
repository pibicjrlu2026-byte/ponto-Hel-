/**
 * Prazos de retenção (LGPD, issue #77; inventário em docs/lgpd.md).
 * Alertas e registros de envio guardam dados pessoais por 12 meses; depois
 * só sobram números agregados. A última localização serve apenas para
 * conferir a próxima leitura de GPS, então some depois de 24 h sem uso.
 */
export const ALERT_RETENTION_MONTHS = 12;
export const LAST_LOCATION_TTL_MS = 24 * 60 * 60_000;

/** Alerta como está no banco, só com os campos que a anonimização precisa. */
export type AlertRecord = {
  id: string;
  createdAt: number;
  toType: string | null;
  toUid: string | null;
  status: string | null;
  outcomeType: string | null;
  closedAt: number | null;
};

/**
 * O que fica do alerta depois de 12 meses: mês, tipo de destino, ponto
 * (estabelecimento, não pessoa), situação, desfecho e tempo até encerrar.
 * Sem nomes, uids, coordenadas, trajeto nem o relato livre (`outcome`).
 */
export type AnonymizedAlert = {
  anonymized: true;
  createdMonth: string;
  toType: string | null;
  pointId: string | null;
  status: string | null;
  outcomeType: string | null;
  minutesToClose: number | null;
};

/** Mesmo dia e hora, 12 meses antes (UTC). */
export function alertCutoff(nowMs: number): number {
  const d = new Date(nowMs);
  d.setUTCMonth(d.getUTCMonth() - ALERT_RETENTION_MONTHS);
  return d.getTime();
}

export function anonymizeAlert(alert: AlertRecord): AnonymizedAlert {
  const created = new Date(alert.createdAt);
  const month = `${created.getUTCFullYear()}-${String(created.getUTCMonth() + 1).padStart(2, "0")}`;
  const minutes = alert.closedAt !== null && alert.closedAt >= alert.createdAt ? Math.round((alert.closedAt - alert.createdAt) / 60_000) : null;
  return {
    anonymized: true,
    createdMonth: month,
    toType: alert.toType,
    pointId: alert.toType === "company" ? alert.toUid : null,
    status: alert.status,
    outcomeType: alert.outcomeType,
    minutesToClose: minutes,
  };
}
