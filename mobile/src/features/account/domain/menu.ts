import type { Href } from "expo-router";
import type { Role } from "@/features/auth/domain/types";
import { canResetMode, isDisguised, type AppMode } from "@/features/onboarding/domain/appMode";

/** Ícone de cada item (o componente troca pelo desenho). */
export type MenuIcon =
  | "users"
  | "history"
  | "contacts"
  | "store"
  | "approve"
  | "metrics"
  | "fieldwork"
  | "disguise"
  | "clearHistory"
  | "email"
  | "about"
  | "logout"
  | "delete"
  | "login"
  | "switchMode"
  | "training"
  | "more";

export type MenuItemId =
  | "painel"
  | "alertas"
  | "contatos"
  | "estabelecimento"
  | "formacao"
  | "admin"
  | "usuarios"
  | "indicadores"
  | "coleta"
  | "codigoDisfarce"
  | "limparHistorico"
  | "emailRecuperacao"
  | "sobre"
  | "entrar"
  | "trocarModo"
  | "sair"
  | "excluir";

/** Item com `href` abre outra tela; sem `href`, o componente faz a ação no lugar. */
export type MenuItem = { id: MenuItemId; label: string; icon: MenuIcon; testID: string; href?: Href; danger?: boolean };
export type MenuGroupId = "team" | "app" | "security" | "account" | "other";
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
  /** Conta da equipe do projeto (pesquisadora ou admin): terceiro tipo de usuário. */
  team?: boolean;
};

const item = (id: MenuItemId, label: string, icon: MenuIcon, extra: Partial<MenuItem> = {}): MenuItem => ({ id, label, icon, testID: `menu-${id}`, ...extra });

const ITEMS = {
  alertas: item("alertas", "Histórico de alertas", "history", { href: "/alertas" }),
  contatos: item("contatos", "Contatos de confiança", "contacts", { href: "/contatos" }),
  estabelecimento: item("estabelecimento", "Dados do ponto", "store", { href: "/estabelecimento" }),
  formacao: item("formacao", "Formação", "training", { href: "/formacao" }),
  admin: item("admin", "Aprovar estabelecimentos", "approve", { href: "/admin" }),
  usuarios: item("usuarios", "Contas, acessos e código da equipe", "users", { href: "/usuarios" }),
  indicadores: item("indicadores", "Indicadores e exportação", "metrics", { href: "/indicadores" }),
  painel: item("painel", "Painel da equipe (auditoria)", "metrics", { href: "/pesquisa" }),
  coleta: item("coleta", "Coleta em campo", "fieldwork", { href: "/coleta" }),
  pesquisadora: item("coleta", "Sou pesquisadora do projeto", "fieldwork", { href: "/coleta" }),
  codigoDisfarce: item("codigoDisfarce", "Trocar código do disfarce", "disguise"),
  limparHistorico: item("limparHistorico", "Limpar meu histórico", "clearHistory", { testID: "clear-history" }),
  emailRecuperacao: item("emailRecuperacao", "E-mail de recuperação", "email"),
  sobre: item("sobre", "Sobre e transparência", "about", { href: "/sobre" }),
  entrar: item("entrar", "Entrar", "login"),
  trocarModo: item("trocarModo", "Trocar quem usa este celular", "switchMode", { testID: "menu-refazer-tour" }),
  sair: item("sair", "Sair", "logout", { testID: "logout" }),
  excluir: item("excluir", "Excluir minha conta", "delete", { danger: true }),
} satisfies Record<string, MenuItem>;

const when = (cond: boolean, ...items: MenuItem[]): MenuItem[] => (cond ? items : []);

/** Atalhos da equipe do projeto, juntos no topo da Conta dela. */
function teamItems({ verified, admin, research }: MenuInput): MenuItem[] {
  if (!verified) return [];
  return [...when(research === "researcher", ITEMS.coleta), ...when(admin, ITEMS.admin, ITEMS.usuarios, ITEMS.indicadores)];
}

function appItems({ verified, role, admin, research }: MenuInput): MenuItem[] {
  if (!verified) return [];
  // Estabelecimento: solicitações e formação já são abas do início; aqui só os dados do ponto.
  if (role === "company") return [ITEMS.estabelecimento, ...when(admin, ITEMS.painel)];
  return [
    ITEMS.alertas,
    ITEMS.contatos,
    ...when(research === "requested", ITEMS.pesquisadora),
  ];
}

/**
 * Minha conta (issues #160 e #184): só o que vale para o tipo de conta, em três
 * grupos. O pedido de pesquisadora fica escondido em "Outros acessos" até ela
 * escolher esse papel, para o menu não revelar que o app é de uma rede de acolhimento.
 */
export function accountMenu(input: MenuInput): MenuGroup[] {
  const { signedIn, verified, role, mode, research, team } = input;
  if (signedIn && team) {
    // Equipe do projeto: só as funções da equipe, nada da usuária comum.
    const groups: MenuGroup[] = [
      { id: "team", title: "Equipe do projeto", items: teamItems(input) },
      { id: "security", title: "Privacidade", items: [ITEMS.sobre] },
      { id: "account", title: "Conta", items: [...when(verified, ITEMS.emailRecuperacao), ITEMS.sair, ITEMS.excluir] },
    ];
    return groups.filter((g) => g.items.length > 0);
  }
  const groups: MenuGroup[] = signedIn
    ? [
        { id: "app", title: "Seu app", items: appItems(input) },
        {
          id: "security",
          title: "Segurança e privacidade",
          // Estabelecimento não tem disfarce nem código de coação, mesmo antes de o modo do aparelho acompanhar a conta.
          items: [...when(isDisguised(mode) && role !== "company", ITEMS.codigoDisfarce), ...when(role === "user", ITEMS.limparHistorico), ITEMS.sobre],
        },
        { id: "account", title: "Conta", items: [...when(verified, ITEMS.emailRecuperacao), ITEMS.sair, ITEMS.excluir] },
        { id: "other", title: "Outros acessos", items: when(verified && role === "user" && research === "none", ITEMS.pesquisadora) },
      ]
    : [
        { id: "account", title: "Conta", items: [ITEMS.entrar, ...when(canResetMode(mode), ITEMS.trocarModo)] },
        { id: "security", title: "Segurança e privacidade", items: [ITEMS.sobre] },
      ];
  return groups.filter((g) => g.items.length > 0);
}

/**
 * Logo e nome do projeto no alto do menu só fora do disfarce: no celular da
 * usuária a marca não aparece em nenhuma tela depois do primeiro acesso.
 */
export const showBrand = (mode: AppMode | null): boolean => mode === "company";

/** Grupo "Outros acessos": fica fechado, atrás de uma linha só. */
export const OTHER_ACCESS = { label: "Outros acessos", icon: "more" as MenuIcon, testID: "menu-outros" };

/** Título de Minha conta: nunca o nome completo (pode aparecer numa gravação ou para quem olha a tela). */
export const ACCOUNT_TITLE = "Minha conta";
