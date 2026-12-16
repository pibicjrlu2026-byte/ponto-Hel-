import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { FieldworkRejectedError, type FieldworkRejection } from "../../../src/modules/fieldwork/fieldworkError.js";
import { FirestoreFieldworkStore } from "../../../src/modules/fieldwork/infra/firestoreFieldworkStore.js";
import { ListPreparingShops, ListShopStages } from "../../../src/modules/fieldwork/listShopStages.js";
import { EMAIL_VERIFICATION_REQUIRED, publicStage, shopStage, type ShopFacts } from "../../../src/modules/fieldwork/stage.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";

let now: number;
let fake: FakeFirestore;
const clock = { now: () => now };
const rejected = (reason: FieldworkRejection) => (e: unknown) => e instanceof FieldworkRejectedError && e.reason === reason;

const shop = (extra: Record<string, unknown> = {}) => ({
  createdBy: "bia",
  createdByName: "Bia",
  shopName: "Padaria Sol",
  neighborhood: "Farol",
  status: "pending",
  createdAt: Timestamp.fromMillis(NOW - 1000),
  ...extra,
});

beforeEach(() => {
  now = NOW;
  fake = new FakeFirestore(() => now);
  fake.store.set("researchers/bia", { name: "Bia" });
  fake.store.set("researchers/caio", { name: "Caio" });
  fake.store.set("mappedShops/s1", shop());
});

const store = () => new FirestoreFieldworkStore(fake.asFirestore());

const facts = (f: Partial<ShopFacts>): ShopFacts => ({ visitStatus: "pending", pointUid: null, emailVerified: false, point: null, ...f });
const trained = { version: 1, completedAt: NOW - 1000, score: 90, dueAt: null };

describe("etapa do comércio mapeado", () => {
  it("segue do cadastro até o mapa", () => {
    assert.equal(shopStage(facts({}), NOW), "sem_conta");
    // Versão de teste: sem e-mail confirmado, já vai para o cadastro do ponto.
    assert.equal(shopStage(facts({ pointUid: "p" }), NOW), EMAIL_VERIFICATION_REQUIRED ? "confirmando_email" : "cadastrando_ponto");
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true }), NOW), "cadastrando_ponto");
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true, point: { status: "pending", training: null } }), NOW), "em_formacao");
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true, point: { status: "pending", training: trained } }), NOW), "aguardando_aprovacao");
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true, point: { status: "liberado", training: trained } }), NOW), "no_mapa");
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true, point: { status: "bloqueado", training: trained } }), NOW), "nao_aprovado");
    assert.equal(shopStage(facts({ visitStatus: "rejected" }), NOW), "dados_recusados");
  });

  it("liberado com a formação vencida volta para a formação", () => {
    const expired = { ...trained, dueAt: NOW - 1 };
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true, point: { status: "liberado", training: expired } }), NOW), "em_formacao");
  });

  it("a lista pública esconde quem está no mapa, recusado ou bloqueado", () => {
    assert.equal(publicStage("no_mapa"), null);
    assert.equal(publicStage("dados_recusados"), null);
    assert.equal(publicStage("nao_aprovado"), null);
    assert.equal(publicStage("sem_conta"), "cadastrado");
    assert.equal(publicStage("cadastrando_ponto"), "criando_conta");
  });
});

describe("etapas para a equipe e lista pública", () => {
  beforeEach(() => {
    fake.store.set("mappedShops/s2", shop({ shopName: "Farmácia Lua", neighborhood: "Gruta", status: "validated", pointUid: "lua" }));
    fake.store.set("users/lua", { role: "company", emailVerifiedAt: Timestamp.fromMillis(NOW) });
    fake.store.set("points/lua", { status: "pending", name: "Farmácia Lua" });
    fake.store.set("mappedShops/s3", shop({ shopName: "Mercado Mar", pointUid: "mar" }));
    fake.store.set("users/mar", { role: "company", emailVerifiedAt: Timestamp.fromMillis(NOW) });
    fake.store.set("points/mar", { status: "liberado", name: "Mercado Mar", training: { version: 1, completedAt: Timestamp.fromMillis(NOW - 1000), score: 90 } });
    fake.store.set("mappedShops/s4", shop({ shopName: "Loja Recusada", status: "rejected" }));
    fake.store.set("mappedShops/s5", shop({ shopName: undefined }));
    fake.store.set("mappedShops/s6", shop({ createdAt: Timestamp.fromMillis(NOW - 5000) }));
  });

  it("a equipe vê a etapa de cada registro", async () => {
    const rows = await new ListShopStages(store(), clock).execute("caio");
    const byId = Object.fromEntries(rows.map((r) => [r.id, r.stage]));
    assert.equal(byId.s1, "sem_conta");
    assert.equal(byId.s2, "em_formacao");
    assert.equal(byId.s3, "no_mapa");
    assert.equal(byId.s4, "dados_recusados");
    await assert.rejects(new ListShopStages(store(), clock).execute("ana"), rejected("not_field_team"));
  });

  it("a lista pública mostra só nome, bairro e etapa de quem está a caminho, sem repetir", async () => {
    const shops = await new ListPreparingShops(store(), clock).execute();
    assert.deepEqual(shops, [
      { name: "Padaria Sol", neighborhood: "Farol", stage: "cadastrado", label: "Cadastrado pela equipe" },
      { name: "Farmácia Lua", neighborhood: "Gruta", stage: "em_formacao", label: "Em formação" },
    ]);
    for (const s of shops) assert.deepEqual(Object.keys(s).sort(), ["label", "name", "neighborhood", "stage"]);
  });
});
