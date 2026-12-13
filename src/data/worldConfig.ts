export const WORLD_PLAYABLE_RADIUS = 55.0;
export const WORLD_MAP_HALF_EXTENT = 62.0;
export const WORLD_MAP_SIZE = WORLD_MAP_HALF_EXTENT * 2;

export const RING_ROAD_INNER_R = 44.0;
export const RING_ROAD_OUTER_R = 48.2;
export const RING_ROAD_CENTER_R = (RING_ROAD_INNER_R + RING_ROAD_OUTER_R) / 2;

export const SPACE_LAUNCH_PAD_POS = { x: 24.5, z: -34.0 };
export const VOICE_LAUNCH_PAD_POS = { x: -25.5, z: -33.5 };
export const ZOMBIE_GATE_POS = { x: 0, z: 37.5 };

export const HARBOR_BAY_START_X = 39.5;

export function worldToMapPct(x: number, z: number): { leftPct: number; topPct: number } {
  const leftPct = Math.min(95, Math.max(5, ((x + WORLD_MAP_HALF_EXTENT) / WORLD_MAP_SIZE) * 100));
  const topPct = Math.min(95, Math.max(5, ((z + WORLD_MAP_HALF_EXTENT) / WORLD_MAP_SIZE) * 100));
  return {
    leftPct: Number(leftPct.toFixed(1)),
    topPct: Number(topPct.toFixed(1)),
  };
}
