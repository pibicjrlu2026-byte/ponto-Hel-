export const A = { lat: -9.55, lng: -35.77 };
export const B = { lat: -9.556, lng: -35.776 };

export const osrmBody = {
  code: "Ok",
  routes: [{
    distance: 900, duration: 600,
    geometry: { coordinates: [[-35.77, -9.55], [-35.773, -9.553], [-35.776, -9.556]] },
    legs: [{ steps: [
      { maneuver: { type: "depart", location: [-35.77, -9.55] }, name: "Rua A", distance: 400 },
      { maneuver: { type: "turn", modifier: "left", location: [-35.773, -9.553] }, name: "Av. B", distance: 500 },
      { maneuver: { type: "arrive", location: [-35.776, -9.556] }, name: "", distance: 0 },
    ] }],
  }],
};
