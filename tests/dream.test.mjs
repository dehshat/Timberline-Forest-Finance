import test from 'node:test';
import assert from 'node:assert/strict';
import { board, deck, turnCard, solved, hintPair, beginDream, finishDream, dreamProgress,
  restoreDream, invite, melody, prologue, coda, SPIRITS } from '../web/js/dream.js';
import { newForest, normalize, exportJSON, importJSON } from '../web/js/state.js';
import { computeModel } from '../web/js/model.js';
import { newTrail } from '../web/js/ai/trail.js';
import { respond } from '../web/js/ai/engine.js';
import { NOW } from './helpers.mjs';

const fresh=()=>newForest({now:NOW, starter:'marten', budget:30000, goalTarget:50000});
const roundTrip=S=>importJSON(exportJSON(S)).state;
const model=computeModel(fresh(),NOW);
const progress=chapters=>({...model,chapters});
function solve(r) {
  for (let k=0;k<r.size && !solved(r);k++) {
    const pair=hintPair(r);
    assert.equal(pair.length,2);
    for (const i of pair) {
      if (r.turned.length===1 && r.turned[0]===i) continue;
      if (!r.matched.includes(deck(r)[i])) assert.ok(turnCard(r,i));
    }
  }
  assert.ok(solved(r));
}

test('every board pairs cleanly, rejects double taps and leaves a mismatch visible until the next turn', () => {
  for (const size of [3,4,6]) for(let seed=0;seed<50;seed++) {
    const run=board(seed,size), cards=deck(run);
    assert.equal(new Set(cards).size,size);
    assert.ok(cards.every(c=>cards.filter(x=>x===c).length===2));
    assert.equal(turnCard(run,-1),false);
    assert.equal(turnCard(run,2*size),false);
    assert.ok(turnCard(run,0));
    assert.equal(turnCard(run,0),false);
    const other=cards.findIndex(c=>c!==cards[0]);
    assert.ok(turnCard(run,other));
    assert.deepEqual(run.turned,[0,other]);
    assert.equal(run.matched.length,0);
    assert.ok(turnCard(run,other));
    assert.deepEqual(run.turned,[other]);
    solve(run);
    assert.deepEqual(hintPair(run),[]);
    assert.equal(turnCard(run,1),false);
  }
});

test('dreams use cumulative checkpoints without spending chapters or changing a financial entry', () => {
  const old=fresh();
  delete old.trail.dream;
  const S=normalize(old), t=S.trail;
  assert.deepEqual(t.dream,restoreDream());
  assert.equal(beginDream(t,model),false);
  assert.match(respond('How do I hatch a forest spirit?',{S,M:model}).text,/first logged entry/);
  assert.equal(respond('Dream Hollow',{S,M:model}).acts[0].act,'dream');
  S.txns.push({id:'meal',ts:NOW,amount:30,category:'Food',type:'expense'});
  const m=computeModel(S,NOW);
  assert.equal(m.chapters,1);
  const before=structuredClone(S);
  assert.equal(beginDream(t,m),true);
  assert.equal(beginDream(t,m),false);
  assert.equal(finishDream(t,0),null);
  const r=t.dream.run;
  turnCard(r,0);
  assert.deepEqual(roundTrip(S).trail,t);
  const other=deck(r).findIndex(c=>c!==deck(r)[0]);
  turnCard(r,other);
  assert.deepEqual(roundTrip(S).trail,t);
  solve(r);
  assert.deepEqual(roundTrip(S).trail,t);
  assert.equal(finishDream(t,5),null);
  const e=finishDream(t,1);
  assert.equal(t.dream.active,e.id);
  assert.equal(finishDream(t,1),null);
  assert.equal(beginDream(t,m),false);
  assert.equal(invite(t.dream,(e.id+1)%6),false);
  assert.ok(invite(t.dream,null));
  assert.equal(t.dream.active,null);
  assert.ok(invite(t.dream,e.id));
  assert.deepEqual(roundTrip(S).trail,t);
  before.trail.dream=t.dream;
  assert.deepEqual(S,before);
  const after=computeModel(S,NOW);
  for (const key of Object.keys(m)) {
    if (typeof m[key]==='function') assert.equal(after[key](m.t0),m[key](m.t0),key);
    else assert.deepEqual(after[key],m[key],key);
  }
});

test('saved dreams survive corrections and the six first choices determine the first lullaby', () => {
  const S=fresh(), t=S.trail;
  for(const need of [1,2,4,6,8,10]) {
    assert.equal(dreamProgress(t,model).need,need);
    assert.equal(beginDream(t,progress(need-1)),false);
    assert.ok(beginDream(t,progress(need)));
    assert.ok(dreamProgress(t,progress(0)).ready);
    const copy=roundTrip(S);
    assert.deepEqual(copy.trail,t);
    solve(t.dream.run);
    finishDream(t,0);
    solve(copy.trail.dream.run);
    finishDream(copy.trail,1);
    assert.notEqual(melody(t.dream.song).at(-1),melody(copy.trail.dream.song).at(-1));
  }
  assert.equal(new Set(t.dream.friends.map(e=>e.id)).size,6);
  assert.match(coda(t),/Ember/);
  assert.equal(beginDream(t,progress(11)),false);
  assert.ok(beginDream(t,progress(12)));
  assert.match(prologue(t),/Ember/);
  assert.deepEqual(roundTrip(S).trail,t);
});

test('the route model changes the encounter order without changing the gate or re-rolling a started dream', () => {
  const draws=new Set();
  let differences=0;
  for (let seed=0;seed<100;seed++) {
    const left=newTrail('pika',seed), right=newTrail('pika',seed);
    left.weights[0]=3;
    right.weights[6]=3;
    beginDream(left,progress(1));
    beginDream(right,progress(1));
    draws.add(left.dream.run.id);
    if (left.dream.run.id!==right.dream.run.id) differences++;
    const before=structuredClone(left.dream.run);
    left.weights=right.weights;
    assert.equal(beginDream(left,progress(8)),false);
    assert.deepEqual(left.dream.run,before);
  }
  assert.equal(draws.size,6);
  assert.ok(differences>20);
});

test('a thousand meetings keep a bounded collection and avoid repeats within a song or across its boundary', () => {
  const S=fresh(),t=S.trail,d=t.dream;
  let previous,first;
  for (let n=0;n<1000;n++) {
    assert.ok(beginDream(t,progress(2000)));
    assert.notEqual(previous,d.run.id);
    previous=d.run.id;
    solve(d.run);
    const e=finishDream(t,n%2);
    assert.ok(SPIRITS[e.id]);
    assert.ok(prologue(t));
    if (n===5) first=structuredClone(d.friends);
    if (n>5) assert.deepEqual(d.friends,first);
    assert.equal(d.song.length,n%6+1);
    assert.equal(new Set(d.song.map(v=>v.id)).size,d.song.length);
    if (n%17===0) assert.deepEqual(roundTrip(S).trail,t);
  }
  assert.ok(JSON.stringify(d).length<650);
  assert.deepEqual(roundTrip(S).trail,t);
});

test('corrupt saves cannot inject story text, grant a seventh friend or leave an unsolvable board', () => {
  const d=restoreDream({count:444,active:5,friends:[{id:0,choice:1,text:'bad'},{id:0,choice:1}],
    run:{id:1,size:900,seed:999,turned:[3,3,4],matched:[300,-1,'a',null,1,1]}});
  assert.deepEqual(d.friends,[{id:0,choice:1}]);
  assert.equal(d.count,1);
  assert.equal(d.active,null);
  assert.equal(d.run.size,3);
  assert.ok(d.run.turned.length<=1);
  solve(d.run);
  assert.equal(restoreDream({run:{id:'0',seed:20}}).run,null);
  assert.equal(restoreDream({run:{id:1,seed:-1}}).run,null);
});
