import type { IncomingAlert } from "@/features/alerts/domain/types";
import { countByFilter, requestsIn } from "../domain/partnerTabs";

const alert = (id: string, status: IncomingAlert["status"], toType: IncomingAlert["toType"] = "company") => ({ id, status, toType }) as IncomingAlert;

describe("solicitações do estabelecimento", () => {
  const alerts = [alert("a", "open"), alert("b", "acknowledged"), alert("c", "closed"), alert("d", "open", "contact")];
  it("separa por etapa e ignora alertas de contato de confiança", () => {
    expect(requestsIn(alerts, "abertas").map((a) => a.id)).toEqual(["a"]);
    expect(requestsIn(alerts, "andamento").map((a) => a.id)).toEqual(["b"]);
    expect(requestsIn(alerts, "concluidas").map((a) => a.id)).toEqual(["c"]);
    expect(countByFilter(alerts)).toEqual({ abertas: 1, andamento: 1, concluidas: 1 });
  });
});
