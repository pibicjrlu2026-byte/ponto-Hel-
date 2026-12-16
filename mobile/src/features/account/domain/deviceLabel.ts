const BROWSERS: [RegExp, string][] = [
  [/Edg\//, "Edge"],
  [/OPR\//, "Opera"],
  [/SamsungBrowser/, "Samsung Internet"],
  [/Firefox|FxiOS/, "Firefox"],
  [/Chrome|CriOS/, "Chrome"],
  [/Safari/, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X/, "Mac"],
  [/Linux/, "Linux"],
];
const match = (table: [RegExp, string][], text: string) => table.find(([re]) => re.test(text))?.[1];

/** Nome simples do aparelho, sem versão nem modelo (só o necessário para reconhecer). */
export function deviceLabel(os: string, userAgent: string): string {
  if (os === "android") return "Aplicativo no Android";
  if (os === "ios") return "Aplicativo no iPhone";
  return `${match(BROWSERS, userAgent) ?? "Navegador"} · ${match(SYSTEMS, userAgent) ?? "computador"}`;
}
