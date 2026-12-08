import { InviteError } from "@/features/contacts/domain/invite";
import { checkStaffInvite, sortByName } from "../domain/team";

const NOW = Date.parse("2026-12-08T12:00:00.000Z");
const invite = { pointUid: "loja", pointName: "Padaria", createdAt: new Date(NOW), expiresAt: new Date(NOW + 3600_000) };

describe("convite para a equipe do ponto (issue #111)", () => {
  it("aceita convite válido de outro ponto", () => {
    expect(checkStaffInvite(invite, "ze", NOW)).toBe(invite);
  });
  it("recusa código inexistente, vencido ou do próprio ponto com mensagem clara", () => {
    expect(() => checkStaffInvite(null, "ze", NOW)).toThrow(InviteError);
    expect(() => checkStaffInvite({ ...invite, expiresAt: new Date(NOW - 1) }, "ze", NOW)).toThrow("Código vencido. Peça um novo.");
    expect(() => checkStaffInvite(invite, "loja", NOW)).toThrow(/do seu ponto/);
  });
  it("lista a equipe em ordem alfabética", () => {
    expect(sortByName([{ uid: "2", name: "Zé" }, { uid: "1", name: "Ângela" }, { uid: "3", name: "Bia" }]).map((m) => m.name)).toEqual(["Ângela", "Bia", "Zé"]);
  });
});
