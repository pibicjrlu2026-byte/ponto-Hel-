import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import type { Coordinates } from "@/shared/geo/geo";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { requestCurrentPosition } from "@/shared/location/currentPosition";
import { firestorePartnerRepository, type PartnerRepository } from "../data/partnerRepository";
import { formFromPoint, pointFormProblem, toPointInput, type MyPoint, type PointForm } from "../domain/pointForm";

/** Cadastro do próprio estabelecimento: carrega, marca a localização e salva. */
export function usePartnerPoint(repo: PartnerRepository = firestorePartnerRepository) {
  const { user, profile } = useAuth();
  const [point, setPoint] = useState<MyPoint | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState<PointForm>(() => formFromPoint(null, ""));
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    void repo
      .load(user.uid)
      .catch(() => null)
      .then((p) => {
        setPoint(p);
        setForm(formFromPoint(p, profile?.name ?? ""));
        if (p) setCoords({ latitude: p.lat, longitude: p.lng });
        setLoaded(true);
      });
  }, [user, profile, repo]);

  const setField = (key: keyof PointForm) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const locate = useGuardedAction(async () => {
    const here = await requestCurrentPosition().catch(() => null);
    if (!here) return setError("Libere a localização para marcar o estabelecimento.");
    setError(null);
    setCoords(here);
  });

  const save = useGuardedAction(async () => {
    if (!user) return;
    const problem = pointFormProblem(form, coords);
    setError(problem);
    if (problem || !coords) return;
    try {
      await repo.save(user.uid, toPointInput(form, coords), point !== null);
      setPoint(await repo.load(user.uid));
      setMessage("Dados salvos.");
    } catch {
      setError("Não foi possível salvar.");
    }
  });

  return { uid: user?.uid ?? null, loaded, point, form, setField, coords, error, message, locate, save };
}
