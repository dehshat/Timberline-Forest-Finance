// What the on-device model is told, and the only shapes it may answer in. Pure text building, no model and no app state.

import { BUILDINGS, LIGHT, THEMES, WILDLIFE, pickable } from '../engine/blueprint.js';
import { BUILD_KINDS, COLORS, ROOFS, TREES, WALLS } from '../engine/spec.js';

export const CATEGORIES = ['Food', 'Transit', 'Shopping', 'Bills', 'Fun', 'Health', 'Other'];
export const PLACE_WORDS = ['behind', 'front', 'left', 'right', 'center', 'edge'];
const NOT_OFFERED = ['home', 'vault', 'gallery', 'map_table', 'achievements', 'gift_box'];
export const ASSETS = Object.keys(BUILDINGS).filter(k => !NOT_OFFERED.includes(k));
const LIGHTS = LIGHT.filter(l => l !== 'clock');

/* ---------- the chat format ---------- */
// Text from a person can't open or close a turn, so a message can't pose as an instruction.
export const clean = (s, n = 400) => String(s ?? '').replace(/<\|?[^>]{0,20}\|?>/g, ' ').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const turn = (who, text) => `<|im_start|>${who}\n${text}<|im_end|>\n`;
const open = think => `<|im_start|>assistant\n${think ? '<think>\n\n</think>\n\n' : ''}`;

/* ---------- what the message mentions ---------- */
// Things, animals and light that are named in the message, found by plain word matching. They are shown to the model as a
// hint, and a change to an island can only be about something that was really mentioned.
const ALSO = { safari_tent: 'tent tents camp', stone_lantern: 'lantern lanterns lights', garden_bed: 'garden vegetables', planning_table: 'table', wooden_bridge: 'bridge', red_bridge: 'bridge', pc_tower: 'computer pc', dream_house: 'house', tropical_house: 'house hut villa', sailboat: 'boat ship', fishing_boat: 'boat', dive_boat: 'boat', jeep: 'car jeep truck', balloon_station: 'balloon balloons', picket_fence: 'fence', flower_bed: 'flowers flower', hot_spring: 'onsen spring', torii: 'gate shrine', pagoda: 'temple', temple_gate: 'gate temple', lantern_line: 'lanterns lights', shared_tree: 'tree', observatory: 'dome stars', market_stall: 'market stall shop', surf_rack: 'surfboard surf', pier: 'dock jetty', campfire: 'fire', monkey: 'monkeys', fish: 'fishes', cat: 'kitten', dog: 'puppy' };
const namesOf = key => [...key.split('_'), ...(BUILDINGS[key] || WILDLIFE[key] || '').toLowerCase().split(' '), ...(ALSO[key] || '').split(' ')].filter(w => w.length > 2 && !['the', 'line', 'station', 'reef', 'stone', 'wooden', 'red', 'hot', 'surf', 'beach', 'fishing'].includes(w));
export function heard(key, text) { const t = ` ${String(text).toLowerCase().replace(/[^a-z]+/g, ' ')} `; return namesOf(key).some(w => t.includes(` ${w} `) || t.includes(` ${w}s `) || t.includes(` ${w}es `) || (w.endsWith('s') && t.includes(` ${w.slice(0, -1)} `))); }
const LIGHT_WORDS = { golden_hour: 'evening sunset golden dusk', misty_morning: 'morning misty mist fog foggy dawn', bright_noon: 'noon midday daytime sunny bright', moonlit: 'night moonlight moon moonlit dark' };
export function mentions(text) {
  const t = ` ${clean(text).toLowerCase().replace(/[^a-z]+/g, ' ')} `, full = ASSETS.filter(k => t.includes(` ${k.replace(/_/g, ' ')} `) || t.includes(` ${k.replace(/_/g, ' ')}s `)), near = ASSETS.filter(k => heard(k, text));
  // "tea house" means the tea house, and not every kind of house.
  const taken = full.flatMap(k => (k.includes('_') ? k.split('_') : [])), things = full.length ? [...full, ...near.filter(k => !full.includes(k) && !namesOf(k).some(w => taken.includes(w)) && !full.some(f => namesOf(k).some(w => namesOf(f).includes(w))))] : near;
  return { things, animals: Object.keys(WILDLIFE).filter(k => heard(k, text)), lights: Object.keys(LIGHT_WORDS).filter(k => LIGHT_WORDS[k].split(' ').some(w => t.includes(` ${w} `))), special: SPECIAL.test(t.replace(new RegExp(full.map(k => k.replace(/_/g, ' ')).join('|') || '$^', 'g'), '')) };
}
const changeable = text => { const m = mentions(text); return !!(m.things.length || m.animals.length || m.lights.length || m.special); };
const SPECIAL = / (red|blue|green|yellow|gold|golden|white|pink|purple|teal|black|grey|gray|cream|tall|short|huge|tiny|small|big|large|wide|wooden|wood|stone|glass|bamboo|brick|log|curved|domed?|thatched|round|floors?|storey|storeys|stilts) /;

/* ---------- picking a tool ---------- */
// Two short questions work far better for a model this size than one long one: first which tool, in plain words, then only
// the choices that tool needs. Each tool has the name the model sees and what it's for.
const NAMES = {
  get_goal_progress: ['goal progress', 'how far a goal is, how much more it needs'],
  get_spending_summary: ['amount spent', 'one total for today, a week or a month, or budget left'],
  get_category_breakdown: ['where money goes', 'which kinds of spending are biggest'],
  calculate_purchase_impact: ['buy this', 'a thing with a price, can I afford it, is it ok'],
  calculate_required_savings: ['saving plan', 'how much to put away each week or month'],
  calculate_cutback: ['spend less', 'what if I reduce or skip some spending'],
  get_pending_decisions: ['waiting list', 'things I am still deciding about'],
  get_transaction_candidates: ['bank messages', 'payments and messages to review'],
  generate_world_blueprint: ['new goal', 'a new wish, dream or thing to save for'],
  propose_world_modification: ['change the island', 'add, remove, swap or build things, animals, light'],
  get_expedition_progress: ['group progress', 'how the group is doing, why it is slow'],
  talk: ['chat', 'hello, jokes, travel questions, tips, app help, plans'],
};
export const SOLO = ['get_goal_progress', 'get_spending_summary', 'get_category_breakdown', 'calculate_purchase_impact', 'calculate_required_savings', 'calculate_cutback', 'get_pending_decisions', 'get_transaction_candidates', 'generate_world_blueprint', 'propose_world_modification', 'talk'];
export const GROUP = ['get_expedition_progress', 'propose_world_modification', 'talk'];
export const PUBLIC = ['generate_world_blueprint', 'propose_world_modification', 'talk']; // when the person has switched off use of their records
const SORTED = {
  solo: [['tips for spending wisely', 'chat'], ['that game is 1200, alright?', 'buy this'], ['which is the best month for Peru', 'chat'], ['what am I holding off on buying', 'waiting list'], ['I want to save up for a drone', 'new goal'], ['make me laugh', 'chat'], ['how is the car fund doing (goal: Car)', 'goal progress'], ['could it be golden hour', 'change the island'], ['a haircut will be 700. okay?', 'buy this'], ['put a tent on the right', 'change the island'],
    ['how far am I with the car (goal: Car)', 'goal progress'], ['can I get a watch for 2500', 'buy this'], ['hello', 'chat'], ['please build a well by the river', 'change the island'], ['total for the last seven days', 'amount spent'], ['how much should go in each month for the car (goal: Car)', 'saving plan'], ['what eats up my money', 'where money goes'], ['suppose I spend 10% less on films', 'spend less'], ['I would like to visit Peru one day', 'new goal'], ['a new sofa is 22,000. good idea?', 'buy this'], ['is it warm in Peru in May', 'chat'], ['what is still missing for the car (goal: Car)', 'goal progress'], ['remove the flag', 'change the island'], ['which things am I still deciding on', 'waiting list'], ['new messages from the bank?', 'bank messages'], ['saving for a drum kit', 'new goal'], ['how much can I still spend', 'amount spent'], ['swap the well for a windmill', 'change the island'], ['what category is the biggest', 'where money goes'], ['how do I share a postcard', 'chat'], ['which things cost me the most', 'where money goes'], ['what if I skip coffee', 'spend less'], ['bring in some foxes', 'change the island'], ['lunch costs 400, ok?', 'buy this'], ['weekly amount to be ready by May', 'saving plan'], ['give me an idea for the weekend', 'chat'], ['make it evening', 'change the island'], ['do I need a permit for Peru', 'chat'], ['how much is left for the car', 'goal progress'], ['more eagles', 'change the island'], ['where do I find my pictures', 'chat'], ['could the bench go away', 'change the island'], ['how to spend less in general', 'chat']],
  group: [['can we swap the flags for lanterns', 'change the island'], ['what has slowed our trip down', 'group progress'], ['how are we doing', 'group progress'], ['hello', 'chat'], ['please build a well by the river', 'change the island'], ['why is it going so slowly', 'group progress'], ['ideas for the second day', 'chat'], ['swap the well for a windmill', 'change the island'], ['are we nearly there', 'group progress'], ['is it warm in Peru in May', 'chat'], ['a windmill for everyone', 'change the island'], ['are we on time', 'group progress']],
};
export const toolOf = name => Object.keys(NAMES).find(k => NAMES[k][0] === name) || null;
const hint = (text, goals) => { const n = numbersIn(text), m = mentions(text), g = mentioned(text, goals).slice(0, 2), h = [...g.map(x => `goal: ${clean(x, 40)}`), ...(n.amounts.some(a => a >= 100) ? ['has a price'] : []), ...(n.percents.length ? [`${n.percents[0]}% less`] : []), ...(m.things.length ? [`thing: ${lowerName(BUILDINGS[m.things[0]])}`] : []), ...(m.animals.length ? [`animal: ${lowerName(WILDLIFE[m.animals[0]])}`] : []), ...(m.lights.length ? ['light'] : [])]; return h.length ? ` (${h.slice(0, 3).join(', ')})` : ''; };
const lowerName = x => x.toLowerCase();
const shots = list => list.map(([q, a]) => turn('user', q) + turn('assistant', a)).join('');
export function pickHead(tools) {
  const ok = new Set(tools.map(t => NAMES[t][0])); return turn('system', `Sort each message from someone using a savings app into one of these:\n${tools.map(t => `${NAMES[t][0]}: ${NAMES[t][1]}`).join('\n')}\nAnswer with the name only.`) + shots(SORTED[tools.includes('get_expedition_progress') ? 'group' : 'solo'].filter(x => ok.has(x[1])).map(([q, a]) => [q.replace(' (goal: Car)', '') + hint(q, ['Car fund']), a]));
}
const mentioned = (text, goals) => { const t = ` ${clean(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `; return goals.filter(g => clean(g, 40).toLowerCase().split(/[^a-z0-9]+/).some(w => w.length > 2 && !['the', 'and', 'for', 'new', 'trip', 'fund', 'goal', 'save', 'saving', 'first', 'with', 'travel'].includes(w) && t.includes(` ${w} `))); };
export const goalIn = (text, goals) => { const m = mentioned(text, goals); return m.length === 1 ? m[0] : null; };
export const pickTail = ({ text, goals }, think) => turn('user', clean(text) + hint(text, goals)) + open(think);
export const pickGrammar = (tools, text) => `root ::= ${any(fits(tools, numbersIn(text), text).map(t => NAMES[t][0]), false)}`;

/* ---------- the second question, only for tools that need one ---------- */
const CAT_HEAD = turn('system', `Name the spending category.\nFood: groceries, eating out, delivery, coffee\nTransit: taxis, fuel, trains, buses\nShopping: clothes, gadgets, online orders\nBills: rent, power, phone\nFun: films, games, streaming, parties\nHealth: medicine, gym, doctor\nOther: anything else`) + shots([['what if I skip coffee', 'Food'], ['spend 10% less on films', 'Fun'], ['fewer cab trips', 'Transit'], ['stop buying shirts', 'Shopping'], ['cancel the gym', 'Health']]);
const EDITS = [['please build a well by the river', 'add well edge'], ['can we swap the flags for lanterns', 'swap flag stone_lantern'], ['remove the lighthouse', 'remove lighthouse'], ['bring in some foxes', 'animal fox'], ['make it evening', 'light golden_hour'], ['put a tent on the right', 'add safari_tent right'], ['build a tall red house with a curved roof behind the bridge', 'custom house red_bridge'], ['could it be dark outside', 'light moonlit'], ['trade the well for a windmill', 'swap well windmill'], ['a flag next to the campfire please', 'add flag campfire'], ['make a small wooden watch tower', 'custom tower none'], ['I miss having eagles', 'animal eagle'], ['take the swing away', 'remove swing'], ['add a garden', 'add garden_bed none'], ['build me a green arch bridge', 'custom bridge none']];
const editHead = turn('system', `Turn the request into a short command for a small island.\nadd THING WHERE\nremove THING\nswap OLD NEW\nanimal NAME\nlight STYLE\ncustom KIND WHERE, only when a special colour, size, height or material is asked for\nThings: ${ASSETS.join(' ')}\nAnimals: ${Object.keys(WILDLIFE).join(' ')}\nLight: ${LIGHTS.join(' ')}`) + shots(EDITS);
export const catAsk = (text, think) => ({ head: CAT_HEAD, tail: turn('user', clean(text)) + open(think), grammar: `root ::= ${any(CATEGORIES, false)}`, max: 6 });
export const editAsk = (text, think) => {
  const m = mentions(text), T = m.things.length ? m.things : null, forms = []; if (T?.length > 1 && /\b(swap|replace|trade|exchange|instead|turn|change)\b/i.test(text)) forms.push('"swap " thing " " thing'); else if (T) { if (!m.special) forms.push('"add " thing " " spot'); forms.push('"remove " thing'); } if (m.animals.length) forms.push('"animal " animal'); if (m.lights.length) forms.push('"light " light'); if (m.special && !(T && /\b(swap|replace|remove|take|rid)\b/i.test(text))) forms.push('"custom " kind " " spot'); if (!forms.length) return null;
  return { head: editHead, tail: turn('user', clean(text)) + open(think), max: 24, grammar: `root ::= ${forms.join(' | ')}\nthing ::= ${any(T || ['none'], false)}\nspot ::= ${any(['none', ...PLACE_WORDS.filter(w => new RegExp(`\\b${w}\\b`, 'i').test(text)), ...(T || [])], false)}\nlight ::= ${any(m.lights.length ? m.lights : ['none'], false)}\nanimal ::= ${any(m.animals.length ? m.animals : ['none'], false)}\nkind ::= ${any(Object.keys(BUILD_KINDS), false)}` };
};
export const readEdit = s => { const [change, what, other] = String(s).trim().split(' '); return { change, what, other: other && other !== 'none' ? other : null }; };

const lit = s => JSON.stringify(s), any = (list, q = true) => list.map(x => lit(q ? JSON.stringify(x) : String(x))).join(' | '), uniq = a => [...new Set(a)];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Amounts, percentages and months are read from the message by plain code. The model only chooses among them, so it can't make one up.
const WORDN = { hundred: 100, thousand: 1e3, k: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, l: 1e5, crore: 1e7, million: 1e6, m: 1e6 };
export function numbersIn(text) {
  const t = clean(text).toLowerCase(), percents = [], amounts = []; for (const m of t.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(%|percent|per cent|(?:k|l|m|lakhs?|lac|crore|million|thousand|hundred)\b)?/g)) { const n = Number(m[1].replace(/,/g, '')); if (!Number.isFinite(n) || n <= 0) continue; if (/%|cent/.test(m[2] || '')) { if (n <= 100) percents.push(Math.round(n)); } else amounts.push(Math.round(n * (WORDN[m[2]] || 1) * 100) / 100); }
  if (/\b(half|halve|halved|halving)\b/.test(t)) percents.push(50); if (/\bquarter\b/.test(t)) percents.push(25); if (/\bthird\b/.test(t)) percents.push(33); if (/\b(stop|stopped|quit|no more|cut out)\b/.test(t)) percents.push(100);
  return { amounts: uniq(amounts), percents: uniq(percents), months: MONTHS.filter(m => new RegExp(`\\b(${m}|${m.slice(0, 3)}|${m.slice(0, 4)})\\b`, 'i').test(t) && !(m === 'May' && !/\bmay\b.*$/.test(t.replace(/\bmay (i|be|we|not)\b/g, '')))) };
}
// A tool is only offered when the message could fill what it needs.
const NEEDS = { get_pending_decisions: /wait|decid|consider|unsure|hold|think|list|buy/i, get_transaction_candidates: /bank|messag|sms|payment|transaction|review|debit|credit|upi/i };
export const fits = (tools, n, text = '') => tools.filter(t => (!text || !NEEDS[t] || NEEDS[t].test(text)) && !(text && t === 'propose_world_modification' && !changeable(text)) && !(t === 'calculate_purchase_impact' && !n.amounts.length && n.percents.length) && !(t === 'calculate_cutback' && n.amounts.length && !n.percents.length) && !(['get_spending_summary', 'get_category_breakdown', 'get_goal_progress'].includes(t) && n.amounts.some(a => a >= 100)));

/* ---------- open conversation ---------- */
// Only for talk that has no figures in it. A model this small can copy a number correctly and still get its meaning
// backwards, so every sentence about money is written by tools.js instead.
export const SAY_HEAD = turn('system', `You are Pip, a small red panda who lives in a savings app. You are warm, curious, brief and never judge.
Rules:
- One to three short sentences. No lists.
- Never state a price, exchange rate, opening time or booking. You have no live information.
- You can't move money, book, buy or record anything.`)
  + shots([['hello', 'Hello! I was just warming my paws by the fire. What are you thinking about today?'], ['What should I pack for a trek in the mountains?', 'Layers you can peel off, a rain shell and shoes you have already walked in. Look at the forecast close to the day.'], ['how much is a train ticket to Goa', 'I can\'t look up prices from here. The railway\'s own site will have today\'s fare, and then I can work out how long it takes to save.'], ['tell me a joke', 'Why did the bamboo go to the bank? It wanted to branch out.'], ['any tips for spending less', 'Try waiting a day before anything you didn\'t plan to buy. Many things stop feeling urgent by the next morning.'], ['are you real', 'I\'m a small language model running on your phone, dressed as a red panda. I can be wrong, so check anything important.']]);
export const sayTail = ({ text, note, before }, think) => (before || []).map(m => turn(m.who === 'pip' ? 'assistant' : 'user', clean(m.text, 220))).join('') + turn('user', `${clean(text)}${note ? `\n(${note})` : ''}`) + open(think);
export const SAY_GRAMMAR = 'root ::= [^\\n<>{}*#|]{2,420}';

/* ---------- finding the right help ---------- */
export const HELP = {
  invite: ['inviting a friend, joining with a code', 'Switch to Together at the top and open a shared world. Tap Group, then Invite, and send the code. Your friend taps Join and types it in.'],
  record: ['adding an expense or savings', 'Tap the plus button. Add an expense, or move money to savings and pick the goal it\'s for. Savings are what build your islands.'],
  goal: ['starting, editing or finishing a goal', 'Tap the plus button and choose New goal, or open the map and tap New goal. To change one, tap its name at the top of the screen.'],
  arrange: ['moving, adding or removing things on an island', 'Tap Arrange, then tap something to move, turn or remove it. You can also ask me, like "add a bench by the fire".'],
  postcard: ['postcards, pictures, sharing', 'Open a world and tap Postcard. Pick the camera and the light, then Share. Amounts are never in the picture.'],
  walk: ['walking around, camera', 'Tap Walk and use the stick to move. Drag anywhere else to look round. Tap Look to go back to the wide view.'],
  map: ['finding worlds, the map', 'The round island button at the bottom opens the map with all your worlds and the ones you\'ve finished.'],
  price: ['checking a price, waiting before buying', 'Tap the plus button and choose Check a purchase. You\'ll see what it means for the month and your goal, and you can put it on a waiting list.'],
  bank: ['reading bank messages', 'Tap the plus button and choose Read a bank message, then paste it. You check the details before anything is recorded.'],
  budget: ['setting a monthly budget', 'Tap your profile button, then This month, then the budget. Leave rent and other bills out of it.'],
  backup: ['backup, moving phones, export, deleting data', 'Tap your profile button, then Privacy and your data. You can save a backup, restore one or delete everything there.'],
  privacy: ['what others see, privacy, whether Pip sends data', 'Your records stay on this phone, and so do our talks. In a shared world others see your name, look, messages and only as much progress as you allow.'],
  vault: ['the vault, where savings show', 'The vault stands at your settlement. Tap it to see everything you\'ve put aside and how the month is going. It\'s a record, not a bank, so the money itself stays where you keep it.'],
  valley: ['the old valley, lessons, stories', 'Tap your profile button, then The old valley. The lessons and the story from version 6 are all there.'],
};
export const helpAsk = (text, think) => ({ head: turn('system', `Which help page answers this?\n${Object.entries(HELP).map(([k, v]) => `${k}: ${v[0]}`).join('\n')}\nnone: no page fits`) + shots([['how do I send someone a picture', 'postcard'], ['where can I add my friend', 'invite'], ['how do I log lunch', 'record'], ['can you see my messages', 'privacy'], ['new phone, how do I keep my data', 'backup'], ['who made the pyramids', 'none'], ['how do I move the tent', 'arrange']]), tail: turn('user', clean(text)) + open(think), grammar: `root ::= ${any([...Object.keys(HELP), 'none'], false)}`, max: 6 });

/* ---------- designing a world ---------- */
// First the kind of place, then what stands in it. The second list only holds things that make sense there, plus
// anything the wish names, so a bakery never gets elephants unless someone asks for them.
const PLACE_OF = [['two weeks in Kyoto', 'japan'], ['see lions in Tanzania', 'savanna'], ['surf in Sri Lanka', 'bali'], ['ride a bike across Ladakh', 'motorcycle'], ['three months of rent put away', 'harbour'], ['a new console', 'gaming'], ['a small flat of our own', 'home'], ['dive with turtles', 'reef'], ['finish my degree', 'study'], ['open a flower shop', 'business'], ['trek in Iceland', 'alpine'], ['a wedding', 'meadow'], ['live by the sea', 'bali'], ['northern lights', 'alpine'], ['a sewing machine', 'meadow']];
export const placeAsk = (wish, think) => ({ head: turn('system', `Which kind of island suits the wish?\n${pickable.map(k => `${k}: ${THEMES[k].label.toLowerCase()}`).join('\n')}`) + shots(PLACE_OF), tail: turn('user', clean(wish, 200)) + open(think), grammar: `root ::= ${any(pickable, false)}`, max: 6 });
const ANYWHERE = ['cabin', 'treehouse', 'wooden_bridge', 'campfire', 'bench', 'flower_bed', 'lantern_line', 'signpost', 'well', 'flag', 'telescope', 'shared_tree'];
const FITS = { japan: [['hot_spring', 'tea_house'], ['fox', 'monkey', 'hare']], savanna: [['telescope'], ['lion', 'flamingo', 'eagle']], bali: [['sailboat', 'pier', 'lighthouse', 'hot_spring'], ['dolphin', 'butterfly', 'heron']], motorcycle: [['workshop'], ['hare']], harbour: [['fishing_boat', 'cabin'], ['otter', 'turtle']], gaming: [['study_desk', 'furniture'], ['dog']], home: [['shared_tree', 'hot_spring', 'windmill'], ['cat', 'fox', 'deer']], reef: [['pier', 'sailboat'], ['dolphin']], study: [['windmill', 'telescope'], ['fox', 'hare', 'cat']], business: [['garden_bed', 'pier'], ['hare', 'heron']], alpine: [['observatory', 'waterfall', 'treehouse'], ['deer', 'owl', 'bear', 'hare']], meadow: [['well', 'waterfall', 'swing', 'garden_bed'], ['fox', 'cat', 'dog', 'owl']] };
export function designAsk(theme, wish, think) {
  const T = THEMES[theme], m = mentions(wish), uniqBy = a => [...new Set(a)], own = uniqBy([...m.things, ...T.buildings, ...FITS[theme][0], ...(['gaming', 'reef'].includes(theme) ? [] : ANYWHERE)]).filter(k => ASSETS.includes(k)), wild = uniqBy([...m.animals, ...T.wildlife, ...FITS[theme][1]]), lights = theme === 'reef' ? ['underwater'] : m.lights.length ? m.lights : LIGHTS.filter(l => l !== 'underwater');
  return { mentioned: m, max: 90, head: turn('system', 'You furnish a small island for a wish. Pick what the wish is about first, and choose from the lists you are given.')
    + turn('user', 'Wish: camp by a lake with my dog and look at the stars\nThings: campfire cabin bench telescope pier flag well\nAnimals: deer owl dog fox\nLight: golden_hour moonlit misty_morning') + turn('assistant', 'things: telescope campfire pier cabin; animals: dog owl; light: moonlit; plants: many; water: yes')
    + turn('user', 'Wish: open a pottery studio in town\nThings: market_stall workshop office windmill bench well\nAnimals: cat dog butterfly\nLight: bright_noon golden_hour') + turn('assistant', 'things: workshop market_stall bench office; animals: cat; light: bright_noon; plants: few; water: no'),
    tail: turn('user', `Wish: ${clean(wish, 160)}\nThings: ${own.join(' ')}\nAnimals: ${wild.join(' ')}\nLight: ${lights.join(' ')}`) + open(think),
    grammar: `root ::= "things: " thing ( " " thing ){3,6} "; animals: " animal ( " " animal ){1,2} "; light: " light "; plants: " ( "few" | "some" | "many" ) "; water: " ( "yes" | "no" )\nthing ::= ${any(own, false)}\nanimal ::= ${any(wild, false)}\nlight ::= ${any(lights, false)}` };
}
export function readDesign(theme, said, m) {
  const f = k => (said.match(new RegExp(`${k}: ([^;]*)`))?.[1] || '').trim().split(' ').filter(Boolean), T = THEMES[theme], u = a => [...new Set(a)], b = u([...m.things, ...f('things')]).slice(0, 7); for (const k of T.buildings) if (b.length < 5 && !b.includes(k)) b.push(k);
  // The theme's own order says what is built early and what is saved for last.
  const at = k => (T.buildings.includes(k) ? T.buildings.indexOf(k) : 1.5); return { theme, terrain: { river: f('water')[0] === 'yes' || T.terrain.river, waterfall: T.terrain.waterfall || m.things.includes('waterfall'), hills: T.terrain.hills, vegetationDensity: { few: 0.25, some: 0.5, many: 0.75 }[f('plants')[0]] ?? T.terrain.vegetationDensity }, lighting: { style: f('light')[0] || T.light }, wildlife: u([...m.animals, ...f('animals')]).slice(0, 4), buildings: b.sort((x, y) => at(x) - at(y)), specialEvent: T.event };
}

/* ---------- designing one building ---------- */
const PICKS = { roof: ROOFS, walls: WALLS, color: COLORS, roofColor: COLORS, species: TREES, piece: ['table', 'bench', 'chair', 'desk', 'bed', 'shelf'], style: ['torii', 'arch', 'split'] };
const FLAGS = ['lanterns', 'porch', 'chimney', 'balcony', 'light', 'rails', 'sail', 'outriggers'];
export const buildHead = turn('system', `You describe one building for a small 3D island as JSON. Sizes are metres. A person is 1.7 tall.\nRoofs: ${ROOFS.join(' ')}\nWalls: ${WALLS.join(' ')}\nColours: ${COLORS.join(' ')}`)
  + turn('user', 'house: a tall red house with a curved roof and lanterns') + turn('assistant', JSON.stringify({ width: 4, depth: 4, floors: 3, roof: 'curved', walls: 'wood', windows: 6, lanterns: true, porch: false, chimney: false, stilts: 0, color: 'red', roofColor: 'slate' }))
  + turn('user', 'tower: a small wooden watch tower') + turn('assistant', JSON.stringify({ width: 2, height: 5, sides: 4, roof: 'gable', walls: 'wood', balcony: true, light: false, color: 'earth', roofColor: 'forest' }));
export const buildTail = (kind, text, think) => turn('user', `${kind}: ${clean(text, 200)}`) + open(think);
export function buildGrammar(kind) {
  const keys = Object.keys(BUILD_KINDS[kind]);
  return `root ::= "{" ${keys.map((k, i) => `${lit(`${i ? ',' : ''}${JSON.stringify(k)}:`)} ${PICKS[k] ? `p${i}` : FLAGS.includes(k) ? 'yes' : 'num'}`).join(' ')} "}"\n${keys.map((k, i) => (PICKS[k] ? `p${i} ::= ${any(PICKS[k])}\n` : '')).join('')}yes ::= "true" | "false"\nnum ::= [0-9] [0-9]? ( "." [0-9] )?`;
}
