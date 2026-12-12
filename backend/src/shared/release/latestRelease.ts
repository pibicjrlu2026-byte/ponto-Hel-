/**
 * Última versão publicada do APK (release fixa "apk-latest" do GitHub), para o
 * app avisar quando a versão instalada está atrasada. Guardada 10 minutos por
 * instância: o GitHub limita chamadas sem token.
 */
export type LatestApk = { version: string; versionCode: number; commit: string; url: string; publishedAt: string | null };

export const RELEASE_API = "https://api.github.com/repos/pibicjrlu2026-byte/ponto-Hel-/releases/tags/apk-latest";
export const APK_URL = "https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/download/apk-latest/ponto-helo.apk";
const TTL_MS = 10 * 60 * 1000;

/** "APK de teste 0.2.0-dev.172 (main, e812549)" → versão, número da build e commit. */
export function parseReleaseTitle(title: string): Pick<LatestApk, "version" | "versionCode" | "commit"> | null {
  const m = /(\d+\.\d+\.\d+-dev\.(\d+))\s*\(main,\s*([0-9a-f]{7,40})\)/.exec(title);
  if (!m) return null;
  return { version: m[1]!, versionCode: Number(m[2]), commit: m[3]! };
}

let cache: { at: number; value: LatestApk | null } | null = null;

export async function latestApk(fetcher: typeof fetch = fetch, now = Date.now()): Promise<LatestApk | null> {
  if (cache && now - cache.at < TTL_MS) return cache.value;
  let value: LatestApk | null = null;
  try {
    const res = await fetcher(RELEASE_API, { headers: { Accept: "application/vnd.github+json", "User-Agent": "ponto-helo-api" }, signal: AbortSignal.timeout(4000) });
    if (res.ok) {
      const body = (await res.json()) as { name?: string; published_at?: string };
      const parsed = parseReleaseTitle(body.name ?? "");
      if (parsed) value = { ...parsed, url: APK_URL, publishedAt: body.published_at ?? null };
    }
  } catch {
    value = cache?.value ?? null;
  }
  cache = { at: now, value };
  return value;
}

export const resetReleaseCache = () => {
  cache = null;
};
