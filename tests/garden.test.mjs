import test from 'node:test';
import assert from 'node:assert/strict';
import { NOW } from './helpers.mjs';
import { newForest, exportJSON, importJSON } from '../web/js/state.js';
import { seal, unseal } from '../web/js/backup.js';
import { computeModel } from '../web/js/model.js';
import { respond } from '../web/js/ai/engine.js';
import { invite, visitors } from '../web/js/cabin.js';
import { plant, pockets, retire, growth, labelEntry, befriend, FLOWERS, GUEST_BASE } from '../web/js/garden.js';

const fresh=()=>newForest({starter:'marten',now:NOW,budget:30000,goalTarget:50000,currency:'INR'});
const tx=(id,amount)=>({id,ts:NOW-1,type:'saving',category:'Savings',amount,note:'deposit'});
const restore=s=>importJSON(exportJSON(s)).state;

test('A previous save stays unchanged until planting. Three goals can be renamed and reused',()=>{
  const s=fresh();
  assert.deepEqual(restore(s),s);
  for(const name of [' ', 'a'.repeat(33),'<input>']) assert.ok(plant(s,name,'10',1).error);
  for(const x of ['0','1.223','1e3','-2','Infinity','',null]) assert.ok(plant(s,'Rain',x,1).error);
  assert.ok(plant(s,'Rain','10',3).error);
  assert.equal(s.trail.garden,undefined);
  const b=plant(s,' Rain ','150.49',1).bed;
  assert.equal(b.name,'Rain');assert.equal(b.target,15049);
  assert.ok(plant(s,'RAIN','25',2).error);
  plant(s,'Wind','1',0);plant(s,'Sun','1',2);
  assert.ok(plant(s,'Snow','30',0).error);
  assert.ok(plant(s,'Cold','3',0,b.id).error);
  s.currency='USD';
  assert.equal(plant(s,'Clouds',null,1,b.id).bed.target,15049);
  assert.equal(plant(s,'Clouds','1.25',1,b.id).bed.target,11000);
  assert.equal(retire(s,b.id),true);
  s.currency='EUR';
  assert.equal(plant(s,'Snow','1',0).bed.target,9600);
  assert.equal(pockets(s).length,3);
});

test('Quarter marks use exact paise, ignore future entries and respond to edits or deletions',()=>{
  const s=fresh(), b=plant(s,'Books','1.01',1).bed;
  const t=tx('a',0.25), tomorrow={...tx('f',5),ts:NOW+86400000};
  s.txns=[t,tomorrow];for(const x of s.txns) labelEntry(s,x,b.id);
  assert.equal(growth(s,b,NOW).gap,1);
  for(const [value,stage] of [[0.25,0],[0.26,1],[0.51,2],[0.76,3],[1,3],[1.01,4],[2,4],[0.1,0]]){
    t.amount=value;
    assert.equal(growth(s,b,NOW).stage,stage);
  }
  assert.equal(growth(s,b,tomorrow.ts).count,2);
  s.txns.shift();assert.equal(growth(s,b,NOW).saved,0);
  s.txns.unshift(t);assert.equal(growth(s,b,NOW).saved,10);
});

test('Moving and unlinking deposits preserves the main balance and excludes expense entries',()=>{
  const s=fresh(), a=plant(s,'Bike','100',0).bed,b=plant(s,'Piano','200',1).bed;
  const t=tx('a',50), expense={...tx('b',80),type:'expense',category:'Food'};
  s.txns=[t,expense];
  const reserve=()=>computeModel(s,NOW).reserve;
  const before=reserve();
  labelEntry(s,expense,a.id);assert.equal(expense.pocket,undefined);
  labelEntry(s,t,a.id);assert.equal(growth(s,a,NOW).saved,5000);
  labelEntry(s,t,b.id);assert.equal(growth(s,a,NOW).saved,0);
  assert.equal(growth(s,b,NOW).saved,5000);assert.equal(reserve(),before);
  labelEntry(s,t,null);assert.equal(t.pocket,undefined);
  labelEntry(s,t,b.id);retire(s,b.id);assert.equal(t.pocket,undefined);
  assert.equal(reserve(),before);assert.equal(s.txns.length,2);
});

test('All six endings require full bloom, persist once per visitor and unlock a cabin guest',()=>{
  for(const [i,f] of FLOWERS.entries())for(const k of [0,1]){
    const s=fresh(), b=plant(s,f.name,'1',i).bed, guest=GUEST_BASE+i;
    assert.equal(invite(s.trail,guest),false);
    assert.equal(befriend(s,b.id,k,NOW),false);
    s.txns=[tx('t',1)];labelEntry(s,s.txns[0],b.id);
    assert.equal(befriend(s,b.id,2,NOW),false);
    assert.equal(befriend(s,b.id,k,NOW),true);
    assert.equal(befriend(s,b.id,1-k,NOW),false);
    assert.equal(s.trail.garden.friends[i],k);
    assert.ok(invite(s.trail,guest));
    s.txns=[];retire(s,b.id);
    assert.deepEqual(visitors(restore(s).trail),[guest]);
  }
});

test('Garden goals and visitors round-trip in an encrypted backup. Invalid labels are stripped',async()=>{
  const s=fresh(), b=plant(s,'Tickets','1',2).bed;
  s.txns=[tx('t',1)];labelEntry(s,s.txns[0],b.id);
  befriend(s,b.id,0,NOW);invite(s.trail,GUEST_BASE+2);
  const pass='Pocket garden backup';
  assert.deepEqual((await unseal(await seal(s,pass),pass)).state,s);
  s.trail.garden.beds=[{...b,target:0},{...b,name:'<a>'},{...b,id:'" onload="x'}];
  s.trail.garden.friends=[false,'0',3];
  const clean=restore(s);
  assert.deepEqual(pockets(clean),[]);
  assert.equal(clean.txns[0].pocket,undefined);
  assert.equal(clean.trail.cabin.guest,null);
  assert.deepEqual(visitors(clean.trail),[]);
});

test('Local Lookout points to the next garden action',()=>{
  const S=fresh(),ask=()=>respond('Pocket Gardens',{S,M:computeModel(S,NOW)});
  assert.equal(ask().acts[0].act,'gardens');assert.match(ask().text,/Plant/);
  const b=plant(S,'Tickets','10',0).bed;
  assert.match(ask().text,/Assign/);
  S.txns=[tx('a',10)];labelEntry(S,S.txns[0],b.id);
  assert.match(ask().text,/Tickets is in bloom/);
});
