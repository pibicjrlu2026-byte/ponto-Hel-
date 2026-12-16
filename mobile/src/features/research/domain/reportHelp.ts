import type { ChartHelp } from "@/shared/ui/charts/chartSpec";

const FROM_VISIT = "Só entram pontos visitados pela equipe, porque essa informação vem da visita.";

/** Explicações do "(?)" dos relatórios. As contas são as de ReportRegistry, no backend. */
export const REPORT_HELP = {
  meses: {
    shows: "Quantos pontos foram cadastrados em cada um dos últimos 12 meses.",
    read: "Cada coluna é um mês. Toque nela para ver o número.",
    source: "Data de cadastro de cada ponto, feito pela equipe ou pelo próprio ponto.",
    care: "Os filtros de cima valem aqui. Cadastros com mais de 12 meses não aparecem.",
  },
  situacao: {
    shows: "Em que etapa está cada ponto hoje.",
    read: "O número do centro é o total de pontos com os filtros escolhidos.",
    terms: [
      ["Pendentes", "aguardam a análise da administração."],
      ["Aguardando conta", "a visita foi conferida, mas o local ainda não tem conta no app."],
      ["Aprovados", "foram liberados pela administração. Só aparecem no mapa com a formação em dia."],
      ["Desativados", "foram desativados ou recusados."],
    ],
    source: "Situação atual de cada cadastro.",
  },
  tipos: { shows: "Que tipo de comércio é cada ponto.", read: "Cada fatia é um tipo. Toque na fatia ou no nome para destacar.", source: FROM_VISIT, care: "Ajuda a ver que tipos ainda faltam, mas não diz quais funcionam melhor como ponto." },
  mulheres: {
    shows: "Em quantos pontos há mulheres trabalhando.",
    read: "Importa porque muitas pessoas em risco se sentem mais seguras ao falar com outra mulher.",
    terms: [["Não informado", "quem visitou não conseguiu saber."]],
    source: FROM_VISIT,
    care: "A equipe do local pode ter mudado depois da visita.",
  },
  adesao: {
    shows: "O quanto cada local pareceu disposto a participar, na opinião de quem visitou.",
    read: "Vai de 1 (sem interesse) a 5 (quer participar). A média aparece em cima.",
    source: FROM_VISIT,
    care: "É uma impressão da visita, não um compromisso do local.",
  },
  horarios: {
    shows: "Em que horário os pontos funcionam.",
    read: "Pontos abertos à noite e 24 horas cobrem os momentos em que há menos ajuda por perto.",
    terms: [
      ["Horário comercial", "fecha antes das 20h."],
      ["Até a noite", "em pelo menos um dia, fica aberto até as 20h ou mais."],
      ["24 horas", "não fecha."],
      ["Não sei", "quem visitou não conseguiu saber."],
    ],
    source: "Horário informado pelo próprio ponto. Se ele não informou, vale o da visita.",
  },
  equipe: { shows: "Quantas pessoas trabalham em cada ponto.", read: "Equipes maiores costumam ter sempre alguém para acolher e alguém para cuidar do local.", source: "Informado pelo próprio ponto. Se ele não informou, vale o da visita." },
  bairros: { shows: "Onde estão os pontos, por bairro.", read: "Do bairro com mais pontos para o com menos. Os menores ficam somados em “Outros bairros”.", source: "Endereço anotado na visita da equipe.", care: "Mostra onde há pontos, não onde há mais necessidade. Bairros sem nenhum ponto não aparecem." },
  origem: {
    shows: "Quem fez o cadastro de cada ponto.",
    read: "Compara o trabalho de campo com os pontos que chegaram sozinhos.",
    terms: [
      ["Pela equipe", "registrado em uma visita."],
      ["Pelo próprio ponto", "criou a conta sem visita registrada."],
    ],
    source: "Origem de cada cadastro.",
  },
} satisfies Record<string, ChartHelp>;
