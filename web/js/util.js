// Lightweight utility adapter for Three.js 3D valley engine
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const hourOf = (ts = Date.now()) => {
  const d = new Date(ts);
  return d.getHours() + d.getMinutes() / 60;
};
