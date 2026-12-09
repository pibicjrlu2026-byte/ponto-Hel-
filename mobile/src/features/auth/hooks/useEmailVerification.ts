import { useCallback, useEffect, useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { apiEmailVerifier, signupEmailMemory } from "../data/apiEmailVerifier";
import { emailProblem, normalizeEmail } from "../domain/email";
import { codeProblem, confirmErrorMessage, RESEND_COOLDOWN_S, sendErrorMessage, type EmailVerifier } from "../domain/emailVerification";
import { useAuth } from "./AuthProvider";

const TICK_MS = 1000;

/** Tela "Confirme seu e-mail" (issue #181): código, reenviar com espera e trocar e-mail. */
export function useEmailVerification(verifier: EmailVerifier = apiEmailVerifier) {
  const { reload } = useAuth();
  /** E-mail mascarado para onde o código foi; null enquanto não foi enviado. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [email, setEmail] = useState(() => signupEmailMemory.get() ?? "");
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    verifier
      .status()
      .then((s) => {
        if (!alive) return;
        if (s.verified) return void reload();
        setSentTo(s.email);
        setCooldown(s.resendInS);
      })
      .catch(() => undefined)
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [verifier, reload]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), TICK_MS);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const send = useGuardedAction(async () => {
    const problem = emailProblem(email);
    setError(problem);
    if (problem) return;
    try {
      const r = await verifier.send(normalizeEmail(email));
      signupEmailMemory.set(normalizeEmail(email));
      setSentTo(r.email);
      setCooldown(r.resendInS || RESEND_COOLDOWN_S);
      setEditing(false);
      setCode("");
    } catch (e) {
      setError(sendErrorMessage(e));
    }
  });

  const confirm = useGuardedAction(async () => {
    const problem = codeProblem(code);
    setError(problem);
    if (problem) return;
    try {
      await verifier.confirm(code);
      signupEmailMemory.set(null);
      await reload();
    } catch (e) {
      setError(confirmErrorMessage(e));
    }
  });

  const changeEmail = useCallback(() => {
    setError(null);
    setEditing(true);
  }, []);

  /** Pede o e-mail quando ainda não há código enviado ou quando ela quer trocar. */
  const askingEmail = !sentTo || editing;

  return { loading, sentTo, askingEmail, email, setEmail, code, setCode, cooldown, error, send, confirm, changeEmail, cancelEdit: () => setEditing(false) };
}
