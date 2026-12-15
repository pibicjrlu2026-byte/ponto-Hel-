import { useLocalSearchParams } from "expo-router";
import { AccountMenu, type AccountSection } from "@/features/account/components/AccountMenu";
import { Body } from "@/shared/ui/Screen";

const sections: AccountSection[] = ["perfil", "empresas", "convites", "historico", "seguranca"];
export default function AccountSectionScreen() {
  const { section } = useLocalSearchParams<{ section: string }>();
  return sections.includes(section as AccountSection) ? <AccountMenu section={section as AccountSection} /> : <Body>Página não encontrada.</Body>;
}
