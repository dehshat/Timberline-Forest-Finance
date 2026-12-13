import test from 'node:test';
import assert from 'node:assert/strict';
import { foundLine, morningReport, COVER_NAMES } from '../web/js/dispatch.js';
import { SPX } from '../web/js/species.js';
import { ordinal } from '../web/js/util.js';
import { forest } from './helpers.mjs';

test('sighting lines put the animal in, behind or among its cover', () => {
  const bear = SPX.bear;
  assert.equal(foundLine(bear, COVER_NAMES.log, 'Meadow', 1), 'Black bear behind the fallen log by the meadow. First sighting in the journal.');
  assert.match(foundLine(bear, COVER_NAMES.boulder, 'Lookout ridge', 2), /^Black bear among the boulders by the lookout ridge\. Second/);
  assert.match(foundLine(bear, COVER_NAMES.bush, 'Meadow', 6), /^Black bear in the brush by the meadow\. 6 sightings in the journal now\.$/);
  for (const name of Object.values(COVER_NAMES)) assert.doesNotMatch(foundLine(bear, name, 'Meadow', 1), /undefined/);
});

test('ordinals for days of the month', () => {
  assert.deepEqual(
    [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal),
    ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '31st'],
  );
});

test('the daily report is titled for the time of day', () => {
  const { S, M } = forest('demo');
  for (const [h, title] of [[6, 'Morning report'], [14, 'Afternoon report'], [19, 'Evening report'], [23, 'Night report'], [2, 'Night report']]) {
    const at = new Date(M.now);
    at.setHours(h, 10, 0, 0);
    const rep = morningReport({ ...M, now: at.getTime() }, S, v => `Rs ${Math.round(v)}`, { newTrees: 1, arrivals: [], departures: [] });
    assert.equal(rep.title, title);
    assert.doesNotMatch(rep.line, /!|—|–|undefined|NaN/);
  }
});
