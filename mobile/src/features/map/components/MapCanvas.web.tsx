import { useState } from "react";
import { googleMapsWebKey } from "@/shared/config/env";
import { GoogleWebMap } from "./GoogleWebMap";
import { MapLibreWebMap } from "./MapLibreWebMap";
import type { MapCanvasProps } from "./types";

/**
 * App web: Google Maps quando o build tem a chave web (EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY);
 * sem chave, ou se o Google recusar a chave, OpenStreetMap (MapLibre).
 */
export function MapCanvas(props: MapCanvasProps) {
  const key = googleMapsWebKey();
  const [failed, setFailed] = useState(false);
  if (key && !failed) return <GoogleWebMap {...props} apiKey={key} onFail={() => setFailed(true)} />;
  return <MapLibreWebMap {...props} />;
}
