import * as Location from "@/shared/location/device";

export type Position = { latitude: number; longitude: number; accuracy: number; timestamp: number };
type Listener = (p: Position) => void;

const WATCH_OPTIONS: Location.LocationOptions = { accuracy: Location.Accuracy.High, distanceInterval: 8, timeInterval: 3000 };
/** Precisão assumida quando o aparelho não informa nenhuma. */
const UNKNOWN_ACCURACY_M = 100;

/*
 * Um único acompanhamento de GPS para o app inteiro (issue #44). A tela do
 * mapa, o modo GPS e o compartilhamento do trajeto assinam este serviço em vez
 * de abrir cada um o seu `watchPositionAsync`. O GPS para quando ninguém mais
 * está ouvindo.
 */
const listeners = new Set<Listener>();
let subscription: Location.LocationSubscription | null = null;
let starting: Promise<void> | null = null;
let last: Position | null = null;

function emit(loc: Location.LocationObject) {
  last = {
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
    accuracy: loc.coords.accuracy ?? UNKNOWN_ACCURACY_M,
    timestamp: loc.timestamp,
  };
  for (const l of listeners) l(last);
}

async function ensureWatching(): Promise<void> {
  if (subscription || starting) return starting ?? undefined;
  starting = (async () => {
    const perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted) return;
    const sub = await Location.watchPositionAsync(WATCH_OPTIONS, emit);
    // Se todo mundo saiu enquanto o GPS ligava, desliga na hora.
    if (listeners.size === 0) sub.remove();
    else subscription = sub;
  })().finally(() => {
    starting = null;
  });
  return starting;
}

function stopIfIdle() {
  if (listeners.size > 0) return;
  subscription?.remove();
  subscription = null;
}

/** Recebe a posição a cada mudança. Devolve a função que cancela a assinatura. */
export function subscribeLocation(listener: Listener): () => void {
  listeners.add(listener);
  if (last) listener(last);
  void ensureWatching().catch(() => undefined);
  return () => {
    listeners.delete(listener);
    stopIfIdle();
  };
}

/** Última posição recebida nesta sessão do app (só na memória); null se ainda não houve. */
export const lastKnownPosition = (): Position | null => last;

/** Liga o GPS de novo (depois que a permissão foi concedida). */
export function restartLocation(): Promise<void> {
  subscription?.remove();
  subscription = null;
  return listeners.size ? ensureWatching() : Promise.resolve();
}

export function resetLocationForTests() {
  listeners.clear();
  subscription?.remove();
  subscription = null;
  starting = null;
  last = null;
}
