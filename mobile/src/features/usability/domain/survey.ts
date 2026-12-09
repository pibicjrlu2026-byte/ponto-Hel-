import { trimmedOrNull } from "@/shared/validation/text";

/**
 * Questionário de usabilidade da fase de testes (issue #117): as 10 afirmações
 * da System Usability Scale (SUS), em português simples, mais duas perguntas
 * abertas opcionais. Espelha usabilitySurveys em firebase/firestore.rules.
 */
export const SUS_STATEMENTS = [
  "Eu usaria o Ponto Helô com frequência.",
  "Achei o app mais complicado do que precisava ser.",
  "Achei o app fácil de usar.",
  "Eu precisaria de ajuda de outra pessoa para usar o app.",
  "As partes do app funcionam bem juntas.",
  "Achei muitas coisas confusas ou sem sentido no app.",
  "Acho que a maioria das pessoas aprenderia a usar o app bem rápido.",
  "Achei o app difícil de usar.",
  "Eu me senti segura usando o app.",
  "Precisei aprender muita coisa antes de conseguir usar o app.",
] as const;

export type Likert = 1 | 2 | 3 | 4 | 5;
export const LIKERT_OPTIONS: readonly { value: Likert; label: string }[] = [
  { value: 1, label: "1" },
  { value: 2, label: "2" },
  { value: 3, label: "3" },
  { value: 4, label: "4" },
  { value: 5, label: "5" },
];
export const LIKERT_HINT = "1 = discordo totalmente, 5 = concordo totalmente";

export type SurveyProfile = "usuaria" | "estabelecimento" | "estudante";
export const PROFILE_LABEL: Record<SurveyProfile, string> = {
  usuaria: "Uso o app para mim",
  estabelecimento: "Sou de um estabelecimento (dona ou equipe)",
  estudante: "Sou estudante pesquisadora",
};

export const OPEN_ANSWER_MAX = 500;
/** O convite aparece depois de o mapa abrir algumas vezes. */
export const MIN_OPENS_TO_INVITE = 3;

export type Answers = (Likert | null)[];
export const emptyAnswers = (): Answers => SUS_STATEMENTS.map(() => null);

/** Nota SUS de 0 a 100 (itens ímpares positivos, pares negativos); null se faltar resposta. */
export function susScore(answers: Answers): number | null {
  if (answers.length !== SUS_STATEMENTS.length || answers.some((a) => a === null)) return null;
  return (answers as Likert[]).reduce((acc, a, i) => acc + (i % 2 === 0 ? a - 1 : 5 - a), 0) * 2.5;
}

/** Perfis que a conta pode escolher; as regras do Firestore conferem o mesmo. */
export function profilesFor(role: "user" | "company" | null, researcher: boolean, staff: boolean): SurveyProfile[] {
  if (role === "company") return ["estabelecimento"];
  if (role !== "user") return [];
  return ["usuaria", ...(staff ? (["estabelecimento"] as const) : []), ...(researcher ? (["estudante"] as const) : [])];
}

export type InviteInput = { enabled: boolean; verified: boolean; answered: boolean; opens: number };

/** Só em build de teste, com conta, depois de algum uso e uma vez só. */
export const shouldInvite = ({ enabled, verified, answered, opens }: InviteInput) => enabled && verified && !answered && opens >= MIN_OPENS_TO_INVITE;

export type SurveyDoc = { profile: SurveyProfile; appVersion: string; territory: string; answers: Likert[]; liked?: string; improve?: string };

/** Documento sem nada que identifique a pessoa; null se faltar alguma das 10 respostas. */
export function toSurveyDoc(input: { profile: SurveyProfile; answers: Answers; liked: string; improve: string; appVersion: string; territory: string }): SurveyDoc | null {
  if (susScore(input.answers) === null) return null;
  const liked = trimmedOrNull(input.liked, OPEN_ANSWER_MAX);
  const improve = trimmedOrNull(input.improve, OPEN_ANSWER_MAX);
  return {
    profile: input.profile,
    appVersion: input.appVersion.slice(0, 32) || "dev",
    territory: input.territory,
    answers: input.answers as Likert[],
    ...(liked ? { liked } : {}),
    ...(improve ? { improve } : {}),
  };
}
