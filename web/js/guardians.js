// Guardian silhouettes use a 200-unit square. All colour stops are local to
// the figure so a full field guide can display every mantle in one document.
import { aspectOf, kindOf } from './sky.js';

const paint = [
  ['#57eece','#2789a0','#24305b','#defddd','#ffda72'],
  ['#ffba42','#f04e32','#751f53','#fff2a3','#ffdf5e'],
  ['#90baff','#4556c4','#222759','#bdfafa','#9affed'],
  ['#b499ef','#644995','#301f52','#ffeabb','#ffcd6c'],
  ['#62e2cf','#4181b8','#302376','#fffcdf','#f2b5f7'],
];
const coats = [
  null, ['#ffb2b7','#c34c84','#652258','#fff0cd','#acffd7'],
  ['#b9ffff','#519bd1','#293974','#f2fdff','#c6dbff'],
  ['#9164ca','#493477','#1a183c','#edd1ff','#ffba56'],
];
export const colorsFor = id => coats[aspectOf(id)] || paint[kindOf(id)];
const pair = shape => shape+`<g transform="translate(200 0) scale(-1 1)">${shape}</g>`;
const gem = (x,y,r) => `<g transform="translate(${x} ${y}) scale(${r/10})"><path fill="var(--j)" d="M0-12L4-3L10 0L4 3L0 12L-4 3L-10 0L-4-3Z"/><path fill="#fffdec" d="M0-7L2 0L0 7L-2 0Z"/></g>`;
const look = (x,y) => pair(`<g transform="translate(${x} ${y})"><g class="mythEye"><path fill="#181631" d="M-10-6Q-3-8 5-3Q10 8 0 8Q-6 7-7-1Z"/><ellipse cy="3.2" rx="4" ry="3.2" fill="var(--b)"/><circle cx="-1" cy="-3" r="2.6" fill="white"/><circle cx="4" cy="2" r="1" fill="white"/></g></g>`);
const paws = pair(`<path fill="var(--b)" d="M64 141L69 178Q65 181 65 187Q79 191 91 186L89 145Z"/><path fill="var(--w)" d="M68 168Q77 174 89 162L91 185Q79 190 65 186L70 178Z"/>`);

function stag() {
  return `${pair(`<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path stroke="var(--d)" stroke-width="10" d="M80 89Q68 62 45 55L20 29M50 58Q31 50 15 56M47 56Q58 32 44 15M71 72Q63 53 74 34"/>
    <path stroke="var(--j)" stroke-width="6" d="M80 89Q68 62 45 55L20 29M50 58Q31 50 15 56M47 56Q58 32 44 15M71 72Q63 53 74 34"/>
    <path stroke="var(--w)" stroke-width="3" d="M33 41L25 15M51 38L60 25M44 56L29 69"/></g>
    ${gem(24,15,6)}${gem(73,32,8)}${gem(15,56,5)}
    <path fill="var(--b)" d="M63 127Q25 123 8 147Q30 146 38 159L20 169Q46 172 70 158Z"/>
    <path fill="var(--h)" d="M67 130Q37 124 16 143Q47 137 62 153Z"/>`)}
    ${paws}<path fill="var(--w)" d="M100 186C70 163 55 144 67 109H133Q146 146 100 186"/>
    <path fill="var(--h)" d="M100 172L90 144L100 135L110 144Z"/>
    ${pair(`<path fill="var(--h)" d="M67 85Q38 66 17 82Q27 112 65 110Z"/><path fill="var(--d)" d="M68 92Q48 79 28 85Q42 102 59 102Z"/>`)}
    <path fill="var(--b)" d="M100 64Q58 65 56 98L46 122L62 120L54 132Q80 150 100 150Q120 150 146 132L138 120L154 122L144 98Q142 65 100 64"/>
    <path fill="var(--h)" d="M69 83Q78 68 100 67Q123 68 131 83L110 91L100 121L90 91Z"/>
    <path fill="var(--w)" d="M63 121Q87 126 95 111H105Q113 126 137 121Q131 142 100 148Q69 142 63 121Z"/>
    ${look(78,107)}
    <path fill="var(--d)" d="M90 124Q100 118 110 124Q100 138 90 124Z"/>
    ${gem(100,84,13)}${gem(61,111,4)}${gem(100,152,8)}${gem(139,111,4)}`;
}

function bird() {
  return `${pair(`<g class="sunFeather">
    <path fill="var(--d)" d="M98 124Q77 180 28 168Q61 196 101 169Z"/>
    <path fill="var(--b)" d="M98 114Q62 153 31 149L44 159L26 170Q72 179 102 136"/>
    <path fill="var(--h)" d="M100 114Q75 172 42 166Q85 181 100 148"/>
    <path fill="var(--b)" d="M85 98Q40 94 8 34Q-3 61 22 89L5 82Q8 116 37 123L19 126Q44 153 89 131Z"/>
    <path fill="var(--h)" d="M77 99Q18 74 8 34Q16 54 45 57L35 59Q64 67 77 80ZM67 112L14 95Q34 117 72 122ZM82 126Q53 140 27 130Q50 146 87 132"/>
    <path fill="var(--w)" d="M70 95Q37 84 23 60Q49 71 70 95"/>
    ${gem(41,104,6)}${gem(18,77,4)}</g>`)}
    <path fill="var(--j)" d="M89 125Q105 162 82 192Q120 180 119 133Z"/>
    <ellipse cx="100" cy="116" rx="34" ry="38" fill="var(--h)"/>
    <path fill="var(--w)" d="M68 87L132 87Q129 138 100 159Q71 138 68 87Z"/>
    <path fill="var(--b)" d="M61 92Q50 68 77 53L69 23L91 38Q92 16 105 5Q102 22 113 38L137 17L126 53Q151 66 139 92L146 105L123 101L100 116L77 101L54 105Z"/>
    <path fill="var(--h)" d="M67 71L81 56L78 40L93 50L101 24L109 50L126 37L119 55L133 71L113 68L100 87L87 68Z"/>
    <path fill="var(--w)" d="M60 76L89 83L100 95L111 83L140 76L128 100L100 114L72 100Z"/>
    ${look(80,84)}<path fill="var(--j)" d="M89 95L100 89L111 95L100 113Z"/><path fill="var(--d)" d="M89 95L100 100L111 95L100 113Z"/>
    ${gem(100,60,9)}${gem(100,128,8)}`;
}

function ray() {
  return `<path fill="none" stroke="var(--h)" stroke-linecap="round" stroke-width="6" d="M100 125Q97 183 140 182Q178 180 164 146"/>
    ${gem(164,146,9)}<g class="rayWings">${pair(`<path fill="var(--d)" d="M101 75Q40 55 6 22Q-5 102 70 132L48 151Q84 151 101 134Z"/>
    <path fill="var(--b)" d="M102 76Q44 58 6 22Q8 94 80 118L62 139Q88 136 102 112Z"/>
    <path fill="var(--h)" d="M84 94Q35 80 6 22Q30 57 89 65L76 72Z"/>
    <path fill="var(--w)" d="M71 110Q37 102 13 60Q36 115 77 121Z"/>
    ${gem(28,68,7)}${gem(44,86,4)}${gem(39,66,3)}${gem(50,126,4)}`)}</g>
    <path fill="var(--b)" d="M54 93Q49 70 66 59L57 39Q78 42 87 58L100 52L113 58Q122 42 143 39L134 59Q151 70 146 93L153 113Q104 161 47 113Z"/>
    <path fill="var(--h)" d="M67 59L87 66L100 59L113 66L133 59L131 74L111 78L100 96L89 78L69 74Z"/>
    <path fill="var(--w)" d="M47 97Q63 94 81 103L100 98L119 103Q137 94 153 97Q140 142 100 143Q60 142 47 97Z"/>
    ${look(74,98)}${gem(100,76,12)}
    <path d="M93 114Q100 120 107 114" fill="none" stroke="var(--d)" stroke-width="3" stroke-linecap="round"/>
    <path d="M65 114l9 4M135 114l-9 4" stroke="var(--h)" stroke-width="4" stroke-linecap="round"/>`;
}

function lynx() {
  return `<g class="moonTail"><path fill="var(--h)" d="M118 180Q197 189 181 80Q198 100 195 138Q190 189 116 189Z"/>
    <path fill="var(--j)" d="M172 84Q169 55 195 51Q180 63 190 92Z"/>${gem(186,49,6)}</g>
    <path fill="var(--b)" d="M59 95Q27 138 53 177Q100 191 147 177Q173 138 141 95Z"/>
    ${paws}
    <path fill="var(--w)" d="M58 113Q100 93 142 113L118 138L100 168L82 138Z"/>
    ${pair(`<path fill="var(--d)" d="M46 92L27 11L40 27L38 6L85 57Z"/>
      <path fill="var(--h)" d="M45 38L56 76L77 58Z"/>
      <path fill="var(--j)" d="M51 47L58 65L68 57Z"/>`)}
    <path fill="var(--b)" d="M100 38Q47 39 44 81L24 92L44 97L33 110L64 119Q100 143 136 119L167 110L156 97L176 92L156 81Q153 39 100 38"/>
    <path fill="var(--d)" d="M50 76L88 90L100 106L112 90L150 76L148 95L113 116H87L52 95Z"/>
    <path fill="var(--h)" d="M50 76L66 59L87 72L80 53L100 44L120 53L113 72L134 59L150 76L115 81L100 95L85 81Z"/>
    <path fill="var(--w)" d="M35 92L86 105L100 98L114 105L165 92L144 106L153 109L100 131L47 109L56 106Z"/>
    ${look(76,90)}<path fill="var(--d)" d="M92 106L100 104L108 106L100 114Z"/>
    <path fill="var(--j)" d="M108 48A16 16 0 1 0 116 67A15 15 0 0 1 108 48"/>
    ${gem(100,136,12)}${gem(45,105,5)}${gem(155,105,5)}`;
}

function dragon() {
  return `${pair(`<path fill="var(--h)" d="M78 105Q11 105 10 53Q-4 122 15 155Q33 133 59 157Z"/>
    <path fill="var(--b)" d="M65 115Q30 105 15 76L27 121L16 135Q44 124 48 150Z"/>
    <path fill="var(--j)" d="M59 116L18 85L38 120L23 129Z"/>`)}
    <g class="moonTail"><path fill="var(--b)" d="M84 130Q139 195 184 132Q180 198 99 186Z"/>
    <path fill="var(--j)" d="M165 149L164 127L174 136L184 114L188 145Z"/></g>
    <ellipse cx="100" cy="140" rx="50" ry="46" fill="var(--h)"/>${paws}
    <path fill="var(--w)" d="M66 113Q101 242 134 113Z"/>
    ${pair(`<path fill="var(--j)" d="M84 69L48 52L35 5L60 36L61 17Z"/>
    <path fill="var(--h)" d="M73 66L20 33Q27 78 64 90Z"/>
    <path fill="var(--d)" d="M50 67L31 48L72 67Z"/>`)}
    <path fill="var(--b)" d="M100 32L118 47L130 41L150 72L166 78L157 86L173 103L129 118H71L27 103L43 86L34 78L50 72L70 41L82 47Z"/>
    <path fill="var(--h)" d="M42 75L85 52L100 41L115 52L158 75L118 80L100 103L82 80Z"/>
    <path fill="var(--w)" d="M42 91L72 106Q100 86 128 106L158 91Q149 130 100 132Q51 130 42 91"/>
    ${look(73,90)}${gem(100,64,15)}${gem(100,143,11)}
    ${pair('<ellipse cx="91" cy="110" rx="3" ry="2.5" fill="var(--b)"/><path d="M73 114Q20 106 20 141" fill="none" stroke="var(--j)" stroke-width="3" stroke-linecap="round"/>')}
    <path d="M92 118Q100 124 108 118" stroke="var(--d)" stroke-width="2.5" stroke-linecap="round" fill="none"/>`;
}
const forms=[stag,bird,ray,lynx,dragon];

export function guardian(id) {
  const [h,b,d,w,j]=colorsFor(id);
  const marks=['', 'M0-10Q7-12 7-4Q13-2 9 6L0 11L-9 6Q-13-2-7-4Q-7-12 0-10',
    'M0-11L8-2L0 11L-8-2Z','M-2-11A11 11 0 1 0 10 4A11 11 0 0 1-2-11'][aspectOf(id)];
  const effect=marks ? pair(`<path transform="translate(28 121)" fill="var(--j)" d="${marks}"/>`) : '';
  return `<g style="--h:${h};--b:${b};--d:${d};--w:${w};--j:${j}">${forms[kindOf(id)]()}${effect}</g>`;
}

export const miniature = id => `<svg class="skyMini" viewBox="0 0 200 200" aria-hidden="true">${guardian(id)}</svg>`;
