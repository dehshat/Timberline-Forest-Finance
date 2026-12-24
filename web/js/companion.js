// Companion stage adapter for Three.js 3D valley engine
export function look(trail) {
  return { stage: Math.max(1, Math.min(5, Number(trail?.stage) || 1)) };
}
