import * as Location from "expo-location";
import { useEffect, useState } from "react";
import { ActionButton } from "@/ui/components/ActionButton";
import { Body, ErrorText, Field, Screen } from "@/ui/components/Screen";
import { useGuardedAction } from "@/ui/hooks/useGuardedAction";
import { loadMyPoint, savePoint, type MyPoint } from "@/data/points";
import { usePalette } from "@/ui/theme";
import { isValidCnpj, onlyDigits } from "@/domain/validation";
import { useAuth } from "@/ui/providers/AuthProvider";

const STATUS = { pending: "Em análise: ainda não aparece no mapa.", liberado: "Aprovado: aparece no mapa como Ponto de Acolhimento.", bloqueado: "Bloqueado. Fale com a equipe do projeto." } as const;

export default function EstabelecimentoScreen() {
  const palette = usePalette();
  const { user, profile } = useAuth();
  const [point, setPoint] = useState<MyPoint | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState({ name: "", activity: "", address: "", phone: "", hours: "", cnpj: "" });
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    void loadMyPoint(user.uid).then((p) => {
      setPoint(p);
      setForm({ name: p?.name ?? profile?.name ?? "", activity: p?.activity ?? "", address: p?.address ?? "", phone: p?.phone ?? "", hours: p?.hours ?? "", cnpj: p?.cnpj ?? "" });
      if (p) setCoords({ lat: p.lat, lng: p.lng });
      setLoaded(true);
    });
  }, [user, profile]);

  const locate = useGuardedAction(async () => {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return setError("Libere a localização para marcar o estabelecimento.");
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
  });

  const save = useGuardedAction(async () => {
    if (!user) return;
    setError(null);
    if (form.name.trim().length < 2) return setError("Informe o nome.");
    if (!isValidCnpj(form.cnpj)) return setError("CNPJ inválido.");
    if (!coords) return setError("Marque a localização (esteja no estabelecimento).");
    try {
      await savePoint(user.uid, { ...form, cnpj: onlyDigits(form.cnpj), ...coords }, point !== null);
      setPoint(await loadMyPoint(user.uid));
      setMsg("Dados salvos.");
    } catch {
      setError("Não foi possível salvar.");
    }
  });

  if (!loaded) return <Screen title="Meu estabelecimento"><Body muted>Carregando…</Body></Screen>;
  const editable = !point || point.status === "pending";
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Screen title="Meu estabelecimento">
      {point ? <Body>{STATUS[point.status]}</Body> : <Body muted>Cadastre os dados. A equipe confere antes de mostrar no mapa.</Body>}
      <Field label="Nome" value={form.name} onChangeText={set("name")} editable={editable} />
      <Field label="Atividade (ex.: padaria)" value={form.activity} onChangeText={set("activity")} editable={editable} />
      <Field label="Endereço" value={form.address} onChangeText={set("address")} editable={editable} />
      <Field label="Telefone do ponto (aparece no mapa público)" value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" editable={editable} />
      <Field label="Horário de funcionamento (ex.: seg a sáb, 7h às 20h)" value={form.hours} onChangeText={set("hours")} maxLength={80} editable={editable} />
      <Field label="CNPJ" value={form.cnpj} onChangeText={set("cnpj")} keyboardType="number-pad" />
      <Body muted>{coords ? `Localização marcada (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}).` : "Localização ainda não marcada."}</Body>
      {editable && <ActionButton label="Usar minha localização atual" busy={locate.isRunning} busyLabel="Localizando…" background={palette.surface} color={palette.text} onPress={() => void locate.trigger()} />}
      <ErrorText>{error}</ErrorText>
      {msg ? <Body muted>{msg}</Body> : null}
      <ActionButton label="Salvar" busy={save.isRunning} busyLabel="Salvando…" background={palette.primary} color={palette.onPrimary} onPress={() => void save.trigger()} />
    </Screen>
  );
}
