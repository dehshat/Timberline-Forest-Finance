import test from 'node:test';
import assert from 'node:assert/strict';
import { NOW } from './helpers.mjs';
import { newForest, exportJSON, importJSON } from '../web/js/state.js';
import { seal, unseal } from '../web/js/backup.js';
import { computeModel } from '../web/js/model.js';
import { sod, addDays } from '../web/js/util.js';
import { respond } from '../web/js/ai/engine.js';
import { roomScene } from '../web/js/cabin-art.js';
import { PARCELS, deliveries, unpack, roomOf, furnish, invite, visitors, weekLetter } from '../web/js/cabin.js';

const fresh=()=>newForest({starter:'marten',now:NOW,budget:31000});
const model=s=>computeModel(s,NOW);
const tx=(amount,days=0,type='expense',category=type==='saving'?'Savings':'Food')=>({
  amount,ts:addDays(NOW,days),id:type+days+'-'+amount,type,category
});
function returning(){
  const s=fresh();
  s.ledgerStart=sod(addDays(NOW,-9));
  s.visitDays=Array.from({length:8},(_,i)=>addDays(sod(NOW),i-7));
  s.trail.friend.leaves=[0,1,2,1,0,2,0];
  s.trail.ferry={n:1,first:[[3,1]],round:[[3,1]],pin:3,goal:10000,since:NOW,run:null};
  s.txns=[tx(12,-8),tx(25,-2,'saving'),tx(10,-1,'saving'),tx(50,0,'saving')];
  return s;
}
test('The first cabin parcel needs an entry, cannot be opened twice, and survives a correction',()=>{
  const s=fresh();
  assert.equal(unpack(s,model(s),0),false);
  assert.equal(furnish(s.trail,1,1),false);
  assert.equal(s.trail.cabin,undefined);
  s.txns=[tx(60)];
  assert.deepEqual(deliveries(s,model(s)).map(p=>p.ready),[true,false,false,false,false,false]);
  assert.ok(unpack(s,model(s),0));
  assert.equal(unpack(s,model(s),0),false);
  s.txns=[];
  assert.ok(furnish(s.trail,1,1));
  assert.equal(furnish(s.trail,0,3),false);
  assert.deepEqual(roomOf(s.trail),{opened:[0],items:[0,1,0,0],guest:null});
});

test('Unique days and completed budgets earn parcels. Multiple deposits on the same day count once',()=>{
  const s=fresh();
  s.txns=[tx(30,0,'saving'),tx(31,0,'saving'),tx(32,0,'saving'),tx(20,1,'saving')];
  s.visitDays.push(s.visitDays[0],s.visitDays[0]);
  assert.deepEqual(deliveries(s,model(s)).map(p=>p.ready),[true,false,true,false,false,false]);
  const r=returning();
  r.txns=[tx(30,-7)];
  assert.equal(model(r).cleanDays,7);
  assert.ok(deliveries(r,model(r))[5].ready);
  r.txns=[tx(9000,-7)];
  assert.equal(model(r).cleanDays,6);
  assert.equal(deliveries(r,model(r))[5].ready,false);
});

test('Six parcels offer 256 combinations and no cabin action changes the ledger, target or boat',()=>{
  const s=returning(), before=structuredClone(s);
  for(let i=0;i<PARCELS.length;i++) assert.ok(unpack(s,model(s),i));
  const arrangements=new Set();
  for(let i=0;i<256;i++){
    for(let j=0;j<4;j++) assert.ok(furnish(s.trail,j,(i>>(2*j))&3));
    const room=roomOf(s.trail);
    arrangements.add(room.items.join(''));
    assert.doesNotMatch(roomScene(s.trail,room),/undefined|NaN/);
  }
  assert.equal(arrangements.size,256);
  assert.deepEqual(visitors(s.trail),[-1,3]);
  assert.equal(invite(s.trail,1),false);
  assert.ok(invite(s.trail,-1));assert.ok(invite(s.trail,3));assert.ok(invite(s.trail,null));
  delete s.trail.cabin;
  assert.deepEqual(s,before);
});

test('Cabin restoration validates guest, item ownership and parcel identifiers and accepts older saves',async()=>{
  const s=returning();
  assert.deepEqual(importJSON(exportJSON(s)).state,s);
  unpack(s,model(s),0);furnish(s.trail,1,1);invite(s.trail,3);
  const pass='Cabin backup test';
  assert.deepEqual((await unseal(await seal(s,pass),pass)).state,s);
  s.trail.cabin={opened:[0,0,'1',-3,6,4.5],items:[3,1,'<svg>',-1],guest:0};
  const copy=importJSON(exportJSON(s)).state;
  assert.deepEqual(copy.trail.cabin,{opened:[0],items:[0,1,0,0],guest:null});
  assert.deepEqual(copy.txns,s.txns);
  assert.deepEqual(copy.trail.ferry,s.trail.ferry);
});

test('Seven local calendar days include today, count logged days only and keep deposits separate',()=>{
  const s=returning();
  s.txns=[tx(2000,-7),tx(1.25,-6),tx(3000,-4,'expense','Rent'),tx(5,-1,'saving'),tx(12.75),tx(3.01,0,'saving'),tx(400,1)];
  const original=structuredClone(s);
  const w=weekLetter(s,model(s));
  assert.equal(w.days.length,7);assert.equal(w.days[0].date,sod(addDays(NOW,-6)));
  assert.equal(w.days[1].entries,0);assert.equal(w.days[6].entries,2);
  assert.equal(w.logged,4);assert.equal(w.spent,3014);assert.equal(w.saved,8.01);
  assert.deepEqual(w.top,{category:'Other',amount:3000});
  assert.equal(w.under,2);assert.equal(w.over,1);
  assert.deepEqual(s,original);
  s.txns=[];const empty=weekLetter(s,model(s));
  assert.equal(empty.top,null);assert.equal(empty.logged,0);assert.equal(empty.under,0);
});

test('The Lookout guides a new user, then opens parcels and the ledger letter',()=>{
  const S=fresh(),ask=text=>respond(text,{S,M:model(S)});
  assert.deepEqual(ask('Cozy Cabin').acts,[]);
  S.txns=[tx(10)];
  assert.equal(ask('my cabin').acts[0].act,'cabin');
  assert.equal(ask('weekly letter').acts[0].act,'weekLetter');
});
