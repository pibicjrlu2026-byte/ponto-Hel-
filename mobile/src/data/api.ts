import type { Fix } from "@/domain/locationBatch";
import type { SafePoint } from "@/data/points";
import type { Coordinates } from "@/domain/geo";
import type { WalkingRoute } from "@/domain/route";
import { API_URL } from "@/services/config";
import { getFirebase } from "@/data/firebase";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { auth?: boolean; timeoutMs?: number } = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (init.auth) {
    const user = getFirebase().auth.currentUser;
    if (!user) throw new ApiError(401, "Sem login");
    headers.Authorization = `Bearer ${await user.getIdToken()}`;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 10_000);
  try {
    const res = await fetch(`${API_URL}${path}`, { ...init, headers, signal: controller.signal });
    const body = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, (body as { title?: string } | null)?.title ?? `HTTP ${res.status}`);
    return body as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, "Sem conexão com o servidor");
  } finally {
    clearTimeout(timer);
  }
}

type ApiPoint = { id: string; name: string; activity: string | null; address: string | null; hours: string | null; phone?: string | null; lat: number; lng: number };

type ApiRoute = { distanceM: number; durationS: number; approximate: boolean; path: [number, number][]; steps: { instruction: string; distanceM: number; lat: number; lng: number }[] };

/** Cliente da API do Ponto Helô (backend/ na Vercel). */
export const api = {
  async points(): Promise<SafePoint[]> {
    const { points } = await call<{ points: ApiPoint[] }>("/api/points?limite=200");
    return points.map((p) => ({ id: p.id, name: p.name, activity: p.activity, address: p.address, hours: p.hours, phone: p.phone ?? null, latitude: p.lat, longitude: p.lng }));
  },
  /** Rota a pé até o ponto. A posição vai no corpo, nunca na URL. */
  async route(from: Coordinates, to: Coordinates): Promise<WalkingRoute> {
    const r = await call<ApiRoute>("/api/route", {
      method: "POST",
      timeoutMs: 8000,
      body: JSON.stringify({ from: { lat: from.latitude, lng: from.longitude }, to: { lat: to.latitude, lng: to.longitude } }),
    });
    return {
      distanceM: r.distanceM,
      durationS: r.durationS,
      approximate: r.approximate,
      path: r.path.map(([latitude, longitude]) => ({ latitude, longitude })),
      steps: r.steps.map((s) => ({ instruction: s.instruction, distanceM: s.distanceM, at: { latitude: s.lat, longitude: s.lng } })),
    };
  },
  alert(body: { key: string; fix: Fix; contacts: boolean; nearestPoint: boolean }) {
    return call<{ sent: number; repeated: number; nearestPointId: string | null }>("/api/alerts", { method: "POST", auth: true, body: JSON.stringify(body) });
  },
  locations(fixes: Fix[]) {
    return call<{ accepted: number; alerts: number }>("/api/locations", { method: "POST", auth: true, body: JSON.stringify({ fixes }) });
  },
  registerDevice(device: { deviceId: string; platform: "android" | "ios"; token: string }) {
    return call<{ ok: true }>("/api/devices", { method: "POST", auth: true, body: JSON.stringify(device) });
  },
  unregisterDevice(deviceId: string) {
    return call<{ ok: true }>(`/api/devices?deviceId=${encodeURIComponent(deviceId)}`, { method: "DELETE", auth: true });
  },
};
