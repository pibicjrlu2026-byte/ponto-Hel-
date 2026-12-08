import { requestHelp } from "@/services/alerting";
import { api, ApiError } from "@/data/api";
import { sendAlerts } from "@/data/alerts";
import { listContacts } from "@/data/contacts";
import { startTracking } from "@/services/tracking";

jest.mock("expo-crypto", () => ({ randomUUID: () => "pedido-uuid-0001" }));
jest.mock("@/data/api", () => {
  class MockApiError extends Error {
    mockStatus: number;
    constructor(code: number, message: string) {
      super(message);
      this.mockStatus = code;
      Object.defineProperty(this, "status", { get: () => this.mockStatus });
    }
  }
  return { ApiError: MockApiError, api: { alert: jest.fn() } };
});
jest.mock("@/data/alerts", () => ({ sendAlerts: jest.fn() }));
jest.mock("@/data/contacts", () => ({ listContacts: jest.fn() }));
jest.mock("@/services/tracking", () => ({ startTracking: jest.fn() }));

const coords = { latitude: -9.56, longitude: -35.78 };
const base = { uid: "ana", name: "Ana", coords, nearestPointId: "loja" };

beforeEach(() => jest.clearAllMocks());

describe("requestHelp", () => {
  it("usa a API e começa a compartilhar o trajeto", async () => {
    (api.alert as jest.Mock).mockResolvedValue({ sent: 2, repeated: 0, nearestPointId: "loja" });
    await expect(requestHelp(base)).resolves.toEqual({ sent: 2, failed: 0, via: "servidor" });
    expect(api.alert).toHaveBeenCalledWith(expect.objectContaining({ key: "pedido-uuid-0001", contacts: true, nearestPoint: true }));
    expect(startTracking).toHaveBeenCalled();
    expect(sendAlerts).not.toHaveBeenCalled();
  });
  it("cai para o Firestore se a API estiver fora", async () => {
    (api.alert as jest.Mock).mockRejectedValue(new ApiError(0, "offline"));
    (listContacts as jest.Mock).mockResolvedValue([{ uid: "bia" }]);
    (sendAlerts as jest.Mock).mockResolvedValue({ sent: 2, failed: 0 });
    await expect(requestHelp(base)).resolves.toEqual({ sent: 2, failed: 0, via: "direto" });
    const call = (sendAlerts as jest.Mock).mock.calls[0][0];
    expect(call.targets).toEqual([{ type: "company", uid: "loja" }, { type: "contact", uid: "bia" }]);
    expect([call.newId(), call.newId()]).toEqual(["pedido-uuid-0001_loja", "pedido-uuid-0001_bia"]);
  });
  it("respeita o 404 do servidor (ninguém para avisar)", async () => {
    (api.alert as jest.Mock).mockRejectedValue(new ApiError(404, "ninguém"));
    await expect(requestHelp(base)).resolves.toEqual({ sent: 0, failed: 0, via: "servidor" });
    expect(sendAlerts).not.toHaveBeenCalled();
  });
  it("sem localização vai direto e sem destinatário não envia nada", async () => {
    (listContacts as jest.Mock).mockResolvedValue([]);
    await expect(requestHelp({ ...base, coords: null, nearestPointId: null })).resolves.toEqual({ sent: 0, failed: 0, via: "direto" });
    expect(api.alert).not.toHaveBeenCalled();
  });
});
