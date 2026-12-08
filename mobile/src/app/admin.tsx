import { collection, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/ui/components/ActionButton";
import { Body, ErrorText, Screen } from "@/ui/components/Screen";
import { getFirebase } from "@/data/firebase";
import { usePalette } from "@/ui/theme";
import { useAuth } from "@/ui/providers/AuthProvider";

type Pending = { id: string; name: string; address: string };

/** Aprovação de estabelecimentos. Só funciona para quem está em admins/ (regras). */
export default function AdminScreen() {
  const palette = usePalette();
  const { admin } = useAuth();
  const [list, setList] = useState<Pending[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(getFirebase().db, "points"), where("status", "==", "pending")));
      setList(snap.docs.map((d) => ({ id: d.id, name: String(d.data().name), address: String(d.data().address ?? "") })));
    } catch {
      setError("Sem permissão ou sem conexão.");
    }
  }, []);
  useEffect(() => void (admin ? load() : undefined), [admin, load]);

  async function decide(id: string, status: "liberado" | "bloqueado") {
    await updateDoc(doc(getFirebase().db, "points", id), { status });
    await load();
  }

  if (!admin) return <Screen title="Aprovar estabelecimentos"><Body>Acesso restrito.</Body></Screen>;
  return (
    <Screen title="Aprovar estabelecimentos">
      <ErrorText>{error}</ErrorText>
      {list.length === 0 ? <Body muted>Nenhum cadastro pendente.</Body> : null}
      {list.map((p) => (
        <View key={p.id} style={[styles.card, { borderColor: palette.border }]}>
          <Text style={[styles.title, { color: palette.text }]}>{p.name}</Text>
          {p.address ? <Body muted>{p.address}</Body> : null}
          <ActionButton label="Aprovar" background={palette.primary} color={palette.onPrimary} onPress={() => void decide(p.id, "liberado")} />
          <ActionButton label="Bloquear" background={palette.surface} color={palette.emergency} onPress={() => void decide(p.id, "bloqueado")} />
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 }, title: { fontSize: 18, fontWeight: "700" } });
