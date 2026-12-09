import { EMERGENCY_NUMBER } from "@/features/emergency/emergencyNumber";
import { HELP_FAILED, HELP_FAILED_ANNOUNCEMENT } from "../domain/helpMessages";

describe("falha no envio do alerta (issue #157)", () => {
  it("diz que não foi enviado e oferece o 190", () => {
    expect(HELP_FAILED.title).toMatch(/não conseguimos enviar/i);
    expect(HELP_FAILED.message).toContain(EMERGENCY_NUMBER);
    expect(HELP_FAILED_ANNOUNCEMENT).toMatch(/não enviado/i);
    expect(HELP_FAILED_ANNOUNCEMENT).toContain(EMERGENCY_NUMBER);
  });
});
