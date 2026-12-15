import { act } from "react";
import { createRoot } from "test-renderer";
import { researchRepository } from "../data/researchRepository";
import { useCompanies } from "../hooks/useCompanies";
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
jest.mock("../hooks/useCompanies", () => ({ useCompanies: jest.fn() }));
jest.mock("../hooks/useOps", () => ({ useOps: jest.fn() }));
jest.mock("../data/researchRepository", () => ({ researchRepository: { protocols: jest.fn() } }));
jest.mock("../components/OpsCard", () => ({
  OpsAlert: ({ onOpen }: { onOpen: () => void }) => {
    const React = jest.requireActual<typeof import("react")>("react");
    const { Pressable } = jest.requireActual<typeof import("react-native")>("react-native");
    return React.createElement(Pressable, { testID: "ops-open", onPress: onOpen });
  },
}));
jest.mock("../components/CompaniesTab", () => ({
  CompaniesTab: () => jest.requireActual<typeof import("react")>("react").createElement("TestCompaniesTab"),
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
  UsersAdmin: ({ view, onNew }: { view: string; onNew?: () => void }) => {
    const React = jest.requireActual<typeof import("react")>("react");
    const { Pressable } = jest.requireActual<typeof import("react-native")>("react-native");
    return React.createElement(
      "TestUsersAdmin",
      { view },
      view === "list" && onNew ? React.createElement(Pressable, { testID: "new-access", onPress: onNew }) : null,
    );
  },
}));

const companies = {
  companies: [],
  error: null,
  dismissError: jest.fn(),
  reload: jest.fn(async () => undefined),
};
const ops = {
  report: { errors24h: 1, completed24h: 0, events: [] },
  error: false,
  reload: jest.fn(async () => undefined),
  review: jest.fn(async () => undefined),
};

async function render() {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<ResearchPanel admin />));
  return root;
}

async function press(tree: ReturnType<typeof createRoot>["container"], testID: string) {
  const node = tree.queryAll((item) => item.props.testID === testID)[0];
  const handler = node?.props.onPress ?? node?.props.onClick;
  if (typeof handler !== "function") throw new Error(`Ação não encontrada: ${testID}`);
  await act(async () => handler());
}

beforeEach(() => {
  jest.mocked(useCompanies).mockReturnValue(companies as ReturnType<typeof useCompanies>);
  jest.mocked(useOps).mockReturnValue(ops as ReturnType<typeof useOps>);
  jest.mocked(researchRepository.protocols).mockResolvedValue([]);
});

it("mantém pontos, usuárias e perfil separados, com subnavegação própria", async () => {
  const root = await render();
  expect(root.container.queryAll((node) => node.type === "TestCompaniesTab")).toHaveLength(1);

  expect(root.container.queryAll((node) => node.props.testID === "nav-pesquisa")).toHaveLength(1);
  expect(root.container.queryAll((node) => node.props.testID === "nav-perfil")).toHaveLength(1);

  await press(root.container, "nav-usuarios");
  expect(root.container.queryAll((node) => node.type === "TestUsersAdmin")[0]?.props.view).toBe("list");

  await press(root.container, "nav-permissoes");
  expect(root.container.queryAll((node) => node.type === "TestUsersAdmin")[0]?.props.view).toBe("permissions");

  await press(root.container, "nav-lista");
  await press(root.container, "new-access");
  expect(root.container.queryAll((node) => node.type === "TestUsersAdmin")[0]?.props.view).toBe("permissions");
  await act(async () => root.unmount());
});
