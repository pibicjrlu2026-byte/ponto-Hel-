/** Aviso de atualização: APK instalado atrás da última release, ou app web com build nova no servidor. */
export type LatestApk = { version: string; versionCode: number; commit: string; url: string; publishedAt: string | null };

export type UpdateState = { kind: "none" } | { kind: "apk"; latest: LatestApk } | { kind: "web"; build: string };

/** APK local (versionCode 0/1 ou "local") não é comparado: não veio do CI. */
export function apkUpdate(installedCode: number, installedCommit: string, latest: LatestApk | null): UpdateState {
  if (!latest || installedCode <= 1 || installedCommit === "local") return { kind: "none" };
  if (latest.versionCode > installedCode && !latest.commit.startsWith(installedCommit.slice(0, 7))) return { kind: "apk", latest };
  return { kind: "none" };
}

/** App web: build do servidor diferente da que está rodando = versão nova. */
export function webUpdate(runningBuild: string | undefined, serverBuild: string | null): UpdateState {
  if (!runningBuild || !serverBuild || runningBuild === serverBuild) return { kind: "none" };
  return { kind: "web", build: serverBuild };
}

/** Logo ao abrir, a troca é automática (ninguém está no meio de nada); depois, só o aviso. */
export const AUTO_RELOAD_WINDOW_MS = 8000;
