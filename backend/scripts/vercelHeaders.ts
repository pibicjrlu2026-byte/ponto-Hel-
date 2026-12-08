export type VercelHeaderRule = { source: string; headers: { key: string; value: string }[] };

/**
 * Cabeçalhos que a Vercel aplicaria a um caminho: junta todas as regras cujo
 * `source` casa com ele (as do vercel.json são expressões regulares simples,
 * como "/api/(.*)"). As regras seguintes sobrescrevem as anteriores.
 */
export function headersFor(rules: VercelHeaderRule[], pathname: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rule of rules) {
    if (!new RegExp(`^${rule.source}$`).test(pathname)) continue;
    for (const h of rule.headers) result[h.key] = h.value;
  }
  return result;
}
