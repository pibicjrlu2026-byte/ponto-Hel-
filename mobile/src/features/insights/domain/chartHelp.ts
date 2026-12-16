import type { ChartHelp } from "@/shared/ui/charts/chartSpec";

const TIME_STEP = "Cada faixa é um dia, uma semana ou um mês, conforme o tamanho do período escolhido. Toque numa faixa para ver o número dela.";
const APP_COUNTER = "Contador diário do app, somado sem guardar quem usou.";
const NOT_PEOPLE = "Conta vezes, não pessoas: a mesma pessoa pode aparecer mais de uma vez.";

/** Explicações do "(?)" dos indicadores. As contas são as de backend/src/modules/insights/metrics.ts. */
export const INSIGHTS_HELP = {
  pedidos: {
    shows: "Quantas vezes alguém apertou o botão de pedir ajuda no período.",
    read: `${TIME_STEP} Um pedido que avisou o ponto e também os contatos conta uma vez só.`,
    source: "Alertas enviados pelo app.",
    care: "Mais pedidos não quer dizer mais violência: também sobe quando mais gente conhece o app. Pedidos feitos por engano ou como teste entram na conta. Pedidos antigos, já sem a data exata, só aparecem na visão por mês.",
  },
  desfechos: {
    shows: "Como cada alerta do período terminou, pelo que foi registrado ao encerrar.",
    read: "O número do centro é o total de alertas. Um pedido pode gerar mais de um alerta, um para cada ponto ou contato avisado. Por isso este total pode ser maior que o de pedidos.",
    terms: [
      ["Acolhida", "a pessoa foi recebida no ponto de acolhimento."],
      ["Polícia, Saúde e Família", "para onde a pessoa foi encaminhada."],
      ["Sem contato", "ninguém conseguiu falar com a pessoa."],
      ["Sem registro", "o alerta foi encerrado sem dizer como terminou."],
      ["Em aberto", "o alerta ainda não foi encerrado."],
    ],
    source: "O que o ponto ou quem pediu ajuda registrou ao encerrar o alerta.",
    care: "Depende de alguém registrar. Muitos “sem registro” ou “em aberto” pedem conversa com os pontos, e não significam que a ajuda falhou.",
  },
  avisados: {
    shows: "Para quem os pedidos de ajuda foram enviados.",
    read: "Cada pedido entra em uma barra só. A porcentagem é a parte do total de pedidos.",
    terms: [
      ["Com ponto avisado", "pelo menos um ponto de acolhimento recebeu o alerta, com ou sem contatos."],
      ["Só contatos", "só os contatos de confiança foram avisados."],
    ],
    source: "Destinatários de cada alerta enviado pelo app.",
    care: "Muitos pedidos só para contatos podem indicar falta de ponto por perto.",
  },
  tempos: {
    shows: "Quanto tempo leva, depois do pedido, até o ponto tocar em “Estou atendendo” e até o alerta ser encerrado.",
    read: "É a mediana: metade dos alertas levou menos que isso, e metade levou mais. Ela não se distorce com um caso muito demorado, como a média. Quanto menor, melhor.",
    source: "Horários do envio, do atendimento e do encerramento de cada alerta.",
    care: "Só entram alertas em que alguém tocou no botão. Com poucos alertas, o número muda muito de um período para outro.",
  },
  funil: {
    shows: "Dos locais que a equipe visitou no período, quantos criaram conta e quantos foram aprovados.",
    read: "As barras só diminuem: cada etapa faz parte da anterior. A taxa de adesão é o total de aprovados dividido pelo total de visitados.",
    terms: [
      ["Mapeados", "locais registrados pela equipe no período."],
      ["Cadastraram o ponto", "já têm conta no app."],
      ["Credenciados", "foram aprovados pela administração."],
    ],
    source: "Visitas da equipe ligadas à conta de cada ponto.",
    care: "Visitas recentes ainda podem avançar. Compare períodos que já tiveram tempo de terminar.",
  },
  aprovacoes: {
    shows: "Aprovações feitas no período e a média das avaliações.",
    read: "A nota vai de 1 a 5. A situação de cada ponto e os cadastros por mês ficam em Relatórios.",
    source: "Decisões da administração e avaliações feitas no app no período.",
    care: "Com poucas avaliações, a média muda muito. Alertas cancelados não geram avaliação.",
  },
  formacoes: {
    shows: "Quantas vezes a formação foi concluída com aprovação na prova.",
    read: TIME_STEP,
    source: "Registro da formação de cada ponto.",
    care: "Conta conclusões. Um ponto que refez a formação conta de novo.",
  },
  provas: {
    shows: "De todas as provas enviadas no período, quantas passaram e quantas não passaram.",
    read: "A taxa é o número de aprovadas dividido pelo total de provas. Uma taxa baixa pode indicar conteúdo difícil ou pergunta confusa.",
    source: "Registro de cada prova enviada.",
    care: "Conta provas, não pessoas. Quem reprovou e depois passou aparece nas duas barras.",
  },
  mapa: { shows: "Quantas vezes o mapa dos pontos foi aberto no app.", read: TIME_STEP, source: APP_COUNTER, care: NOT_PEOPLE },
  rotas: { shows: "Quantas vezes alguém tocou para ir a pé até um ponto.", read: TIME_STEP, source: APP_COUNTER, care: `${NOT_PEOPLE} Começar a rota não garante que a pessoa chegou.` },
  usabilidade: {
    shows: "A nota do questionário de facilidade de uso (SUS) e quantas respostas vieram de cada perfil.",
    read: "A nota vai de 0 a 100 e não é porcentagem. O risco marca 68, a média usada como referência nesse método: acima dele, o app é considerado mais fácil de usar que a média.",
    source: "Questionários respondidos no app, guardados sem identificar quem respondeu.",
    care: "Com poucas respostas, trate a nota como indicação, não como resultado.",
  },
} satisfies Record<string, ChartHelp>;
