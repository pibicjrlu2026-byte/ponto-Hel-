import { act } from "react";
import { createRoot } from "test-renderer";
import type { Profile } from "@/features/auth/domain/types";
import { AccountDetails } from "../components/AccountDetails";

const mockRecoveryEmail = jest.fn<Promise<string | null>, []>();

function texts(tree: ReturnType<typeof createRoot>["container"]) {
  return tree.queryAll((node) => node.type === "Text")
    .map((node) => node.children.filter((child) => typeof child === "string").join(""));
}

async function render(profile: Profile, admin = false, research: "none" | "requested" | "researcher" | "loading" = "none") {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(
    <AccountDetails
      profile={profile}
      admin={admin}
      research={research}
      account={{ recoveryEmail: mockRecoveryEmail }}
    />,
  ));
  return root.container;
}

async function showDetails(tree: ReturnType<typeof createRoot>["container"]) {
  const [disclosure] = tree.queryAll((node) => node.props.testID === "account-details");
  const press = disclosure!.props.onPress ?? disclosure!.props.onClick;
  await act(async () => (press as () => void)());
}

beforeEach(() => {
  mockRecoveryEmail.mockReset();
});

describe("dados visíveis na aba Conta", () => {
  it("mostra dados pessoais e acesso de pesquisadora sob demanda, sem documento completo ou endereço", async () => {
    mockRecoveryEmail.mockResolvedValue("m***@g***.com");
    const tree = await render({ name: "Ana Maria", role: "user" }, false, "researcher");
    const row = tree.queryAll((node) => node.props.testID === "account-details")[0]!;

    expect(row.props.accessibilityState).toMatchObject({ expanded: false });
    expect(texts(tree)).not.toContain("Nome: Ana Maria");
    await showDetails(tree);

    expect(texts(tree)).toContain("Nome: Ana Maria");
    expect(texts(tree)).toContain("Tipo de conta: Usuária");
    expect(texts(tree)).toContain("Acesso de pesquisadora: ativo");
    expect(texts(tree)).toContain("E-mail de recuperação: m***@g***.com");
    expect(texts(tree).join(" ")).not.toMatch(/CPF|CNPJ|endereço|52998224725|Rua/);
  });

  it("mostra estabelecimento e confirmação de e-mail sem expor endereço", async () => {
    mockRecoveryEmail.mockResolvedValue(null);
    const tree = await render({ name: "Padaria Central", role: "company", emailVerified: true });
    await showDetails(tree);

    expect(texts(tree)).toContain("Nome: Padaria Central");
    expect(texts(tree)).toContain("Tipo de conta: Estabelecimento");
    expect(texts(tree)).toContain("E-mail do estabelecimento: confirmado");
    expect(texts(tree)).toContain("Nenhum e-mail de recuperação cadastrado.");
    expect(texts(tree).join(" ")).not.toMatch(/CPF|CNPJ|endereço|Rua/);
  });
});
