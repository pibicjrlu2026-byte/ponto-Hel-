import Constants from "expo-constants";

export type BuildInfo = {
  version: string;
  versionCode: number;
  commit: string;
  builtAt: string;
  runUrl: string;
  source: string;
  releases: string;
  signing: string;
};

const REPO = "https://github.com/pibicjrlu2026-byte/ponto-Hel-";
const LOCAL = "local";
const SHORT_SHA_LENGTH = 7;

/** Versão, commit e execução do CI que geraram este APK (transparência). Vem de app.config.ts. */
export function buildInfo(): BuildInfo {
  const b = Constants.expoConfig?.extra?.build as Partial<BuildInfo> | undefined;
  return {
    version: b?.version ?? Constants.expoConfig?.version ?? "dev",
    versionCode: b?.versionCode ?? 0,
    commit: b?.commit ?? LOCAL,
    builtAt: b?.builtAt ?? LOCAL,
    runUrl: b?.runUrl ?? "",
    source: b?.source ?? REPO,
    releases: b?.releases ?? `${REPO}/releases`,
    signing: b?.signing ?? "",
  };
}

export const isLocalBuild = (info: BuildInfo) => info.commit === LOCAL;

export function shortCommit(commit: string): string {
  return commit !== LOCAL && commit.length >= SHORT_SHA_LENGTH ? commit.slice(0, SHORT_SHA_LENGTH) : commit;
}
