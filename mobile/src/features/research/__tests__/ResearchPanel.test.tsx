import { act } from "react";
import { createRoot } from "test-renderer";
import { useOps } from "../hooks/useOps";
import { ResearchPanel } from "../components/ResearchPanel";

jest.mock("@/features/account/components/AccountMenu", () => ({ AccountMenu: () => null }));
jest.mock("@/shared/ui/BottomTabs", () => ({
  BottomTabs: ({ tabs, onChange }: { tabs: { id: string }[]; onChange: (id: string) => void }) => {
    const React = jest.requireActual<typeof import("react")>("react");
    const { Pressable } = jest.requireActual<typeof import("react-native")>("react-native");
    return React.createElement(
      "TestBottomTabs",
      null,
      ...tabs.map(({ id }) => React.createElement(Pressable, { key: id, testID: `nav-${id}`, onPress: () => onChange(id) })),
    );
  },
}));
jest.mock("../hooks/useCancellations", () => ({ useCancellations: () => ({ items: [], error: false, reload: jest.fn(), review: jest.fn() }) }));
jest.mock("../hooks/useOps", () => ({ useOps: jest.fn() }));
jest.mock("../components/OpsCard", () => ({
  OpsAlert: (props: object) => jest.requireActual<typeof import("react")>("react").createElement("TestOpsAlert", props),
}));
jest.mock("@/features/registry/components/RegistryTab", () => ({
  RegistryTab: (props: object) => jest.requireActual<typeof import("react")>("react").createElement("TestRegistryTab", props),
}));
jest.mock("../components/ProtocolsTab", () => ({
  ProtocolsTab: () => jest.requireActual<typeof import("react")>("react").createElement("TestProtocolsTab"),
}));
jest.mock("../components/ReportTab", () => ({
  ReportTab: () => jest.requireActual<typeof import("react")>("react").createElement("TestReportTab"),
}));
jest.mock("../components/BaseTab", () => ({
  BaseTab: () => jest.requireActual<typeof import("react")>("react").createElement("TestBaseTab"),
}));
jest.mock("@/features/userAdmin/components/UsersAdmin", () => ({
  UsersAdmin: ({ view }: { view: string }) => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement("TestUsersAdmin", { view });
  },
}));

const ops = {
  report: { errors24h: 1, completed24h: 0, events: [] },
  error: false,
  reload: jest.fn(async () => undefined),
  review: jest.fn(async () => undefined),
  unseen: 1,
  markViewed: jest.fn(),
};

async function render(admin = true) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<ResearchPanel admin={admin} />));
  return root;
}

async function press(tree: ReturnType<typeof createRoot>["container"], testID: string) {
  const node = tree.queryAll((item) => item.props.testID === testID)[0];
  const handler = node?.props.onPress ?? node?.props.onClick;
  if (typeof handler !== "function") throw new Error(`Ação não encontrada: ${testID}`);
  await act(async () => handler());
}

const all = (root: ReturnType<typeof createRoot>, type: string) => root.container.queryAll((node) => node.type === type);
const tabs = (root: ReturnType<typeof createRoot>) => root.container.queryAll((node) => /^nav-/.test(String(node.props.testID ?? ""))).map((node) => node.props.testID);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useOps).mockReturnValue(ops);
});

it("mantém pontos, usuárias e perfil separados, com subnavegação própria", async () => {
  const root = await render();
  expect(all(root, "TestRegistryTab")[0]?.props.admin).toBe(true);
  expect(tabs(root)).toContain("nav-perfil");

  await press(root.container, "nav-usuarios");
  expect(all(root, "TestUsersAdmin")[0]?.props.view).toBe("list");
  await press(root.container, "nav-permissoes");
  expect(all(root, "TestUsersAdmin")[0]?.props.view).toBe("permissions");
  await press(root.container, "nav-lista");
  expect(all(root, "TestUsersAdmin")[0]?.props.view).toBe("list");
  await act(async () => root.unmount());
});

it("pesquisadora tem pontos, protocolos e perfil e não carrega o registro de falhas", async () => {
  const root = await render(false);
  expect(tabs(root)).toEqual(["nav-pesquisa", "nav-protocolos", "nav-pontos", "nav-perfil"]);
  await press(root.container, "nav-protocolos");
  expect(all(root, "TestProtocolsTab")).toHaveLength(1);
  await press(root.container, "nav-pesquisa");
  expect(all(root, "TestRegistryTab")[0]?.props.admin).toBe(false);
  expect(all(root, "TestOpsAlert")).toHaveLength(0);
  expect(useOps).toHaveBeenCalledWith(false);
  await act(async () => root.unmount());
});

it("abrir as métricas marca a falha como vista e esconde o aviso", async () => {
  const root = await render();
  expect(all(root, "TestOpsAlert")[0]?.props.failures).toBe(1);
  expect(ops.markViewed).not.toHaveBeenCalled();
  await act(async () => (all(root, "TestOpsAlert")[0]!.props.onOpen as () => void)());
  expect(all(root, "TestBaseTab")).toHaveLength(1);
  expect(all(root, "TestOpsAlert")).toHaveLength(0);
  expect(ops.markViewed).toHaveBeenCalled();
  await act(async () => root.unmount());
});
