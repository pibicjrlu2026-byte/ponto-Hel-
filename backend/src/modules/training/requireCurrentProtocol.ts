import type { PartnerTrainingRepository, ProtocolRepository, Trainee } from "./ports.js";
import type { Protocol } from "./protocol.js";
import { TrainingRejectedError } from "./trainingError.js";

/** Pré-condições comuns a quem envia algo da formação: protocolo publicado, mesma versão e ponto (como dona ou equipe). */
export async function requireCurrentProtocol(
  protocols: ProtocolRepository,
  partners: PartnerTrainingRepository,
  uid: string,
  version: unknown,
): Promise<{ protocol: Protocol; trainee: Trainee }> {
  const [protocol, trainee] = await Promise.all([protocols.current(), partners.findTrainee(uid)]);
  if (!protocol) throw new TrainingRejectedError("no_protocol");
  if (version !== protocol.version) throw new TrainingRejectedError("version_mismatch");
  if (!trainee) throw new TrainingRejectedError("not_a_partner");
  return { protocol, trainee };
}
