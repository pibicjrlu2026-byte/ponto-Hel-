import { apiRequest } from "@/shared/api/client";
import type { SafetyCodeResponse } from "../domain/safetyCode";

/** Só a dona do ponto e quem tem alerta aberto para ele recebem o código (403 para as outras contas). */
export const fetchSafetyCode = (pointId: string) =>
  apiRequest<SafetyCodeResponse>(`/api/safety-code?point=${encodeURIComponent(pointId)}`, { auth: true });
