/** Onde o app web está aberto, para dizer como pôr o ícone na tela inicial. */
export type InstallPlatform = "ios" | "android" | null;

type Env = { userAgent: string; platform?: string; maxTouchPoints?: number; standalone: boolean };

/**
 * iPhone/iPad no Safari ou Android no navegador, fora do app instalado.
 * Já instalado (tela cheia) ou computador: nada a mostrar.
 */
export function installPlatform({ userAgent, platform, maxTouchPoints = 0, standalone }: Env): InstallPlatform {
  if (standalone) return null;
  const ipadOs = platform === "MacIntel" && maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(userAgent) || ipadOs) return "ios";
  if (/Android/.test(userAgent)) return "android";
  return null;
}

export type InstallStep = { title: string; text: string };

/** Passos curtos, uma ação por passo. */
/** Último passo: a usuária procura a calculadora (disfarce); o estabelecimento, o Ponto Helô. */
export function installSteps(platform: "ios" | "android", company: boolean): InstallStep[] {
  const steps = INSTALL_STEPS[platform];
  if (!company) return steps;
  return steps.map((s, i) => (i === steps.length - 1 ? { ...s, text: "O ícone do Ponto Helô na sua tela." } : s));
}

export const INSTALL_STEPS: Record<"ios" | "android", InstallStep[]> = {
  ios: [
    { title: "1. Toque em Compartilhar", text: "O quadrado com a seta ↑, embaixo." },
    { title: "2. Adicionar à Tela de Início", text: "Depois, toque em Adicionar." },
    { title: "3. Abra pelo ícone", text: "A calculadora na sua tela." },
  ],
  android: [
    { title: "1. Toque em ⋮", text: "No canto de cima." },
    { title: "2. Adicionar à tela inicial", text: "Ou \"Instalar app\"." },
    { title: "3. Abra pelo ícone", text: "A calculadora na sua tela." },
  ],
};
