import { Award, Ban, BadgeCheck, BellRing, BookOpen, ClipboardCheck, Ear, Eye, Heart, HeartHandshake, KeyRound, Lock, MapPin, MessageSquareLock, Phone, Scale, ShieldCheck, Star, UsersRound, type LucideIcon } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useBadgePalette } from "@/shared/ui/theme";
import type { BadgeIcon } from "../domain/badges";

const GLYPHS: Record<BadgeIcon, LucideIcon> = {
  eye: Eye,
  hands: HeartHandshake,
  message: MessageSquareLock,
  shield: ShieldCheck,
  ban: Ban,
  phone: Phone,
  heart: Heart,
  pin: MapPin,
  key: KeyRound,
  scale: Scale,
  users: UsersRound,
  book: BookOpen,
  bell: BellRing,
  ear: Ear,
  master: Award,
  step: ClipboardCheck,
  final: BadgeCheck,
};

type Props = {
  icon: BadgeIcon;
  size?: number;
  /** Ainda não conquistado: cinza com cadeado. */
  locked?: boolean;
  /** Descrição para leitor de tela; sem ela o emblema é decorativo. */
  label?: string;
  testID?: string;
};

/**
 * Medalha circular do guia de badges: fundo, anel de contorno e um único glifo,
 * sem texto no desenho (o texto fica fora, na tipografia do sistema).
 * O mestre ganha anel duplo com acabamento rosa dourado e três estrelas.
 */
export function HeloBadge({ icon, size = 48, locked = false, label, testID }: Props) {
  const theme = useBadgePalette();
  const kind = locked ? "locked" : icon === "master" ? "master" : icon === "final" ? "final" : "phase";
  const c = theme[kind];
  const master = icon === "master";
  const Glyph = locked ? Lock : GLYPHS[icon];
  const r = size / 2;
  const ring = Math.max(1.5, size * (master ? 0.045 : 0.035));
  const glyph = size * (master ? 0.42 : 0.46);
  const star = size * 0.11;
  const accent = master && !locked ? theme.master.accent : c.ring;

  return (
    <View
      testID={testID}
      accessible={!!label}
      accessibilityRole={label ? "image" : undefined}
      accessibilityLabel={label}
      importantForAccessibility={label ? "yes" : "no-hide-descendants"}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size}>
        <Circle cx={r} cy={r} r={r - ring / 2} fill={c.fill} stroke={accent} strokeWidth={ring} />
        {master ? (
          <>
            <Circle cx={r} cy={r} r={r * 0.86} fill="none" stroke={c.ring} strokeWidth={ring * 0.5} />
            <Circle cx={r} cy={r} r={r * 0.79} fill="none" stroke={accent} strokeWidth={ring * 0.35} />
          </>
        ) : (
          <Circle cx={r} cy={r} r={r * 0.84} fill="none" stroke={c.ring} strokeOpacity={0.35} strokeWidth={ring * 0.5} />
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center, master ? { paddingTop: size * 0.12 } : null]}>
        {master && !locked ? (
          <View style={[styles.stars, { gap: star * 0.35, marginBottom: size * 0.02 }]}>
            {[0, 1, 2].map((i) => (
              <Star key={i} size={i === 1 ? star * 1.2 : star} color={accent} fill={accent} strokeWidth={1} />
            ))}
          </View>
        ) : null}
        <Glyph size={glyph} color={c.glyph} strokeWidth={size >= 40 ? 2 : 2.4} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  stars: { flexDirection: "row", alignItems: "flex-end" },
});
