import { AccreditationRejectedError, type AccreditationRejection } from "../modules/accreditation/accreditationError.js";
import { AlertRejectedError, type AlertRejection } from "../modules/alerts/createAlerts.js";
import { InsightsRejectedError, type InsightsRejection } from "../modules/insights/insightsError.js";
import { PasswordResetRejectedError, type PasswordResetRejection } from "../modules/passwordReset/passwordResetError.js";
import { RouteTooFarError } from "../modules/route/planWalkingRoute.js";
import { SafetyCodeRejectedError, type SafetyCodeRejection } from "../modules/safetyCode/getSafetyCode.js";
import { TeamRejectedError, type TeamRejection } from "../modules/team/teamError.js";
import { TrainingRejectedError, type TrainingRejection } from "../modules/training/trainingError.js";
import { HttpError } from "../shared/http/httpError.js";
import { problem } from "../shared/http/response.js";

export type ErrorLogger = (message: string, error: unknown) => void;

type ProblemSpec = { status: number; title: string };

export const UNAVAILABLE_TITLE = "Não foi possível concluir o pedido agora";

const ALERT_PROBLEMS: Record<AlertRejection, ProblemSpec> = {
  profile_not_found: { status: 403, title: "Não foi possível enviar o alerta com esta conta" },
  invalid_location: { status: 422, title: "Localização recusada" },
  no_recipients: { status: 404, title: "Nenhum ponto aprovado por perto nem contato de confiança" },
};

const TRAINING_PROBLEMS: Record<TrainingRejection, ProblemSpec> = {
  no_protocol: { status: 404, title: "Nenhum protocolo de formação publicado" },
  version_mismatch: { status: 409, title: "O protocolo de formação mudou. Atualize e tente de novo" },
  not_a_partner: { status: 403, title: "A formação é só para pontos de apoio cadastrados" },
  not_admin: { status: 403, title: "Acesso restrito à equipe do projeto" },
  unknown_module: { status: 422, title: "Módulo inválido" },
  unknown_question: { status: 422, title: "Pergunta inválida" },
};

const SAFETY_CODE_PROBLEMS: Record<SafetyCodeRejection, ProblemSpec> = {
  forbidden: { status: 403, title: "O código é só para o ponto e para quem pediu ajuda a ele" },
  not_approved: { status: 404, title: "O ponto ainda não está liberado no mapa" },
};

const TEAM_PROBLEMS: Record<TeamRejection, ProblemSpec> = {
  not_found: { status: 404, title: "Essa pessoa não está na equipe" },
  forbidden: { status: 403, title: "Só a dona do ponto remove alguém da equipe" },
};

const ACCREDITATION_PROBLEMS: Record<AccreditationRejection, ProblemSpec> = {
  not_admin: { status: 403, title: "Acesso restrito à equipe do projeto" },
  point_not_found: { status: 404, title: "Ponto não encontrado" },
  missing_criteria: { status: 422, title: "Para aprovar, marque todos os critérios" },
  missing_reason: { status: 422, title: "Para bloquear, escreva o motivo" },
};

const INSIGHTS_PROBLEMS: Record<InsightsRejection, ProblemSpec> = {
  not_admin: { status: 403, title: "Acesso restrito à equipe do projeto" },
  invalid_filter: { status: 422, title: "Período ou território inválido" },
  invalid_link: { status: 403, title: "Link de download inválido ou vencido. Gere outro no app" },
};

const PASSWORD_RESET_PROBLEMS: Record<PasswordResetRejection, ProblemSpec> = {
  invalid_link: { status: 410, title: "Este link não vale mais. Peça um novo" },
  weak_password: { status: 422, title: "A senha precisa ter pelo menos 8 caracteres, com letras e números" },
  invalid_email: { status: 422, title: "E-mail inválido" },
  stale_login: { status: 401, title: "Digite sua senha de novo para continuar" },
};

const ROUTE_TOO_FAR: ProblemSpec = { status: 422, title: "O ponto está longe demais para uma rota a pé" };

function knownProblem(error: unknown): ProblemSpec | null {
  if (error instanceof AlertRejectedError) return ALERT_PROBLEMS[error.reason];
  if (error instanceof TrainingRejectedError) return TRAINING_PROBLEMS[error.reason];
  if (error instanceof TeamRejectedError) return TEAM_PROBLEMS[error.reason];
  if (error instanceof AccreditationRejectedError) return ACCREDITATION_PROBLEMS[error.reason];
  if (error instanceof InsightsRejectedError) return INSIGHTS_PROBLEMS[error.reason];
  if (error instanceof RouteTooFarError) return ROUTE_TOO_FAR;
  if (error instanceof PasswordResetRejectedError) return PASSWORD_RESET_PROBLEMS[error.reason];
  if (error instanceof SafetyCodeRejectedError) return SAFETY_CODE_PROBLEMS[error.reason];
  return null;
}

const logToConsole: ErrorLogger = (message, error) => console.error(message, error);

/** Para falhas fora do ciclo da requisição (ex.: envio de push no waitUntil). */
export const logUnexpectedError = (error: unknown, log: ErrorLogger = logToConsole) => log("[api] erro inesperado", error);

/**
 * Único lugar que traduz erros em respostas. Erros desconhecidos (Firebase,
 * OSRM, bugs) viram 503 com título genérico; o detalhe só vai para o log.
 */
export function toProblemResponse(error: unknown, unavailableTitle = UNAVAILABLE_TITLE, log: ErrorLogger = logToConsole): Response {
  if (error instanceof HttpError) return problem(error.status, error.title, error.extra, error.headers);
  const known = knownProblem(error);
  if (known) return problem(known.status, known.title);
  logUnexpectedError(error, log);
  return problem(503, unavailableTitle);
}
