import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const ROOT = new URL("../..", import.meta.url).pathname;

function tsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? tsFiles(path) : path.endsWith(".ts") ? [path] : [];
  });
}

/** Pacotes importados em tempo de execução pelo servidor (sem `import type`). */
function runtimePackages(): string[] {
  const found = new Set<string>();
  const pattern = /^import\s+(?!type\s)[^;]*?\sfrom\s+"([^".][^"]*)"/gms;
  for (const file of [...tsFiles(join(ROOT, "src")), ...tsFiles(join(ROOT, "api"))]) {
    for (const match of readFileSync(file, "utf8").matchAll(pattern)) {
      const spec = match[1] ?? "";
      if (spec && !spec.startsWith("node:")) found.add(spec);
    }
  }
  return [...found].sort();
}

/**
 * A Vercel não aceita require() de módulo ESM ao iniciar a função (ERR_REQUIRE_ESM),
 * mas o Node local e o tsx aceitam, então nenhum outro teste pega. Aqui cada pacote
 * é carregado no Node puro com o require(esm) desligado, como na Vercel.
 * Foi o que derrubou a API com `firebase-admin/auth` (jwks-rsa -> jose).
 */
describe("pacotes do servidor carregam como na Vercel", () => {
  const packages = runtimePackages();

  it("encontra os pacotes usados", () => {
    assert.ok(packages.includes("firebase-admin/firestore"));
  });

  it("não usa firebase-admin/auth (use shared/firebase/restAdminAuth)", () => {
    assert.ok(!packages.includes("firebase-admin/auth"));
  });

  for (const spec of packages) {
    it(`carrega ${spec} sem require(esm)`, () => {
      const run = spawnSync(process.execPath, ["--no-experimental-require-module", "--input-type=module", "-e", `await import(${JSON.stringify(spec)});`], {
        cwd: ROOT,
        encoding: "utf8",
        timeout: 30_000,
      });
      assert.equal(run.status, 0, run.stderr.split("\n").slice(0, 6).join("\n"));
    });
  }
});
