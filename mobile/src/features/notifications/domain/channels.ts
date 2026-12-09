/**
 * Canais de notificação do Android (issue #142). IDs iguais aos do servidor
 * (backend/src/modules/devices/infra/fcmPushSender.ts). Nomes neutros, porque
 * aparecem em Configurações, e conteúdo escondido na tela bloqueada. O Android
 * não deixa mudar som nem visibilidade de um canal já criado, por isso os IDs
 * novos no lugar dos antigos.
 */
export const ALERT_CHANNEL = "avisos";
/** Só vibração, para o estabelecimento (issue #108). */
export const POINT_ALERT_CHANNEL = "avisos-discretos";
/** Canais antigos ("Pedidos de ajuda"), apagados de todos os aparelhos. */
export const LEGACY_CHANNELS = ["alertas", "alertas-ponto"] as const;

export type ChannelSpec = { id: string; name: string; sound: "default" | null };

const CHANNELS: ChannelSpec[] = [
  { id: ALERT_CHANNEL, name: "Avisos", sound: "default" },
  { id: POINT_ALERT_CHANNEL, name: "Avisos que só vibram", sound: null },
];

/**
 * Quem recebe alertas: estabelecimento, equipe de um ponto ou contato de
 * confiança (marcado no aparelho ao aceitar convite ou ao receber um alerta).
 * No celular de quem só pede ajuda nenhum canal de aviso é criado.
 */
export function channelPlan(role: string | null | undefined, receivesAlerts: boolean): { create: ChannelSpec[]; remove: string[] } {
  const create = role === "company" || receivesAlerts ? CHANNELS : [];
  return { create, remove: [...LEGACY_CHANNELS] };
}
