import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PrefixInviteRoleResolver } from "../../../src/modules/invites/inviteRoleResolver.js";
import { newHumanAccessCode } from "../../../src/shared/humanAccessCode.js";

describe("códigos curtos de convite", () => {
  const resolver = new PrefixInviteRoleResolver();
  it("gera códigos de oito caracteres sem símbolos ambíguos e identifica o papel pelo prefixo", () => {
    const researcher = newHumanAccessCode("PH");
    const admin = newHumanAccessCode("AD");
    assert.match(researcher, /^PH[A-HJ-NP-Z2-9]{6}$/);
    assert.match(admin, /^AD[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(resolver.resolve(researcher)?.kind, "researcher");
    assert.equal(resolver.resolve(admin)?.kind, "admin");
  });
  it("aceita os códigos antigos ainda válidos e recusa formatos inválidos", () => {
    assert.equal(resolver.resolve("PH-7K2M-9QXA-BCDE")?.kind, "researcher");
    assert.equal(resolver.resolve("AD-7K2M-9QXA-BCDE")?.kind, "admin");
    for (const bad of ["PHO23456", "PH12345", "XX234567", "PH012345", 12345678, null]) assert.equal(resolver.resolve(bad), null);
  });
  it("reduz colisões com códigos diferentes em uma emissão curta", () => {
    const issued = new Set(Array.from({ length: 500 }, () => newHumanAccessCode("PH")));
    assert.equal(issued.size, 500);
  });
});
