// Lê coverage-summary.json (Jest/c8), escreve a tabela no resumo do job e o
// JSON do selo (shields.io endpoint). Uso: node coverage.mjs <nome> <summary.json> <saida-badge.json>
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const [name, summaryPath, badgePath] = process.argv.slice(2);
const total = JSON.parse(readFileSync(summaryPath, "utf8")).total;
const pct = (k) => Number(total[k].pct.toFixed(1));
const lines = pct("lines");
const color = lines >= 80 ? "brightgreen" : lines >= 60 ? "green" : lines >= 40 ? "yellow" : lines >= 20 ? "orange" : "red";

const table = [
  `### Cobertura de testes: ${name}`,
  "",
  "| Linhas | Instruções | Funções | Ramos |",
  "|---|---|---|---|",
  `| **${lines}%** | ${pct("statements")}% | ${pct("functions")}% | ${pct("branches")}% |`,
  "",
].join("\n");
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, table + "\n");
console.log(table);

mkdirSync(dirname(badgePath), { recursive: true });
writeFileSync(badgePath, JSON.stringify({ schemaVersion: 1, label: `cobertura ${name}`, message: `${lines}%`, color }));
