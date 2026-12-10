import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SRC = join(__dirname, "..", "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

/**
 * No Hermes (Android) o resultado do match não traz `groups`: um grupo nomeado
 * `(?<nome>...)` passa nos testes (Node) e fecha o app no celular. Foi o que
 * derrubava a lista de pontos ao ler o horário. Use grupos numerados.
 */
it("nenhum grupo nomeado de expressão regular no código do app", () => {
  const offenders = sourceFiles(SRC).filter((file) => /\(\?<(?![=!])[A-Za-z_$]/.test(readFileSync(file, "utf8")) || /\$\{[^}]*\}>|\(\?<\$\{/.test(readFileSync(file, "utf8")));
  expect(offenders.map((f) => f.slice(SRC.length + 1))).toEqual([]);
});
