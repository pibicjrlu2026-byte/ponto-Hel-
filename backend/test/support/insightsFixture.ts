import { Timestamp } from "firebase-admin/firestore";
import { DAY, NOW } from "./fakes.js";
import { FakeFirestore } from "./fakeFirestore.js";

const ts = (ms: number) => Timestamp.fromMillis(ms);

/** Dados pessoais plantados no banco de teste: nenhum pode aparecer na exportação. */
export const PERSONAL = ["Maria da Silva", "Joana Dark", "52998224725", "82999998888", "Rua das Flores", "uid-dona-padaria", "uid-ana", "uid-pesquisadora", "chorou muito", "Pesquisadora Lia", "11222333000181"];

/**
 * Banco com dois territórios: pontos, comércios, alertas (inclusive um
 * anonimizado), avaliações, provas, questionários e contadores de uso.
 */
export function insightsDb(): FakeFirestore {
  const db = new FakeFirestore(() => NOW);
  const s = db.store;
  // Pontos (o ID é o uid da dona).
  s.set("points/uid-dona-padaria", {
    name: "Padaria da Maria da Silva", activity: "Padaria", address: "Rua das Flores, 10", phone: "82999998888", hours: "8h às 18h",
    lat: -9.5601234567, lng: -35.7801234567, status: "liberado", createdAt: ts(NOW - 20 * DAY),
    training: { version: 1, completedAt: ts(NOW - 10 * DAY), score: 90, dueAt: null },
  });
  s.set("points/uid-dona-padaria/decisions/d1", { status: "bloqueado", at: ts(NOW - 18 * DAY), adminName: "Joana Dark", adminUid: "uid-admin" });
  s.set("points/uid-dona-padaria/decisions/d2", { status: "liberado", at: ts(NOW - 15 * DAY), adminName: "Joana Dark", adminUid: "uid-admin" });
  s.set("points/uid-dona-padaria/trainingEvents/e1", { type: "reprovada", at: ts(NOW - 12 * DAY), actorUid: "uid-dona-padaria" });
  s.set("points/uid-dona-padaria/trainingEvents/e2", { type: "concluida", at: ts(NOW - 10 * DAY), actorUid: "uid-dona-padaria" });
  s.set("points/uid-dona-padaria/trainingEvents/e3", { type: "inicio", at: ts(NOW - 13 * DAY), actorUid: "uid-dona-padaria" });
  s.set("points/uid-dona-padaria/reviews/uid-ana", { rating: 5, comment: "chorou muito", createdAt: ts(NOW - 2 * DAY) });
  s.set("points/uid-dona-farmacia", { name: "Farmácia", activity: "Farmácia", lat: -9.75, lng: -36.66, status: "pending", territory: "arapiraca-teste", createdAt: ts(NOW - 3 * DAY) });
  s.set("points/uid-dona-farmacia/reviews/uid-bia", { rating: 3, createdAt: ts(NOW - 1 * DAY) });
  s.set("companies/uid-dona-padaria", { cnpj: "11222333000181" });
  s.set("users/uid-ana", { name: "Maria da Silva", role: "user", cpf: "52998224725" });
  // Comércios mapeados.
  s.set("mappedShops/m1", {
    createdBy: "uid-pesquisadora", createdByName: "Pesquisadora Lia", shopName: "Mercadinho da Maria da Silva", address: "Rua das Flores, 20",
    notes: "dona chorou muito", lat: -9.561, lng: -35.781, shopType: "mercadinho", neighborhood: "=HYPERLINK(\"x\")", hours: "comercial", staff: "2a5",
    womenOnStaff: "sim", adhesion: 5, visitedAt: ts(NOW - 25 * DAY), status: "validated", pointUid: "uid-dona-padaria",
  });
  s.set("mappedShops/m2", { createdBy: "uid-pesquisadora", createdByName: "Pesquisadora Lia", lat: -9.751, lng: -36.661, shopType: "farmacia", hours: "24h", staff: "1", womenOnStaff: "nao", adhesion: 3, visitedAt: ts(NOW - 4 * DAY), status: "pending", territory: "arapiraca-teste" });
  // Alertas: o pedido "pedidoA1" foi para o ponto e para um contato.
  const alert = (id: string, data: Record<string, unknown>) => s.set(`alerts/${id}`, { fromUid: "uid-ana", fromName: "Maria da Silva", status: "open", ...data });
  alert("pedidoA1_uid-dona-padaria", { toType: "company", toUid: "uid-dona-padaria", lat: -9.5612, lng: -35.7812, createdAt: ts(NOW - 5 * DAY), status: "closed", outcomeType: "acolhida", outcome: "chorou muito", acknowledgedAt: ts(NOW - 5 * DAY + 4 * 60_000), closedAt: ts(NOW - 5 * DAY + 30 * 60_000) });
  alert("pedidoA1_uid-bia", { toType: "contact", toUid: "uid-bia", lat: -9.5612, lng: -35.7812, createdAt: ts(NOW - 5 * DAY) });
  alert("pedidoA2_uid-dona-padaria", { toType: "company", toUid: "uid-dona-padaria", lat: -9.5613, lng: -35.7813, createdAt: ts(NOW - 4 * DAY), status: "acknowledged", acknowledgedAt: ts(NOW - 4 * DAY + 10 * 60_000) });
  alert("pedidoA3_uid-dona-padaria", { toType: "company", toUid: "uid-dona-padaria", lat: -9.5614, lng: -35.7814, createdAt: ts(NOW - 3 * DAY) });
  alert("pedidoB1_uid-bia", { toType: "contact", toUid: "uid-bia", lat: -9.7512, lng: -36.6612, createdAt: ts(NOW - 2 * DAY) });
  s.set("alerts/antigo_uid-dona-padaria", { anonymized: true, createdMonth: "2025-01", toType: "company", pointId: "uid-dona-padaria", status: "closed", outcomeType: "policia", minutesToClose: 50 });
  s.set("alerts/pedidoA1_uid-dona-padaria/locations/l1", { lat: -9.5, lng: -35.7, recordedAt: ts(NOW - 5 * DAY) });
  // Questionário de usabilidade e uso.
  s.set("usabilitySurveys/q1", { profile: "usuaria", appVersion: "0.3.0", answers: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1], territory: "maceio-parte-alta", createdAt: ts(NOW - DAY) });
  s.set("usabilitySurveys/q2", { profile: "estabelecimento", appVersion: "0.3.0", answers: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3], createdAt: ts(NOW - DAY) });
  s.set("usabilitySurveys/q3", { profile: "estudante", appVersion: "0.3.0", answers: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1], territory: "arapiraca-teste", createdAt: ts(NOW - DAY) });
  s.set("usageDaily/2026-12-07_maceio-parte-alta", { day: "2026-12-07", territory: "maceio-parte-alta", mapOpens: 7, routesStarted: 2 });
  s.set("usageDaily/2026-12-07_arapiraca-teste", { day: "2026-12-07", territory: "arapiraca-teste", mapOpens: 3 });
  s.set("training/current", { version: 1, publishedAt: ts(NOW - 30 * DAY), graceDays: 30 });
  return db;
}
