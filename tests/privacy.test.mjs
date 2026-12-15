import test from 'node:test';
import assert from 'node:assert/strict';
import { seal, unseal } from '../web/js/backup.js';
import { KEY, readSnapshot, save, newForest, exportJSON } from '../web/js/state.js';
import { memoryStorage, NOW } from './helpers.mjs';

const fresh=()=>newForest({now:NOW, starter:'marten', budget:30000,goalTarget:50000});
const pass='A long mock password 🌱';

test('password backups use fresh randomness, hide notes and reject a wrong password or altered content',async()=>{
  const s=fresh();
  s.chat.push({id:'1',t:NOW,text:'personal question',role:'you'});
  s.txns.push({id:'a',amount:100,ts:NOW,category:'Food',type:'expense',note:'secret lunch'});
  const file=await seal(s,pass);
  assert.doesNotMatch(file,/secret lunch|personal question|marten/);
  assert.notEqual(file,await seal(s,pass));
  assert.ok((await unseal(file)).locked);
  assert.ok((await unseal(file,'wrong')).error);
  assert.deepEqual((await unseal(file,pass)).state,s);
  const obj=JSON.parse(file);
  obj.data=(obj.data[0]==='A'?'B':'A')+obj.data.slice(1);
  assert.ok((await unseal(JSON.stringify(obj),pass)).error);
  await assert.rejects(()=>seal(s,'short'));
});

test('legacy backups are labelled, checked before restore, and cannot enable reminders or replay actions',async()=>{
  const s=fresh();
  s.settings.reminder.on=true;
  s.chat.push({id:'x',role:'lk',text:'Saved',t:NOW,acts:[{act:'log'}]});
  const result=await unseal(exportJSON(s));
  assert.ok(result.legacy);
  assert.equal(result.state.settings.reminder.on,false);
  assert.equal(result.state.chat[0].acts,undefined);
  for (const changes of [{budget:-1},{dayOffset:100000},{txns:[null]},{txns:[{ts:NOW,amount:5}]},
    {goal:null},{demo:'hazy'},{residing:['unknown']},{directives:[{}]},{view:{level:-12}}])
    assert.ok((await unseal(exportJSON({...s,...changes}))).error);
});

test('storage that rejects writes or silently drops a change is detected',()=>{
  const store=memoryStorage(),s=fresh();
  assert.ok(save(s,store));
  s.budget++;
  store.setItem=()=>{};
  assert.equal(save(s,store),false);
  assert.equal(readSnapshot(store).state.budget,s.budget-1);
  store.setItem=()=>{throw new Error('full')};
  assert.equal(save(s,store),false);
});

test('Android adapter preserves 2.0 data until a verified commit and stops on an unreadable ledger',()=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const store=memoryStorage();
  Object.defineProperty(globalThis,'localStorage',{value:store,configurable:true});
  let secure='',full=true;
  globalThis.TimberlineNative={readLedger:()=>secure,saveLedger:raw=>{
    if (full) return false;
    secure=raw;
    return true;
  }};
  try {
    const s=fresh();
    store.setItem(KEY,JSON.stringify(s));
    assert.deepEqual(readSnapshot().state,s);
    assert.equal(save(s),false);
    assert.ok(store.getItem(KEY));
    full=false;
    assert.ok(save(s));
    assert.equal(store.getItem(KEY),null);
    assert.deepEqual(readSnapshot().state,s);
    secure=null;
    assert.ok(readSnapshot().error);
  } finally {
    delete globalThis.TimberlineNative;
    if (before) Object.defineProperty(globalThis,'localStorage',before);
    else delete globalThis.localStorage;
  }
});
