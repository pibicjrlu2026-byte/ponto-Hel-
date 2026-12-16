import { hasGoogleMapsKey } from "@/shared/config/env";
import { GoogleMap } from "./GoogleMap";
import { MapUnavailable } from "./MapUnavailable";
import type { MapCanvasProps } from "./types";

/** Mapa do app: sempre Google Maps. Sem a chave no build, o Android fecharia o app ao abrir o mapa; por isso o aviso. */
export function MapCanvas(props: MapCanvasProps) {
  return hasGoogleMapsKey() ? <GoogleMap {...props} /> : <MapUnavailable padding={props.padding} />;
}
