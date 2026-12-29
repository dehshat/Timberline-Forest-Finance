// The Together backend, tested against a local Supabase with real accounts. Nothing is mocked.
//   npm run backend:start   (needs Docker)
//   npm run backend:test
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { forTheme } from '../../web/js/engine/blueprint.js';

const URL = process.env.NET_URL || 'http://127.0.0.1:54321', KEY = process.env.NET_KEY, SERVICE = process.env.NET_SERVICE; const run = Date.now().toString(36);
assert.ok(KEY && SERVICE, 'set NET_KEY and NET_SERVICE to the local keys');
const client = k => createClient(URL, k || KEY, { auth: { persistSession: false } });
const day = new Date().toISOString().slice(0, 10), bp = forTheme('savanna', 'Kenya', 9, 4);
const admin = SERVICE && client(SERVICE);
// Accounts are made ready confirmed. Signing up with an emailed code has its own test in account.test.mjs.
async function person(name) { const c = client(), email = `${name}-${run}-${Math.random().toString(36).slice(2, 7)}@example.com`.toLowerCase(), password = 'correct horse 9'; const made = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } }); assert.ifError(made.error); const { data, error } = await c.auth.signInWithPassword({ email, password }); assert.ifError(error); const call = async (fn, args) => { const r = await c.rpc(fn, args); if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.hint || r.error.code }); return r.data; }; await call('save_profile', { accept_terms: true }); return { c, id: data.user.id, name, call }; }
const world = (p, more = {}) => p.call('create_world', { name: 'Kenya together', destination: 'Masai Mara', blueprint: bp, target: 100000, consent: true, ...more });
async function group(n, more) { const all = []; for (let i = 0; i < n; i++) all.push(await person('P' + i)); const w = await world(all[0], more), inv = await all[0].call('create_invitation', { world: w }); for (const p of all.slice(1)) { const r = await p.call('join_world', { secret: inv.token, target: 100000, consent: true }); assert.equal(r.world, w, JSON.stringify(r)); } return { w, inv, all }; }
const says = code => e => { assert.equal(e.code, code, e.message); return true; };
const save = (p, w, id, amount, extra = {}) => p.call('contribute', { world: w, items: [{ id, amount, day, evidence: 'SELF_REPORTED', ...extra }] });

test('a stranger with only the public key can do nothing', async () => {
  const c = client(); for (const t of ['profiles', 'expeditions', 'contribution_events', 'group_messages', 'expedition_invitations', 'user_reports']) { const r = await c.from(t).select('*'); assert.ok(r.error, `${t} is closed`); }
  assert.ok((await c.rpc('my_worlds')).error); assert.ok((await c.rpc('moderate', { report: crypto.randomUUID(), action: 'dismiss' })).error);
});
test('create, invite by link and by code, join, and the group stays private', async () => {
  const [a, b, x] = [await person('Asha'), await person('Ben'), await person('Xen')], w = await world(a), inv = await a.call('create_invitation', { world: w });
  assert.match(inv.token, /^[\w-]{32}$/); assert.match(inv.code, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  const look = await b.call('look_at_invitation', { secret: inv.code.toLowerCase() }); assert.equal(look.name, 'Kenya together'); assert.equal(look.mode, 'casual'); assert.equal(look.organiser, 'Asha');
  await assert.rejects(b.call('join_world', { secret: inv.code, target: 5000 }), says('consent')); await b.call('join_world', { secret: inv.code, target: 5000, consent: true });
  assert.equal((await b.call('world_state', { world: w })).members.length, 2); await assert.rejects(x.call('world_state', { world: w }), says('member')); await assert.rejects(x.call('send_message', { world: w, body: 'hi' }), says('member'));
  for (const t of ['expeditions', 'group_messages', 'world_blueprints']) assert.ok((await x.c.from(t).select('*')).error); assert.deepEqual((await x.c.from('contribution_events').select('*')).data, []);
});
test('invitations run out, can be withdrawn, and never seat a ninth person', async () => {
  const { w, inv, all: [a, b] } = await group(2); await a.call('revoke_invitation', { invitation: inv.id }); const c = await person('Cy'); assert.match((await c.call('join_world', { secret: inv.token, target: 5000, consent: true })).error, /withdrawn/);
  await assert.rejects(b.call('create_invitation', { world: w }), says('owner')); const one = await a.call('create_invitation', { world: w, uses: 1 }); const d = await person('Di');
  const r = await Promise.all([c, d].map(p => p.call('join_world', { secret: one.token, target: 5000, consent: true }))); assert.equal(r.filter(x => x.world).length, 1, 'one place, one person'); assert.match((await c.call('look_at_invitation', { secret: 'AAAAA-AAAAA' })).error, /doesn't exist/);
  const full = await group(8); const n = await person('Nine'), inv2 = await full.all[0].call('create_invitation', { world: full.w }); await assert.rejects(n.call('join_world', { secret: inv2.token, target: 5000, consent: true }), says('full'));
});
test('progress is the server\'s own sum, once per saving, and one rich member can\'t finish it for everyone', async () => {
  const { w, all: [a, b] } = await group(2); await save(a, w, 'e1', 50000); assert.equal((await save(a, w, 'e1', 50000)).added, 0); let s = await a.call('world_state', { world: w }); assert.equal(s.readiness, 25);
  await save(a, w, 'e2', 9000000); s = await b.call('world_state', { world: w }); assert.equal(s.readiness, 50); assert.equal(s.members.find(m => m.id === a.id).percent, 100); await save(a, w, 'e3', -9000000); assert.equal((await b.call('world_state', { world: w })).readiness, 25);
  assert.equal((await a.call('world_state', { world: w })).flags.length, 1); assert.equal((await b.call('world_state', { world: w })).flags.length, 0, 'nobody else hears about it');
  assert.ok((await a.c.from('contribution_events').insert({ expedition_id: w, user_id: a.id, idem: 'x', amount: 1e6, evidence: 'SELF_REPORTED', day })).error); assert.ok((await a.c.from('goal_allocations').update({ target: 100 }).eq('user_id', a.id)).error);
  await assert.rejects(a.call('contribute', { world: w, items: [{ id: 'z', amount: 5, day: '2999-01-01' }] }), says('items')); const w2 = await world(a); assert.equal((await save(a, w2, 'e1', 50000)).added, 0, 'the same saving can\'t count in two worlds');
});
test('people see only what each member chose to show', async () => {
  const { w, all: [a, b, c] } = await group(3); await save(b, w, 'b1', 37000); const seen = async (p, who) => (await p.call('world_state', { world: w })).members.find(m => m.id === who.id);
  let m = await seen(a, b); assert.equal(m.percent, 37); assert.equal(m.saved, null); assert.equal(m.target, null); await b.call('set_commitment', { world: w, visibility: 'status' }); m = await seen(a, b); assert.equal(m.percent, null); assert.equal(m.stage, 'saving');
  await b.call('set_commitment', { world: w, visibility: 'private' }); m = await seen(a, b); assert.deepEqual([m.percent, m.stage, m.saved], [null, null, null]); const s = await a.call('world_state', { world: w }); assert.equal(s.readiness, 10, 'an exact 12 would give b away'); assert.equal(s.together, null);
  await b.call('set_commitment', { world: w, visibility: 'exact' }); assert.equal((await seen(c, b)).saved, 37000); assert.equal((await b.call('world_state', { world: w })).members.find(x => x.id === b.id).saved, 37000);
});
test('a paused commitment steps out of the average, and the group sees that it changed but not by how much', async () => {
  const { w, all: [a, b] } = await group(2); await save(a, w, 'e1', 100000); await b.call('set_commitment', { world: w, status: 'paused' }); let s = await a.call('world_state', { world: w }); assert.equal(s.readiness, 100); assert.equal(s.status, 'ready'); assert.ok(s.achievements.includes('ready_100'));
  await b.call('set_commitment', { world: w, status: 'active', target: 200000 }); s = await a.call('world_state', { world: w }); assert.equal(s.readiness, 50); const k = s.activity.map(x => x.kind); assert.ok(k.includes('paused') && k.includes('raised')); assert.ok(!JSON.stringify(s.activity).includes('200000'));
});
test('changes to the world need agreement, land in order, and can\'t replace it', async () => {
  const { w, all: [a, b, c] } = await group(3); const edit = id => ({ op: 'add', object: { id, asset: 'waterfall', x: 3, z: -9, rot: 0, scale: 1 } }); const p = await b.call('propose_change', { world: w, edit: edit('w1'), summary: 'A waterfall behind camp', base: 1 }); assert.equal(p.status, 'open'); assert.equal((await a.call('world_state', { world: w })).world.revision, 1);
  assert.equal(await a.call('answer_proposal', { proposal: p.id, yes: true }), 'accepted'); let s = await c.call('world_state', { world: w }); assert.equal(s.world.revision, 2); assert.equal(s.world.blueprint.objects.at(-1).id, 'w1'); assert.equal((await c.call('world_edits', { world: w, after: 1 }))[0].edit.object.id, 'w1');
  await assert.rejects(b.call('propose_change', { world: w, edit: { op: 'reset', blueprint: bp }, summary: 'x', base: 2 }), says('edit')); await assert.rejects(b.call('propose_change', { world: w, edit: edit('w1'), summary: 'x', base: 2 }), says('edit'));
  const two = await Promise.all(['w2', 'w3'].map((id, i) => [b, c][i].call('propose_change', { world: w, edit: edit(id), summary: id, base: 2 }))); await Promise.all(two.map(x => a.call('answer_proposal', { proposal: x.id, yes: true }))); s = await a.call('world_state', { world: w }); assert.equal(s.world.revision, 4); assert.equal(s.world.blueprint.objects.length, bp.objects.length + 3);
  const gone = await b.call('propose_change', { world: w, edit: { op: 'remove', id: 'w3' }, summary: 'x', base: 4 }), again = await c.call('propose_change', { world: w, edit: { op: 'remove', id: 'w3' }, summary: 'x', base: 4 }); await a.call('answer_proposal', { proposal: gone.id, yes: true }); assert.equal(await a.call('answer_proposal', { proposal: again.id, yes: true }), 'stale');
  const own = await group(2, { approval: 'owner' }); const q = await own.all[1].call('propose_change', { world: own.w, edit: edit('q'), summary: 'q', base: 1 }); await assert.rejects(own.all[1].call('answer_proposal', { proposal: q.id, yes: true }), says('owner')); assert.equal(await own.all[0].call('answer_proposal', { proposal: q.id, yes: true }), 'accepted');
});
test('talk, votes, gifts, reactions, spam limits, blocking and reporting', async () => {
  const { w, all: [a, b, c] } = await group(3); const m = await b.call('send_message', { world: w, body: ' Tents <b>booked</b> ' }); let s = await a.call('world_state', { world: w }); assert.equal(s.messages[0].text, 'Tents b booked /b'); await a.call('react', { message: m, face: 'heart' }); s = await b.call('world_state', { world: w }); assert.equal(s.messages[0].reactions[a.id], 'heart');
  const poll = await a.call('create_poll', { world: w, kind: 'date', question: 'When?', options: ['June', 'July'] }); await b.call('vote', { poll, choice: 1 }); await b.call('vote', { poll, choice: 0 }); s = await a.call('world_state', { world: w }); assert.deepEqual(s.polls[0].votes, { [b.id]: 0 }); await a.call('close_poll', { poll }); await assert.rejects(c.call('vote', { poll, choice: 1 }), says('closed'));
  await a.call('send_gift', { world: w, member: b.id, kind: 'lantern' }); assert.ok((await b.call('my_notifications')).some(n => n.kind === 'gift')); await c.call('report', { kind: 'message', reason: 'rude', message: m }); await c.call('block', { person: b.id }); assert.equal((await c.call('world_state', { world: w })).messages.length, 0); assert.equal((await a.call('world_state', { world: w })).messages.length, 1);
  await assert.rejects(c.call('hide_message', { message: m }), says('owner')); await a.call('hide_message', { message: m }); assert.equal((await b.call('world_state', { world: w })).messages[0].text, null); let slow = 0; for (let i = 0; i < 24; i++) await b.call('send_message', { world: w, body: 'line ' + i }).catch(e => { says('slow')(e); slow++; }); assert.ok(slow >= 3);
});
test('friends, removal, handing over, leaving, export and deleting an account', async () => {
  const { w, inv, all: [a, b, c] } = await group(3); assert.equal(await a.call('friend', { person: b.id }), 'asked'); assert.equal(await b.call('friend', { person: a.id }), 'friends'); const w2 = await world(a); await a.call('invite_friend', { world: w2, person: b.id }); const i = (await b.call('my_people')).invitations[0]; await b.call('join_world', { secret: i.id, target: 9000, consent: true });
  await assert.rejects(a.call('leave_world', { world: w }), says('owner')); await assert.rejects(b.call('remove_member', { world: w, member: c.id }), says('owner')); await a.call('remove_member', { world: w, member: c.id }); assert.match((await c.call('join_world', { secret: inv.token, target: 9000, consent: true })).error, /withdrawn/); await a.call('transfer_world', { world: w, member: b.id }); await a.call('leave_world', { world: w });
  await save(b, w, 'keep', 1000); const data = await b.call('export_my_data'); assert.equal(data.savings.length, 1); assert.equal(data.worlds.length, 2); await a.call('delete_account'); assert.ok((await client().auth.signInWithPassword({ email: 'gone@example.com', password: 'x' })).error); const left = await b.call('my_worlds'); assert.equal(left.length, 2); assert.equal(left.find(x => x.id === w2).owner, b.id, 'the other world passed on'); assert.ok((await a.c.rpc('my_worlds')).data?.length !== 1);
});
test('live channels: members hear each other, strangers are refused', async () => {
  const { w, all: [a, b] } = await group(2), x = await person('Xen'); const open = async (p, on) => { await p.c.realtime.setAuth(); return new Promise(done => { const ch = p.c.channel('world:' + w, { config: { private: true, broadcast: { self: false }, presence: { key: p.id } } }); on?.(ch); ch.subscribe(s => { if (s !== 'CLOSED') done([s, ch]); }); }); };
  const heard = []; const [sb, cb] = await open(b, ch => ch.on('broadcast', { event: 'm' }, e => heard.push(e.payload)).on('broadcast', { event: 'changed' }, e => heard.push(e.payload))); assert.equal(sb, 'SUBSCRIBED'); const [sa, ca] = await open(a); assert.equal(sa, 'SUBSCRIBED'); const [sx] = await open(x); assert.equal(sx, 'CHANNEL_ERROR');
  await ca.send({ type: 'broadcast', event: 'm', payload: [1, 2, 3] }); await a.call('send_message', { world: w, body: 'hello' }); for (let i = 0; i < 40 && heard.length < 2; i++) await new Promise(r => setTimeout(r, 100)); assert.ok(heard.some(h => Array.isArray(h))); assert.ok(heard.some(h => h.what === 'messages'), 'the database tells the room');
  await Promise.all([a, b, x].map(p => p.c.realtime.disconnect())); void cb;
});
if (SERVICE) test('a moderator can remove what was reported', async () => {
  const { w, all: [a, b] } = await group(2); const m = await b.call('send_message', { world: w, body: 'awful' }); await a.call('report', { kind: 'message', reason: 'abuse', message: m }); const s = client(SERVICE), { data } = await s.from('user_reports').select('id').eq('message_id', m); assert.equal((await s.rpc('moderate', { report: data[0].id, action: 'remove' })).error, null); assert.equal((await a.call('world_state', { world: w })).messages[0].hidden, 'moderator');
});
