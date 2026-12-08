import type { PartnerPoint, PartnerTrainingRepository, ProtocolRepository } from "./ports.js";
import type { Protocol } from "./protocol.js";
import { TrainingRejectedError } from "./trainingError.js";

/** Pré-condições comuns a quem envia algo da formação: protocolo publicado, mesma versão e ponto cadastrado. */
export async function requireCurrentProtocol(
  protocols: ProtocolRepository,
  partners: PartnerTrainingRepository,
  uid: string,
  version: unknown,
): Promise<{ protocol: Protocol; partner: PartnerPoint }> {
  const [protocol, partner] = await Promise.all([protocols.current(), partners.find(uid)]);
  if (!protocol) throw new TrainingRejectedError("no_protocol");
  if (version !== protocol.version) throw new TrainingRejectedError("version_mismatch");
  if (!partner) throw new TrainingRejectedError("not_a_partner");
  return { protocol, partner };
}
