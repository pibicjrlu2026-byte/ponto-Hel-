import { randomUUID } from "node:crypto";
import { waitUntil } from "@vercel/functions";
import { getFirestore } from "firebase-admin/firestore";
import { adminApp } from "../firebase/adminApp.js";
import { FirestoreOpsSink } from "./firestoreOpsSink.js";
import { classify, routeLabel, sanitizeMessage, writeLine, type OpsEvent, type OpsReviewStore, type OpsSink, type OpsSource } from "./opsLog.js";

import { auditOf } from "./requestAudit.js";

let sink: OpsSink | null | undefined;

/** Sink do Firestore, criado uma vez; null sem conta de serviço (só o log da Vercel). */
export function opsSink(): OpsSink | null {
  if (sink !== undefined) return sink;
  const app = adminApp();
  sink = app ? new FirestoreOpsSink(getFirestore(app)) : null;
  return sink;
}

export function opsReviewStore(): OpsReviewStore | null {
  const app = adminApp();
  return app ? new FirestoreOpsSink(getFirestore(app)) : null;
}

/** Testes trocam o destino (null = só o log). */
export function setOpsSink(next: OpsSink | null | undefined): void {
  sink = next;
}

export const requestIdOf = (request: Request): string => request.headers.get("x-vercel-id")?.slice(0, 80) ?? randomUUID();

/** Registra o evento: sempre no log; no Firestore quando é falha ou ação concluída. Nunca derruba a resposta. */
export function recordOps(event: OpsEvent, persist: boolean): void {
  try {
    writeLine(event);
    const target = persist ? opsSink() : null;
    if (target) waitUntil(target.record(event).catch((e) => console.error("[ops] falha ao gravar evento", sanitizeMessage(e))));
  } catch {
    // Rastrear nunca pode impedir o atendimento.
  }
}

export function traceRequest(request: Request, response: Response, startedAt: number, requestId: string, failure: unknown, source: OpsSource = "api"): void {
  const { level, persist: wanted } = classify(request.method, response.status);
  const route = routeLabel(request.url);
  // O próprio relato de erro do app já vira um evento; o "concluído" dele seria ruído.
  const persist = wanted && !(level === "info" && route.endsWith("action=client-error"));
  recordOps(
    {
      at: Date.now(),
      level,
      source,
      route,
      method: request.method,
      status: response.status,
      durationMs: Date.now() - startedAt,
      requestId,
      ...auditOf(request),
      message: level === "error" ? sanitizeMessage(failure ?? `HTTP ${response.status}`) : null,
    },
    persist,
  );
}

const APP_ROUTE = /^[A-Za-z0-9/_[\]().:-]{1,80}$/;

/** Erro relatado pelo app (tela quebrou, API falhou do lado dela). Vira evento de erro da fonte "app". */
export function recordClientError(input: { message?: unknown; screen?: unknown; status?: unknown; kind?: unknown }, requestId: string, request: Request): void {
  const screen = typeof input.screen === "string" && APP_ROUTE.test(input.screen) ? input.screen : "?";
  const kind = input.kind === "api" || input.kind === "crash" ? input.kind : "crash";
  const status = typeof input.status === "number" && Number.isInteger(input.status) && input.status >= 0 && input.status < 600 ? input.status : 0;
  recordOps(
    { ...auditOf(request), fields: [], at: Date.now(), level: "error", source: "app", route: screen, method: kind === "api" ? "APP-API" : "APP", status, durationMs: 0, requestId, message: sanitizeMessage(input.message) },
    true,
  );
}
