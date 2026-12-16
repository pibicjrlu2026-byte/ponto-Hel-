/**
 * Contexto de auditoria de uma requisição: quem chamou, de que aparelho, de que
 * cidade e quais campos enviou. Só os nomes dos campos: os valores nunca saem daqui.
 */
export type RequestAudit = { actorUid: string | null; fields: string[]; device: string | null; place: string | null };

type Notes = { actorUid?: string; fields?: string[] };
const notes = new WeakMap<Request, Notes>();
const note = (request: Request, patch: Notes) => void notes.set(request, { ...notes.get(request), ...patch });

const FIELD_NAME = /^[A-Za-z]{1,30}$/;
const MAX_FIELDS = 20;

export const noteActor = (request: Request, actorUid: string): void => note(request, { actorUid });

export function noteFields(request: Request, body: unknown): void {
  if (!body || typeof body !== "object" || Array.isArray(body)) return;
  note(request, { fields: Object.keys(body).filter((k) => FIELD_NAME.test(k)).slice(0, MAX_FIELDS) });
}

type Table = readonly (readonly [RegExp, string])[];
const APPS: Table = [[/okhttp/i, "Aplicativo · Android"], [/CFNetwork/i, "Aplicativo · iPhone (iOS)"]];
const BROWSERS: Table = [[/Edg\//, "Edge"], [/OPR\//, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]];
const SYSTEMS: Table = [[/iPhone/, "iPhone (iOS)"], [/iPad/, "iPad (iPadOS)"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS X/, "macOS"], [/Linux/, "Linux"]];
const match = (table: Table, text: string) => table.find(([re]) => re.test(text))?.[1];

/** "Chrome · Android": sem versão nem modelo. null quando quem chamou não é um navegador nem o app. */
export function deviceOf(userAgent: string): string | null {
  const app = match(APPS, userAgent);
  if (app) return app;
  const parts = [match(BROWSERS, userAgent), match(SYSTEMS, userAgent)].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/** Cidade aproximada pela rede, informada pela Vercel. Nunca o GPS nem o IP. */
export function placeOf(headers: Headers): string | null {
  const city = headers.get("x-vercel-ip-city");
  if (!city) return null;
  const region = headers.get("x-vercel-ip-country-region");
  try {
    return [decodeURIComponent(city), region].filter(Boolean).join(", ").slice(0, 80);
  } catch {
    return null;
  }
}

export function auditOf(request: Request): RequestAudit {
  const { actorUid = null, fields = [] } = notes.get(request) ?? {};
  return { actorUid, fields, device: deviceOf(request.headers.get("user-agent") ?? ""), place: placeOf(request.headers) };
}
