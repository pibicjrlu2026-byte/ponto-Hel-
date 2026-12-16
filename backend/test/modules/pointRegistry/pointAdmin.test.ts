import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toProblemResponse } from "../../../src/app/errorMapper.js";
import { AccreditationRejectedError } from "../../../src/modules/accreditation/accreditationError.js";
import { FirestoreInternalPointRepository, MappedPlacesProvider } from "../../../src/modules/pointRegistry/infra/firestorePointAdmin.js";
import { FirestoreRegistryStore } from "../../../src/modules/pointRegistry/infra/firestoreRegistryStore.js";
import { PointAdminService } from "../../../src/modules/pointRegistry/pointAdmin.js";
import { ListRegistry } from "../../../src/modules/pointRegistry/registry.js";
import { HttpError } from "../../../src/shared/http/httpError.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";

const NOW = 1_800_000_000_000;
const access = { isAdmin: async (u: string) => u === "adm", isStaff: async () => true };
const setup = () => {
  const db = new FakeFirestore(() => NOW);
  db.store.set("points/comconta", { name: "Padaria", status: "liberado" });
  db.store.set("users/comconta", { name: "Padaria", role: "company" });
  db.store.set("points/semconta", { name: "Farmácia", status: "bloqueado" });
  db.store.set("points/resto", { training: {} });
  db.store.set("mappedShops/visita-0001", { shopName: "Mercadinho", createdBy: "ana" });
  const fs = db.asFirestore();
  return { db, admin: new PointAdminService(access, new FirestoreInternalPointRepository(fs), new MappedPlacesProvider(fs), { now: () => NOW }), list: new ListRegistry(access, new FirestoreRegistryStore(fs)) };
};
const fails = (status: number, code?: string) => (e: unknown) => e instanceof HttpError && e.status === status && e.extra.code === code;

describe("edição de ponto pela administração", () => {
  it("todo ponto que aparece na lista pode ser editado, mesmo sem conta de acesso", async () => {
    const s = setup();
    const { items } = await s.list.execute("adm", { page: 1, limit: 50 });
    const points = items.filter((i) => i.kind === "point");
    assert.deepEqual(points.map((p) => p.id).sort(), ["comconta", "semconta"]);
    for (const p of points) assert.deepEqual(await s.admin.update("adm", p.id, { address: "Rua B" }), ["address"]);
    assert.equal(s.db.store.get("points/semconta")?.address, "Rua B");
    assert.equal(s.db.store.has("users/semconta"), false);
  });
  it("muda o nome da conta junto e registra quem mudou", async () => {
    const s = setup();
    await s.admin.update("adm", "comconta", { name: " Padaria Nova " });
    assert.equal(s.db.store.get("points/comconta")?.name, "Padaria Nova");
    assert.equal(s.db.store.get("users/comconta")?.name, "Padaria Nova");
    const audit = [...s.db.store].filter(([path]) => path.startsWith("adminAudit/")).map(([, d]) => d);
    assert.deepEqual(audit.map((a) => [a.actorUid, a.targetUid, a.fields]), [["adm", "comconta", ["point.name"]]]);
  });
  it("diz se o ponto não existe na base ou se é só um lugar mapeado", async () => {
    const s = setup();
    for (const id of ["sumiu", "resto", "a/b", "", undefined, 3]) await assert.rejects(s.admin.update("adm", id, { name: "X" }), fails(404, "POINT_NOT_FOUND_IN_DATABASE"), String(id));
    await assert.rejects(s.admin.update("adm", "visita-0001", { name: "X" }), fails(404, "EXTERNAL_GEOGRAPHIC_POINT"));
    await assert.rejects(s.list.one("adm", "resto"), fails(404, "POINT_NOT_FOUND_IN_DATABASE"));
    assert.equal(s.db.store.get("points/resto")?.name, undefined);
  });
  it("o ponto removido durante a edição não é recriado", async () => {
    const s = setup();
    const repo = new FirestoreInternalPointRepository(s.db.asFirestore());
    s.db.store.delete("points/semconta");
    assert.equal(await repo.update("semconta", { name: "X" }, { uid: "adm", at: NOW }), false);
    assert.equal(s.db.store.has("points/semconta"), false);
  });
  it("só a administração edita, e com dados no formato certo", async () => {
    const s = setup();
    await assert.rejects(s.admin.update("ana", "comconta", { name: "X" }), fails(403));
    const schedule = [{ days: [1, 2], open: "08:00", close: "18:00" }];
    for (const bad of [null, [], {}, { name: " " }, { status: "liberado" }, { phone: 3 }, { schedule }, { lat: -9.6 }, { lat: 95, lng: 0 }, { hours: "x", schedule: [{ days: [], open: "08:00", close: "18:00" }] }])
      await assert.rejects(s.admin.update("adm", "comconta", bad), fails(422), JSON.stringify(bad));
    assert.deepEqual(await s.admin.update("adm", "comconta", { hours: "Seg e Ter", schedule, lat: -9.6, lng: -35.7 }), ["hours", "lat", "lng", "schedule"]);
  });
  it("a resposta leva o código, também quando a decisão não acha o ponto", async () => {
    const res = toProblemResponse(new AccreditationRejectedError("point_not_found"));
    const body = (await res.json()) as { code: string; title: string };
    assert.deepEqual([res.status, body.code], [404, "POINT_NOT_FOUND_IN_DATABASE"]);
  });
});
