import test from 'node:test';
import assert from 'node:assert/strict';
import { newForest, exportJSON, importJSON } from '../web/js/state.js';
import { seal, unseal } from '../web/js/backup.js';
import { friendName, rename, cleanName } from '../web/js/companion.js';
import { progress, chooseLeaf, pageFor, visitor, trySpend } from '../web/js/wishes.js';
import { NOW } from './helpers.mjs';
import { toINR, addDays } from '../web/js/util.js';

const fresh=()=>newForest({starter:'marten',now:NOW,budget:30000,goalTarget:50000});
const entry={id:'a',ts:NOW,type:'expense',category:'Food',amount:30};

test('A first entry wakes the seed, missed days and correcting an entry keep earned leaves',()=>{
  const s=fresh();
  assert.equal(chooseLeaf(s,0,0),false);
  s.txns.push(entry);
  s.visitDays.push(s.visitDays[0]);
  assert.equal(progress(s).available,1);
  for(const args of [[1,0],[0,-1],[0,3],[0,'1']]) assert.equal(chooseLeaf(s,...args),false);
  assert.equal(chooseLeaf(s,0,1),true);
  assert.equal(chooseLeaf(s,0,1),false);
  assert.equal(chooseLeaf(s,1,0),false);
  assert.equal(pageFor(s.trail,2),null);
  s.txns=[];
  s.visitDays.push(addDays(s.visitDays[0],19));
  assert.equal(chooseLeaf(s,1,2),true);
  s.visitDays=s.visitDays.slice(-1);
  assert.deepEqual(progress(s),{available:2,leaves:[1,2],ready:false,complete:false});
});

test('All 2,187 paths remember the last clue and the most recent winning element breaks ties',()=>{
  const s=fresh(), t=s.trail, counts=[0,0,0];
  s.txns.push(entry);
  s.visitDays=Array.from({length:10},(_,i)=>addDays(s.visitDays[0],-i));
  assert.equal(progress(s).available,7);
  rename(t,'Chai');
  for(let n=0;n<3**7;n++){
    delete t.friend.leaves;
    let clue='';
    for(let i=0;i<7;i++){
      const page=pageFor(t,i), k=Math.floor(n/(3**i))%3;
      assert.equal(visitor(t.friend.leaves),null);
      assert.match(page.text,/Chai/);
      assert.doesNotMatch(page.text,/[@#]|undefined/);
      assert.ok(page.text.includes(clue));
      clue=page.options[k][2];
      assert.ok(chooseLeaf(s,i,k));
    }
    const leaves=t.friend.leaves;
    const scores=Array.from({length:3},(_,id)=>leaves.reduce((sum,k,i)=>sum+(k===id?100+2**i/2:0),0));
    const id=visitor(leaves);
    assert.equal(id,scores.indexOf(Math.max(...scores)));
    counts[id]++;
    assert.ok(progress(s).complete);
    assert.equal(chooseLeaf(s,7,1),false);
  }
  assert.deepEqual(counts,[729,729,729]);
});

test('Names and leaves survive a password backup, invalid restored fields fall back safely',async()=>{
  const s=fresh(), t=s.trail;
  assert.equal(friendName(t),'Ember');
  assert.equal(cleanName('  Le\u0301o    Jo  '),'Léo Jo');
  assert.ok(rename(t,'मिट्ठू'));
  for (const input of ['<img>','A'.repeat(17),'😀',{},'A" onclick']) assert.equal(rename(t,input),false);
  assert.equal(friendName(t),'मिट्ठू');
  s.txns.push(entry);
  chooseLeaf(s,0,0);
  const pass='Forest Test Only';
  const file=await seal(s,pass);
  assert.ok(!file.includes('मिट्ठू'));
  assert.deepEqual((await unseal(file,pass)).state,s);
  assert.ok(rename(t,'  '));
  assert.equal(friendName(t),'Ember');
  t.friend.nickname='<b>'; t.friend.leaves=[1,0,3];
  const restored=importJSON(exportJSON(s)).state.trail;
  assert.equal(friendName(restored),'Ember');
  assert.equal(restored.friend.leaves,undefined);
});

test('Hypothetical purchases use the display currency, check cents and leave the model untouched',()=>{
  for(const c of ['INR','USD','EUR']){
    const safe=toINR(12.5,c), model=Object.freeze({safe});
    assert.deepEqual(trySpend(model,c,'12.50'),{amount:safe,remaining:0,over:false});
    assert.ok(trySpend(model,c,'12.51').over);
    assert.ok(trySpend(model,c,'1').remaining>0);
    for(const bad of ['',null,'0','-10','3.234','1e4','1,000','<b>','Infinity']) assert.equal(trySpend(model,c,bad),null);
  }
});
