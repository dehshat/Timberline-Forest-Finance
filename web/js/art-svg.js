// Timberline v6 — Crisp Firewatch-Inspired SVG Art Library
// Includes: 5-Tier Timberline Camp, 3 Starter Companions, Wild Creatures & Bosses, Relics & UI Icons.

export function iconSvg(name) {
  const paths = {
    camp:     '<path d="M12 3L3 20h18L12 3zm0 5.5L16.5 18h-9L12 8.5z"/><path d="M12 14v4"/>',
    wilds:    '<path d="M3 18l5-10 4 6 3-4 6 8H3z"/><circle cx="17" cy="6" r="2"/>',
    party:    '<circle cx="9" cy="8" r="3.5"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16.5 7.5a2.5 2.5 0 1 1 0 5"/><path d="M17 14c2.5.4 4 2.1 4 5"/>',
    ledger:   '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    sword:    '<path d="M14.5 4.5L19.5 9.5L9 20H4v-5L14.5 4.5z"/><path d="M12 7l5 5"/>',
    shield:   '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/>',
    bolt:     '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
    retreat:  '<path d="M9 14l-5-5 5-5"/><path d="M4 9h10a5 5 0 0 1 0 10h-3"/>',
    history:  '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    plus:     '<path d="M12 5v14M5 12h14"/>',
    flame:    '<path d="M12 3c2 3 5 5.5 5 9.5a5 5 0 1 1-10 0c0-2.2 1-4.1 2.4-5.7.2 1.7 1.2 2.7 2.6 2.7C11.4 7.5 11.4 5 12 3z"/>',
    compass:  '<circle cx="12" cy="12" r="9"/><polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5"/>',
    laptop:   '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
    cabin:    '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><rect x="10" y="14" width="4" height="6"/>',
    spark:    '<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z"/>',
    edu:      '<path d="M2 9l10-5 10 5-10 5-10-5z"/><path d="M6 11v5c0 1.8 2.7 3 6 3s6-1.2 6-3v-5"/>',
    lock:     '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    check:    '<path d="M5 13l4 4L19 7"/>',
    crown:    '<path d="M3 17l2-9 5 4 2-6 2 6 5-4 2 9H3z"/>',
    lantern:  '<path d="M9 4h6M10 4v2h4V4"/><rect x="7" y="6" width="10" height="12" rx="3"/><path d="M12 9v6"/>',
    bell:     '<path d="M18 16H6l1.5-2V10a4.5 4.5 0 0 1 9 0v4L18 16z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
    prism:    '<polygon points="12,3 21,19 3,19"/><path d="M12 3v16"/>',
    timber:   '<rect x="4" y="7" width="16" height="10" rx="5"/><circle cx="8" cy="12" r="2.2"/>',
    download: '<path d="M12 4v11m0 0l-4-4m4 4l4-4"/><path d="M4 19h16"/>',
    upload:   '<path d="M12 15V4m0 0L8 8m4-4l4 4"/><path d="M4 19h16"/>',
    edit:     '<path d="M14 4l6 6L8 22H2v-6L14 4z"/>',
  };
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>`;
}

/**
 * 5-Tier Visual Timberline Camp SVG:
 * Tier 1: Tent
 * Tier 2: Campfire Outpost
 * Tier 3: Timber Cabin
 * Tier 4: Watchtower Lodge
 * Tier 5: Mountain Sanctuary (with Aurora + Relics glow)
 */
export function campSceneSvg(tier = 1, companionId = 'ember', relicCount = 0) {
  const aurora = tier >= 5 ? `
    <path d="M0 44 Q90 12 180 38 T360 24 L360 58 Q260 40 180 62 T0 66 Z" fill="url(#auroraGrad)" opacity=".55"/>
  ` : '';

  const structure = tier === 1 ? `
    <!-- Tier 1: Canvas Tent -->
    <polygon points="145,148 182,102 219,148" fill="#D98A42"/>
    <polygon points="182,102 219,148 198,148" fill="#A95F26"/>
    <polygon points="172,148 182,118 192,148" fill="#172421"/>
    <line x1="145" y1="148" x2="132" y2="152" stroke="#E8C99B" stroke-width="1.2"/>
    <line x1="219" y1="148" x2="232" y2="152" stroke="#E8C99B" stroke-width="1.2"/>
  ` : tier === 2 ? `
    <!-- Tier 2: Campfire Outpost -->
    <polygon points="122,148 156,104 190,148" fill="#D98A42"/>
    <polygon points="146,148 156,118 166,148" fill="#172421"/>
    <rect x="200" y="132" width="22" height="16" rx="2" fill="#7C5336"/>
    <line x1="234" y1="148" x2="234" y2="108" stroke="#5D4031" stroke-width="3"/>
    <line x1="234" y1="112" x2="246" y2="112" stroke="#5D4031" stroke-width="2.5"/>
    <circle cx="245" cy="118" r="5" fill="#FFD982"/>
    <circle cx="245" cy="118" r="14" fill="#FFD982" opacity=".2"/>
  ` : tier === 3 ? `
    <!-- Tier 3: Timber Cabin -->
    <rect x="134" y="106" width="92" height="44" rx="2" fill="#6F4A33"/>
    <polygon points="124,108 180,74 236,108" fill="#3B2922"/>
    <rect x="204" y="76" width="12" height="22" fill="#4A352C"/>
    <rect x="171" y="122" width="18" height="28" rx="1" fill="#322019"/>
    <rect x="145" y="116" width="16" height="14" rx="1.5" fill="#FFD982"/>
    <rect x="199" y="116" width="16" height="14" rx="1.5" fill="#FFD982"/>
    <circle cx="210" cy="68" r="5" fill="#DCE4E0" opacity=".25"/>
    <circle cx="215" cy="59" r="7" fill="#DCE4E0" opacity=".18"/>
  ` : tier === 4 ? `
    <!-- Tier 4: Watchtower Lodge -->
    <path d="M156 150 L166 96 H194 L204 150 H196 L189 108 H171 L164 150 Z" fill="#4C3528"/>
    <line x1="162" y1="126" x2="198" y2="126" stroke="#36241B" stroke-width="3"/>
    <rect x="150" y="92" width="60" height="6" rx="1" fill="#7D563B"/>
    <rect x="158" y="66" width="44" height="26" rx="2" fill="#5D3E2D"/>
    <rect x="164" y="72" width="32" height="14" rx="1.5" fill="#FFE08C"/>
    <polygon points="148,68 180,48 212,68" fill="#2A1D18"/>
    <circle cx="180" cy="79" r="32" fill="#FFE08C" opacity=".16"/>
  ` : `
    <!-- Tier 5: Mountain Sanctuary -->
    <rect x="118" y="108" width="124" height="42" rx="3" fill="#5A3E30"/>
    <polygon points="108,110 180,74 252,110" fill="#2A1F1D"/>
    <rect x="162" y="62" width="36" height="28" rx="2" fill="#6F4C3A"/>
    <polygon points="154,64 180,44 206,64" fill="#231917"/>
    <rect x="168" y="68" width="24" height="14" rx="1.5" fill="#FFF0B8"/>
    <rect x="132" y="118" width="18" height="16" rx="1.5" fill="#FFE08C"/>
    <rect x="210" y="118" width="18" height="16" rx="1.5" fill="#FFE08C"/>
    <rect x="170" y="120" width="20" height="30" rx="2" fill="#322019"/>
    <circle cx="180" cy="75" r="46" fill="#FFE08C" opacity=".18"/>
  `;

  // Campfire glow in foreground
  const fire = `
    <ellipse cx="110" cy="154" rx="14" ry="4" fill="#1A120E"/>
    <path d="M104 152 Q110 132 116 152 Z" fill="#FF7B29"/>
    <path d="M107 152 Q110 140 113 152 Z" fill="#FFE08C"/>
    <circle cx="110" cy="144" r="22" fill="#FF9F43" opacity=".18"/>
  `;

  // Relic totems along the ridge
  let relicStars = '';
  for (let i = 0; i < Math.min(5, relicCount); i++) {
    const rx = 258 + i * 16;
    relicStars += `<circle cx="${rx}" cy="138" r="3.5" fill="#FFE08C"/><circle cx="${rx}" cy="138" r="8" fill="#FFE08C" opacity=".2"/>`;
  }

  return `<svg class="camp-svg" viewBox="0 0 360 180" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Timberline Camp Tier ${tier}">
    <defs>
      <linearGradient id="campSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0E1B24"/>
        <stop offset="55%" stop-color="#27404D"/>
        <stop offset="100%" stop-color="#C97F4B"/>
      </linearGradient>
      <linearGradient id="auroraGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#34D399"/>
        <stop offset="50%" stop-color="#38BDF8"/>
        <stop offset="100%" stop-color="#A78BFA"/>
      </linearGradient>
    </defs>
    <rect width="360" height="180" fill="url(#campSky)"/>
    ${aurora}
    <g fill="#FFF6D6" opacity=".75">
      <circle cx="34" cy="24" r="1.2"/><circle cx="88" cy="16" r="1"/><circle cx="144" cy="30" r="1.3"/>
      <circle cx="222" cy="18" r="1"/><circle cx="288" cy="26" r="1.4"/><circle cx="332" cy="14" r="1"/>
    </g>
    <circle cx="294" cy="56" r="16" fill="#FFF0BE" opacity=".88"/>
    <path d="M0 124 L54 78 L98 106 L154 62 L212 104 L268 70 L322 98 L360 82 V180 H0 Z" fill="#1C3339"/>
    <path d="M0 138 Q95 120 185 138 T360 132 V180 H0 Z" fill="#132623"/>
    <path d="M0 152 Q180 138 360 154 V180 H0 Z" fill="#0D1917"/>
    <!-- Pine silhouettes -->
    <g fill="#0A1412">
      <polygon points="24,150 38,104 52,150"/><polygon points="48,154 60,116 72,154"/>
      <polygon points="288,152 302,102 316,152"/><polygon points="314,154 328,112 342,154"/>
    </g>
    ${structure}
    ${fire}
    ${relicStars}
    <g transform="translate(64 126) scale(.38)">${companionSvgInner(companionId)}</g>
  </svg>`;
}

function companionSvgInner(id) {
  if (id === 'pip') {
    // Mountain Pika
    return `
      <ellipse cx="48" cy="64" rx="22" ry="20" fill="#B5C98E"/>
      <circle cx="34" cy="36" r="9" fill="#8DA668"/><circle cx="34" cy="36" r="5" fill="#E8D7B9"/>
      <circle cx="62" cy="36" r="9" fill="#8DA668"/><circle cx="62" cy="36" r="5" fill="#E8D7B9"/>
      <circle cx="48" cy="48" r="18" fill="#C7D9A1"/>
      <circle cx="41" cy="46" r="2.8" fill="#18221D"/><circle cx="55" cy="46" r="2.8" fill="#18221D"/>
      <ellipse cx="48" cy="52" rx="3" ry="2" fill="#4A3628"/>
      <path d="M40 62 Q48 68 56 62" fill="none" stroke="#E8F0D8" stroke-width="4" stroke-linecap="round"/>
    `;
  }
  if (id === 'reed') {
    // Alpine Kingfisher
    return `
      <ellipse cx="46" cy="62" rx="18" ry="20" fill="#E89B4C"/>
      <path d="M28 58 Q46 32 66 56 Q62 76 44 76 Z" fill="#38A3C7"/>
      <circle cx="48" cy="40" r="15" fill="#2A84A8"/>
      <polygon points="60,38 82,42 60,46" fill="#182226"/>
      <circle cx="53" cy="37" r="2.8" fill="#FFFFFF"/><circle cx="54" cy="37" r="1.4" fill="#10181C"/>
      <path d="M36 32 L46 22 L52 30" fill="#73C2DC"/>
    `;
  }
  // Default: Ember (Pine Marten)
  return `
    <path d="M20 72 Q12 50 28 46 Q34 58 32 76 Z" fill="#C26A2B"/>
    <ellipse cx="48" cy="66" rx="18" ry="18" fill="#E89B4C"/>
    <ellipse cx="48" cy="68" rx="10" ry="11" fill="#FBE5B8"/>
    <polygon points="32,38 38,20 46,36" fill="#C26A2B"/>
    <polygon points="64,38 58,20 50,36" fill="#C26A2B"/>
    <circle cx="48" cy="46" r="16" fill="#E89B4C"/>
    <circle cx="42" cy="44" r="2.8" fill="#1B1612"/><circle cx="54" cy="44" r="2.8" fill="#1B1612"/>
    <polygon points="45,50 51,50 48,54" fill="#2E1C14"/>
  `;
}

export function companionSvg(id = 'ember') {
  return `<svg class="sprite-svg" viewBox="0 0 96 96" aria-hidden="true">${companionSvgInner(id)}</svg>`;
}

export function enemySvg(sprite = 'imp', color = '#F472B6') {
  const isBoss = String(sprite).startsWith('boss_');
  const inner = isBoss ? `
    <polygon points="22,42 32,14 48,30 64,14 74,42" fill="${color}" opacity=".85"/>
    <ellipse cx="48" cy="56" rx="28" ry="26" fill="#1F2937" stroke="${color}" stroke-width="3.5"/>
    <path d="M32 50 L43 54 L34 58 Z" fill="#FFF2B2"/>
    <path d="M64 50 L53 54 L62 58 Z" fill="#FFF2B2"/>
    <path d="M36 68 Q48 60 60 68" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="48" cy="24" r="5" fill="#FFE08C"/>
  ` : `
    <ellipse cx="48" cy="58" rx="23" ry="21" fill="${color}" opacity=".9"/>
    <polygon points="28,46 34,26 44,42" fill="${color}"/>
    <polygon points="68,46 62,26 52,42" fill="${color}"/>
    <circle cx="40" cy="54" r="4" fill="#111827"/><circle cx="56" cy="54" r="4" fill="#111827"/>
    <circle cx="41" cy="53" r="1.4" fill="#FFFFFF"/><circle cx="57" cy="53" r="1.4" fill="#FFFFFF"/>
    <path d="M40 66 Q48 61 56 66" fill="none" stroke="#111827" stroke-width="2.8" stroke-linecap="round"/>
  `;
  return `<svg class="sprite-svg" viewBox="0 0 96 96" aria-hidden="true">${inner}</svg>`;
}
