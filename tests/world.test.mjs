import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, LIMITS, THEMES, applyEdit, forTheme, pickable, readWish, settlementFor, validate } from '../web/js/engine/blueprint.js';
import { checkSpec } from '../web/js/engine/spec.js';
import { checksum, findSpot, layout } from '../web/js/engine/layout.js';

const SAFARI = { schemaVersion: 1, generatorVersion: 1, worldName: 'Into the Wild', theme: 'savanna', seed: 489372, terrain: { type: 'grassland', river: true, hills: true, vegetationDensity: 0.45 }, lighting: { style: 'golden_hour' }, wildlife: ['elephant', 'giraffe', 'zebra'], buildings: ['safari_tent', 'wooden_bridge', 'observation_tower', 'safari_lodge', 'balloon_station'], numberOfMembers: 5, specialEvent: 'sunrise_balloon_flight' };

test('the example blueprint from the brief is accepted as it stands', () => { const v = validate(SAFARI); assert.ok(v.ok); assert.deepEqual(v.errors, []); for (const k of ['worldName', 'theme', 'seed', 'wildlife', 'buildings', 'numberOfMembers', 'specialEvent']) assert.deepEqual(v.blueprint[k], SAFARI[k]); assert.deepEqual(validate(v.blueprint).blueprint, v.blueprint, 'validating twice changes nothing'); });
test('unknown ids are dropped, not fatal, and bad shapes are refused', () => {
  const v = validate({ ...SAFARI, buildings: ['safari_tent', 'death_star', '__proto__', 'constructor'], wildlife: ['elephant', 'dragon'], specialEvent: 'eval(1)', objects: [{ id: 'x', asset: 'nope', x: 1, z: 1 }, { id: 'y', asset: 'well', x: 900, z: 0 }] });
  assert.deepEqual(v.blueprint.buildings, ['safari_tent']); assert.deepEqual(v.blueprint.wildlife, ['elephant']); assert.equal(v.blueprint.specialEvent, 'sunrise_balloon_flight'); assert.equal(v.blueprint.objects.length, 1); assert.ok(v.blueprint.objects[0].x <= LIMITS.radius); assert.equal(v.errors.length, 5);
  for (const bad of [null, 5, [], 'x', {}, { theme: 'hell' }, { ...SAFARI, schemaVersion: 2 }, { ...SAFARI, junk: 'x'.repeat(30000) }]) assert.equal(validate(bad).ok, false); assert.equal(validate({ ...SAFARI, generatorVersion: 9 }).newer, true);
  assert.equal(validate({ ...SAFARI, worldName: '<img src=x onerror=alert(1)>' }).blueprint.worldName.includes('<'), false);
});
test('the building language clamps numbers and refuses anything else', () => {
  const h = checkSpec({ kind: 'house', roof: 'curved', windows: 6, walls: 'wood', lanterns: true, width: 9999, script: 'alert(1)' }); assert.equal(h.spec.width, 9); assert.equal(h.spec.windows, 6); assert.equal('script' in h.spec, false);
  assert.equal(checkSpec({ kind: 'function' }).ok, false); assert.equal(checkSpec({ kind: 'toString' }).ok, false);
  const nest = n => (n ? { shape: 'group', repeat: 12, parts: [nest(n - 1), nest(n - 1)] } : { shape: 'box', size: [1, 1, 1] }), s = checkSpec({ kind: 'shapes', parts: Array(100).fill(nest(6)) }); const count = p => (p.shape === 'group' ? p.repeat * p.parts.reduce((a, x) => a + count(x), 0) : 1); assert.ok(!s.ok || s.spec.parts.reduce((a, x) => a + count(x), 0) <= 40);
});
test('wishes find their world', () => {
  const t = w => readWish(w).blueprint.theme;
  assert.deepEqual(['I want to travel to Japan.', 'I want to buy a motorcycle.', 'I want to save for scuba diving.', 'I want to build a gaming PC.', 'I want to go to Africa with my friends.', 'I want to buy my first house.'].map(t), ['japan', 'motorcycle', 'reef', 'gaming', 'savanna', 'home']); assert.equal(readWish('a violin').matched, false);
  const k = readWish('Five friends want to go to Kenya for an African safari, see elephants, camp near a river and ride a hot-air balloon.'); assert.equal(k.blueprint.numberOfMembers, 5); assert.ok(k.shared); assert.ok(k.blueprint.terrain.river); assert.ok(k.blueprint.buildings.includes('balloon_station'));
  assert.equal(readWish('I want to travel to Japan.').name, 'Japan'); assert.equal(readWish('I want to buy a motorcycle').name, 'Motorcycle');
});
test('the same blueprint gives the same world, and another seed a different one', () => {
  for (const k of Object.keys(THEMES)) { const a = forTheme(k, 'A', 12345, k === 'savanna' ? 5 : 1); assert.equal(checksum(a), checksum(JSON.parse(JSON.stringify(a)))); assert.notEqual(checksum(a), checksum({ ...a, seed: 999 })); }
  assert.equal(checksum(forTheme('japan', 'A', 7)), 'caa47710', 'the generator changed: raise GENERATOR and keep the old one for shared worlds');
});
test('every building finds dry ground, and nothing overlaps', () => {
  for (const k of [...pickable, 'settlement']) for (const seed of [1, 77, 4242, 90001]) {
    const bp = forTheme(k, 'A', seed, k === 'savanna' || k === 'japan' ? 8 : 1), L = layout(bp), has = L.objects.map(o => o.asset); for (const b of bp.buildings) assert.ok(has.includes(b), `${k}/${seed} has no ${b}`);
    assert.equal(has.filter(x => x === 'member_cabin').length, bp.numberOfMembers > 1 ? 8 : 0, `${k}/${seed} cabins`);
    for (const o of L.objects) assert.ok(L.terrain.edge(o.x, o.z) > 0.5, `${k}/${seed} ${o.id} hangs off the rim`); assert.ok(L.objects.length < 40 && L.flora.length <= 110);
  }
});
test('edits: add, move, replace and remove, with fixed things staying put', () => {
  const bp = forTheme('savanna', 'S', 5, 4), at = findSpot(bp, 'safari_tent'); assert.ok(at); const a = applyEdit(bp, { op: 'add', object: { id: 'o:1', asset: 'waterfall', ...at } }); assert.equal(a.blueprint.objects.length, 1); assert.equal(bp.objects.length, 0, 'the old one is untouched');
  assert.ok(layout(a.blueprint).objects.some(o => o.id === 'o:1')); const b = applyEdit(a.blueprint, { op: 'replace', from: 'safari_tent', to: 'treehouse' }).blueprint; assert.ok(b.buildings.includes('treehouse') && !b.buildings.includes('safari_tent')); const c = applyEdit(b, { op: 'move', id: 'b:treehouse:0', x: 3, z: 3, rot: 1 }).blueprint; assert.deepEqual([layout(c).objects.find(o => o.asset === 'treehouse')].map(o => [o.x, o.z]), [[3, 3]]);
  assert.equal(applyEdit(c, { op: 'remove', id: 'o:1' }).blueprint.objects.length, 0); assert.ok(applyEdit(c, { op: 'remove', id: 'b:campfire:0' }).error); assert.ok(applyEdit(c, { op: 'replace', from: 'pagoda', to: 'well' }).error); assert.ok(applyEdit(c, { op: 'add', object: { id: 'o:1', asset: 'well', x: 0, z: 0 } }).error); assert.ok(applyEdit(c, { op: 'eval' }).error);
  let full = bp; for (let i = 0; i < LIMITS.objects; i++) full = applyEdit(full, { op: 'add', object: { id: `o:${i}`, asset: 'bench', x: 1, z: 1 } }).blueprint; assert.match(applyEdit(full, { op: 'add', object: { id: 'o:z', asset: 'bench', x: 1, z: 1 } }).error, /full/);
});
test('the settlement has everything it should', () => { const has = layout(settlementFor(3)).objects.map(o => o.asset); for (const k of ['home', 'campfire', 'garden_bed', 'vault', 'gallery', 'map_table', 'achievements']) assert.ok(has.includes(k), k); assert.ok(Object.keys(BUILDINGS).length > 60); });
