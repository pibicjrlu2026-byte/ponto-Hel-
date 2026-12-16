import { useState } from "react";
import { googleMapsWebKey } from "@/shared/config/env";
import { GoogleWebMap } from "./GoogleWebMap";
import { MapUnavailable } from "./MapUnavailable";
import type { MapCanvasProps } from "./types";

/** Mapa do app web: sempre Google Maps. Se ele não abrir, avisa e deixa tentar de novo. */
export function MapCanvas(props: MapCanvasProps) {
  const key = googleMapsWebKey();
  const [failed, setFailed] = useState(false);
  if (!key) return <MapUnavailable padding={props.padding} />;
  if (failed) return <MapUnavailable padding={props.padding} onRetry={() => setFailed(false)} />;
  return <GoogleWebMap {...props} apiKey={key} onFail={() => setFailed(true)} />;
}
