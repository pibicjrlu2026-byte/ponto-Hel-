import type { BadgeIcon, ModuleBadge, ProtocolTexts } from "./badges";

/** Emblemas que a administração escolhe, na ordem em que aparecem. */
export const BADGE_CHOICES: readonly { icon: BadgeIcon; label: string; motto: string; words: readonly string[] }[] = [
  { icon: "hands", label: "Acolhimento", motto: "Acolher sem julgar.", words: ["acolh", "receb", "julg", "abrig", "apoiar"] },
  { icon: "eye", label: "Atenção", motto: "O olhar atento protege.", words: ["sinal", "sinais", "atent", "observ", "percep", "perceb", "identific", "reconhec", "seguranca imediata"] },
  { icon: "message", label: "Sigilo", motto: "Discrição que salva vidas.", words: ["sigil", "privac", "discr", "confidenc", "segredo"] },
  { icon: "shield", label: "Proteção", motto: "Conexão imediata à proteção.", words: ["prote", "seguranca", "rede de", "medida protetiva"] },
  { icon: "ban", label: "O que evitar", motto: "Saber o que evitar também protege.", words: ["nao fazer", "evit", "proibid", "erro", "nunca", "confront"] },
  { icon: "phone", label: "Ligação", motto: "Ligar na hora certa faz diferença.", words: ["telefon", "ligar", "ligue", "190", "180", "chamad"] },
  { icon: "heart", label: "Cuidado", motto: "Cuidar também é proteger.", words: ["cuid", "saude", "emocion", "primeiros socorros", "empatia"] },
  { icon: "pin", label: "Local seguro", motto: "Um lugar seguro por perto.", words: ["local", "lugar", "espaco", "ambiente", "rota", "endereco"] },
  { icon: "key", label: "Dados protegidos", motto: "O que ela conta fica guardado.", words: ["dados", "senha", "codigo", "lgpd", "guardar"] },
  { icon: "scale", label: "Direitos", motto: "Direito conhecido é direito defendido.", words: ["lei ", "leis", "direito", "jurid", "maria da penha", "justica", "denunc"] },
  { icon: "users", label: "Equipe", motto: "Equipe preparada, ponto seguro.", words: ["equipe", "colaborador", "funcionari", "time", "treinar"] },
  { icon: "book", label: "Conhecimento", motto: "Conhecer para agir melhor.", words: ["introdu", "conceito", "entend", "tipos de violencia", "ciclo", "conhec"] },
  { icon: "bell", label: "Alerta", motto: "Alerta visto, ajuda a caminho.", words: ["alert", "aviso", "notific", "emergenc", "urgenc"] },
  { icon: "ear", label: "Escuta", motto: "Escutar é o primeiro passo.", words: ["escut", "ouvir", "convers", "dialog", "falar com"] },
];

const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const count = (text: string, words: readonly string[]) => words.filter((w) => text.includes(w)).length;

type Source = { title: string; summary: string; content: string[] };

/**
 * Emblema recomendado pelas palavras do módulo (regra fixa, sem IA): o título
 * pesa mais que o resumo, e o resumo mais que o conteúdo. `used`: emblemas dos
 * outros módulos, para não repetir.
 */
export function suggestBadge(module: Source, used: readonly BadgeIcon[] = []): ModuleBadge {
  const title = plain(module.title);
  const summary = plain(module.summary);
  const content = plain(module.content.join(" "));
  const ranked = BADGE_CHOICES.map((c) => ({ c, score: count(title, c.words) * 6 + count(summary, c.words) * 2 + count(content, c.words), taken: used.includes(c.icon) }));
  const best = ranked.filter((r) => r.score > 0 && !r.taken).sort((a, b) => b.score - a.score)[0] ?? ranked.find((r) => !r.taken) ?? ranked[0]!;
  return { icon: best.c.icon, motto: best.c.motto };
}

/** Completa só os módulos sem emblema; o que a administração escolheu fica como está. */
export function fillBadges<T extends Source & { badge?: ModuleBadge }>(modules: T[]): T[] {
  const used = modules.flatMap((m) => (m.badge ? [m.badge.icon] : []));
  return modules.map((m) => {
    if (m.badge) return m;
    const badge = suggestBadge(m, used);
    used.push(badge.icon);
    return { ...m, badge };
  });
}

/** Textos recomendados da formação e o limite de cada um (o servidor confere os mesmos). */
export const TEXT_FIELDS: readonly { key: keyof ProtocolTexts; label: string; max: number }[] = [
  { key: "sealTitle", label: "Nome do selo", max: 60 },
  { key: "sealMotto", label: "Frase ao concluir", max: 80 },
  { key: "passed", label: "Mensagem de formação concluída", max: 200 },
  { key: "failed", label: "Mensagem quando faltam acertos", max: 200 },
  { key: "right", label: "Resposta certa: título", max: 40 },
  { key: "rightDetail", label: "Resposta certa: explicação", max: 160 },
  { key: "wrong", label: "Resposta errada: título", max: 40 },
  { key: "wrongDetail", label: "Resposta errada: explicação", max: 160 },
];
export const MAX_MOTTO = 80;

/** Primeiro texto em branco; null se todos estão preenchidos. */
export const textsProblem = (texts: ProtocolTexts): string | null => {
  const empty = TEXT_FIELDS.find((f) => !texts[f.key].trim());
  return empty ? `Preencha "${empty.label}".` : null;
};
