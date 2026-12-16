import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import type { Coordinates } from "@/shared/geo/geo";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { requestCurrentPosition } from "@/shared/location/currentPosition";
import type { WeeklySchedule } from "@/shared/schedule/weeklySchedule";
import { firestorePartnerRepository } from "../data/partnerRepository";
import type { PartnerRepository } from "../domain/partnerRepository";
import { errorCode, locationErrorMessage, pointErrorMessage, type LocationFailure } from "../domain/pointErrors";
import { canEditPublicData, formFromPoint, pointFormProblem, toPointInput, type MyPoint, type PointForm } from "../domain/pointForm";

/** GPS que não responde não pode deixar o botão girando para sempre. */
const LOCATE_TIMEOUT_MS = 20_000;

export type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready" };
type TextField = Exclude<keyof PointForm, "schedule">;

const logDev = (what: string, error: unknown) => {
  if (__DEV__) console.warn(`[ponto] ${what} falhou: ${errorCode(error)}`, error);
};

/** Cadastro do próprio estabelecimento: carrega, marca a localização e salva. */
export function usePartnerPoint(repo: PartnerRepository = firestorePartnerRepository) {
  const { user, profile, reload } = useAuth();
  const uid = user?.uid ?? null;
  const [point, setPoint] = useState<MyPoint | null>(null);
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState<PointForm>(() => formFromPoint(null, ""));
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [manualLatitude, setManualLatitude] = useState("");
  const [manualLongitude, setManualLongitude] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [locationFailure, setLocationFailure] = useState<LocationFailure | null>(null);
  // Só preenche o primeiro cadastro: mudar o nome da conta não recarrega o formulário.
  const profileName = useRef("");
  profileName.current = profile?.name ?? "";

  const apply = useCallback(
    (p: MyPoint | null) => {
      setPoint(p);
      setForm(formFromPoint(p, profileName.current));
      setCoords(p && typeof p.lat === "number" && typeof p.lng === "number" ? { latitude: p.lat, longitude: p.lng } : null);
      setManualLatitude(p && typeof p.lat === "number" ? String(p.lat) : "");
      setManualLongitude(p && typeof p.lng === "number" ? String(p.lng) : "");
    },
    [],
  );

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    setLoad({ status: "loading" });
    repo.load(uid).then(
      (p) => {
        if (!alive) return;
        apply(p);
        setLoad({ status: "ready" });
      },
      // Falha ao ler não é "sem cadastro": sem isso, o próximo Salvar tentaria criar de novo.
      (e: unknown) => {
        logDev("carregar", e);
        if (alive) setLoad({ status: "error", message: pointErrorMessage(e, "load") });
      },
    );
    return () => {
      alive = false;
    };
  }, [uid, repo, apply, attempt]);

  const retryLoad = () => setAttempt((n) => n + 1);
  const setField = (key: TextField) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const setSchedule = (schedule: WeeklySchedule) => setForm((f) => ({ ...f, schedule }));
  const setManualCoordinate = (axis: "latitude" | "longitude", raw: string) => {
    const nextLatitude = axis === "latitude" ? raw : manualLatitude;
    const nextLongitude = axis === "longitude" ? raw : manualLongitude;
    if (axis === "latitude") setManualLatitude(raw); else setManualLongitude(raw);
    const latitude = Number(nextLatitude.replace(",", "."));
    const longitude = Number(nextLongitude.replace(",", "."));
    setCoords(nextLatitude.trim() && nextLongitude.trim() && Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null);
  };
  const editable = canEditPublicData(point);

  const locate = useGuardedAction(async () => {
    try {
      const here = await requestCurrentPosition(LOCATE_TIMEOUT_MS);
      if (!here) throw Object.assign(new Error("denied"), { failure: "denied" as const });
      setLocationFailure(null);
      setError(null);
      setCoords(here);
      setManualLatitude(String(here.latitude));
      setManualLongitude(String(here.longitude));
    } catch (e) {
      const failure: LocationFailure = (e as { failure?: LocationFailure }).failure ?? "unavailable";
      logDev("localizar", e);
      setLocationFailure(failure);
      setError(locationErrorMessage(failure));
    }
  });

  const save = useGuardedAction(async () => {
    if (!user || load.status !== "ready") return;
    const problem = pointFormProblem(form, coords, editable);
    setError(problem);
    setMessage(null);
    if (problem || !coords) return;
    try {
      const mode = await repo.save(user.uid, toPointInput(form, coords));
      setMessage(mode === "create" ? "Cadastro enviado. A equipe confere antes de mostrar no mapa." : "Dados atualizados com sucesso.");
      if (mode === "update" && point?.status === "bloqueado") {
        await repo.resubmit().then(
          () => setMessage("Dados corrigidos e reenviados. A equipe vai analisar de novo."),
          () => {
            setMessage(null);
            setError("Os dados foram salvos, mas o pedido de nova análise não saiu. Toque em Salvar de novo.");
          },
        );
      }
    } catch (e) {
      logDev("salvar", e);
      setError(pointErrorMessage(e, "save"));
      return;
    }
    // Relê do servidor; se a leitura falhar, os dados já foram salvos e a tela mantém o que foi digitado.
    try {
      const fresh = await repo.load(user.uid);
      if (fresh) apply(fresh);
      // O nome da conta acompanha o do ponto: atualiza o que o app guarda dela.
      await reload();
    } catch (e) {
      logDev("reler", e);
    }
  });

  return {
    uid,
    load,
    retryLoad,
    point,
    editable,
    form,
    setField,
    setSchedule,
    coords,
    manualLatitude,
    manualLongitude,
    setManualCoordinate,
    error,
    message,
    locate,
    locationFailure,
    save,
  };
}
