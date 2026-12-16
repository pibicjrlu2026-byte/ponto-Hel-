import type { Href } from "expo-router";
import type { Role } from "@/features/auth/domain/types";
import { isDisguised, type AppMode } from "@/features/onboarding/domain/appMode";

/** Ícone de cada item (o componente troca pelo desenho). */
export type MenuIcon = "users" | "devices" | "history" | "contacts" | "store" | "key" | "email" | "disguise" | "clearHistory" | "about" | "logout" | "delete" | "login" | "more";

export type MenuItemId = "dados" | "sessoes" | "painel" | "alertas" | "contatos" | "estabelecimento" | "codigoDisfarce" | "limparHistorico" | "ativarPesquisadora" | "sobre" | "entrar" | "sair" | "excluir";

/** Item com `href` abre outra tela; sem `href`, o componente faz a ação no lugar. */
export type MenuItem = { id: MenuItemId; label: string; icon: MenuIcon; testID: string; href?: Href; hint?: string; danger?: boolean };
export type MenuGroupId = "account" | "app" | "security" | "other" | "exit";
export type MenuGroup = { id: MenuGroupId; title: string; items: MenuItem[] };

export type MenuInput = {
  signedIn: boolean;
  /** Perfil encontrado (users/{uid}). */
  verified: boolean;
  role: Role | null;
  admin: boolean;
  /** Modo do aparelho: só a usuária tem disfarce. */
  mode: AppMode | null;
  /** Papel de pesquisadora: "loading" ainda não sabe. */
  research: "loading" | "none" | "requested" | "researcher";
  /** Acesso de pesquisa/admin de uma conta pessoal, carregado depois do login. */
  team?: boolean;
};

const item = (id: MenuItemId, label: string, icon: MenuIcon, extra: Partial<MenuItem> = {}): MenuItem => ({ id, label, icon, testID: `menu-${id}`, ...extra });

export const ITEMS = {
  dados: item("dados", "Dados da conta", "users", { href: "/conta/dados", hint: "Nome, senha e e-mail de recuperação" }),
  sessoes: item("sessoes", "Aparelhos conectados", "devices", { href: "/conta/sessoes", hint: "Onde sua conta está aberta" }),
  alertas: item("alertas", "Histórico de alertas", "history", { href: "/alertas" }),
  contatos: item("contatos", "Contatos de confiança", "contacts", { href: "/contatos" }),
  ponto: item("estabelecimento", "Dados do ponto", "store", { href: "/estabelecimento", hint: "Nome, endereço, horário, senha e e-mail" }),
  painel: item("painel", "Painel da equipe", "users", { href: "/pesquisa" }),
  pesquisadora: item("ativarPesquisadora", "Usar código de acesso", "key"),
  codigoDisfarce: item("codigoDisfarce", "Trocar código do disfarce", "disguise"),
  limparHistorico: item("limparHistorico", "Limpar meu histórico", "clearHistory", { testID: "clear-history" }),
  sobre: item("sobre", "Sobre e transparência", "about", { href: "/sobre" }),
  entrar: item("entrar", "Entrar", "login"),
  sair: item("sair", "Sair da conta", "logout", { testID: "logout" }),
  excluir: item("excluir", "Excluir minha conta", "delete", { danger: true }),
} satisfies Record<string, MenuItem>;

const when = (cond: boolean, ...items: MenuItem[]): MenuItem[] => (cond ? items : []);

/** O que cada perfil faz no app, sem repetir o que já está nas abas de baixo. */
function appItems({ verified, role, admin, team }: MenuInput): MenuItem[] {
  if (!verified) return [];
  // A equipe não pede ajuda pelo app, mas pode ser contato de confiança de alguém.
  if (team) return [{ ...ITEMS.alertas, label: "Alertas recebidos", hint: "De quem tem você como contato de confiança" }];
  // Ponto que também é da administração: único caminho dele até o painel da equipe.
  return role === "company" ? when(admin, ITEMS.painel) : [ITEMS.alertas, ITEMS.contatos];
}

/**
 * Perfil único para usuária, ponto de acolhimento, pesquisadora e admin
 * (issues #160 e #184): mesma tela e mesma ordem; cada perfil só vê o que pode
 * usar. O acesso de pesquisadora fica fechado em "Outros acessos", para o menu
 * da usuária não revelar que o app é de uma rede de acolhimento.
 */
export function accountMenu(input: MenuInput): MenuGroup[] {
  const { signedIn, verified, role, mode, research, team } = input;
  const groups: MenuGroup[] = signedIn
    ? [
        { id: "account", title: "Conta", items: when(verified, role === "company" ? ITEMS.ponto : ITEMS.dados, ITEMS.sessoes) },
        { id: "app", title: role === "company" ? "Equipe" : "Meu app", items: appItems(input) },
        {
          id: "security",
          title: "Privacidade",
          // Ponto e equipe não têm disfarce, mesmo antes de o modo do aparelho acompanhar a conta.
          items: [...when(isDisguised(mode) && role !== "company" && !team, ITEMS.codigoDisfarce), ...when(role === "user" && !team, ITEMS.limparHistorico), ITEMS.sobre],
        },
        { id: "other", title: "Outros acessos", items: when(verified && role === "user" && !team && (research === "none" || research === "requested"), ITEMS.pesquisadora) },
        // Sem perfil não há tela de dados: excluir fica aqui para a pessoa não ficar presa.
        { id: "exit", title: "Sessão", items: [ITEMS.sair, ...when(!verified, ITEMS.excluir)] },
      ]
    : [
        { id: "account", title: "Conta", items: [ITEMS.entrar] },
        { id: "security", title: "Privacidade", items: [ITEMS.sobre] },
      ];
  return groups.filter((g) => g.items.length > 0);
}

/** Nome do perfil mostrado no alto da tela. */
export function profileLabel({ role, admin, research }: Pick<MenuInput, "role" | "admin" | "research">): string {
  if (role === "company") return "Ponto de acolhimento";
  if (admin) return "Administradora";
  return research === "researcher" ? "Pesquisadora" : "Usuária";
}

/**
 * Logo e nome do projeto no alto do menu só fora do disfarce: no celular da
 * usuária a marca não aparece em nenhuma tela depois do primeiro acesso.
 */
export const showBrand = (mode: AppMode | null): boolean => mode === "company";

/** Grupo "Outros acessos": fica fechado, atrás de uma linha só. */
export const OTHER_ACCESS = { label: "Outros acessos", icon: "more" as MenuIcon, testID: "menu-outros" };

/** Título da tela, igual em todos os perfis. */
export const ACCOUNT_TITLE = "Perfil";
