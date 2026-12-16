/**
 * Como o protocolo aparece no app: o emblema de cada módulo e os textos da
 * formação. Tudo opcional: protocolo antigo, sem isto, usa os textos e emblemas
 * que já vinham no app.
 */
export const BADGE_ICONS = ["eye", "hands", "message", "shield", "ban", "phone", "heart", "pin", "key", "scale", "users", "book", "bell", "ear"] as const;
export type BadgeIcon = (typeof BADGE_ICONS)[number];
export type ModuleBadge = { icon: BadgeIcon; motto: string };

export const MAX_MOTTO = 80;
/** Limite de cada texto, em caracteres. */
export const TEXT_LIMITS = { sealTitle: 60, sealMotto: 80, right: 40, rightDetail: 160, wrong: 40, wrongDetail: 160, passed: 200, failed: 200 } as const;
export type ProtocolTexts = Record<keyof typeof TEXT_LIMITS, string>;

/** undefined: não veio; null: veio fora do formato. */
export function parseBadge(raw: unknown): ModuleBadge | undefined | null {
  if (raw === undefined || raw === null) return undefined;
  const b = raw as { icon?: unknown; motto?: unknown };
  if (!BADGE_ICONS.includes(b.icon as BadgeIcon) || typeof b.motto !== "string") return null;
  const motto = b.motto.trim();
  return motto.length > MAX_MOTTO ? null : { icon: b.icon as BadgeIcon, motto };
}

/** Todos os textos juntos, nenhum vazio. undefined: não vieram; null: fora do formato. */
export function parseTexts(raw: unknown): ProtocolTexts | undefined | null {
  if (raw === undefined || raw === null) return undefined;
  const source = raw as Record<string, unknown>;
  const texts = {} as ProtocolTexts;
  for (const key of Object.keys(TEXT_LIMITS) as (keyof ProtocolTexts)[]) {
    const value = typeof source[key] === "string" ? (source[key] as string).trim() : "";
    if (!value || value.length > TEXT_LIMITS[key]) return null;
    texts[key] = value;
  }
  return texts;
}
