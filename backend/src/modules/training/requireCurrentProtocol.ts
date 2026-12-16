import { MAIN_PROTOCOL_ID } from "./completions.js";
import type { PartnerTrainingRepository, ProtocolRepository, Trainee } from "./ports.js";
import type { Protocol } from "./protocol.js";
import { TrainingRejectedError } from "./trainingError.js";

/** protocolId ausente: o principal (apps antigos não mandam). */
export type ProtocolRef = { uid: string; version: unknown; protocolId?: unknown };

/** Pré-condições comuns a quem envia algo da formação: protocolo publicado, mesma versão e ponto (a conta dona dele). */
export async function requireCurrentProtocol(
  protocols: Pick<ProtocolRepository, "current">,
  partners: Pick<PartnerTrainingRepository, "findTrainee">,
  { uid, version, protocolId = MAIN_PROTOCOL_ID }: ProtocolRef,
): Promise<{ protocol: Protocol; trainee: Trainee }> {
  if (typeof protocolId !== "string" || !/^[a-z0-9-]{1,40}$/.test(protocolId)) throw new TrainingRejectedError("protocol_not_found");
  const [protocol, trainee] = await Promise.all([protocols.current(protocolId), partners.findTrainee(uid)]);
  if (!protocol) throw new TrainingRejectedError("no_protocol");
  if (version !== protocol.version) throw new TrainingRejectedError("version_mismatch");
  if (!trainee) throw new TrainingRejectedError("not_a_partner");
  return { protocol, trainee };
}
