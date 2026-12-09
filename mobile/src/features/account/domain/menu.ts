import type { Href } from "expo-router";
import type { Role } from "@/features/auth/domain/types";

export type MenuLink = { label: string; href: Href; testID: string };

export type MenuInput = {
  role: Role | null;
  admin: boolean;
  /** Faz parte da equipe de um ponto (staff/{uid}). */
  staffMember: boolean;
  /** Papel de pesquisadora: "loading" ainda não sabe. */
  research: "loading" | "none" | "requested" | "researcher";
  /** Convite do questionário de usabilidade da fase de testes (issue #117). */
  survey?: boolean;
};

/**
 * Itens de Minha conta (issue #160). A usuária vê só o que usa; "Equipe de um
 * ponto" e "Sou pesquisadora" ficam em "Outros acessos" até ela escolher esses
 * papéis, para o menu não revelar que o app é de uma rede de acolhimento.
 */
export function accountMenu({ role, admin, staffMember, research, survey = false }: MenuInput): { main: MenuLink[]; other: MenuLink[] } {
  const main: MenuLink[] = [{ label: "Alertas recebidos", href: "/alertas", testID: "menu-alertas" }];
  const other: MenuLink[] = [];
  if (role === "user") {
    main.push({ label: "Contatos de confiança", href: "/contatos", testID: "menu-contatos" });
    (staffMember ? main : other).push({ label: staffMember ? "Equipe do ponto" : "Equipe de um ponto", href: "/equipe", testID: "menu-equipe" });
  }
  if (role === "company") main.push({ label: "Dados do ponto", href: "/estabelecimento", testID: "menu-estabelecimento" });
  if (admin) main.push({ label: "Aprovar estabelecimentos", href: "/admin", testID: "menu-admin" });
  if (admin) main.push({ label: "Indicadores e exportação", href: "/indicadores", testID: "menu-indicadores" });
  if (research === "researcher") main.push({ label: "Coleta em campo", href: "/coleta", testID: "menu-coleta" });
  else if (role === "user" && research === "requested") main.push({ label: "Sou pesquisadora do projeto", href: "/coleta", testID: "menu-coleta" });
  else if (role === "user" && research === "none") other.push({ label: "Sou pesquisadora do projeto", href: "/coleta", testID: "menu-coleta" });
  // Só dentro do app já aberto, nunca em notificação: não aparece com o disfarce.
  if (survey) main.push({ label: "Avaliar o app (pesquisa de 2 minutos)", href: "/pesquisa", testID: "menu-pesquisa" });
  return { main, other };
}

/** Título de Minha conta: nunca o nome completo (pode aparecer numa gravação ou para quem olha a tela). */
export const ACCOUNT_TITLE = "Minha conta";
