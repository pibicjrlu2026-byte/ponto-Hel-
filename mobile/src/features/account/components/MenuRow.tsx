import {
  GraduationCap,
  ChartColumn,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Calculator,
  Ellipsis,
  Eraser,
  History,
  Info,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Card, SectionTitle } from "@/shared/ui/Screen";
import { fontSize, MIN_TOUCH, spacing, usePalette } from "@/shared/ui/theme";
import type { MenuIcon } from "../domain/menu";

const ICONS: Record<MenuIcon, LucideIcon> = {
  history: History,
  contacts: Users,
  store: Store,
  approve: ShieldCheck,
  metrics: ChartColumn,
  fieldwork: ClipboardList,
  disguise: Calculator,
  duress: KeyRound,
  clearHistory: Eraser,
  email: Mail,
  about: Info,
  logout: LogOut,
  delete: Trash2,
  login: LogIn,
  switchMode: RefreshCw,
  more: Ellipsis,
  training: GraduationCap,
};

const ICON_SIZE = 22;
const PRESSED_OPACITY = 0.6;

type RowProps = {
  icon: MenuIcon;
  label: string;
  onPress: () => void;
  testID?: string;
  danger?: boolean;
  busy?: boolean;
  /** Linha que abre um bloco logo abaixo (em vez de outra tela). */
  expanded?: boolean;
};

/** Linha do menu: ícone, texto e seta. O nome acessível é o texto visível. */
export function MenuRow({ icon, label, onPress, testID, danger = false, busy = false, expanded }: RowProps) {
  const p = usePalette();
  const Icon = ICONS[icon];
  const color = danger ? p.danger : p.text;
  const Trailing = expanded === undefined ? ChevronRight : expanded ? ChevronDown : ChevronRight;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy, ...(expanded === undefined ? {} : { expanded }) }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed || busy ? PRESSED_OPACITY : 1 }]}
    >
      <Icon size={ICON_SIZE} color={danger ? p.danger : p.primary} />
      <Text style={[styles.label, { color }]}>{label}</Text>
      <Trailing size={ICON_SIZE} color={p.muted} />
    </Pressable>
  );
}

/** Linha que mostra e esconde um bloco (código de coação, e-mail de recuperação). */
export function MenuDisclosure({ children, ...row }: Omit<RowProps, "onPress" | "expanded"> & { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <MenuRow {...row} expanded={open} onPress={() => setOpen((o) => !o)} />
      {open ? <View style={styles.panel}>{children}</View> : null}
    </>
  );
}

/** Grupo do menu: título e as linhas num cartão. */
export function MenuSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionTitle>{title}</SectionTitle>
      <Card raised>{children}</Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.xs },
  row: { minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: spacing.md },
  label: { flex: 1, fontSize: fontSize.body + 1, fontWeight: "600" },
  panel: { gap: spacing.sm, paddingBottom: spacing.sm },
});
