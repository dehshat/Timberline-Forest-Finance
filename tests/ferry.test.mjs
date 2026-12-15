import test from 'node:test';
import assert from 'node:assert/strict';
import { NOW } from './helpers.mjs';
import { newForest, exportJSON, importJSON } from '../web/js/state.js';
import { seal, unseal } from '../web/js/backup.js';
import { computeModel } from '../web/js/model.js';
import { addDays, toINR } from '../web/js/util.js';
import { respond } from '../web/js/ai/engine.js';
import { money } from '../web/js/express.js';
import { crossing, embark, LIT, light, nextLight, lanterns, meeting, collect, pin, setFerryGoal, island, souvenir } from '../web/js/ferry.js';

function fresh(currency='INR') {
  const S=newForest({now:NOW,starter:'marten',currency,budget:30000,goalTarget:50000});
  S.trail.friend.leaves=[2,1,0,2,1,2,0];
  S.trail.seed=234;
  S.txns.push({id:'tea',type:'expense',ts:NOW-1,category:'Food',amount:50});
  return S;
}
function solve(run) {
  let i=0;
  while(run.mask!==LIT){
    assert.ok(i++<9);
    assert.equal(light(run,nextLight(run.mask)),true);
  }
  return i;
}
function sail(S,now=NOW) {
  assert.ok(embark(S,computeModel(S,now)));
  solve(S.trail.ferry.run);
  assert.ok(collect(S.trail,0,now));
}
const saving=(ts,amount)=>({id:'s'+ts,type:'saving',category:'Savings',ts,amount});

test('All 512 lantern patterns have solutions and each tap only flips its cross',()=>{
  for(let m=0;m<=LIT;m++) solve({mask:m});
  for(let i=0;i<9;i++){
    const r={mask:0};
    assert.ok(light(r,i));
    for(let j=0;j<9;j++){
      const d=Math.abs(i%3-j%3)+Math.abs(Math.floor(i/3)-Math.floor(j/3));
      assert.equal(!!(r.mask & (1<<j)),d<=1);
    }
    assert.ok(light(r,i));
    assert.equal(r.mask,0);
  }
  for(const x of [9,-1,3.5,'2']) assert.equal(light({mask:0},x),false);
  assert.equal(light({mask:LIT},1),false);
  for(let i=0;i<100;i++) assert.equal(solve({mask:lanterns(53,i)}),Math.min(5,2+Math.floor(i/2)));
});

test('The seventh leaf unlocks the free voyage, and radio guidance follows the next step',()=>{
  const S=fresh(), M=computeModel(S,NOW);
  const ask=()=>respond('How do I board the Star Ferry?',{S,M});
  S.trail.friend.leaves.pop();
  assert.match(ask().text,/seven/);
  assert.equal(embark(S,M),false);
  S.trail.friend.leaves.push(0);
  assert.match(ask().text,/Nori/);
  assert.ok(embark(S,M));
  assert.equal(embark(S,M),false);
  assert.equal(collect(S.trail,0,NOW),false);
  assert.match(ask().text,/Resume/);
  solve(S.trail.ferry.run);
  assert.equal(collect(S.trail,'0',NOW),false);
  assert.ok(collect(S.trail,1,NOW));
  assert.equal(collect(S.trail,1,NOW),false);
  assert.match(ask().text,/₹100/);
  assert.equal(ask().acts[0].act,'ferry');
  assert.equal(S.txns.length,1);
});

test('Only eligible savings since arrival count, with exact cents and no ledger or main goal changes',()=>{
  for(const currency of ['INR','USD','EUR']){
    const S=fresh(currency);
    S.txns.push(saving(NOW-2,9999));
    const prior=structuredClone(S.txns), goal=structuredClone(S.goal);
    sail(S);
    for(const x of ['0','-1','-0.01','1.234','1,000','1e3','Inf','',null]) assert.equal(setFerryGoal(S,x),false);
    assert.ok(setFerryGoal(S,'10.01'));
    assert.deepEqual(S.txns,prior);
    assert.deepEqual(S.goal,goal);
    assert.doesNotMatch(money(0,currency),/-0/);
    S.txns.push(saving(NOW+1,toINR(10,currency)),saving(NOW+2,toINR(.01,currency)));
    const cost=n=>crossing(S,computeModel(S,NOW+n));
    assert.equal(cost(1).ready,false);
    assert.equal(cost(2).ready,true);
    S.txns.pop();
    assert.equal(cost(2).ready,false);
    assert.ok(setFerryGoal(S,'10'));
    assert.ok(embark(S,computeModel(S,NOW+2)));
    S.txns.pop();
    assert.ok(cost(2).ready);
    solve(S.trail.ferry.run);
    assert.ok(collect(S.trail,0,NOW+2));
    assert.equal(cost(2).ready,false);
  }
});

test('A tracked day under budget can open a crossing once, with no deposit',()=>{
  const S=fresh();
  sail(S);
  const next=addDays(NOW,1);
  assert.equal(crossing(S,computeModel(S,NOW)).ready,false);
  S.txns[0].amount=5000;
  assert.equal(crossing(S,computeModel(S,next)).ready,false);
  S.txns[0].amount=50;
  assert.ok(crossing(S,computeModel(S,next)).day);
  sail(S,next);
  assert.equal(crossing(S,computeModel(S,next)).ready,false);
  assert.equal(crossing(S,computeModel(S,addDays(next,10))).ready,false);
});

test('Encrypted backup retains a puzzle, a meeting and postcards. Damaged ferry fields leave the ledger intact',async()=>{
  const S=fresh(), pass='Mock backup passphrase';
  assert.ok(embark(S,computeModel(S,NOW)));
  const f=S.trail.ferry;
  light(f.run,nextLight(f.run.mask));
  const roundTrip=async()=>assert.deepEqual((await unseal(await seal(S,pass),pass)).state,S);
  await roundTrip();
  solve(f.run);await roundTrip();
  assert.ok(collect(S.trail,1,NOW));await roundTrip();
  assert.equal(pin(S.trail,10),false);
  const restore=()=>importJSON(exportJSON(S)).state;
  f.run={id:3,mask:-1};
  assert.equal(restore().trail.ferry.run,null);
  f.first[0][0]='<svg>';
  assert.equal(restore().trail.ferry,undefined);
  assert.deepEqual(restore().txns,S.txns);
  assert.deepEqual(restore().trail.friend,S.trail.friend);
});

test('Every circuit visits all islands, remembers choices, rotates stories and stays bounded over 600 crossings',()=>{
  const S=fresh(),t=S.trail,m=computeModel(S,NOW);
  let gift=null, prev=null;
  for(let i=0;i<600;i++){
    m.now=NOW+i;
    if(i) S.txns[1]=saving(m.now,100);
    assert.ok(embark(S,m));
    const f=t.ferry;
    solve(f.run);
    const {id,gift:packed}=meeting(t);
    assert.equal(packed,gift);
    assert.notEqual(id,prev);
    assert.notEqual(island(id,i)[3],island(id,i+6)[3]);
    const k=i%2;
    assert.ok(collect(t,k,m.now));
    gift=island(id,i)[4+k][2];
    assert.equal(souvenir(f),gift);
    prev=id;
    assert.ok(pin(t,id));
    if(i%6===5){
      assert.equal(new Set(f.round.map(c=>c[0])).size,6);
      assert.equal(f.first.length,6);
      assert.deepEqual(importJSON(exportJSON(S)).state.trail.ferry,f);
    }
  }
  assert.ok(JSON.stringify(t.ferry).length<400);
});
