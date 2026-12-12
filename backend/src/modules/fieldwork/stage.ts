import { APPROVED_STATUS } from "../points/point.js";
import { trainingBadge, type PointTraining } from "../training/status.js";

/**
 * Onde o comércio mapeado está no caminho até o mapa. Calculado a cada leitura
 * a partir do registro da visita, da conta do estabelecimento e do ponto.
 */
/** TEMPORÁRIO (testes de usabilidade): o ponto cadastra sem e-mail confirmado (igual ao app e às regras). */
export const EMAIL_VERIFICATION_REQUIRED = false;

export type ShopStage =
  | "dados_recusados"
  | "convite_pendente"
  | "convite_enviado"
  | "confirmando_email"
  | "cadastrando_ponto"
  | "em_formacao"
  | "aguardando_aprovacao"
  | "no_mapa"
  | "nao_aprovado";

export type VisitStatus = "pending" | "validated" | "rejected";

export type ShopFacts = {
  visitStatus: VisitStatus;
  inviteEmailSentAt: number | null;
  pointUid: string | null;
  /** E-mail da conta do estabelecimento confirmado (users/{uid}.emailVerifiedAt). */
  emailVerified: boolean;
  point: { status: string; training: PointTraining | null } | null;
};

/** Para a equipe de campo: cada passo com o que falta. */
export const STAGE_LABEL: Record<ShopStage, string> = {
  dados_recusados: "Dados não conferem",
  convite_pendente: "Convite ainda não enviado",
  convite_enviado: "Convite enviado por e-mail",
  confirmando_email: "Conta criada, falta confirmar o e-mail",
  cadastrando_ponto: "E-mail confirmado, falta cadastrar o ponto",
  em_formacao: "Ponto cadastrado, falta a formação",
  aguardando_aprovacao: "Formação concluída, aguardando aprovação",
  no_mapa: "No mapa",
  nao_aprovado: "Não aprovado pela equipe",
};

/** Para quem usa o app: etapas sem detalhe interno. */
export type PublicStage = "cadastrado" | "criando_conta" | "em_formacao" | "aguardando_aprovacao";

export const PUBLIC_STAGE_LABEL: Record<PublicStage, string> = {
  cadastrado: "Cadastrado pela equipe",
  criando_conta: "Criando a conta",
  em_formacao: "Em formação",
  aguardando_aprovacao: "Aguardando aprovação",
};

export function shopStage(f: ShopFacts, now: number): ShopStage {
  if (f.visitStatus === "rejected") return "dados_recusados";
  if (!f.pointUid) return f.inviteEmailSentAt !== null ? "convite_enviado" : "convite_pendente";
  if (EMAIL_VERIFICATION_REQUIRED && !f.emailVerified) return "confirmando_email";
  if (!f.point) return "cadastrando_ponto";
  if (f.point.status === "bloqueado") return "nao_aprovado";
  if (!trainingBadge(f.point.training, now)) return "em_formacao";
  return f.point.status === APPROVED_STATUS ? "no_mapa" : "aguardando_aprovacao";
}

/** null: não aparece na lista pública (já está no mapa, foi recusado ou não tem dados conferidos). */
export function publicStage(stage: ShopStage): PublicStage | null {
  switch (stage) {
    case "convite_pendente":
    case "convite_enviado":
      return "cadastrado";
    case "confirmando_email":
    case "cadastrando_ponto":
      return "criando_conta";
    case "em_formacao":
      return "em_formacao";
    case "aguardando_aprovacao":
      return "aguardando_aprovacao";
    default:
      return null;
  }
}
