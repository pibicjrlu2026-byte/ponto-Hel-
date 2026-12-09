import Constants from "expo-constants";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { useMembershipState } from "@/features/team/hooks/useMembership";
import { buildInfo } from "@/shared/config/buildInfo";
import { currentTerritory } from "@/shared/config/territory";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { firestoreSurveyRepository, type SurveyRepository } from "../data/surveyRepository";
import { surveyStore } from "../data/surveyStore";
import { emptyAnswers, profilesFor, shouldInvite, toSurveyDoc, type Answers, type Likert, type SurveyProfile } from "../domain/survey";

/** Ligado no app.config.ts (FASE_DE_TESTES); desligado só se o build disser. */
export const surveyEnabled = () => Constants.expoConfig?.extra?.usabilitySurvey !== false;

/** Mostra o item "Avaliar o app" no menu da conta? */
export function useUsabilityInvite(): boolean {
  const { verified } = useAuth();
  const [invite, setInvite] = useState(false);
  useEffect(() => {
    let alive = true;
    void Promise.all([surveyStore.answered(), surveyStore.opens()]).then(([answered, opens]) => {
      if (alive) setInvite(shouldInvite({ enabled: surveyEnabled(), verified, answered, opens }));
    });
    return () => {
      alive = false;
    };
  }, [verified]);
  return invite;
}

/** Formulário do questionário (issue #117). */
export function useUsabilitySurvey(repo: SurveyRepository = firestoreSurveyRepository) {
  const { profile: account } = useAuth();
  const researcher = useResearcher();
  const membership = useMembershipState();
  const profiles = profilesFor(account?.role ?? null, researcher.status === "researcher", membership.state.status === "member");
  const [profile, setProfile] = useState<SurveyProfile | null>(null);
  const [answers, setAnswers] = useState<Answers>(emptyAnswers);
  const [liked, setLiked] = useState("");
  const [improve, setImprove] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const chosen = profile ?? (profiles.length === 1 ? profiles[0]! : null);

  const answer = useCallback((index: number, value: Likert) => {
    setAnswers((current) => current.map((a, i) => (i === index ? value : a)));
  }, []);

  const submit = useGuardedAction(async () => {
    if (!chosen) return setError("Escolha como você usa o app.");
    const doc = toSurveyDoc({ profile: chosen, answers, liked, improve, appVersion: buildInfo().version, territory: currentTerritory().id });
    if (!doc) return setError("Responda as 10 afirmações (de 1 a 5).");
    setError(null);
    try {
      await repo.submit(doc);
      await surveyStore.markAnswered();
      setSent(true);
    } catch {
      setError("Não foi possível enviar agora. Tente de novo com internet.");
    }
  });

  /** "Não quero responder": o convite some deste aparelho. */
  const dismiss = useCallback(() => surveyStore.markAnswered(), []);

  return { profiles, profile: chosen, setProfile, answers, answer, liked, setLiked, improve, setImprove, submit, dismiss, error, sent };
}
