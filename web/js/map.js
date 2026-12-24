// Sky palette and season adapter for Three.js 3D valley engine
import { hourOf } from './util.js';

export function paletteAt(now = Date.now(), mode = 'live') {
  const h = mode === 'dawn' ? 6.5 : mode === 'noon' ? 12 : mode === 'dusk' ? 18.2 : mode === 'night' ? 22.5 : hourOf(now);
  if (h >= 20.5 || h < 5) {
    return { sky: ['#091322', '#13243B', '#1C354D'] };
  }
  if (h >= 5 && h < 8) {
    return { sky: ['#1B3252', '#7A5468', '#E89B5C'] };
  }
  if (h >= 16.8 && h < 20.5) {
    return { sky: ['#1A2942', '#7E4D5A', '#E89B4C'] };
  }
  return { sky: ['#1F5E8E', '#5FA2C9', '#C6E2EE'] };
}

export function finalPalette(pal) {
  return pal;
}

export function season(now = Date.now()) {
  const m = new Date(now).getMonth();
  if (m === 11 || m <= 1) return 'winter';
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  return 'autumn';
}
