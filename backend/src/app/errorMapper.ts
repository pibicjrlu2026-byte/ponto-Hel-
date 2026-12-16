import { AccreditationRejectedError, type AccreditationRejection } from "../modules/accreditation/accreditationError.js";
import { AlertRejectedError, type AlertRejection } from "../modules/alerts/createAlerts.js";
import { EmailVerificationRejectedError, type EmailVerificationRejection } from "../modules/emailVerification/emailVerificationError.js";
import { FieldworkRejectedError, type FieldworkRejection } from "../modules/fieldwork/fieldworkError.js";
import { InsightsRejectedError, type InsightsRejection } from "../modules/insights/insightsError.js";
import { UserAdminRejectedError, type UserAdminRejection } from "../modules/userAdmin/userAdmin.js";
import { PasswordResetRejectedError, type PasswordResetRejection } from "../modules/passwordReset/passwordResetError.js";
import { POINT_NOT_FOUND } from "../modules/pointRegistry/pointErrors.js";
import { RouteTooFarError } from "../modules/route/planWalkingRoute.js";
import { SafetyCodeRejectedError, type SafetyCodeRejection } from "../modules/safetyCode/getSafetyCode.js";
import { TrainingRejectedError, type TrainingRejection } from "../modules/training/trainingError.js";
import { HttpError } from "../shared/http/httpError.js";
import { OpsReviewRejectedError } from "../shared/observability/reviewOpsEvent.js";
import { RegistrationRejectedError, type RegistrationError } from "../modules/accountRegistration/registrationError.js";
import { CompanyDocumentRejectedError } from "../modules/accountRegistration/updateCompanyDocument.js";
import { InviteRedemptionError } from "../modules/invites/redeemInvite.js";
import { problem } from "../shared/http/response.js";

export type ErrorLogger = (message: string, error: unknown) => void;

type ProblemSpec = { status: number; title: string; /** Para o app decidir o que fazer sem ler o texto. */ code?: string };

export const UNAVAILABLE_TITLE = "Não foi possível concluir o pedido agora";

const ALERT_PROBLEMS: Record<AlertRejection, ProblemSpec> = {
  profile_not_found: { status: 403, title: "Não foi possível enviar o alerta com esta conta" },
  invalid_location: { status: 422, title: "Localização recusada" },
  no_recipients: { status: 404, title: "Nenhum ponto aprovado por perto nem contato de confiança" },
};

const TRAINING_PROBLEMS: Record<TrainingRejection, ProblemSpec> = {
  no_protocol: { status: 404, title: "Nenhum protocolo de formação publicado" },
  version_mismatch: { status: 409, title: "O protocolo de formação mudou. Atualize e tente de novo" },
  not_a_partner: { status: 403, title: "A formação é só para pontos de acolhimento cadastrados" },
  not_admin: { status: 403, title: "Acesso restrito à equipe do projeto" },
  unknown_module: { status: 422, title: "Módulo inválido" },
  unknown_question: { status: 422, title: "Pergunta inválida" },
  protocol_not_found: { status: 404, title: "Protocolo não encontrado" },
  default_protocol: { status: 409, title: "Este protocolo está no ar e não pode ser apagado" },
  version_conflict: { status: 409, title: "Outra pessoa já publicou uma versão deste protocolo. Abra de novo para ver como está" },
  incomplete_protocol: { status: 422, title: "Protocolo incompleto: todo módulo precisa de título, resumo, conteúdo e ao menos uma pergunta" },
};

const SAFETY_CODE_PROBLEMS: Record<SafetyCodeRejection, ProblemSpec> = {
  forbidden: { status: 403, title: "O código é só para o ponto e para quem pediu ajuda a ele" },
  not_approved: { status: 404, title: "O ponto ainda não está liberado no mapa" },
};

const ACCREDITATION_PROBLEMS: Record<AccreditationRejection, ProblemSpec> = {
  not_admin: { status: 403, title: "Acesso restrito à equipe do projeto" },
  point_not_found: { status: 404, ...POINT_NOT_FOUND },
  missing_criteria: { status: 422, title: "Para aprovar, marque todos os critérios" },
  missing_reason: { status: 422, title: "Para bloquear, escreva o motivo" },
  missing_edit_reason: { status: 422, title: "Para recusar, escreva o motivo" },
  invalid_point: { status: 422, title: "Algum dado do ponto está fora do formato" },
  invalid_decision: { status: 422, title: "Decisão fora do formato esperado" },
  not_company: { status: 403, title: "Só contas de ponto de acolhimento têm dados de ponto" },
  edit_changed: { status: 409, title: "O ponto mudou ou retirou este pedido. Abra de novo para ver como está agora" },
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
  verification_required: { status: 409, title: "O e-mail do ponto só muda depois de confirmar o código enviado para ele" },
};

/** Mesmo texto que o app mostra quando o envio não está configurado ou falha (issue #181). */
export const CODE_NOT_SENT_TITLE = "Não deu para enviar o código agora. Tente mais tarde.";

const EMAIL_VERIFICATION_PROBLEMS: Record<EmailVerificationRejection, ProblemSpec> = {
  not_configured: { status: 503, title: CODE_NOT_SENT_TITLE },
  send_failed: { status: 503, title: CODE_NOT_SENT_TITLE },
  not_company: { status: 403, title: "A confirmação de e-mail é para contas de ponto de acolhimento" },
  invalid_email: { status: 422, title: "E-mail inválido" },
  stale_login: { status: 401, title: "Digite sua senha de novo para continuar" },
  too_soon: { status: 429, title: "Aguarde um pouco para pedir outro código" },
  invalid_code: { status: 422, title: "Digite os 6 números do código" },
  wrong_code: { status: 422, title: "Código incorreto" },
  expired: { status: 410, title: "Código vencido. Peça um novo" },
  no_code: { status: 410, title: "Peça um novo código" },
  too_many_attempts: { status: 429, title: "Muitas tentativas. Peça um novo código" },
};

const FIELDWORK_PROBLEMS: Record<FieldworkRejection, ProblemSpec> = {
  not_field_team: { status: 403, title: "Acesso restrito à equipe de campo" },
  shop_not_found: { status: 404, title: "Registro não encontrado" },
  not_author: { status: 403, title: "Só quem registrou a visita envia o convite" },
  no_email: { status: 422, title: "O registro não tem e-mail do ponto" },
  already_joined: { status: 409, title: "O ponto já se cadastrou no app" },
  rejected: { status: 409, title: "Registro marcado como dados que não conferem" },
  too_soon: { status: 429, title: "O convite acabou de ser enviado. Aguarde alguns minutos para reenviar" },
  not_configured: { status: 503, title: "O envio de e-mail ainda não está configurado. Passe o código pessoalmente" },
  send_failed: { status: 503, title: "Não deu para enviar o e-mail agora. Tente mais tarde" },
  wrong_code: { status: 403, title: "Código de pesquisadora inválido" },
  not_personal_account: { status: 403, title: "O acesso de pesquisadora é só para contas pessoais" },
};

const USER_ADMIN_PROBLEMS: Record<UserAdminRejection, ProblemSpec> = {
  not_admin: { status: 403, title: "Acesso restrito à administração" },
  not_found: { status: 404, title: "Conta não encontrada" },
  invalid: { status: 422, title: "Dados fora do formato esperado" },
  self_lockout: { status: 409, title: "Você não pode tirar o próprio acesso de administração nem desativar a própria conta" },
  inactive_code: { status: 409, title: "Só códigos ainda não usados e válidos podem ser cancelados" },
  idempotency_conflict: { status: 409, title: "Esta chave já foi usada com outros dados" },
};

const OPS_REVIEW_PROBLEMS: Record<"invalid" | "not_found", ProblemSpec> = {
  invalid: { status: 422, title: "Situação de revisão inválida" },
  not_found: { status: 404, title: "Evento não encontrado" },
};

const REGISTRATION_PROBLEMS: Record<RegistrationError, ProblemSpec> = {
  invalid_payload: { status: 422, title: "Dados de cadastro fora do formato esperado" },
  invalid_name: { status: 422, title: "Nome inválido" },
  invalid_document: { status: 422, title: "CPF ou CNPJ inválido" },
  role_document_mismatch: { status: 422, title: "Esta conta deve ser cadastrada com CPF" },
  identity_mismatch: { status: 403, title: "O documento não corresponde à conta autenticada" },
  consent_required: { status: 422, title: "É necessário aceitar os termos para criar a conta" },
  invalid_access_code: { status: 422, title: "Código de acesso inválido, usado ou vencido" },
  invalid_researcher_code: { status: 422, title: "Código de pesquisadora inválido, usado ou vencido" },
  invalid_admin_invite: { status: 422, title: "Convite de administração inválido, usado ou vencido" },
  account_conflict: { status: 409, title: "Esta conta já possui outro perfil" },
};

const COMPANY_DOCUMENT_PROBLEMS: Record<"not_company" | "invalid_cnpj" | "document_locked", ProblemSpec> = {
  not_company: { status: 403, title: "Apenas pontos de acolhimento podem alterar o CNPJ" },
  invalid_cnpj: { status: 422, title: "CNPJ inválido" },
  document_locked: { status: 409, title: "O CNPJ já cadastrado não pode ser alterado" },
};

const ROUTE_TOO_FAR: ProblemSpec = { status: 422, title: "O ponto está longe demais para uma rota a pé" };

function knownProblem(error: unknown): ProblemSpec | null {
  if (error instanceof AlertRejectedError) return ALERT_PROBLEMS[error.reason];
  if (error instanceof TrainingRejectedError) return TRAINING_PROBLEMS[error.reason];
  if (error instanceof AccreditationRejectedError) return ACCREDITATION_PROBLEMS[error.reason];
  if (error instanceof InsightsRejectedError) return INSIGHTS_PROBLEMS[error.reason];
  if (error instanceof RouteTooFarError) return ROUTE_TOO_FAR;
  if (error instanceof PasswordResetRejectedError) return PASSWORD_RESET_PROBLEMS[error.reason];
  if (error instanceof EmailVerificationRejectedError) return EMAIL_VERIFICATION_PROBLEMS[error.reason];
  if (error instanceof FieldworkRejectedError) return FIELDWORK_PROBLEMS[error.reason];
  if (error instanceof UserAdminRejectedError) return USER_ADMIN_PROBLEMS[error.reason];
  if (error instanceof OpsReviewRejectedError) return OPS_REVIEW_PROBLEMS[error.reason];
  if (error instanceof RegistrationRejectedError) return REGISTRATION_PROBLEMS[error.reason];
  if (error instanceof CompanyDocumentRejectedError) return COMPANY_DOCUMENT_PROBLEMS[error.reason];
  if (error instanceof InviteRedemptionError) return error.reason === "not_personal_account"
    ? { status: 403, title: "Convites são para contas pessoais" }
    : { status: 422, title: "Código inválido, usado, vencido ou vinculado a outra conta" };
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
  if (known) return problem(known.status, known.title, known.code ? { code: known.code } : {});
  logUnexpectedError(error, log);
  return problem(503, unavailableTitle);
}
