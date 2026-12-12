import type { AdminDirectory } from "../account/ports.js";
import type { ProtocolRepository } from "./ports.js";
import type { Protocol } from "./protocol.js";
import { TrainingRejectedError } from "./trainingError.js";

/** Protocolo atual com o gabarito, para a equipe revisar e editar no painel de auditoria. */
export class GetProtocolForStaff {
  constructor(
    private readonly admins: AdminDirectory,
    private readonly protocols: ProtocolRepository,
  ) {}

  async execute(uid: string): Promise<Protocol | null> {
    if (!(await this.admins.isAdmin(uid))) throw new TrainingRejectedError("not_admin");
    return this.protocols.current();
  }
}
