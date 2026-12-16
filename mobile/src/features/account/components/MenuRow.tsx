import {
  ChevronDown,
  ChevronRight,
  Calculator,
  Ellipsis,
  Eraser,
  History,
  Info,
  KeyRound,
  LogIn,
  Mail,
  LogOut,
  MonitorSmartphone,
  Store,
  Trash2,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Card, SectionTitle } from "@/shared/ui/Screen";
import { Enter, webTransition } from "@/shared/ui/motion";
import { fontSize, MIN_TOUCH, spacing, usePalette } from "@/shared/ui/theme";
import type { MenuIcon } from "../domain/menu";

const ICONS: Record<MenuIcon, LucideIcon> = {
  users: UserCog,
  devices: MonitorSmartphone,
  key: KeyRound,
  email: Mail,
  history: History,
  contacts: Users,
  store: Store,
  disguise: Calculator,
  clearHistory: Eraser,
  about: Info,
  logout: LogOut,
  delete: Trash2,
  login: LogIn,
  more: Ellipsis,
};

const ICON_SIZE = 22;
const PRESSED_OPACITY = 0.6;

type RowProps = {
  icon: MenuIcon;
  label: string;
  /** Explica a linha sem precisar abrir. */
  hint?: string;
  onPress: () => void;
  testID?: string;
  danger?: boolean;
  busy?: boolean;
  /** Linha que abre um bloco logo abaixo (em vez de outra tela). */
  expanded?: boolean;
};

/** Linha do menu: ícone, texto e seta. O nome acessível é o texto visível. */
export function MenuRow({ icon, label, hint, onPress, testID, danger = false, busy = false, expanded }: RowProps) {
  const p = usePalette();
  const Icon = ICONS[icon];
  const color = danger ? p.danger : p.text;
  const Trailing = expanded === undefined ? ChevronRight : expanded ? ChevronDown : ChevronRight;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ busy, disabled: busy, ...(expanded === undefined ? {} : { expanded }) }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.row, webTransition("transform, opacity", 120), { transform: [{ scale: pressed ? 0.98 : 1 }], opacity: pressed || busy ? PRESSED_OPACITY : 1 }]}
    >
      <Icon size={ICON_SIZE} color={danger ? p.danger : p.primary} />
      <View style={styles.copy}>
        <Text style={[styles.label, { color }]}>{label}</Text>
        {hint ? <Text style={[styles.hint, { color: p.muted }]}>{hint}</Text> : null}
      </View>
      <Trailing size={20} color={p.muted} />
    </Pressable>
  );
}

/** Linha que mostra e esconde um bloco (código de coação, e-mail de recuperação). */
export function MenuDisclosure({ children, ...row }: Omit<RowProps, "onPress" | "expanded"> & { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <MenuRow {...row} expanded={open} onPress={() => setOpen((o) => !o)} />
      {open ? <Enter style={styles.panel}>{children}</Enter> : null}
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
  copy: { flex: 1, gap: 1 },
  label: { fontSize: fontSize.body, fontWeight: "600" },
  hint: { fontSize: 13, lineHeight: 18 },
  panel: { gap: spacing.sm, paddingBottom: spacing.sm },
});
