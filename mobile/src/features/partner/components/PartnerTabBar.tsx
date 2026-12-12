import { Bell, GraduationCap, House, UserRound, type LucideIcon } from "lucide-react-native";
import { BottomTabs } from "@/shared/ui/BottomTabs";
import { PARTNER_TABS, type PartnerTab } from "../domain/partnerTabs";

const ICONS: Record<PartnerTab, LucideIcon> = { inicio: House, solicitacoes: Bell, formacao: GraduationCap, conta: UserRound };

/** Barra de abas do estabelecimento, com o número de pedidos em aberto em Solicitações. */
export function PartnerTabBar({ tab, onChange, waiting }: { tab: PartnerTab; onChange: (t: PartnerTab) => void; waiting: number }) {
  const tabs = PARTNER_TABS.map((t) => ({ ...t, icon: ICONS[t.id], badge: t.id === "solicitacoes" ? waiting : 0 }));
  return <BottomTabs tabs={tabs} value={tab} onChange={onChange} />;
}
