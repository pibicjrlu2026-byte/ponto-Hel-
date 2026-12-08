import type { MapStyleElement } from "react-native-maps";

/** Estilo escuro do Google Maps para o modo escuro do celular (issue #1). */
export const DARK_GOOGLE_STYLE: MapStyleElement[] = [
  // Mesmos tons do app e do mapa web no escuro: neutros com leve tom de ameixa, sem preto puro.
  { elementType: "geometry", stylers: [{ color: "#27222a" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#d9cfd6" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1d191e" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#5a505d" }] },
  { featureType: "landscape.man_made", elementType: "geometry", stylers: [{ color: "#2e2830" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#2f2a32" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#24302a" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#bdb2ba" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#4a424d" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#1d191e" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#5c5260" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#cfc5cc" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#3a333d" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#1f2a3d" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#9fb3cf" }] },
];
