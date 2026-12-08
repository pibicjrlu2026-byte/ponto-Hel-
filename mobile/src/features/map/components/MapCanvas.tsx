import { mapProvider } from "@/shared/config/env";
import { GoogleMap } from "./GoogleMap";
import { OsmMap } from "./OsmMap";
import type { MapCanvasProps } from "./types";

/** Escolhe a implementação do mapa pelo build: Google com chave, OpenStreetMap sem chave. */
export function MapCanvas(props: MapCanvasProps) {
  return mapProvider() === "google" ? <GoogleMap {...props} /> : <OsmMap {...props} />;
}
