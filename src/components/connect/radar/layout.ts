const BASE = {
  stage: 200,
  disc: 76,
  node: 36,
  rings: [0.52, 0.76, 1],
};

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

const BASE_SLOTS = [
  { angle: -50, radius: 100 },
  { angle: 200, radius: 88 },
  { angle: 22, radius: 104 },
  { angle: 142, radius: 94 },
  { angle: -125, radius: 104 },
  { angle: 88, radius: 86 },
].map(({ angle, radius }) => ({
  x: Math.cos(toRadians(angle)) * radius * 0.78,
  y: Math.sin(toRadians(angle)) * radius * 0.78,
}));

export const MAX_NODES = BASE_SLOTS.length;

const BASE_STARS = Array.from({ length: 12 }, (_, index) => {
  const angle = index * 2.4;
  const radius = (56 + ((index * 37) % 64)) * 0.78;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, group: index % 2 };
});

export interface RadarGeometry {
  scale: number;
  stage: number;
  disc: number;
  node: number;
  rings: number[];
  slots: { x: number; y: number }[];
  stars: { x: number; y: number; group: number }[];
}

const cache = new Map<number, RadarGeometry>();

export const radarGeometry = (scale = 1): RadarGeometry => {
  const cached = cache.get(scale);
  if (cached) return cached;
  const geometry: RadarGeometry = {
    scale,
    stage: Math.round(BASE.stage * scale),
    disc: Math.round(BASE.disc * scale),
    node: Math.round(BASE.node * scale),
    rings: BASE.rings.map(fraction => fraction),
    slots: BASE_SLOTS.map(slot => ({ x: slot.x * scale, y: slot.y * scale })),
    stars: BASE_STARS.map(star => ({ x: star.x * scale, y: star.y * scale, group: star.group })),
  };
  cache.set(scale, geometry);
  return geometry;
};

export const assignSlots = (previous: Map<string, number>, keys: string[]): Map<string, number> => {
  const next = new Map<string, number>();
  const used = new Set<number>();

  keys.forEach(key => {
    const slot = previous.get(key);
    if (slot !== undefined) {
      next.set(key, slot);
      used.add(slot);
    }
  });

  keys.forEach(key => {
    if (next.has(key)) return;
    for (let slot = 0; slot < MAX_NODES; slot++) {
      if (!used.has(slot)) {
        next.set(key, slot);
        used.add(slot);
        break;
      }
    }
  });

  return next;
};
