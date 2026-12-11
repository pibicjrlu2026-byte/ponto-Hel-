import { useMemo, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PreparingShop } from "@/features/points/data/preparingShops";
import type { SafePoint } from "@/features/points/domain/types";
import { TrainingBadge } from "@/features/training/components/TrainingBadge";
import { publicBadgeText } from "@/features/training/domain/statusText";
import { distanceInMeters, formatDistance, type Coordinates } from "@/shared/geo/geo";
import { useNow } from "@/shared/hooks/useNow";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { ActionButton } from "@/shared/ui/ActionButton";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Card, SectionTitle } from "@/shared/ui/Screen";
import { fontSize, spacing, usePalette } from "@/shared/ui/theme";
import {
  activityOptions,
  filterPoints,
  listByDistance,
  listSummary,
  NO_FILTER,
  OPEN_STATUS_TEXT,
  openStatus,
  type ListedPoint,
  type PointFilter,
} from "../domain/pointFilters";
import { PointDetailsModal } from "./PointDetailsModal";

/** "Aberto agora" muda com o relógio; um minuto basta. */
const CLOCK_TICK_MS = 60_000;
const ALL_TYPES = "__todos__";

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
    <Card>
      <Text accessibilityRole="header" style={[styles.name, { color: palette.text }]}>
        {point.name}
      </Text>
      <Text style={muted}>{meta}</Text>
      {point.training ? <TrainingBadge label={publicBadgeText(point.training)} /> : null}
      <ActionButton testID={`points-row-${point.id}`} label="Ver detalhes" accessibilityHint={`Abre os detalhes de ${point.name}`} onPress={onDetails} />
    </Card>
  );
}

/**
 * Lista dos pontos com filtros (issue #114): alternativa ao mapa para leitor
 * de tela e para escolher outro ponto que não o mais próximo.
 */
export function PointsList({ visible, points, me, onClose, onChoose, onGuide, onReview, preparing = [] }: Props) {
  const palette = usePalette();
  const reduceMotion = useReduceMotion();
  const [filter, setFilter] = useState<PointFilter>(NO_FILTER);
  const nowMs = useNow(CLOCK_TICK_MS, visible);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const types = useMemo(() => [{ value: ALL_TYPES, label: "Todos" }, ...activityOptions(points)], [points]);
  const listed = useMemo(() => listByDistance(filterPoints(points, filter, now), me), [points, filter, now, me]);
  const filtered = filter.activity !== null || filter.openNow;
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
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
            Pontos de acolhimento
          </Text>
          <ActionButton testID="points-list-close" label="Voltar ao mapa" onPress={onClose} />

          <SectionTitle>Filtros</SectionTitle>
          <ActionButton
            testID="filter-open-now"
            label="Só os abertos agora"
            accessibilityRole="switch"
            accessibilityState={{ checked: filter.openNow }}
            selected={filter.openNow}
            onPress={() => setFilter((f) => ({ ...f, openNow: !f.openNow }))}
          />
          {types.length > 1 ? (
            <>
              <Text style={[styles.body, { color: palette.text }]}>Tipo de comércio</Text>
              <OptionGroup
                options={types}
                value={filter.activity ?? ALL_TYPES}
                onChange={(value) => setFilter((f) => ({ ...f, activity: value === ALL_TYPES ? null : value }))}
              />
            </>
          ) : null}

          <Text accessibilityLiveRegion="polite" style={[styles.body, { color: palette.muted }]}>
            {listSummary(listed.length, me !== null, filtered)}
            {filter.openNow ? " Pontos sem horário informado ficam de fora." : ""}
          </Text>
          <View style={styles.list}>
            {listed.map((item) => (
              <PointRow key={item.point.id} item={item} now={now} onDetails={() => setDetailsId(item.point.id)} />
            ))}
          </View>

          {preparing.length > 0 ? (
            <>
              <SectionTitle>Em preparação</SectionTitle>
              <Text style={[styles.body, { color: palette.muted }]}>
                Comércios que a equipe do projeto está preparando. Ainda não acolhem: se precisar de ajuda, procure um ponto da lista acima.
              </Text>
              <View style={styles.list}>
                {preparing.map((shop) => (
                  <Card key={`${shop.name}|${shop.neighborhood ?? ""}`}>
                    <Text style={[styles.name, { color: palette.text }]}>{shop.name}</Text>
                    <Text style={[styles.body, { color: palette.muted }]}>{[shop.neighborhood, shop.label].filter(Boolean).join(" · ")}</Text>
                  </Card>
                ))}
              </View>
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
  list: { gap: spacing.sm },
  name: { fontSize: 18, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22 },
});
