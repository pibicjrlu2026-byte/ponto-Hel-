import type { Href } from "expo-router";
import { useResearcher } from "./useResearcher";

type Link = { label: string; href: Href; testID: string };

/** Item do menu da conta: "Coleta em campo" para pesquisadoras, pedido de acesso para usuárias. */
export function useResearchMenuLinks(): Link[] {
  const { status, canRequest } = useResearcher();
  if (status === "researcher") return [{ label: "Coleta em campo", href: "/coleta", testID: "menu-coleta" }];
  if (canRequest && status !== "loading") return [{ label: "Sou pesquisadora do projeto", href: "/coleta", testID: "menu-coleta" }];
  return [];
}
