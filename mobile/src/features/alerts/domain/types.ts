export type AlertStatus = "open" | "acknowledged" | "closed";
export type RecipientType = "company" | "contact";

/** Tipos de desfecho de um atendimento (as regras aceitam exatamente estas chaves). */
export const OUTCOME_TYPES = {
  acolhida: "Acolhida no local",
  policia: "Encaminhada à polícia",
  saude: "Encaminhada à saúde",
  familia: "Família ou contato avisado",
  sem_contato: "Não foi possível falar com ela",
  outro: "Outro",
} as const;
export type OutcomeType = keyof typeof OUTCOME_TYPES;

/** Limite das observações, igual ao das regras do Firestore. */
export const OUTCOME_NOTES_MAX = 500;

export const STATUS_LABEL: Record<AlertStatus, string> = { open: "Novo", acknowledged: "Em atendimento", closed: "Encerrado" };

export type AlertTarget = { type: RecipientType; uid: string };

/**
 * alerts/{alertId} (espelha firebase/firestore.rules). O ID é a chave de idempotência.
 * fromUid só nos alertas para contatos: o do ponto não leva nada que ligue dois
 * pedidos da mesma mulher; quem enviou fica em alertSenders/{alertId} (issue #149).
 */
export type AlertDoc = {
  fromUid?: string;
  /** Só nos alertas para contatos; o estabelecimento não recebe o nome (issue #108). */
  fromName?: string;
  toType: RecipientType;
  toUid: string;
  lat?: number;
  lng?: number;
  status: AlertStatus;
  outcomeType?: OutcomeType;
  outcome?: string;
  closedAt?: Date;
  /** "sender" quando ela mesma cancelou o alerta (issue #146). */
  closedBy?: "sender";
  createdAt: Date;
};

export type IncomingAlert = {
  id: string;
  /** null nos alertas para estabelecimento. */
  fromName: string | null;
  toType: RecipientType;
  toUid: string;
  lat: number | null;
  lng: number | null;
  status: AlertStatus;
  outcome: string | null;
  outcomeType: OutcomeType | null;
  /** Ela cancelou o alerta (issue #146). */
  closedBySender: boolean;
  createdAt: Date | null;
  /** O ponto registrou que ela chegou (hora do servidor). */
  arrivedAt?: Date | null;
};

export type SendResult = { sent: number; failed: number };
