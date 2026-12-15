import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { userAdminRepository } from "@/features/userAdmin/data/userAdminRepository";
import type { AdminUser } from "@/features/userAdmin/domain/users";
import { companyApi } from "@/features/company/data/companyApi";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { Body, Card, ErrorText, Field, Screen, SectionTitle } from "@/shared/ui/Screen";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { spacing, usePalette } from "@/shared/ui/theme";

export default function NewCompanyScreen() {
  const router = useRouter();
  const palette = usePalette();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [owner, setOwner] = useState<AdminUser | null>(null);
  const [form, setForm] = useState({ name: "", cnpj: "", activity: "", postalCode: "", street: "", number: "", district: "", city: "", state: "", phone: "", hours: "", employeeCountRange: "" as "" | "1" | "2a5" | "6mais", lat: "", lng: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    void userAdminRepository.list(1, 100).then((result) => {
      const list = Array.isArray(result) ? result : result.items;
      setUsers(list.filter((u) => u.role === "company"));
    }).catch(() => setError("Não foi possível carregar as contas."));
  }, []);
  const set = (key: keyof typeof form) => (value: string) => setForm((old) => ({ ...old, [key]: value }));
  const candidates = users.filter((u) => `${u.name} ${u.point?.name ?? ""} ${u.uid}`.toLowerCase().includes(search.toLowerCase())).slice(0, 5);
  const submit = async () => {
    if (!owner) { setError("Selecione a conta responsável pelo ponto."); return; }
    setBusy(true); setError(null);
    try {
      await companyApi.createRemote({ ownerUid: owner.uid, name: form.name, ...(form.cnpj.trim() ? { cnpj: form.cnpj } : {}), activity: form.activity, address: { postalCode: form.postalCode, street: form.street, number: form.number, district: form.district, city: form.city, state: form.state }, phone: form.phone, hours: form.hours, ...(form.employeeCountRange ? { employeeCountRange: form.employeeCountRange } : {}), ...(form.lat.trim() && form.lng.trim() ? { coordinates: { lat: Number(form.lat), lng: Number(form.lng) } } : {}) });
      router.back();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível cadastrar o ponto de acolhimento."); }
    finally { setBusy(false); }
  };
  return <Screen title="Ponto de acolhimento">
    <Card highlighted><Body>Uma conta pode ter um único ponto de acolhimento.</Body><Body muted>Este formulário cria ou atualiza o ponto remotamente. O GPS não é necessário.</Body></Card>
    <Field label="Ponto de acolhimento" value={owner ? owner.name : search} onChangeText={(v) => { setOwner(null); setSearch(v); }} placeholder="Buscar nome ou ID" />
    {!owner ? candidates.map((u) => <Pressable key={u.uid} onPress={() => { setOwner(u); setSearch(""); }} style={[styles.ownerCandidate, { backgroundColor: palette.surface, borderColor: palette.border }]}><View style={[styles.ownerIcon, { backgroundColor: palette.primarySurface }]}><Text style={{ color: palette.primary, fontWeight: "800" }}>{(u.point?.name || u.name).slice(0, 1).toUpperCase()}</Text></View><View style={styles.ownerCopy}><Text style={{ color: palette.text, fontWeight: "800" }}>{u.point?.name || u.name}</Text><Text style={{ color: palette.muted }}>{u.point ? "Ponto já cadastrado · atualizar dados" : "Ainda sem ponto cadastrado"}</Text></View></Pressable>) : null}
    <Field label="Nome" value={form.name} onChangeText={set("name")} />
    <Field label="CNPJ (bloqueado após cadastro)" value={form.cnpj} onChangeText={set("cnpj")} keyboardType="number-pad" />
    <Field label="Atividade" value={form.activity} onChangeText={set("activity")} />
    <Field label="CEP" value={form.postalCode} onChangeText={set("postalCode")} keyboardType="number-pad" />
    <Field label="Logradouro" value={form.street} onChangeText={set("street")} />
    <Field label="Número" value={form.number} onChangeText={set("number")} />
    <Field label="Bairro" value={form.district} onChangeText={set("district")} />
    <View style={{ flexDirection: "row", gap: spacing.sm }}><View style={{ flex: 1 }}><Field label="Cidade" value={form.city} onChangeText={set("city")} /></View><View style={{ width: 70 }}><Field label="UF" value={form.state} onChangeText={(v) => set("state")(v.toUpperCase().slice(0, 2))} autoCapitalize="characters" maxLength={2} /></View></View>
    <Field label="Telefone" value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" />
    <Field label="Horário de funcionamento" value={form.hours} onChangeText={set("hours")} />
    <SectionTitle>Quadro de funcionários</SectionTitle>
    <OptionGroup testID="remote-employee-count" options={[{ value: "1" as const, label: "1 pessoa" }, { value: "2a5" as const, label: "2 a 5 pessoas" }, { value: "6mais" as const, label: "6 ou mais pessoas" }]} value={form.employeeCountRange || null} onChange={(employeeCountRange) => setForm((old) => ({ ...old, employeeCountRange }))} />
    <Card><Body>Coordenadas manuais</Body><Body muted>Se não informar, o servidor tenta resolver pelo endereço quando houver geocodificador configurado.</Body>
      <View style={{ flexDirection: "row", gap: spacing.sm }}><View style={{ flex: 1 }}><Field label="Latitude" value={form.lat} onChangeText={set("lat")} keyboardType="decimal-pad" /></View><View style={{ flex: 1 }}><Field label="Longitude" value={form.lng} onChangeText={set("lng")} keyboardType="decimal-pad" /></View></View>
    </Card>
    <ErrorText>{error}</ErrorText><ActionButton label={owner?.point ? "Atualizar ponto" : "Cadastrar ponto"} busy={busy} onPress={() => setConfirm(true)} />
    <ConfirmModal
      testID="confirmar-cadastro-ponto"
      visible={confirm}
      title={owner?.point ? "Atualizar ponto de acolhimento?" : "Cadastrar ponto de acolhimento?"}
      message={`${form.name || "Ponto sem nome"} · ${form.city || "Cidade não informada"}/${form.state || "UF"}. Confira os dados antes de enviar.`}
      confirmLabel={owner?.point ? "Atualizar ponto" : "Cadastrar ponto"}
      busy={busy}
      busyLabel="Salvando…"
      onConfirm={() => void submit().finally(() => setConfirm(false))}
      onCancel={() => setConfirm(false)}
    />
  </Screen>;
}

const styles = { ownerCandidate: { flexDirection: "row" as const, alignItems: "center" as const, gap: spacing.sm, borderWidth: 1, borderRadius: 18, padding: spacing.sm }, ownerIcon: { width: 40, height: 40, borderRadius: 14, alignItems: "center" as const, justifyContent: "center" as const }, ownerCopy: { flex: 1, gap: 2 } };
