import { mapProvider } from "@/services/config";
import { GoogleMap } from "./GoogleMap";
import { OsmMap } from "./OsmMap";
import type { MapCanvasProps } from "./types";

/** Escolhe o mapa pelo build: Google com chave, OpenStreetMap sem chave. */
export function MapCanvas(props: MapCanvasProps) {
  return mapProvider() === "google" ? <GoogleMap {...props} /> : <OsmMap {...props} />;
}
