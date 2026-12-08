import type { PartnerTrainingRepository, ProtocolRepository } from "./ports.js";
import { requireCurrentProtocol } from "./requireCurrentProtocol.js";
import { TrainingRejectedError } from "./trainingError.js";

export type CheckAnswerInput = { uid: string; version: unknown; moduleId: unknown; questionId: unknown; option: unknown };
export type CheckAnswerResult = { correct: boolean; answer: number };

/**
 * Corrige uma pergunta na hora, para a formação funcionar como um jogo
 * (acertou/errou e qual era a certa). O gabarito continua só no servidor;
 * a nota que vale é a do envio final.
 */
export class CheckAnswer {
  constructor(
    private readonly protocols: ProtocolRepository,
    private readonly partners: PartnerTrainingRepository,
  ) {}

  async execute(input: CheckAnswerInput): Promise<CheckAnswerResult> {
    const { protocol } = await requireCurrentProtocol(this.protocols, this.partners, input.uid, input.version);
    const module = protocol.modules.find((m) => m.id === input.moduleId);
    if (!module) throw new TrainingRejectedError("unknown_module");
    const question = module.questions.find((q) => q.id === input.questionId);
    if (!question) throw new TrainingRejectedError("unknown_question");
    const option = input.option;
    if (!Number.isInteger(option) || (option as number) < 0 || (option as number) >= question.options.length) {
      throw new TrainingRejectedError("unknown_question");
    }
    return { correct: option === question.answer, answer: question.answer };
  }
}
