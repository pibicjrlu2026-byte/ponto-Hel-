// Testes das regras do Firestore. Rodam no emulador: npm run test:rules
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, it } from "node:test";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteDoc, deleteField, doc, getDoc, getDocs, collection, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from "firebase/firestore";

let env;
const ana = { uid: "ana", token: {} };
const bia = { uid: "bia", token: {} };
const loja = { uid: "loja", token: {} };
const semPerfil = { uid: "sem-perfil", token: {} };
const chefe = { uid: "chefe", token: {} };
// Equipe (issue #111): Zé trabalha na Padaria; Rui trabalha no Mercado (pendente).
const ze = { uid: "ze", token: {} };
const rui = { uid: "rui", token: {} };
const db = (who) => (who ? env.authenticatedContext(who.uid, who.token) : env.unauthenticatedContext()).firestore();

async function seed(fn) {
  await env.withSecurityRulesDisabled(async (ctx) => fn(ctx.firestore()));
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-ponto-helo",
    firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8") },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await seed(async (d) => {
    await setDoc(doc(d, "users/ana"), { name: "Ana", role: "user", createdAt: Timestamp.now() });
    await setDoc(doc(d, "users/bia"), { name: "Bia", role: "user", createdAt: Timestamp.now() });
    await setDoc(doc(d, "users/loja"), { name: "Padaria", role: "company", createdAt: Timestamp.now() });
    await setDoc(doc(d, "points/loja"), { name: "Padaria", lat: -9.56, lng: -35.78, status: "liberado", createdAt: Timestamp.now(),
      training: { version: 1, completedAt: Timestamp.now(), score: 100, dueAt: null } });
    await setDoc(doc(d, "points/sem-formacao"), { name: "Farmácia", lat: -9.56, lng: -35.78, status: "liberado", createdAt: Timestamp.now() });
    await setDoc(doc(d, "points/vencido"), { name: "Banca", lat: -9.56, lng: -35.78, status: "liberado", createdAt: Timestamp.now(),
      training: { version: 1, completedAt: Timestamp.now(), score: 90, dueAt: Timestamp.fromMillis(Date.now() - 86400000) } });
    await setDoc(doc(d, "points/pendente"), { name: "Mercado", lat: -9.56, lng: -35.78, status: "pending", createdAt: Timestamp.now() });
    await setDoc(doc(d, "admins/chefe"), { since: Timestamp.now() });
    await setDoc(doc(d, "users/ze"), { name: "Zé", role: "user", createdAt: Timestamp.now() });
    await setDoc(doc(d, "users/rui"), { name: "Rui", role: "user", createdAt: Timestamp.now() });
    await setDoc(doc(d, "staff/ze"), { pointUid: "loja", name: "Zé", inviteCode: "EQUPE222", createdAt: Timestamp.now() });
    await setDoc(doc(d, "staff/rui"), { pointUid: "pendente", name: "Rui", inviteCode: "EQUPE233", createdAt: Timestamp.now() });
  });
});

const perfil = (over = {}) => ({ name: "Zoe", role: "user", consentVersion: "2026-12", consentAt: serverTimestamp(), createdAt: serverTimestamp(), ...over });
const alerta = (over = {}) => ({ fromUid: "ana", fromName: "Ana", toType: "company", toUid: "loja", status: "open", createdAt: serverTimestamp(), lat: -9.56, lng: -35.78, ...over });

describe("perfis", () => {
  it("cria o próprio perfil com papel válido", async () => {
    await assertSucceeds(setDoc(doc(db({ uid: "zoe" }), "users/zoe"), perfil()));
  });
  it("não cria perfil sem registrar o consentimento", async () => {
    await assertFails(setDoc(doc(db({ uid: "zoe" }), "users/zoe"), { name: "Zoe", role: "user", createdAt: serverTimestamp() }));
  });
  it("atualiza a versão do consentimento", async () => {
    await assertSucceeds(updateDoc(doc(db(ana), "users/ana"), { consentVersion: "2027-01", consentAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db(ana), "users/ana"), { consentVersion: "2027-01", consentAt: Timestamp.fromMillis(0) }));
  });
  it("não cria perfil de admin nem com campos extras", async () => {
    await assertFails(setDoc(doc(db({ uid: "zoe" }), "users/zoe"), perfil({ role: "admin" })));
    await assertFails(setDoc(doc(db({ uid: "zoe" }), "users/zoe"), perfil({ status: "liberado" })));
  });
  it("não troca o próprio papel", async () => {
    await assertFails(updateDoc(doc(db(ana), "users/ana"), { role: "company" }));
    await assertSucceeds(updateDoc(doc(db(ana), "users/ana"), { name: "Ana Maria" }));
  });
  it("não lê perfil de outra pessoa", async () => {
    await assertFails(getDoc(doc(db(bia), "users/ana")));
  });
});

describe("pontos de acolhimento", () => {
  it("visitante sem login vê só pontos aprovados", async () => {
    await assertSucceeds(getDocs(query(collection(db(null), "points"), where("status", "==", "liberado"))));
    await assertFails(getDocs(collection(db(null), "points")));
    await assertFails(getDoc(doc(db(null), "points/pendente")));
  });
  it("estabelecimento se cadastra só como pendente", async () => {
    await seed((d) => setDoc(doc(d, "users/nova-loja"), { name: "Nova", role: "company", createdAt: Timestamp.now() }));
    const nova = { uid: "nova-loja", token: {} };
    const base = { name: "Nova", hours: "Seg a sáb, 7h às 20h", lat: -9.5, lng: -35.7, createdAt: serverTimestamp() };
    await assertFails(setDoc(doc(db(nova), "points/nova-loja"), { ...base, status: "liberado" }));
    await assertSucceeds(setDoc(doc(db(nova), "points/nova-loja"), { ...base, status: "pending" }));
  });
  it("horário estruturado: grava schedule válido junto do CNPJ, num lote (issues #178 e #179)", async () => {
    await seed((d) => setDoc(doc(d, "users/nova-loja"), { name: "Nova", role: "company", createdAt: Timestamp.now() }));
    const nova = { uid: "nova-loja", token: {} };
    const novaDb = db(nova);
    const ref = doc(novaDb, "points/nova-loja");
    const schedule = [{ days: [1, 2, 3, 4, 5], open: "08:00", close: "18:00" }, { days: [6], open: "08:00", close: "24:00" }];
    const base = { name: "Nova", hours: "Seg a Sex 8h às 18h; Sáb 8h às 24h", phone: "(82) 99999-8888", lat: -9.5, lng: -35.7, status: "pending", createdAt: serverTimestamp() };
    await assertFails(setDoc(ref, { ...base, schedule: [] }));
    await assertFails(setDoc(ref, { ...base, schedule: [{ days: [7], open: "08:00", close: "18:00" }] }));
    await assertFails(setDoc(ref, { ...base, schedule: [{ days: [1], open: "24:00", close: "18:00" }] }));
    await assertFails(setDoc(ref, { ...base, schedule: [{ days: [1], open: "8:00", close: "18:00" }] }));
    await assertFails(setDoc(ref, { ...base, schedule: [{ days: [1], open: "08:00" }] }));
    await assertFails(setDoc(ref, { ...base, schedule: [{ days: [1], open: "08:00", close: "18:00", extra: 1 }] }));
    await assertFails(setDoc(ref, { ...base, schedule: Array.from({ length: 8 }, () => ({ days: [1], open: "08:00", close: "18:00" })) }));
    const batch = writeBatch(novaDb);
    batch.set(ref, { ...base, schedule });
    batch.set(doc(novaDb, "companies/nova-loja"), { cnpj: "11222333000181" });
    await assertSucceeds(batch.commit());
    await assertSucceeds(updateDoc(ref, { schedule: [{ days: [0, 1, 2, 3, 4, 5, 6], open: "00:00", close: "24:00" }], hours: "Todos os dias 24 horas" }));
    await assertFails(updateDoc(ref, { schedule: [{ days: [1], open: "08:00", close: "25:00" }] }));
    await assertSucceeds(updateDoc(ref, { schedule: deleteField() }));
  });
  it("ponto aprovado: a dona não muda os dados públicos, mas atualiza o CNPJ", async () => {
    await assertFails(updateDoc(doc(db(loja), "points/loja"), { name: "Outro", schedule: [{ days: [1], open: "08:00", close: "18:00" }] }));
    await assertSucceeds(setDoc(doc(db(loja), "companies/loja"), { cnpj: "11222333000181" }));
  });
  it("usuária comum não cadastra ponto", async () => {
    await assertFails(setDoc(doc(db(ana), "points/ana"), { name: "X", lat: 0, lng: 0, status: "pending", createdAt: serverTimestamp() }));
  });
  it("status só muda pela API, que registra a decisão (issue #112)", async () => {
    await assertFails(updateDoc(doc(db(loja), "points/loja"), { status: "bloqueado" }));
    await assertFails(updateDoc(doc(db(chefe), "points/pendente"), { status: "liberado" }));
  });
  it("ninguém se torna admin pelo app", async () => {
    await assertFails(setDoc(doc(db(ana), "admins/ana"), { since: serverTimestamp() }));
  });
});

describe("alertas", () => {
  it("usuária verificada alerta ponto aprovado", async () => {
    await assertSucceeds(setDoc(doc(db(ana), "alerts/a1"), alerta()));
  });
  it("alerta para ponto vai sem o nome da vítima; para contato o nome é obrigatório", async () => {
    const { fromName, ...semNome } = alerta();
    await assertSucceeds(setDoc(doc(db(ana), "alerts/s1"), semNome));
    await seed((d) => setDoc(doc(d, "users/ana/contacts/bia"), { contactName: "Bia", inviteCode: "ABCDEFGH", createdAt: Timestamp.now() }));
    await assertFails(setDoc(doc(db(ana), "alerts/s2"), { ...semNome, toType: "contact", toUid: "bia" }));
    await assertFails(setDoc(doc(db(ana), "alerts/s3"), alerta({ fromName: "" })));
  });
  it("não alerta sem perfil, em nome de outra pessoa ou para ponto pendente", async () => {
    await assertFails(setDoc(doc(db(semPerfil), "alerts/a1"), alerta({ fromUid: "sem-perfil", fromName: "X" })));
    await assertFails(setDoc(doc(db(bia), "alerts/a2"), alerta()));
    await assertFails(setDoc(doc(db(ana), "alerts/a3"), alerta({ toUid: "pendente" })));
  });
  it("mesmo ID não cria alerta duplicado", async () => {
    await assertSucceeds(setDoc(doc(db(ana), "alerts/a1"), alerta()));
    await assertFails(setDoc(doc(db(ana), "alerts/a1"), alerta()));
  });
  it("só remetente e destinatário leem", async () => {
    await seed((d) => setDoc(doc(d, "alerts/a1"), { ...alerta(), createdAt: Timestamp.now() }));
    await assertSucceeds(getDoc(doc(db(loja), "alerts/a1")));
    await assertSucceeds(getDoc(doc(db(ana), "alerts/a1")));
    await assertFails(getDoc(doc(db(bia), "alerts/a1")));
    await assertFails(getDoc(doc(db(null), "alerts/a1")));
  });
  it("destinatário só registra andamento e desfecho", async () => {
    await seed((d) => setDoc(doc(d, "alerts/a1"), { ...alerta(), createdAt: Timestamp.now() }));
    await assertFails(updateDoc(doc(db(loja), "alerts/a1"), { fromName: "Outra" }));
    await assertFails(updateDoc(doc(db(loja), "alerts/a1"), { status: "closed", outcome: "Sem tipo." }));
    await assertFails(updateDoc(doc(db(loja), "alerts/a1"), { status: "closed", outcomeType: "inventado", closedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db(loja), "alerts/a1"), { status: "closed", outcomeType: "acolhida", outcome: "Acolhida e encaminhada.", closedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db(loja), "alerts/a1"), { status: "open" }));
    await assertFails(updateDoc(doc(db(ana), "alerts/a1"), { status: "closed" }));
    await assertFails(deleteDoc(doc(db(loja), "alerts/a1")));
  });
  it("alerta para contato exige convite aceito", async () => {
    await assertFails(setDoc(doc(db(ana), "alerts/c1"), alerta({ toType: "contact", toUid: "bia" })));
    await seed((d) => setDoc(doc(d, "users/ana/contacts/bia"), { contactName: "Bia", inviteCode: "ABCDEFGH", createdAt: Timestamp.now() }));
    await assertSucceeds(setDoc(doc(db(ana), "alerts/c1"), alerta({ toType: "contact", toUid: "bia" })));
  });
});

describe("alerta sem identificador fixo para o ponto (issue #149)", () => {
  const { fromUid, fromName, ...semDona } = alerta();
  const envioDireto = (who, id, remetente = who.uid) => {
    const d = db(who);
    const batch = writeBatch(d);
    batch.set(doc(d, `alerts/${id}`), semDona);
    batch.set(doc(d, `alertSenders/${id}`), { fromUid: remetente, toType: "company", createdAt: serverTimestamp() });
    return batch.commit();
  };
  it("envio direto grava o alerta sem uid junto com alertSenders", async () => {
    await assertSucceeds(envioDireto(ana, "n1"));
    await assertFails(setDoc(doc(db(ana), "alerts/n2"), semDona));
    await assertFails(envioDireto(ana, "n3", "bia"));
  });
  it("ninguém se declara remetente de um alerta que já existe", async () => {
    await seed((d) => setDoc(doc(d, "alerts/a1"), { ...alerta(), createdAt: Timestamp.now() }));
    await assertFails(setDoc(doc(db(bia), "alertSenders/a1"), { fromUid: "bia", toType: "company", createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db(ana), "alertSenders/a1"), { fromUid: "ana", toType: "company", createdAt: serverTimestamp() }));
  });
  it("o ponto lê o alerta, mas não quem enviou; ela continua lendo o próprio alerta", async () => {
    await seed(async (d) => {
      await setDoc(doc(d, "alerts/n1"), { ...semDona, createdAt: Timestamp.now() });
      await setDoc(doc(d, "alertSenders/n1"), { fromUid: "ana", toType: "company", createdAt: Timestamp.now() });
    });
    await assertSucceeds(getDoc(doc(db(loja), "alerts/n1")));
    await assertSucceeds(getDoc(doc(db(ze), "alerts/n1")));
    await assertFails(getDoc(doc(db(loja), "alertSenders/n1")));
    await assertFails(getDoc(doc(db(ze), "alertSenders/n1")));
    await assertFails(getDocs(collection(db(loja), "alertSenders")));
    await assertFails(getDocs(query(collection(db(ana), "alertSenders"), where("fromUid", "==", "ana"))));
    await assertSucceeds(getDoc(doc(db(ana), "alertSenders/n1")));
    await assertSucceeds(getDoc(doc(db(ana), "alerts/n1")));
    await assertFails(getDoc(doc(db(bia), "alerts/n1")));
    await assertFails(setDoc(doc(db(ana), "alertSenders/n1"), { fromUid: "ana", toType: "contact", createdAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(db(ana), "alertSenders/n1")));
  });
});

describe("cancelar o alerta (issue #146)", () => {
  const { fromUid, fromName, ...semDona } = alerta();
  const cancelar = { status: "closed", closedBy: "sender", closedAt: serverTimestamp(), lat: deleteField(), lng: deleteField() };
  beforeEach(async () => {
    await seed(async (d) => {
      await setDoc(doc(d, "alerts/n1"), { ...semDona, createdAt: Timestamp.now() });
      await setDoc(doc(d, "alertSenders/n1"), { fromUid: "ana", toType: "company", createdAt: Timestamp.now() });
      await setDoc(doc(d, "alerts/n1/locations/l1"), { lat: -9.56, lng: -35.78, accuracy: 10, recordedAt: Timestamp.now() });
      await setDoc(doc(d, "alerts/a1"), { ...alerta(), createdAt: Timestamp.now() });
    });
  });
  it("ela encerra o próprio alerta e a posição sai do documento", async () => {
    await assertFails(updateDoc(doc(db(ana), "alerts/n1"), { status: "closed", closedBy: "sender", closedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db(ana), "alerts/n1"), { ...cancelar, closedBy: "loja" }));
    await assertFails(updateDoc(doc(db(bia), "alerts/n1"), cancelar));
    await assertFails(updateDoc(doc(db(loja), "alerts/n1"), cancelar));
    await assertSucceeds(updateDoc(doc(db(ana), "alerts/n1"), cancelar));
    await assertSucceeds(updateDoc(doc(db(ana), "alerts/a1"), cancelar), "alerta antigo, com fromUid");
    await assertFails(updateDoc(doc(db(ana), "alerts/n1"), { status: "open" }));
  });
  it("depois de encerrado, o ponto e a equipe não veem mais o trajeto", async () => {
    await assertSucceeds(getDoc(doc(db(loja), "alerts/n1/locations/l1")));
    await assertSucceeds(getDoc(doc(db(ze), "alerts/n1/locations/l1")));
    await updateDoc(doc(db(ana), "alerts/n1"), cancelar);
    await assertFails(getDoc(doc(db(loja), "alerts/n1/locations/l1")));
    await assertFails(getDoc(doc(db(ze), "alerts/n1/locations/l1")));
    await assertFails(getDocs(query(collection(db(loja), "alerts/n1/locations"), orderBy("recordedAt", "desc"), limit(1))));
    await assertSucceeds(getDoc(doc(db(ana), "alerts/n1/locations/l1")));
    // O alerta encerrado pelo ponto também fecha o trajeto.
    await updateDoc(doc(db(loja), "alerts/a1"), { status: "closed", outcomeType: "acolhida", closedAt: serverTimestamp() });
    await seed((d) => setDoc(doc(d, "alerts/a1/locations/l1"), { lat: -9.56, lng: -35.78, accuracy: 10, recordedAt: Timestamp.now() }));
    await assertFails(getDoc(doc(db(loja), "alerts/a1/locations/l1")));
  });
});

describe("avaliar o atendimento (issue #185)", () => {
  const { fromUid, fromName, ...semDona } = alerta();
  const nota = (over = {}) => ({ rating: 4, comment: "Fui bem acolhida.", createdAt: serverTimestamp(), ...over });
  beforeEach(async () => {
    await seed(async (d) => {
      await setDoc(doc(d, "alerts/fechado"), { ...semDona, status: "closed", createdAt: Timestamp.now() });
      await setDoc(doc(d, "alertSenders/fechado"), { fromUid: "ana", toType: "company", createdAt: Timestamp.now() });
      await setDoc(doc(d, "alerts/aberto"), { ...semDona, createdAt: Timestamp.now() });
      await setDoc(doc(d, "alertSenders/aberto"), { fromUid: "ana", toType: "company", createdAt: Timestamp.now() });
      await setDoc(doc(d, "alerts/expirado"), { ...semDona, createdAt: Timestamp.fromMillis(Date.now() - 25 * 3600_000) });
      await setDoc(doc(d, "alertSenders/expirado"), { fromUid: "ana", toType: "company", createdAt: Timestamp.now() });
      await setDoc(doc(d, "alerts/contato"), { ...alerta({ toType: "contact", toUid: "bia" }), status: "closed", createdAt: Timestamp.now() });
    });
  });
  it("só quem pediu avalia, depois de encerrado ou expirado, e só o atendimento do ponto", async () => {
    await assertFails(setDoc(doc(db(bia), "alerts/fechado/ratings/sender"), nota()));
    await assertFails(setDoc(doc(db(loja), "alerts/fechado/ratings/sender"), nota()));
    await assertFails(setDoc(doc(db(ana), "alerts/aberto/ratings/sender"), nota()), "ainda aberto");
    await assertFails(setDoc(doc(db(ana), "alerts/contato/ratings/sender"), nota()), "contato não é atendimento");
    await assertFails(setDoc(doc(db(ana), "alerts/fechado/ratings/ana"), nota()), "o ID nunca é o uid dela");
    await assertSucceeds(setDoc(doc(db(ana), "alerts/fechado/ratings/sender"), nota()));
    await assertSucceeds(setDoc(doc(db(ana), "alerts/expirado/ratings/sender"), { rating: 3, createdAt: serverTimestamp() }), "sem comentário");
  });
  it("campos validados e uma avaliação por alerta", async () => {
    await assertFails(setDoc(doc(db(ana), "alerts/fechado/ratings/sender"), nota({ rating: 6 })));
    await assertFails(setDoc(doc(db(ana), "alerts/fechado/ratings/sender"), nota({ rating: 4.5 })));
    await assertFails(setDoc(doc(db(ana), "alerts/fechado/ratings/sender"), nota({ comment: "x".repeat(501) })));
    await assertFails(setDoc(doc(db(ana), "alerts/fechado/ratings/sender"), nota({ fromUid: "ana" })));
    await assertFails(setDoc(doc(db(ana), "alerts/fechado/ratings/sender"), nota({ createdAt: Timestamp.fromMillis(0) })));
    await assertSucceeds(setDoc(doc(db(ana), "alerts/fechado/ratings/sender"), nota()));
    await assertFails(setDoc(doc(db(ana), "alerts/fechado/ratings/sender"), nota({ rating: 1 })), "não troca a nota");
    await assertFails(deleteDoc(doc(db(ana), "alerts/fechado/ratings/sender")));
  });
  it("ela e a coordenação leem; o ponto e a equipe não", async () => {
    await seed((d) => setDoc(doc(d, "alerts/fechado/ratings/sender"), { rating: 5, createdAt: Timestamp.now() }));
    await assertSucceeds(getDoc(doc(db(ana), "alerts/fechado/ratings/sender")));
    await assertSucceeds(getDoc(doc(db(chefe), "alerts/fechado/ratings/sender")));
    await assertFails(getDoc(doc(db(loja), "alerts/fechado/ratings/sender")));
    await assertFails(getDoc(doc(db(ze), "alerts/fechado/ratings/sender")));
    await assertFails(getDocs(collection(db(loja), "alerts/fechado/ratings")));
  });
});

describe("convites de contato", () => {
  const convite = (over = {}) => ({ fromUid: "ana", fromName: "Ana", createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 3600_000), ...over });

  it("cria convite válido e não lista convites", async () => {
    await assertSucceeds(setDoc(doc(db(ana), "invites/ABCDEFGH"), convite()));
    await assertFails(setDoc(doc(db(ana), "invites/abc"), convite()));
    await assertFails(setDoc(doc(db(ana), "invites/ABCDEFGJ"), convite({ expiresAt: Timestamp.fromMillis(Date.now() + 5 * 86400_000) })));
    await assertFails(getDocs(collection(db(bia), "invites")));
  });
  it("contato aceita convite válido, mas não um vencido ou de outra pessoa", async () => {
    await seed(async (d) => {
      await setDoc(doc(d, "invites/ABCDEFGH"), { fromUid: "ana", fromName: "Ana", createdAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(Date.now() + 3600_000) });
      await setDoc(doc(d, "invites/VENCIDO2"), { fromUid: "ana", fromName: "Ana", createdAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(Date.now() - 1000) });
    });
    const aceite = (code) => ({ contactName: "Bia", inviteCode: code, createdAt: serverTimestamp() });
    await assertFails(setDoc(doc(db(bia), "users/ana/contacts/bia"), aceite("VENCIDO2")));
    await assertFails(setDoc(doc(db(loja), "users/ana/contacts/bia"), aceite("ABCDEFGH")));
    await assertSucceeds(setDoc(doc(db(bia), "users/ana/contacts/bia"), aceite("ABCDEFGH")));
  });
});

describe("avaliações", () => {
  const nota = (over = {}) => ({ rating: 5, comment: "Fui bem recebida.", createdAt: serverTimestamp(), ...over });

  it("usuária avalia ponto aprovado uma vez, com nota de 1 a 5", async () => {
    await assertSucceeds(setDoc(doc(db(ana), "points/loja/reviews/ana"), nota()));
    await assertFails(setDoc(doc(db(ana), "points/loja/reviews/ana"), nota({ rating: 6 })));
    await assertFails(setDoc(doc(db(ana), "points/loja/reviews/ana"), nota({ rating: 4.5 })));
  });
  it("não avalia em nome de outra pessoa, ponto pendente ou o próprio estabelecimento", async () => {
    await assertFails(setDoc(doc(db(bia), "points/loja/reviews/ana"), nota()));
    await assertFails(setDoc(doc(db(ana), "points/pendente/reviews/ana"), nota()));
    await assertFails(setDoc(doc(db(loja), "points/loja/reviews/loja"), nota()));
  });
  it("avaliação não é pública", async () => {
    await seed((d) => setDoc(doc(d, "points/loja/reviews/ana"), { rating: 4, createdAt: Timestamp.now() }));
    await assertSucceeds(getDoc(doc(db(loja), "points/loja/reviews/ana")));
    await assertSucceeds(getDoc(doc(db(ana), "points/loja/reviews/ana")));
    await assertFails(getDoc(doc(db(bia), "points/loja/reviews/ana")));
    await assertFails(getDocs(collection(db(null), "points/loja/reviews")));
  });
});

describe("dados gravados só pelo servidor", () => {
  it("app não grava aparelho, localização privada, trajeto nem notificações", async () => {
    await assertFails(setDoc(doc(db(ana), "users/ana/devices/pixel"), { platform: "android", token: "t".repeat(30), updatedAt: serverTimestamp() }));
    await assertFails(getDoc(doc(db(ana), "users/ana/private/location")));
    await assertFails(setDoc(doc(db(ana), "alerts/a1/locations/l1"), { lat: 0, lng: 0 }));
    await assertFails(getDocs(collection(db(ana), "notifications")));
  });
  it("e-mail de recuperação e link de redefinição: ninguém lê nem grava pelo app, nem a dona (issue #154)", async () => {
    await seed(async (d) => {
      await setDoc(doc(d, "users/ana/private/recovery"), { email: "ana@exemplo.test", updatedAt: Timestamp.now() });
      await setDoc(doc(d, "users/ana/private/passwordReset"), { secretHash: "ab", expiresAt: Timestamp.now() });
    });
    for (const who of [ana, bia, null]) {
      await assertFails(getDoc(doc(db(who), "users/ana/private/recovery")));
      await assertFails(getDoc(doc(db(who), "users/ana/private/passwordReset")));
      await assertFails(getDocs(collection(db(who), "users/ana/private")));
    }
    await assertFails(setDoc(doc(db(ana), "users/ana/private/recovery"), { email: "outro@exemplo.test" }));
    await assertFails(setDoc(doc(db(bia), "users/ana/private/recovery"), { email: "bia@exemplo.test" }));
  });
  it("pessoa vê os próprios aparelhos; remetente e destinatário veem o trajeto", async () => {
    await seed(async (d) => {
      await setDoc(doc(d, "users/ana/devices/pixel"), { platform: "android", token: "t".repeat(30), updatedAt: Timestamp.now() });
      await setDoc(doc(d, "alerts/a1"), { ...alerta(), createdAt: Timestamp.now() });
      await setDoc(doc(d, "alerts/a1/locations/l1"), { lat: -9.56, lng: -35.78, accuracy: 10, recordedAt: Timestamp.now() });
    });
    await assertSucceeds(getDoc(doc(db(ana), "users/ana/devices/pixel")));
    await assertFails(getDoc(doc(db(bia), "users/ana/devices/pixel")));
    await assertSucceeds(getDoc(doc(db(loja), "alerts/a1/locations/l1")));
    await assertFails(getDoc(doc(db(bia), "alerts/a1/locations/l1")));
    // O ponto acompanha a aproximação pelo último lote (issue #107).
    const ultimo = (who) => getDocs(query(collection(db(who), "alerts/a1/locations"), orderBy("recordedAt", "desc"), limit(1)));
    await assertSucceeds(ultimo(loja));
    await assertFails(ultimo(bia));
  });
  it("segredo do código de segurança não é lido nem gravado pelo app", async () => {
    await seed((d) => setDoc(doc(d, "pointSecrets/loja"), { secret: "c2VncmVkbw==", createdAt: Timestamp.now() }));
    await assertFails(getDoc(doc(db(loja), "pointSecrets/loja")));
    await assertFails(getDoc(doc(db(ana), "pointSecrets/loja")));
    await assertFails(getDocs(collection(db(loja), "pointSecrets")));
    await assertFails(setDoc(doc(db(loja), "pointSecrets/loja"), { secret: "outro" }));
  });
});

describe("formação dos pontos", () => {
  it("quem tem login lê o protocolo vigente; gabarito e versões arquivadas não", async () => {
    await seed(async (d) => {
      await setDoc(doc(d, "training/current"), { version: 1, modules: [] });
      await setDoc(doc(d, "trainingAnswers/1"), { version: 1, answers: {} });
      await setDoc(doc(d, "trainingVersions/1"), { version: 1, modules: [] });
    });
    await assertSucceeds(getDoc(doc(db(loja), "training/current")));
    await assertFails(getDoc(doc(db(null), "training/current")));
    await assertFails(getDoc(doc(db(loja), "trainingAnswers/1")));
    await assertFails(getDoc(doc(db(loja), "trainingVersions/1")));
    await assertFails(setDoc(doc(db(loja), "training/current"), { version: 2, modules: [] }));
  });
  it("estabelecimento não grava o próprio selo nem eventos", async () => {
    await assertFails(updateDoc(doc(db(loja), "points/loja"), { "training.dueAt": null }));
    await assertFails(setDoc(doc(db(loja), "points/loja/trainingEvents/e1"), { type: "concluida", version: 1 }));
  });
  it("dona e admin leem a trilha; outras pessoas não", async () => {
    await seed((d) => setDoc(doc(d, "points/loja/trainingEvents/e1"), { type: "concluida", version: 1, at: Timestamp.now() }));
    await assertSucceeds(getDoc(doc(db(loja), "points/loja/trainingEvents/e1")));
    await assertSucceeds(getDoc(doc(db({ uid: "chefe", token: {} }), "points/loja/trainingEvents/e1")));
    await assertFails(getDoc(doc(db(ana), "points/loja/trainingEvents/e1")));
  });
  it("alerta só vai para ponto com formação válida", async () => {
    await assertSucceeds(setDoc(doc(db(ana), "alerts/f1"), alerta()));
    await assertFails(setDoc(doc(db(ana), "alerts/f2"), alerta({ toUid: "sem-formacao" })));
    await assertFails(setDoc(doc(db(ana), "alerts/f3"), alerta({ toUid: "vencido" })));
  });
});

describe("coleta em campo", () => {
  const chefe = { uid: "chefe", token: {} };
  const cris = { uid: "cris", token: {} };
  const visita = (over = {}) => ({
    createdBy: "ana", createdByName: "Ana", lat: -9.62, lng: -35.73, accuracy: 12, shopName: "Mercadinho Boa Vista",
    shopType: "mercadinho", hours: "comercial", staff: "2a5", womenOnStaff: "sim", adhesion: 4, notes: "Dona gostou da ideia.",
    visitedAt: Timestamp.now(), status: "pending", createdAt: serverTimestamp(), ...over,
  });
  const seedVisita = (id, over = {}) => seed((d) => setDoc(doc(d, `mappedShops/${id}`), { ...visita(over), createdAt: Timestamp.now() }));
  const conviteLoja = (over = {}) => ({ mappedShopId: "v1", shopName: "Mercadinho", activity: "Mercadinho", createdBy: "bia",
    createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 7 * 86400_000), ...over });

  beforeEach(async () => {
    await seed(async (d) => {
      await setDoc(doc(d, "researchers/ana"), { name: "Ana", grantedBy: "chefe", createdAt: Timestamp.now() });
      await setDoc(doc(d, "researchers/bia"), { name: "Bia", grantedBy: "chefe", createdAt: Timestamp.now() });
      await setDoc(doc(d, "users/cris"), { name: "Cris", role: "user", createdAt: Timestamp.now() });
    });
  });

  it("usuária pede acesso; estabelecimento e pedido em nome de outra não", async () => {
    await assertSucceeds(setDoc(doc(db(cris), "researcherRequests/cris"), { name: "Cris", school: "Escola Estadual", createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db(cris), "researcherRequests/zoe"), { name: "Cris", createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db(loja), "researcherRequests/loja"), { name: "Padaria", createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db(ana), "researcherRequests/ana"), { name: "Ana", createdAt: serverTimestamp() }));
    await assertFails(getDocs(collection(db(cris), "researcherRequests")));
    await assertSucceeds(getDocs(collection(db(chefe), "researcherRequests")));
  });
  it("só admin libera e retira o papel", async () => {
    const papel = (by) => ({ name: "Cris", grantedBy: by, createdAt: serverTimestamp() });
    await assertFails(setDoc(doc(db(cris), "researchers/cris"), papel("cris")));
    await assertFails(setDoc(doc(db(ana), "researchers/cris"), papel("ana")));
    await seed((d) => setDoc(doc(d, "researcherRequests/cris"), { name: "Cris", createdAt: Timestamp.now() }));
    const adminDb = db(chefe);
    const batch = writeBatch(adminDb);
    batch.set(doc(adminDb, "researchers/cris"), papel("chefe"));
    batch.delete(doc(adminDb, "researcherRequests/cris"));
    await assertSucceeds(batch.commit());
    await assertSucceeds(getDoc(doc(db(cris), "researchers/cris")));
    await assertFails(deleteDoc(doc(db(ana), "researchers/bia")));
    await assertSucceeds(deleteDoc(doc(db(chefe), "researchers/cris")));
  });
  it("pesquisadora registra visita válida; outras pessoas não", async () => {
    await assertSucceeds(setDoc(doc(db(ana), "mappedShops/v1"), visita()));
    await assertFails(setDoc(doc(db(cris), "mappedShops/v2"), visita({ createdBy: "cris", createdByName: "Cris" })));
    await assertFails(setDoc(doc(db(chefe), "mappedShops/v3"), visita({ createdBy: "chefe" })));
    await assertFails(setDoc(doc(db(bia), "mappedShops/v4"), visita()));
  });
  it("visita sem dados pessoais nem valores fora da lista", async () => {
    await assertFails(setDoc(doc(db(ana), "mappedShops/v1"), visita({ ownerCpf: "12345678909" })));
    await assertFails(setDoc(doc(db(ana), "mappedShops/v1"), visita({ ownerPhone: "82999999999" })));
    await assertFails(setDoc(doc(db(ana), "mappedShops/v1"), visita({ adhesion: 6 })));
    await assertFails(setDoc(doc(db(ana), "mappedShops/v1"), visita({ shopType: "banco" })));
    await assertFails(setDoc(doc(db(ana), "mappedShops/v1"), visita({ status: "validated" })));
    await assertFails(setDoc(doc(db(ana), "mappedShops/v1"), visita({ visitedAt: Timestamp.fromMillis(Date.now() - 40 * 86400_000) })));
  });
  it("mesmo ID não grava duas vezes (reenvio da fila)", async () => {
    await assertSucceeds(setDoc(doc(db(ana), "mappedShops/v1"), visita()));
    await assertFails(setDoc(doc(db(ana), "mappedShops/v1"), visita()));
  });
  it("comércio mapeado não é público nem visto por usuária comum", async () => {
    await seedVisita("v1");
    await assertFails(getDoc(doc(db(null), "mappedShops/v1")));
    await assertFails(getDoc(doc(db(cris), "mappedShops/v1")));
    await assertFails(getDoc(doc(db(loja), "mappedShops/v1")));
    await assertSucceeds(getDocs(collection(db(bia), "mappedShops")));
    await assertSucceeds(getDocs(collection(db(chefe), "mappedShops")));
  });
  it("validação cruzada: outra pesquisadora ou admin, nunca a autora", async () => {
    await seedVisita("v1");
    await seedVisita("v2");
    const ok = (who, name, status = "validated") => ({ status, validatedBy: who, validatedByName: name, validatedAt: serverTimestamp() });
    await assertFails(updateDoc(doc(db(ana), "mappedShops/v1"), ok("ana", "Ana")));
    await assertFails(updateDoc(doc(db(cris), "mappedShops/v1"), ok("cris", "Cris")));
    await assertFails(updateDoc(doc(db(bia), "mappedShops/v1"), ok("ana", "Ana")));
    await assertFails(updateDoc(doc(db(bia), "mappedShops/v1"), { ...ok("bia", "Bia"), adhesion: 5 }));
    await assertSucceeds(updateDoc(doc(db(bia), "mappedShops/v1"), ok("bia", "Bia")));
    await assertFails(updateDoc(doc(db(chefe), "mappedShops/v1"), ok("chefe", "Admin", "rejected")));
    await assertSucceeds(updateDoc(doc(db(chefe), "mappedShops/v2"), ok("chefe", "Admin", "rejected")));
  });
  it("autora apaga o próprio registro pendente; validado não", async () => {
    await seedVisita("v1");
    await seedVisita("v2", { status: "validated" });
    await assertFails(deleteDoc(doc(db(bia), "mappedShops/v1")));
    await assertSucceeds(deleteDoc(doc(db(ana), "mappedShops/v1")));
    await assertFails(deleteDoc(doc(db(ana), "mappedShops/v2")));
  });
  it("convite só para comércio validado e ligado ao registro", async () => {
    await seedVisita("v1");
    await assertFails(setDoc(doc(db(bia), "shopInvites/ABCDEFGH"), conviteLoja()));
    await seed((d) => updateDoc(doc(d, "mappedShops/v1"), { status: "validated" }));
    await assertFails(setDoc(doc(db(cris), "shopInvites/ABCDEFGH"), conviteLoja({ createdBy: "cris" })));
    await assertFails(setDoc(doc(db(bia), "shopInvites/ABCDEFGH"), conviteLoja({ expiresAt: Timestamp.fromMillis(Date.now() + 40 * 86400_000) })));
    await assertSucceeds(setDoc(doc(db(bia), "shopInvites/ABCDEFGH"), conviteLoja()));
    await assertFails(updateDoc(doc(db(bia), "mappedShops/v1"), { inviteCode: "ZZZZZZZZ" }));
    await assertSucceeds(updateDoc(doc(db(bia), "mappedShops/v1"), { inviteCode: "ABCDEFGH" }));
    await assertFails(getDocs(collection(db(bia), "shopInvites")));
  });
  it("estabelecimento usa o convite uma vez e liga o ponto ao registro", async () => {
    await seedVisita("v1", { status: "validated", inviteCode: "ABCDEFGH" });
    await seed(async (d) => {
      await setDoc(doc(d, "shopInvites/ABCDEFGH"), { ...conviteLoja(), createdAt: Timestamp.now() });
      await setDoc(doc(d, "shopInvites/VENCIDO2"), { ...conviteLoja(), createdAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(Date.now() - 1000) });
      await setDoc(doc(d, "users/loja2"), { name: "Outra", role: "company", createdAt: Timestamp.now() });
    });
    const loja2 = { uid: "loja2", token: {} };
    const uso = (uid) => ({ usedBy: uid, usedAt: serverTimestamp() });
    await assertSucceeds(getDoc(doc(db(loja), "shopInvites/ABCDEFGH")));
    await assertFails(getDoc(doc(db(null), "shopInvites/ABCDEFGH")));
    await assertFails(updateDoc(doc(db(cris), "shopInvites/ABCDEFGH"), uso("cris")));
    await assertFails(updateDoc(doc(db(loja), "shopInvites/VENCIDO2"), uso("loja")));
    await assertFails(updateDoc(doc(db(loja), "mappedShops/v1"), { pointUid: "loja" }));
    await assertSucceeds(updateDoc(doc(db(loja), "shopInvites/ABCDEFGH"), uso("loja")));
    await assertFails(updateDoc(doc(db(loja2), "shopInvites/ABCDEFGH"), uso("loja2")));
    await assertFails(updateDoc(doc(db(loja2), "mappedShops/v1"), { pointUid: "loja2" }));
    await assertFails(updateDoc(doc(db(loja), "mappedShops/v1"), { pointUid: "loja", adhesion: 5 }));
    await assertSucceeds(updateDoc(doc(db(loja), "mappedShops/v1"), { pointUid: "loja" }));
    await assertFails(updateDoc(doc(db(bia), "mappedShops/v1"), { inviteCode: "ABCDEFGH" }));
  });
});

describe("equipe do ponto (issue #111)", () => {
  const convite = (over = {}) => ({ pointUid: "loja", pointName: "Padaria", createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 3600_000), ...over });
  const entrada = (over = {}) => ({ pointUid: "loja", name: "Bia", inviteCode: "EQUPE244", createdAt: serverTimestamp(), ...over });
  const seedConvites = () => seed(async (d) => {
    await setDoc(doc(d, "staffInvites/EQUPE244"), { pointUid: "loja", pointName: "Padaria", createdAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(Date.now() + 3600_000) });
    await setDoc(doc(d, "staffInvites/VENCIDO2"), { pointUid: "loja", pointName: "Padaria", createdAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(Date.now() - 1000) });
  });

  it("só a dona de um ponto cria convite para a equipe, com validade curta", async () => {
    await assertSucceeds(setDoc(doc(db(loja), "staffInvites/EQUPE244"), convite()));
    await assertFails(setDoc(doc(db(loja), "staffInvites/EQUPE245"), convite({ expiresAt: Timestamp.fromMillis(Date.now() + 5 * 86400_000) })));
    await assertFails(setDoc(doc(db(ana), "staffInvites/EQUPE246"), convite({ pointUid: "ana" })));
    await assertFails(setDoc(doc(db(ana), "staffInvites/EQUPE247"), convite()));
    await assertFails(getDocs(collection(db(bia), "staffInvites")));
  });
  it("funcionária entra com convite válido, mas não com vencido, de outro ponto ou em nome de outra pessoa", async () => {
    await seedConvites();
    await assertFails(setDoc(doc(db(bia), "staff/bia"), entrada({ inviteCode: "VENCIDO2" })));
    await assertFails(setDoc(doc(db(bia), "staff/bia"), entrada({ pointUid: "pendente" })));
    await assertFails(setDoc(doc(db(ana), "staff/bia"), entrada()));
    await assertFails(setDoc(doc(db(loja), "staff/loja"), entrada({ name: "Padaria" })));
    await assertSucceeds(setDoc(doc(db(bia), "staff/bia"), entrada()));
  });
  it("quem já está numa equipe não troca de ponto sozinho, e ninguém se remove pelo app", async () => {
    await seedConvites();
    await assertFails(setDoc(doc(db(rui), "staff/rui"), entrada({ name: "Rui" })));
    await assertFails(deleteDoc(doc(db(loja), "staff/ze")));
    await assertFails(deleteDoc(doc(db(ze), "staff/ze")));
  });
  it("a dona lista a própria equipe; outro ponto não", async () => {
    await assertSucceeds(getDocs(query(collection(db(loja), "staff"), where("pointUid", "==", "loja"))));
    await assertFails(getDocs(query(collection(db(loja), "staff"), where("pointUid", "==", "pendente"))));
    await assertFails(getDocs(collection(db(loja), "staff")));
    await assertSucceeds(getDoc(doc(db(ze), "staff/ze")));
    await assertFails(getDoc(doc(db(rui), "staff/ze")));
  });
  it("equipe lê o próprio ponto, mas não edita nem lê outros pontos", async () => {
    await assertSucceeds(getDoc(doc(db(rui), "points/pendente")));
    await assertFails(updateDoc(doc(db(rui), "points/pendente"), { name: "Outro nome" }));
    await assertFails(getDoc(doc(db(ze), "points/pendente")));
    await assertFails(getDoc(doc(db(ze), "points/loja/trainingEvents/e1")));
  });
  it("equipe vê e atende os alertas do ponto, inclusive em consulta, e o trajeto", async () => {
    await seed(async (d) => {
      await setDoc(doc(d, "alerts/a1"), { ...alerta(), createdAt: Timestamp.now() });
      await setDoc(doc(d, "alerts/a1/locations/l1"), { lat: -9.56, lng: -35.78, accuracy: 10, recordedAt: Timestamp.now() });
    });
    await assertSucceeds(getDocs(query(collection(db(loja), "alerts"), where("toUid", "==", "loja"))));
    await assertSucceeds(getDocs(query(collection(db(ana), "alerts"), where("fromUid", "==", "ana"))));
    await assertSucceeds(getDoc(doc(db(ze), "alerts/a1")));
    await assertSucceeds(getDocs(query(collection(db(ze), "alerts"), where("toUid", "==", "loja"), where("toType", "==", "company"))));
    await assertSucceeds(getDoc(doc(db(ze), "alerts/a1/locations/l1")));
    await assertSucceeds(updateDoc(doc(db(ze), "alerts/a1"), { status: "acknowledged" }));
    await assertFails(getDoc(doc(db(rui), "alerts/a1")));
    await assertFails(getDocs(query(collection(db(rui), "alerts"), where("toUid", "==", "loja"), where("toType", "==", "company"))));
  });
  it("equipe não lê alerta pessoal da dona como contato de confiança", async () => {
    await seed((d) => setDoc(doc(d, "alerts/c1"), { ...alerta({ toType: "contact" }), createdAt: Timestamp.now() }));
    await assertSucceeds(getDoc(doc(db(loja), "alerts/c1")));
    await assertFails(getDoc(doc(db(ze), "alerts/c1")));
  });
  it("quem foi removida perde o acesso", async () => {
    await seed(async (d) => {
      await setDoc(doc(d, "alerts/a1"), { ...alerta(), createdAt: Timestamp.now() });
      await deleteDoc(doc(d, "staff/ze"));
    });
    await assertFails(getDoc(doc(db(ze), "alerts/a1")));
    await assertFails(getDocs(query(collection(db(ze), "alerts"), where("toUid", "==", "loja"), where("toType", "==", "company"))));
    await assertFails(updateDoc(doc(db(ze), "alerts/a1"), { status: "acknowledged" }));
  });
  it("formação por pessoa: só a API grava; a pessoa, a dona e admins leem", async () => {
    await seed((d) => setDoc(doc(d, "points/loja/trainees/ze"), { version: 1, completedAt: Timestamp.now(), score: 90 }));
    await assertSucceeds(getDoc(doc(db(ze), "points/loja/trainees/ze")));
    await assertSucceeds(getDoc(doc(db(loja), "points/loja/trainees/ze")));
    await assertSucceeds(getDoc(doc(db(chefe), "points/loja/trainees/ze")));
    await assertFails(getDoc(doc(db(rui), "points/loja/trainees/ze")));
    await assertFails(setDoc(doc(db(ze), "points/loja/trainees/ze"), { version: 2, completedAt: Timestamp.now(), score: 100 }));
  });
});

describe("credenciamento (issue #112)", () => {
  it("decisões são só da API; a dona e admins leem", async () => {
    await seed((d) => setDoc(doc(d, "points/pendente/decisions/d1"), { status: "bloqueado", reason: "Sem visita.", adminUid: "chefe", at: Timestamp.now() }));
    await assertSucceeds(getDoc(doc(db({ uid: "pendente", token: {} }), "points/pendente/decisions/d1")));
    await assertSucceeds(getDocs(collection(db(chefe), "points/pendente/decisions")));
    await assertFails(getDoc(doc(db(rui), "points/pendente/decisions/d1")));
    await assertFails(getDoc(doc(db(ana), "points/pendente/decisions/d1")));
    await assertFails(setDoc(doc(db(chefe), "points/pendente/decisions/d2"), { status: "liberado" }));
    await assertFails(updateDoc(doc(db(chefe), "points/pendente/decisions/d1"), { reason: "Outro" }));
  });
  it("admin vê o nome de quem cadastrou, mas não lista perfis", async () => {
    await assertSucceeds(getDoc(doc(db(chefe), "users/loja")));
    await assertFails(getDocs(collection(db(chefe), "users")));
    await assertFails(getDoc(doc(db(loja), "users/ana")));
  });
});

describe("território (issue #119)", () => {
  it("ponto e visita de campo gravam o território, só com id válido", async () => {
    await seed((d) => setDoc(doc(d, "users/nova-loja"), { name: "Nova", role: "company", createdAt: Timestamp.now() }));
    const nova = { uid: "nova-loja", token: {} };
    const base = { name: "Nova", lat: -9.5, lng: -35.7, status: "pending", createdAt: serverTimestamp() };
    await assertFails(setDoc(doc(db(nova), "points/nova-loja"), { ...base, territory: "Maceió Centro" }));
    await assertSucceeds(setDoc(doc(db(nova), "points/nova-loja"), { ...base, territory: "maceio-parte-alta" }));
    await assertSucceeds(updateDoc(doc(db(nova), "points/nova-loja"), { territory: "arapiraca-teste" }));
    await seed((d) => setDoc(doc(d, "researchers/ana"), { name: "Ana", grantedBy: "chefe", createdAt: Timestamp.now() }));
    const visita = { createdBy: "ana", createdByName: "Ana", lat: -9.62, lng: -35.73, shopType: "mercadinho", hours: "comercial", staff: "2a5",
      womenOnStaff: "sim", adhesion: 4, visitedAt: Timestamp.now(), status: "pending", createdAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(db(ana), "mappedShops/t1"), { ...visita, territory: "maceio-parte-alta" }));
    await assertFails(setDoc(doc(db(ana), "mappedShops/t2"), { ...visita, territory: 42 }));
  });
});

describe("indicadores (issue #116)", () => {
  it("\"Estou atendendo\" grava a hora do servidor uma vez só", async () => {
    await seed((d) => setDoc(doc(d, "alerts/a1"), { ...alerta(), createdAt: Timestamp.now() }));
    await assertFails(updateDoc(doc(db(loja), "alerts/a1"), { status: "acknowledged", acknowledgedAt: Timestamp.fromMillis(0) }));
    await assertFails(updateDoc(doc(db(loja), "alerts/a1"), { status: "open", acknowledgedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db(loja), "alerts/a1"), { status: "acknowledged", acknowledgedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db(loja), "alerts/a1"), { acknowledgedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db(loja), "alerts/a1"), { status: "closed", outcomeType: "acolhida", closedAt: serverTimestamp() }));
  });
  it("contadores de uso são só do servidor", async () => {
    await assertFails(setDoc(doc(db(ana), "usageDaily/2026-12-08_maceio-parte-alta"), { mapOpens: 1 }));
    await assertFails(getDoc(doc(db(chefe), "usageDaily/2026-12-08_maceio-parte-alta")));
  });
});

describe("questionário de usabilidade (issue #117)", () => {
  const resposta = (over = {}) => ({ profile: "usuaria", appVersion: "0.3.0", territory: "maceio-parte-alta", answers: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2],
    liked: "Fácil de achar o ponto.", createdAt: serverTimestamp(), ...over });

  it("quem tem conta responde, sem nada que a identifique", async () => {
    await assertSucceeds(setDoc(doc(db(ana), "usabilitySurveys/r1"), resposta()));
    const { liked, ...semElogio } = resposta({ profile: "estabelecimento", improve: "Letra maior." });
    await assertSucceeds(setDoc(doc(db(loja), "usabilitySurveys/r2"), semElogio));
    await assertFails(setDoc(doc(db(null), "usabilitySurveys/r3"), resposta()));
    await assertFails(setDoc(doc(db(semPerfil), "usabilitySurveys/r4"), resposta()));
    await assertFails(setDoc(doc(db(ana), "usabilitySurveys/r5"), resposta({ uid: "ana" })));
    await assertFails(setDoc(doc(db(ana), "usabilitySurveys/r6"), resposta({ name: "Ana" })));
  });
  it("o perfil tem de bater com a conta", async () => {
    await assertFails(setDoc(doc(db(ana), "usabilitySurveys/p1"), resposta({ profile: "estabelecimento" })));
    await assertFails(setDoc(doc(db(loja), "usabilitySurveys/p2"), resposta()));
    await assertFails(setDoc(doc(db(ana), "usabilitySurveys/p3"), resposta({ profile: "estudante" })));
    await seed((d) => setDoc(doc(d, "researchers/ana"), { name: "Ana", grantedBy: "chefe", createdAt: Timestamp.now() }));
    await assertSucceeds(setDoc(doc(db(ana), "usabilitySurveys/p4"), resposta({ profile: "estudante" })));
    // Equipe do ponto responde como estabelecimento.
    await assertSucceeds(setDoc(doc(db(ze), "usabilitySurveys/p5"), resposta({ profile: "estabelecimento" })));
  });
  it("respostas: 10 itens de 1 a 5", async () => {
    await assertFails(setDoc(doc(db(ana), "usabilitySurveys/x1"), resposta({ answers: [4, 2, 4, 2, 4, 2, 4, 2, 4] })));
    await assertFails(setDoc(doc(db(ana), "usabilitySurveys/x2"), resposta({ answers: [4, 2, 4, 2, 4, 2, 4, 2, 4, 6] })));
    await assertFails(setDoc(doc(db(ana), "usabilitySurveys/x3"), resposta({ answers: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2.5] })));
    await assertFails(setDoc(doc(db(ana), "usabilitySurveys/x4"), resposta({ liked: "x".repeat(501) })));
    await assertFails(setDoc(doc(db(ana), "usabilitySurveys/x5"), resposta({ createdAt: Timestamp.fromMillis(0) })));
  });
  it("ninguém lê, edita nem apaga pelo app (nem a equipe)", async () => {
    await seed((d) => setDoc(doc(d, "usabilitySurveys/r1"), { ...resposta(), createdAt: Timestamp.now() }));
    await assertFails(getDoc(doc(db(ana), "usabilitySurveys/r1")));
    await assertFails(getDoc(doc(db(chefe), "usabilitySurveys/r1")));
    await assertFails(getDocs(collection(db(chefe), "usabilitySurveys")));
    await assertFails(updateDoc(doc(db(ana), "usabilitySurveys/r1"), { answers: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }));
    await assertFails(deleteDoc(doc(db(chefe), "usabilitySurveys/r1")));
  });
});
