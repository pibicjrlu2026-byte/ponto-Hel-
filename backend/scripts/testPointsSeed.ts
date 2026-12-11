/**
 * Parte pura do seed de pontos de teste (issue #177), separada do script
 * (seed-test-points.ts) para ter testes sem Firebase.
 */
import { ACCREDITATION_CRITERIA } from "../src/modules/accreditation/criteria.js";
import { APPROVED_STATUS } from "../src/modules/points/point.js";

/** Marca gravada em cada ponto de teste; o "delete" apaga tudo que tiver esta marca. */
export const TEST_POINTS_SEED = "test-points-v1";
export const TEST_NAME_SUFFIX = " (teste)";
/** Quem aparece como autor da aprovação e da formação. */
export const SEED_ACTOR = "seed-script";
/** Nota da formação gravada: acima do mínimo de aprovação (80). */
const SEED_SCORE = 100;

export type TestPoint = { id: string; name: string; activity: string; neighborhood: string; hours: string; lat: number; lng: number };

/** Parte alta de Maceió (o planalto), espalhados por bairros. IDs fixos: rodar de novo só sobrescreve. */
export const TEST_POINTS: readonly TestPoint[] = [
  { id: "teste-farol", name: "Padaria do Farol", activity: "Padaria", neighborhood: "Farol", hours: "6h às 20h", lat: -9.647, lng: -35.7335 },
  { id: "teste-gruta", name: "Farmácia da Gruta", activity: "Farmácia", neighborhood: "Gruta de Lourdes", hours: "24h", lat: -9.625, lng: -35.739 },
  { id: "teste-serraria", name: "Mercadinho da Serraria", activity: "Mercadinho", neighborhood: "Serraria", hours: "seg a sáb 7h às 21h", lat: -9.5905, lng: -35.7395 },
  { id: "teste-antares", name: "Lanchonete do Antares", activity: "Lanchonete", neighborhood: "Antares", hours: "10h às 22h", lat: -9.5745, lng: -35.7575 },
  { id: "teste-benedito-bentes", name: "Farmácia do Benedito Bentes", activity: "Farmácia", neighborhood: "Benedito Bentes", hours: "7h às 22h", lat: -9.553, lng: -35.723 },
  { id: "teste-tabuleiro", name: "Padaria do Tabuleiro", activity: "Padaria", neighborhood: "Tabuleiro do Martins", hours: "5h30 às 20h", lat: -9.5835, lng: -35.7735 },
  { id: "teste-jacintinho", name: "Mercadinho do Jacintinho", activity: "Mercadinho", neighborhood: "Jacintinho", hours: "seg a sex 8h às 18h", lat: -9.6265, lng: -35.7185 },
  { id: "teste-cidade-universitaria", name: "Papelaria da Cidade Universitária", activity: "Papelaria", neighborhood: "Cidade Universitária", hours: "8h às 18h", lat: -9.5505, lng: -35.7695 },
];

export type SeedContext<T> = { territory: string; protocolVersion: number; now: number; timestamp: (ms: number) => T };

/**
 * points/{id} como o app espera um ponto visível: os campos do cadastro
 * (firestore.rules), status "liberado" como grava a aprovação
 * (FirestoreAccreditationRepository) e training como grava a formação
 * (FirestorePartnerTrainingRepository): versão atual e sem prazo. Sem
 * telefone, para ninguém ligar para um número de verdade.
 */
export function testPointDoc<T>(p: TestPoint, ctx: SeedContext<T>) {
  return {
    name: `${p.name}${TEST_NAME_SUFFIX}`,
    activity: p.activity,
    address: `${p.neighborhood}, Maceió (AL). Endereço de teste`,
    hours: p.hours,
    lat: p.lat,
    lng: p.lng,
    territory: ctx.territory,
    status: APPROVED_STATUS,
    createdAt: ctx.timestamp(ctx.now),
    training: { version: ctx.protocolVersion, completedAt: ctx.timestamp(ctx.now), score: SEED_SCORE, dueAt: null },
    seed: TEST_POINTS_SEED,
  };
}

/** points/{id}/decisions/seed: o registro de aprovação, como o da equipe (issue #112). */
export function testDecisionDoc<T>(ctx: SeedContext<T>) {
  return {
    status: APPROVED_STATUS,
    criteria: ACCREDITATION_CRITERIA.map((c) => c.id),
    reason: "Ponto de teste criado pelo script seed-test-points.",
    previousStatus: "pending",
    adminUid: SEED_ACTOR,
    adminName: null,
    at: ctx.timestamp(ctx.now),
  };
}

export type SeedArgs = { command: "create" | "delete"; keyPath: string | null; project: string | null };

/** "create" ou "delete", com --key <arquivo.json> e --projeto <id> opcionais. null se fora do formato. */
export function parseSeedArgs(argv: readonly string[]): SeedArgs | null {
  const [command, ...rest] = argv;
  if (command !== "create" && command !== "delete") return null;
  let keyPath: string | null = null;
  let project: string | null = null;
  for (let i = 0; i < rest.length; i += 2) {
    const value = rest[i + 1];
    if (!value) return null;
    if (rest[i] === "--key") keyPath = value;
    else if (rest[i] === "--projeto") project = value;
    else return null;
  }
  return { command, keyPath, project };
}
