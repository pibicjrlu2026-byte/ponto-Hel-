import { StyleSheet, Text } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText } from "@/shared/ui/Screen";
import { usePalette } from "@/shared/ui/theme";
import type { PendingPoint } from "../data/adminRepository";
import { usePendingPoints } from "../hooks/usePendingPoints";

function PendingPointCard({ point, onDecide }: { point: PendingPoint; onDecide: (status: "liberado" | "bloqueado") => void }) {
  const palette = usePalette();
  return (
    <Card>
      <Text style={[styles.title, { color: palette.text }]}>{point.name}</Text>
      {point.address ? <Body muted>{point.address}</Body> : null}
      <ActionButton label="Aprovar" variant="primary" onPress={() => onDecide("liberado")} />
      <ActionButton label="Bloquear" variant="danger" onPress={() => onDecide("bloqueado")} />
    </Card>
  );
}

/** Aprovação de estabelecimentos pendentes. */
export function PendingPointsList() {
  const { points, error, decide } = usePendingPoints();
  return (
    <>
      <ErrorText>{error}</ErrorText>
      {points.length === 0 && !error ? <Body muted>Nenhum cadastro pendente.</Body> : null}
      {points.map((p) => (
        <PendingPointCard key={p.id} point={p} onDecide={(status) => void decide(p.id, status)} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({ title: { fontSize: 18, fontWeight: "700" } });
