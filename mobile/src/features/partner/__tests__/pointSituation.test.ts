import { pointSituation } from "../domain/pointForm";

describe("situação do ponto no início", () => {
  it("só diz que está ativo quando aparece mesmo no mapa", () => {
    expect(pointSituation("liberado", "em_dia")).toMatchObject({ badge: "Ponto de Acolhimento ativo", live: true });
    expect(pointSituation("liberado", "atualizacao_pendente")).toMatchObject({ badge: "Ativo · formação pendente", live: true });
    expect(pointSituation("liberado", "nao_iniciada")).toMatchObject({ badge: "Falta a formação", live: false });
    expect(pointSituation("liberado", "vencida")).toMatchObject({ badge: "Formação vencida", live: false });
    expect(pointSituation("liberado", "em_dia", false)).toMatchObject({ badge: "Falta a localização", live: false });
    // Enquanto a formação não carrega, não promete nada.
    expect(pointSituation("liberado", null).badge).toBe("Cadastro aprovado");
    expect(pointSituation("bloqueado", "em_dia").live).toBe(false);
    expect(pointSituation(null, null).badge).toBe("Cadastro em análise");
  });
});
