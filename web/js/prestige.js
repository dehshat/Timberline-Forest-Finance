// Relic and prestige summary adapter for Three.js 3D valley engine
export function forgedRelics(S) {
  return S?.camp?.relics || [];
}
export function prestigeSummary(S) {
  return { sundial: (S?.camp?.tier || 1) >= 2 };
}
