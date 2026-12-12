import { apiRequest } from "@/shared/api/client";
import type { LatestApk } from "../domain/updates";

export async function latestApk(): Promise<LatestApk | null> {
  const res = await apiRequest<{ apk: LatestApk | null }>("/api/version");
  return res?.apk ?? null;
}

/** /app/version.json sem cache (só no app web). */
export async function serverWebBuild(): Promise<string | null> {
  const base = (globalThis as { location?: { origin: string } }).location?.origin;
  if (!base) return null;
  const res = await fetch(`${base}/app/version.json?t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) return null;
  const body = (await res.json().catch(() => null)) as { build?: string } | null;
  return typeof body?.build === "string" ? body.build : null;
}

/** Limpa caches do navegador (Cache Storage e service workers, se houver) e recarrega a build nova. */
export async function reloadWithFreshCache(build: string): Promise<void> {
  const w = globalThis as unknown as {
    caches?: { keys(): Promise<string[]>; delete(k: string): Promise<boolean> };
    navigator?: { serviceWorker?: { getRegistrations(): Promise<{ unregister(): Promise<boolean> }[]> } };
    location: { pathname: string; replace(url: string): void };
  };
  try {
    if (w.caches) await Promise.all((await w.caches.keys()).map((k) => w.caches!.delete(k)));
    const regs = (await w.navigator?.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(regs.map((r) => r.unregister()));
  } catch {
    // Mesmo sem conseguir limpar, recarrega.
  }
  w.location.replace(`${w.location.pathname}?v=${encodeURIComponent(build)}`);
}
