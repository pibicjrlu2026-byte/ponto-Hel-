/**
 * Portas (interfaces) da aplicação. Os casos de uso dependem só delas
 * (inversão de dependência); o Firebase fica nas implementações em src/infra.
 */
import type { Fix } from "./location.js";
import type { PublicPoint } from "./points.js";
import type { Coords } from "./geo.js";
import type { Route } from "./route.js";

export type Profile = { uid: string; name: string; role: "user" | "company" };
export type Device = { deviceId: string; platform: "android" | "ios"; token: string };
export type NewAlert = { id: string; fromUid: string; fromName: string; toType: "company" | "contact"; toUid: string; lat: number; lng: number };

export interface PointsReader {
  listApproved(): Promise<PublicPoint[]>;
}

export interface ProfilesReader {
  get(uid: string): Promise<Profile | null>;
  contactsOf(uid: string): Promise<string[]>;
}

export interface AlertsStore {
  /** Cria se não existir; devolve false se o ID já existia (pedido repetido). */
  createIfAbsent(alert: NewAlert): Promise<boolean>;
  /** Alertas ainda abertos que a pessoa enviou nas últimas horas. */
  openAlertIdsFrom(uid: string, sinceMs: number): Promise<string[]>;
  appendLocations(alertId: string, fixes: Fix[]): Promise<void>;
}

export interface LocationStore {
  last(uid: string): Promise<Fix | null>;
  save(uid: string, fix: Fix): Promise<void>;
}

export interface DevicesStore {
  upsert(uid: string, device: Device): Promise<void>;
  remove(uid: string, deviceId: string): Promise<void>;
  list(uid: string): Promise<Device[]>;
  removeToken(uid: string, token: string): Promise<void>;
}

export type PushResult = { token: string; ok: boolean; invalidToken: boolean };

export interface PushSender {
  send(tokens: string[], message: { title: string; body: string; data: Record<string, string> }): Promise<PushResult[]>;
}

export interface NotificationLog {
  record(entry: { alertId: string; toUid: string; sent: number; failed: number; invalidated: number }): Promise<void>;
}

export interface Clock {
  now(): number;
}

export interface RouteProvider {
  walking(from: Coords, to: Coords): Promise<Route | null>;
}
