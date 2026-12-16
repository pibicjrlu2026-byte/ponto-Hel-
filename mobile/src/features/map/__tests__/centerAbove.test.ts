import { centerAbove } from "../components/GoogleWebMap";

/** Projeção de mentira: 1 grau = 1 unidade do mundo, com o y crescendo para o sul, como no Google. */
const maps = {
  LatLng: class { constructor(public lat: number, public lng: number) {} },
  Point: class { constructor(public x: number, public y: number) {} },
};
const projection = {
  fromLatLngToPoint: (p: { lat: number; lng: number }) => ({ x: p.lng, y: -p.lat }),
  fromPointToLatLng: (p: { x: number; y: number }) => ({ lat: -p.y, lng: p.x }),
};

it("põe o centro do mapa ao sul da pessoa, para ela aparecer acima do painel", () => {
  const map = { getProjection: () => projection, getZoom: () => 4 };
  expect(centerAbove(maps, map, { lat: 12, lng: 20 }, 160)).toEqual({ lat: 2, lng: 20 });
});

it("sem projeção ainda, centraliza na pessoa", () => {
  expect(centerAbove(maps, { getProjection: () => undefined }, { lat: 10, lng: 20 }, 160)).toEqual({ lat: 10, lng: 20 });
});
