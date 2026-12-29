// Together's connection: signing in, the shared worlds, who is here now, and sending on what was saved while offline.
// Nothing here reads spending, other goals or bank messages. What leaves the phone for a world is listed in savings().

import { app } from '../home/state.js';
import { applyEdit, validate, GENERATOR } from '../engine/blueprint.js';
import { savings, topic, unpackMove, packMove } from './wire.js';

const N = () => globalThis.TimberlineNative, CACHE = 'timberline.net.v1', TICK = 150;
const config = () => { try { const c = N()?.netConfig ? JSON.parse(N().netConfig()) : globalThis.TIMBERLINE_NET || {}; return c.url && c.key ? c : null; } catch (e) { return null; } };
// The sign-in token goes to the encrypted store on Android.
const vault = N()?.keepSecret ? { getItem: k => N().secret(k) || null, setItem: (k, v) => { N().keepSecret(k, v); }, removeItem: k => { N().keepSecret(k, ''); } } : globalThis.localStorage;
export class NetError extends Error { constructor(message, code) { super(message); this.friendly = true; this.code = code; } }
const OFF = 'You\'re offline. This needs a connection.';

export function createNet({ onChange = () => {}, onBubble = () => {}, onTold = () => {} } = {}) {
  const conf = config(); let db = null, user = null, room = null, mine = null, state = null, worlds = [], status = 'offline', timer = null, sent = null, seenAt = 0, idle = false, told = [], pushing = null, wantRoom = null; const live = new Map(), said = [];
  try { const c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (c) { worlds = c.worlds || []; user = c.user || null; } } catch (e) { /* only a copy */ }
  const keep = () => { try { localStorage.setItem(CACHE, JSON.stringify({ worlds, user })); } catch (e) { /* only a copy */ } };
  async function client() { if (!conf) throw new NetError('Together isn\'t set up in this version of the app.', 'none'); if (!db) { const { createClient } = await import('../vendor/supabase.js'); db ||= createClient(conf.url, conf.key, { auth: { storage: vault, storageKey: 'timberline.auth', detectSessionInUrl: false, autoRefreshToken: true, persistSession: true }, realtime: { params: { eventsPerSecond: 12 } } }); } return db; }
  const human = e => { const m = e?.message || ''; if (e instanceof NetError) return e; if (!navigator.onLine || /fetch|network|load failed/i.test(m)) return new NetError(OFF, 'offline'); if (/invalid login/i.test(m)) return new NetError('That email and password don\'t match.', 'login'); if (/already registered/i.test(m)) return new NetError('There\'s already an account with that email. Sign in instead.', 'exists'); if (/password/i.test(m) && /least|weak|short/i.test(m)) return new NetError('Use a password of at least 8 characters.', 'weak'); if (/not confirmed/i.test(m)) return new NetError('Confirm your email first. Enter the code we sent.', 'confirm'); if (/expired|invalid.*(otp|token)|token.*invalid/i.test(m)) return new NetError('That code is wrong or has run out.', 'code'); if (/rate limit|too many/i.test(m)) return new NetError('Too many tries. Wait a minute and try again.', 'slow'); if (/email/i.test(m) && /invalid/i.test(m)) return new NetError('Check the email address.', 'email'); if (e?.hint) return new NetError(m, e.hint); console.warn('together', e?.code || '', m); return new NetError('That didn\'t go through. Try again in a moment.', 'other'); };
  async function call(fn, args = {}) { const c = await client(), { data, error } = await c.rpc(fn, args).then(r => r, e => ({ error: e })); if (error) throw human(error); if (data?.error) throw new NetError(data.error, 'refused'); return data; }

  /* ---------- account ---------- */
  async function hello() { user = await call('hello', { device: device(), version: String(N()?.appVersion?.() || 'web').slice(0, 20), generator: GENERATOR }); if (user.name === 'Traveller' && app.prefs.name || JSON.stringify(user.look) !== JSON.stringify(app.prefs.look)) user = await call('save_profile', { ...(app.prefs.name ? { name: app.prefs.name } : {}), look: app.prefs.look }); keep(); listenToMe(); return user; }
  const device = () => { let d = localStorage.getItem('timberline.device'); if (!d) { d = crypto.randomUUID(); localStorage.setItem('timberline.device', d); } return d; };
  const auth = f => async (...a) => { const c = await client(), r = await f(c, ...a).catch(e => ({ error: e })); if (r.error) throw human(r.error); return r.data; };
  const signUp = auth((c, email, password, name) => c.auth.signUp({ email, password, options: { data: { name } } })), signIn = auth((c, email, password) => c.auth.signInWithPassword({ email, password }));
  const confirmCode = auth((c, email, token, type = 'signup') => c.auth.verifyOtp({ email, token, type })), forgot = auth((c, email) => c.auth.resetPasswordForEmail(email)), newPassword = auth((c, password) => c.auth.updateUser({ password }));
  function forget() { user = null; worlds = []; state = null; told = []; app.shared = []; app.prefs.links = {}; app.prefs.sent = {}; app.save(); localStorage.removeItem(CACHE); }
  async function signOut() { await leaveWorld(); try { await (await client()).auth.signOut({ scope: 'local' }); } catch (e) { /* the local token is gone either way */ } if (mine) { db.removeChannel(mine); mine = null; } forget(); onChange('out'); }
  async function deleteAccount() { await call('delete_account'); await signOut(); }
  async function listenToMe() { if (mine || !user) return; await db.realtime.setAuth(); mine = db.channel('user:' + user.id, { config: { private: true } }).on('broadcast', { event: 'told' }, async e => { await notices().catch(() => {}); if (['removed', 'invited', 'joined', 'organiser'].includes(e.payload.what)) await refresh().catch(() => {}); onTold(told[0]); }).subscribe(); }

  /* ---------- worlds ---------- */
  function show() { app.shared = worlds.map(w => { const v = validate({ ...w.blueprint, numberOfMembers: Math.max(1, Math.min(8, w.count)) }); return v.ok ? { id: w.id, name: w.name, bp: v.blueprint, readiness: w.readiness, count: w.count, unread: w.unread } : null; }).filter(Boolean); }
  async function refresh() { worlds = await call('my_worlds'); for (const id of Object.keys(app.prefs.links || {})) if (!worlds.some(w => w.id === id)) { delete app.prefs.links[id]; delete app.prefs.sent?.[id]; } keep(); show(); onChange('worlds'); return worlds; }
  async function load(id = state?.id) { const s = await call('world_state', { world: id }); if (wantRoom && wantRoom !== id) return s; state = s; const w = worlds.find(x => x.id === id); if (w) { Object.assign(w, { name: s.name, readiness: s.readiness, count: s.members.length, blueprint: s.world.blueprint, revision: s.world.revision }); keep(); show(); } if (room) present(); else placeAway(); onChange('state'); return s; }
  // Several changes at once cause one reload, not several.
  let due = null; const soon = () => { clearTimeout(due); due = setTimeout(() => state && load().catch(() => {}), 180); };

  async function enter(id) {
    if (room && state?.id === id) return state; await leaveWorld(); wantRoom = id; const s = await load(id); await db.realtime.setAuth(); if (wantRoom !== id) return s;
    room = db.channel(topic(id), { config: { private: true, broadcast: { self: false, ack: false }, presence: { key: user.id } } });
    room.on('broadcast', { event: 'm' }, e => heard(e.payload)).on('broadcast', { event: 'do' }, e => did(e.payload)).on('broadcast', { event: 'changed' }, e => { if (e.payload.what === 'messages') void 0; soon(); }).on('presence', { event: 'sync' }, present);
    room.subscribe(k => { const was = status; status = k === 'SUBSCRIBED' ? 'online' : 'reconnecting'; if (k === 'SUBSCRIBED') { track(); if (was === 'reconnecting') { load().catch(() => {}); push(); } } onChange('status'); }); clearInterval(timer); timer = setInterval(speak, TICK); return s;
  }
  async function leaveWorld() { wantRoom = null; clearInterval(timer); clearTimeout(due); live.clear(); sent = null; state = null; app.world?.clearPeers(); const r = room; room = null; status = 'offline'; if (r) await db.removeChannel(r).catch(() => {}); }
  const track = () => room?.track({ name: user.name, look: app.prefs.look, idle }).catch?.(() => {});

  /* ---------- who is here ---------- */
  const blocked = id => state?.members.find(m => m.id === id)?.blocked;
  function present() { if (!room || !state) return placeAway(); const now = room.presenceState(); for (const id of [...live.keys()]) if (!now[id]) live.delete(id); for (const [id, metas] of Object.entries(now)) { if (id === user.id || blocked(id) || !state.members.some(m => m.id === id)) continue; const m = metas.at(-1), k = live.get(id); if (!k) { live.set(id, { idle: !!m.idle, at: performance.now() }); sent = null; const spot = home(id); app.world?.setPeer(id, { isle: state.id, look: lookOf(id), name: nameOf(id), ...spot }); } else k.idle = !!m.idle; } placeAway(); onChange('people'); }
  const nameOf = id => (id === user?.id ? 'You' : state?.members.find(m => m.id === id)?.name || 'Someone'), lookOf = id => state?.members.find(m => m.id === id)?.look || {};
  // Somebody who isn't here is drawn paler, by their own cabin, with "away" after their name.
  const home = id => { const i = Math.max(0, state.members.findIndex(m => m.id === id)), o = app.world?.island(state.id)?.L.objects.find(x => x.asset === 'member_cabin' && x.member === i); const a = o ? Math.atan2(-o.x, -o.z) : i, d = o ? o.r + 0.9 : 0; return { x: (o?.x || 0) + Math.sin(a) * d, z: (o?.z || 3) + Math.cos(a) * d, r: a }; };
  function placeAway() { const w = app.world; if (!w || !state) return; const ids = new Set(state.members.map(m => m.id)); for (const p of w.peerIds?.() || []) if (!ids.has(p) || blocked(p)) w.dropPeer(p); for (const m of state.members) { if (m.id === user.id || m.blocked) continue; if (live.has(m.id)) continue; if (app.prefs.hideAway) w.dropPeer(m.id); else w.setPeer(m.id, { isle: state.id, look: m.look, name: m.name, away: true, ...home(m.id), act: 'sit' }); } }
  function speak() { const w = app.world; if (!room || status !== 'online' || !w || w.focus !== state?.id || document.hidden || !live.size) return; const m = w.me, now = performance.now(), p = packMove(m, w.mode); if (p === sent && now - seenAt < 4000) return; sent = p; seenAt = now; room.send({ type: 'broadcast', event: 'm', payload: { i: user.id, m: p } }); }
  function heard(p) { const m = unpackMove(p?.m); if (!m || !state?.members.some(x => x.id === p.i) || p.i === user.id || blocked(p.i)) return; if (!live.has(p.i)) live.set(p.i, { idle: false }); live.get(p.i).at = performance.now(); app.world?.setPeer(p.i, { isle: state.id, look: lookOf(p.i), name: nameOf(p.i), ...m }); }
  // Small shared moments: a wave, a lantern, a group photo. They pass by and only the ones worth remembering are also stored.
  function did(p) { if (!p || !state?.members.some(x => x.id === p.i) || blocked(p.i)) return; if (typeof p.say === 'string') bubble(p.i, p.say.slice(0, 80)); if (p.kind) onBubble(p); }
  const bubble = (id, text) => { said.push({ id, text, until: performance.now() + 6000 }); if (said.length > 12) said.shift(); };
  const doing = (kind, more = {}) => { if (room && status === 'online') room.send({ type: 'broadcast', event: 'do', payload: { i: user.id, kind, ...more } }); };

  /* ---------- savings ---------- */
  // Sent from the ledger itself, so what was saved offline follows later, and sending again changes nothing.
  let again = false; function push() { if (pushing) { again = true; return pushing; } return pushing = Promise.resolve().then(async () => { try { for (const [world, goal] of Object.entries(app.prefs.links || {})) { app.prefs.sent ||= {}; const g = app.goal(goal); if (!g || !worlds.some(w => w.id === world)) continue; let list = savings(app.core.run('history', { goal, all: true, limit: 1000 }), goal, new Set(app.prefs.sent[world] || [])); while (list.length) { const r = await call('contribute', { world, items: list.slice(0, 100) }); app.prefs.sent[world] = r.known; list = list.slice(100); app.save(); } } } catch (e) { if (e.code !== 'offline') console.warn('savings wait', e.code); } finally { pushing = null; if (again) { again = false; push(); } } }); }

  async function notices() { told = await call('my_notifications'); onChange('told'); return told; }
  function sleep(on) { idle = on; if (room) track(); if (!on) { if (state) load().catch(() => {}); push(); } }
  document.addEventListener('visibilitychange', () => sleep(document.hidden)); addEventListener('online', () => { if (user) refresh().then(push).catch(() => {}); });

  return {
    get on() { return !!conf; }, get user() { return user; }, get world() { return state; }, get worlds() { return worlds; }, get status() { return status; }, get unread() { return told.filter(n => !n.read).length + worlds.reduce((n, w) => n + (w.unread || 0), 0); }, get here() { return [...live].map(([id, v]) => ({ id, ...v })); }, get told() { return told; }, inviteHost: conf?.invite || '',
    async start() { show(); if (!conf || !(vault.getItem('timberline.auth'))) { if (user) forget(); return; } try { const c = await client(), { data } = await c.auth.getSession(); if (!data.session) { forget(); return; } await hello(); await refresh(); await notices(); await push(); } catch (e) { if (!['offline', 'other'].includes(e.code)) console.warn('together', e.code); } },
    async signedIn() { await hello(); await refresh(); await notices(); return user; }, signUp, signIn, confirmCode, forgot, newPassword, signOut, deleteAccount, call, refresh, load, enter, leaveWorld, notices, nameOf, push, doing, bubble, hello,
    async session() { try { return !!(await (await client()).auth.getSession()).data.session; } catch (e) { return false; } },
    async saveProfile(more = {}) { if (!user) return; try { user = await call('save_profile', { ...(app.prefs.name ? { name: app.prefs.name } : {}), look: app.prefs.look, ...more }); keep(); track(); } catch (e) { if (Object.keys(more).length) throw e; } },
    bubbles() { const t = performance.now(); while (said.length && said[0].until < t) said.shift(); return said; },
    progressChanged(cmd) { if (user && Object.keys(app.prefs.links || {}).length && ['record', 'reverse', 'correct', 'confirm', 'migrate', 'restore'].includes(cmd)) push(); },
    async seen() { if (!user || !told.some(n => !n.read)) return; told.forEach(n => { n.read = true; }); onChange('told'); await call('read_notifications').catch(() => {}); },
    preview: edit => (state ? applyEdit(app.isleInfo(state.id).bp, edit) : { error: 'No world is open.' }),
  };
}
