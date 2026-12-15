// Keep every sprite on the same 96-unit grid as the original ridge portraits.
const shadow = '#221d2c';
const eyes = (x,y) => [x,96-x].map(cx=>`<g class="roadBlink"><ellipse cx="${cx}" cy="${y}" rx="3.5" ry="4.8" fill="${shadow}"/><circle cx="${cx-1}" cy="${y-1.8}" r="1.4" fill="white"/></g>`).join('');
const cheeks = `<g fill="#e19072"><ellipse cx="25" cy="55" rx="6" ry="3"/><ellipse cx="71" cy="55" rx="6" ry="3"/></g>`;
const nose = `<path fill="#3d2430" d="M42 53Q48 51 54 53Q48 62 42 53Z"/><path d="M48 56v3q-5 4-7 0m7 0q4 4 7 0" stroke="#4c2930" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
const paws = `<path fill="#523035" d="M28 76q-7 12-1 14h13v-9m16 0v9h13q6-3-1-14"/>`;
const faces = [
  `<path d="M56 82Q92 94 89 54Q81 69 54 66" fill="#925842"/><ellipse cx="48" cy="68" rx="24" ry="20" fill="#814836"/>${paws}
   <ellipse cx="48" cy="71" rx="15" ry="14" fill="#ffdcad"/>
   <g fill="#955a44"><circle cx="21" cy="34" r="10"/><circle cx="75" cy="34" r="10"/><ellipse cx="48" cy="43" rx="34" ry="27"/></g>
   <path fill="#ffe3ba" d="M14 46Q21 49 40 47Q48 40 56 47Q75 50 82 46Q82 68 48 68Q14 68 14 46"/>
   ${eyes(32,43)}${nose}<path stroke="#713e35" stroke-width="1.4" d="M10 51l15 3M10 62l14-3M86 51l-15 3M86 62l-15-3"/>
   <path fill="#7fa9b3" d="M38 78l6-8 11 1 5 9-10 6Z"/><path d="M30 69l12 8m24-8-12 8" stroke="#91513d" stroke-width="7" stroke-linecap="round"/>`,
  `<path d="M63 79Q86 77 84 50" fill="none" stroke-linecap="round" stroke="#f28c46" stroke-width="17"/><path d="M73 77L69 63M88 73L76 62M94 57H78" stroke="#8d392a" stroke-width="6"/>
   <ellipse cx="48" cy="67" rx="23" ry="21" fill="#4f2d37"/>${paws}
   <path fill="#fff0cd" d="M16 37Q7 16 16 10Q29 9 40 23H56Q68 9 80 10Q90 16 80 37Z"/><path fill="#653236" d="M21 34L18 17L35 26H61L78 17L75 34"/>
   <path fill="#db5a2f" d="M11 46L19 31Q48 5 77 31L85 46L79 45L84 56Q48 80 12 56L17 45Z"/>
   <path fill="#fff0ce" d="M16 46L20 35Q29 26 37 37L29 36L23 49L30 63L16 56ZM80 46L76 35Q67 26 59 37L67 36L73 49L66 63L80 56Z"/>
   <ellipse cx="48" cy="56" rx="13" ry="10" fill="#ffeac3"/>${eyes(32,45)}${nose}
   <path fill="#eba847" d="M33 66Q48 71 63 66L61 72L46 79L35 72Z"/>`,
  `<g class="roadWings"><path fill="#98ead6" stroke="#247387" stroke-width="3" d="M48 45Q29 8 4 18Q-2 46 23 53Q8 66 25 88Q27 69 48 58Q69 69 71 88Q88 66 73 53Q98 46 92 18Q67 8 48 45Z"/>
   <path fill="#57bcb1" d="M43 51L13 25L25 47L14 43L30 54L25 65ZM53 51L83 25L71 47L82 43L66 54L71 65Z"/>
   <g fill="#ffdd80" stroke="#447991" stroke-width="3"><circle cx="20" cy="35" r="6"/><circle cx="76" cy="35" r="6"/></g></g>
   <path fill="none" stroke="#ffd682" stroke-width="3" d="M44 42Q44 23 31 19M52 42Q52 23 65 19"/>
   <ellipse cx="48" cy="55" rx="10" ry="21" fill="#6296ae"/><circle cx="48" cy="45" r="15" fill="#fff2c2"/>${eyes(41,44)}<path fill="#ffcf70" d="M41 61L48 65L55 61L48 72Z"/>`,
  `<path fill="#653738" d="M16 74L3 62L10 57L2 43L13 42L10 26L23 29L25 13L37 20L48 5L59 20L71 13L73 29L86 26L83 42L94 43L86 57L93 62L80 74Q48 94 16 74"/>
   ${paws}<ellipse cx="48" cy="60" rx="29" ry="25" fill="#dfa36b"/>
   <path fill="#ffdfae" d="M48 41Q23 17 18 47Q18 62 48 71Q78 62 78 47Q73 17 48 41"/>
   ${eyes(33,46)}${cheeks}${nose}
   <path fill="#7db353" d="M42 22Q32-1 14 12Q20 29 42 22Z"/><path stroke="#bcdf87" d="M23 14L41 22" stroke-width="2"/>`,
  `<path d="M40 69L38 89H31M56 69L58 89H65" fill="none" stroke="#c86946" stroke-width="4"/>
   <path fill="#252941" d="M27 46L11 75L34 70L48 77L62 70L85 75L69 46Z"/><ellipse cx="48" cy="58" rx="20" ry="20" fill="#fff3cc"/>
   <circle cx="48" cy="36" r="26" fill="#fffaf0"/><path fill="#e44940" d="M33 16Q48-2 63 16L48 26Z"/><path fill="#29294a" d="M19 29L41 37L34 49L23 42ZM77 29L55 37L62 49L73 42Z"/>
   ${eyes(34,39)}<path fill="#f7b451" d="M37 43L48 39L59 43L48 66Z"/><path fill="#ad4e32" d="M37 43L48 48L59 43L48 66Z"/>`,
  `<ellipse cx="48" cy="69" rx="24" ry="20" fill="#cedfec"/>${paws}
   <path fill="#fff6ef" stroke="#7f93b4" stroke-width="2" d="M28 38Q11 1 25 3Q39 3 42 36H54Q57 3 71 3Q85 1 68 38Z"/>
   <path d="M34 32L27 14M62 32L69 14" stroke="#e8a4ac" stroke-width="6" stroke-linecap="round"/>
   <ellipse cx="48" cy="49" rx="31" ry="23" fill="#fff6ef"/>${eyes(33,46)}${cheeks}${nose}
   <path fill="#7f82cf" d="M29 67Q48 74 67 67L65 74L46 79L31 74Z"/>`,
];
export const friendArt = i => faces[i];

const hats = [
  '<path fill="#b7463d" d="M15 36Q12 11 44 8Q72 7 82 35Z"/><path stroke="#ffbd71" d="M14 34L82 33" stroke-width="7"/><path fill="#f4d883" d="M66 28Q66 7 82 4Q81 21 66 28"/>',
  '<path fill="#f6b858" d="M20 29Q26 3 57 9L75 31L94 38L74 41L2 35Z"/><path fill="#a45332" d="M19 27L72 26L75 33L15 33Z"/><circle cx="65" cy="24" r="7" fill="#fbf4c4"/><circle cx="65" cy="24" r="3" fill="#f28b39"/>',
  '<path fill="#2b626c" d="M15 37Q-1 20 20 14Q49 2 77 14Q95 21 81 37Z"/><path fill="#50b8bf" d="M14 29L82 29L79 38L17 38Z"/><path fill="#f8cd60" d="M48 14L55 22L48 32L41 22Z"/>',
  '<path fill="#554780" d="M17 37Q18 7 49 7Q80 9 79 37Z"/><path fill="#b49aba" d="M14 38L14 27H82V38Z"/><circle cx="49" cy="8" r="7" fill="#d7bfed"/><path stroke="#362542" stroke-width="2" fill="none" d="M38 50H58"/><g fill="none" stroke="#503241" stroke-width="2"><circle cx="34" cy="49" r="9"/><circle cx="62" cy="49" r="9"/></g>',
];
export function host(i) {
  const skin = ['#bc7048','#eaae75','#8e503f','#d59966'][i], hair = ['#502325','#733321','#1b202e','#dbceba'][i];
  const coat = ['#d75c42','#bf7942','#247185','#7961af'][i];
  return `<path fill="#322a33" d="M30 83H66L68 109H48L47 94L46 109H27Z"/>
   <path fill="#66403b" stroke="#382933" stroke-width="2" d="M31 102H45V112H22Q21 104 31 102ZM51 102H65Q75 104 74 112H51Z"/>
   <path fill="${hair}" d="M14 73L20 29Q49 3 76 29L84 77Z"/>
   <path fill="${coat}" d="M23 91Q19 64 48 61Q77 64 73 91Z"/>
   <path fill="#fcdc96" d="M28 64L48 73L68 64L62 75L42 83Z"/>
   <ellipse cx="48" cy="45" rx="28" ry="25" fill="${skin}"/>
   <path fill="${hair}" d="M17 56L14 34Q47 1 82 34L76 55L68 42L53 36L43 44L45 38L25 46L23 56Z"/>
   ${eyes(34,49)}
   ${i===1?'<path fill="#733321" d="M22 53Q48 71 74 53Q62 86 48 74Q34 86 22 53"/>':''}
   <path stroke="#572b2d" fill="none" stroke-linecap="round" stroke-width="2" d="M43 59Q48 64 53 59"/>
   <path d="M33 70L22 84M63 70L74 84" stroke="${coat}" stroke-width="15" stroke-linecap="round"/>
   <circle cx="20" cy="86" r="6" fill="${skin}"/><circle cx="76" cy="86" r="6" fill="${skin}"/>
   <g fill="#f6cf68"><circle cx="20" cy="56" r="2.5"/><circle cx="76" cy="56" r="2.5"/><circle cx="48" cy="84" r="2.5"/></g>
   ${hats[i]}`;
}
