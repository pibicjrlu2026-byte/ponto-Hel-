import { useMemo, useState } from "react";
import { usePaged } from "@/shared/hooks/usePaged";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PreparingShop } from "@/features/points/data/preparingShops";
import type { SafePoint } from "@/features/points/domain/types";
import { TrainingBadge } from "@/features/training/components/TrainingBadge";
import { publicBadgeText } from "@/features/training/domain/statusText";
import { distanceInMeters, formatDistance, type Coordinates } from "@/shared/geo/geo";
import { useNow } from "@/shared/hooks/useNow";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { Card, SectionTitle } from "@/shared/ui/Screen";
import { fontSize, MIN_TOUCH, spacing, usePalette } from "@/shared/ui/theme";
import {
  activityOptions,
  filterPoints,
  isFiltered,
  listByDistance,
  listSummary,
  NO_FILTER,
  OPEN_STATUS_TEXT,
  openStatus,
  toggleActivity,
  type ListedPoint,
  type PointFilter,
} from "../domain/pointFilters";
import { PointDetailsModal } from "./PointDetailsModal";

/** "Aberto agora" muda com o relógio; um minuto basta. */
const CLOCK_TICK_MS = 60_000;

type Props = {
  visible: boolean;
  points: readonly SafePoint[];
  me: Coordinates | null;
  onClose: () => void;
  onChoose: (point: SafePoint) => void;
  onGuide: (point: SafePoint) => void;
  onReview?: (point: SafePoint) => void;
  /** Comércios que a equipe está preparando (ainda fora do mapa). */
  preparing?: readonly PreparingShop[];
};

function PointRow({ item, now, onDetails }: { item: ListedPoint; now: Date; onDetails: () => void }) {
  const palette = usePalette();
  const { point, distance } = item;
  const muted = [styles.body, { color: palette.muted }];
  const meta = [distance !== null ? formatDistance(distance) : null, point.activity, OPEN_STATUS_TEXT[openStatus(point.hours, now, point.schedule)]].filter(Boolean).join(" · ");
  return (
    <Pressable
      testID={`points-row-${point.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${point.name}. ${meta}`}
      accessibilityHint="Abre os detalhes"
      onPress={onDetails}
      style={({ pressed }) => [styles.row, { borderColor: palette.divider, opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={styles.rowInfo}>
        <Text style={[styles.name, { color: palette.text }]}>{point.name}</Text>
        <Text style={muted}>{meta}</Text>
        {point.training ? <TrainingBadge label={publicBadgeText(point.training)} /> : null}
      </View>
      <Text style={[styles.chevron, { color: palette.muted }]} importantForAccessibility="no" accessibilityElementsHidden>
        ›
      </Text>
    </Pressable>
  );
}

/** Filtro compacto: pílula com contorno; a escolhida fica preenchida. */
function FilterChip({ label, selected, onPress, testID }: { label: string; selected: boolean; onPress: () => void; testID?: string }) {
  const palette = usePalette();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: selected ? palette.selected : "transparent", borderColor: selected ? palette.selectedBorder : palette.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? palette.onSelected : palette.text }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Lista dos pontos com filtros (issue #114): alternativa ao mapa para leitor
 * de tela e para escolher outro ponto que não o mais próximo.
 */
export function PointsList({ visible, points, me, onClose, onChoose, onGuide, onReview, preparing = [] }: Props) {
  const palette = usePalette();
  const reduceMotion = useReduceMotion();
  const [chosen, setChosen] = useState<PointFilter>(NO_FILTER);
  const nowMs = useNow(CLOCK_TICK_MS, visible);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const types = useMemo(() => activityOptions(points), [points]);
  // Um tipo que saiu da lista não pode continuar filtrando sem aparecer.
  const filter = useMemo(() => ({ ...chosen, activities: chosen.activities.filter((a) => types.some((t) => t.value === a)) }), [chosen, types]);
  const listed = useMemo(() => listByDistance(filterPoints(points, filter, now), me), [points, filter, now, me]);
  const filtered = isFiltered(filter);
  const paged = usePaged(listed, filter);
  const soon = usePaged(preparing);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const details = detailsId ? (points.find((p) => p.id === detailsId) ?? null) : null;
  // Ao sair da lista para o mapa, a folha fecha junto.
  const leave = (fn: (p: SafePoint) => void) => (p: SafePoint) => {
    setDetailsId(null);
    fn(p);
  };

  return (
    <Modal visible={visible} animationType={reduceMotion ? "none" : "slide"} presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Pressable testID="points-list-close" accessibilityRole="button" accessibilityLabel="Voltar ao mapa" hitSlop={12} onPress={onClose} style={styles.back}>
              <Text style={[styles.backText, { color: palette.primary }]}>‹ Voltar</Text>
            </Pressable>
            <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
              Pontos
            </Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <FilterChip testID="filter-all" label="Todos" selected={!filtered} onPress={() => setChosen(NO_FILTER)} />
            <FilterChip testID="filter-open-now" label="Abertos agora" selected={filter.openNow} onPress={() => setChosen({ ...filter, openNow: !filter.openNow })} />
            {types.length > 1
              ? types.map((t) => (
                  <FilterChip key={t.value} testID={`filter-${t.value}`} label={t.label} selected={filter.activities.includes(t.value)} onPress={() => setChosen(toggleActivity(filter, t.value, types.map((x) => x.value)))} />
                ))
              : null}
          </ScrollView>

          <Text accessibilityLiveRegion="polite" style={[styles.body, { color: palette.muted }]}>
            {listSummary(listed.length, me !== null, filtered)}
          </Text>
          <View style={styles.list}>
            {paged.items.map((item) => (
              <PointRow key={item.point.id} item={item} now={now} onDetails={() => setDetailsId(item.point.id)} />
            ))}
          </View>
          <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />

          {preparing.length > 0 ? (
            <>
              <SectionTitle>Em preparação</SectionTitle>
              <Text style={[styles.body, { color: palette.muted }]}>Ainda não acolhem.</Text>
              <View style={styles.list}>
                {soon.items.map((shop) => (
                  <Card key={`${shop.name}|${shop.neighborhood ?? ""}`}>
                    <Text style={[styles.name, { color: palette.text }]}>{shop.name}</Text>
                    <Text style={[styles.body, { color: palette.muted }]}>{[shop.neighborhood, shop.label].filter(Boolean).join(" · ")}</Text>
                  </Card>
                ))}
              </View>
              <PaginationControl page={soon.page} pages={soon.pages} onChange={soon.setPage} />
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
      {/* Dentro do Modal da lista: uma folha por cima da outra funciona no Android e no iOS. */}
      <PointDetailsModal
        point={visible ? details : null}
        distance={details && me ? distanceInMeters(me, details) : null}
        now={() => now}
        onClose={() => setDetailsId(null)}
        onGuide={leave(onGuide)}
        onChoose={leave(onChoose)}
        onReview={onReview ? leave(onReview) : undefined}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  title: { fontSize: fontSize.title, fontWeight: "800" },
  list: {},
  name: { fontSize: 18, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22 },
  header: { gap: spacing.xs },
  chips: { gap: spacing.xs, paddingRight: spacing.lg },
  chip: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: 999, borderWidth: 1, justifyContent: "center" },
  chipText: { fontSize: 15, fontWeight: "600" },
  back: { minHeight: MIN_TOUCH, justifyContent: "center", alignSelf: "flex-start" },
  backText: { fontSize: fontSize.body, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  rowInfo: { flex: 1, gap: 4 },
  chevron: { fontSize: 28, fontWeight: "300" },
});
