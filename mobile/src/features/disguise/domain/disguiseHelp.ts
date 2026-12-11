import { EMERGENCY_NUMBER, WOMEN_HELPLINE } from "@/features/emergency/emergencyNumber";

/** Segundos segurando a tecla C na calculadora para recomeçar com a conta (issue #144). */
export const RESTART_HOLD_SECONDS = 3;

/** Aviso fixo na criação do código: não há recuperação (issue #144). */
export const NO_RECOVERY_NOTE = "Guarde bem: o código fica só neste celular e não pode ser recuperado.";

/** Explicação das opções do disfarce, no momento de criar o código (issues #141, #144 e #145). */
export const HOW_IT_WORKS = {
  title: "Como o disfarce funciona",
  message: [
    'Para abrir o app, digite o código na calculadora e toque em "=".',
    `Esqueceu o código? Segure a tecla C por ${RESTART_HOLD_SECONDS} segundos e entre com seu CPF e senha para criar outro.`,
    "Dentro do app, o botão de calculadora no canto da tela volta para cá na hora.",
    "Em Minha conta você pode criar um código de coação: ele mostra só a calculadora comum, sem abrir o app.",
    `Emergência: ${EMERGENCY_NUMBER} e "=" chama a Polícia; ${WOMEN_HELPLINE} e "=" chama a Central da Mulher.`,
  ]
    .map((line) => `• ${line}`)
    .join("\n\n"),
};

/** Dica do passo de criar o código de coação. */
export const DURESS_HINT = 'Um código diferente do seu. Na calculadora, ele só faz a conta e não abre o app. Depois, "=".';

/**
 * Fases do primeiro código, para quem tem pouca familiaridade com celular:
 * uma ideia por tela, frase curta e um desenho grande.
 */
export type DisguiseLesson = { id: "hide" | "forgot"; title: string; text: string; button: string };

export const DISGUISE_LESSONS: DisguiseLesson[] = [
  { id: "hide", title: "Esconder o app", text: "Toque neste botão em qualquer tela. O app vira calculadora na hora.", button: "Próximo" },
  { id: "forgot", title: "Esqueceu o código?", text: `Segure o C por ${RESTART_HOLD_SECONDS} segundos. Depois, entre com seu CPF e senha.`, button: "Entendi" },
];

/** Total de fases do primeiro acesso: criar o código + as lições. */
export const SETUP_PHASES = 1 + DISGUISE_LESSONS.length;
