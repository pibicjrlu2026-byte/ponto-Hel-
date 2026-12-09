/**
 * Cartão de bolso "Como atender" para a equipe do ponto (Manual do
 * Funcionário §8, issue #109). Mesmo texto da versão para imprimir em
 * backend/public/como-atender.html: ao mudar um, mude o outro.
 * ATENÇÃO: texto em revisão pelas especialistas do projeto, como a formação.
 */
export type GuideStep = { title: string; detail: string };

export const HOW_TO_HELP_STEPS: readonly GuideStep[] = [
  {
    title: "Fique atento ao aviso",
    detail: "O celular vibra, sem som, e mostra a distância de quem pediu ajuda. Deixe-o no silencioso e olhe a entrada com discrição.",
  },
  {
    title: "Confira o código de segurança",
    detail: "Ela mostra ou diz o código. Ele precisa ser igual ao do seu alerta. Não pergunte o nome dela.",
  },
  {
    title: "Aborde com naturalidade",
    detail:
      "Use uma frase comum do seu comércio e varie a frase e o gesto a cada vez. A mão com o polegar dobrado e os dedos fechados sobre ele também é um pedido de ajuda.",
  },
  {
    title: "Leve a um local reservado",
    detail: "Longe da vista de quem passa. Avise com discrição quem cuida da segurança ou das câmeras. Não a deixe sozinha.",
  },
  {
    title: "Ofereça ligar 190 ou 180",
    detail: "190 em perigo imediato. 180 para orientação, 24 h, gratuito e sigiloso. A decisão é dela.",
  },
  {
    title: "Guarde sigilo e registre o desfecho",
    detail: "Não fotografe, não comente e não anote dados dela. No fim, marque no app como terminou o atendimento.",
  },
];

/** O que nunca fazer, em uma linha cada. */
export const HOW_TO_HELP_DONTS: readonly string[] = [
  "Não confronte o agressor.",
  "Não tente mediar nem reconciliar o casal.",
  "Não prometa o que não pode cumprir.",
];

export const HOW_TO_HELP_REVIEW_NOTE = "Texto em revisão pelas especialistas do projeto.";

/** Caminho da versão para imprimir no site (a mesma API do app). */
export const PRINTABLE_PATH = "/como-atender.html";
