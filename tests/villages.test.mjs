import test from 'node:test';
import assert from 'node:assert/strict';
import { newForest, normalize, exportJSON, importJSON } from '../web/js/state.js';
import { computeModel } from '../web/js/model.js';
import { newTrail, discover, choosePath } from '../web/js/ai/trail.js';
import { respond } from '../web/js/ai/engine.js';
import { VILLAGES, FRIENDS, checkpoints, roadHint, nextStop, townStatus, arrive, dialogue, decide, collectStamp,
  walkWith, fireflies, offer, takePost, deliver, letterText } from '../web/js/villages.js';
import { NOW } from './helpers.mjs';

const restore = S => importJSON(exportJSON(S)).state;
function setup(seed=811) {
  const S = newForest({now:NOW,starter:'marten'});
  S.trail = newTrail('marten',seed);
  const m = computeModel(S,NOW);
  return {S,t:S.trail,at:chapters=>({...m,chapters})};
}
function complete(t, m, i, mask=0) {
  assert.ok(arrive(t,m,i));
  for (let n=0;n<3;n++) assert.ok(decide(t,m,i,n,(mask>>n)&1));
}

test('1.2 migration retains the open story and camp when adding the road',()=>{
  const {S,t,at}=setup();
  t.friend.forms.push(NOW);
  const p=discover(t,at(4));
  choosePath(t,p.options[0]);
  discover(t,at(4));
  delete t.road;
  const old=structuredClone(t), copy=restore(S);
  const {road,...original}=copy.trail;
  assert.deepEqual(original,old);
  assert.equal(road.towns.length,4);
  assert.equal(road.at,null);
  assert.equal(checkpoints(copy.trail,at(0)),2);
});

test('ledger checkpoints open roads without spending chapters or adding money',()=>{
  const {S,t}=setup();
  const M=computeModel(S,NOW);
  assert.equal(arrive(t,M,0),false);
  assert.match(roadHint(t,M),/first entry/);
  assert.equal(respond('Which village is next?',{S,M}).acts[0].act,'road');
  S.txns.push({amount:4,ts:NOW,type:'saving',category:'Savings'});
  const m=computeModel(S,NOW);
  assert.equal(m.chapters,2);
  assert.equal(arrive(t,m,1),false);
  assert.equal(arrive(t,m,0),true);
  assert.equal(decide(t,m,0,1,0),null);
  assert.ok(decide(t,m,0,0,1));
  assert.equal(decide(t,m,0,0,0),null);
  assert.match(dialogue(t,0).line,/paper boat/);
  assert.ok(decide(t,m,0,1,0));
  assert.equal(decide(t,m,0,2,0),null);
  assert.equal(nextStop(t,m),1);
  assert.equal(t.count,0);
  assert.equal(computeModel(S,NOW).chapters,2);
  assert.equal(S.txns.length,1);
  assert.ok(discover(t,m));
});

test('every story branch references its previous choice and survives a backup',()=>{
  for (let mask=0;mask<8;mask++) {
    const {S,t,at}=setup(900+mask);
    for (const [i,v] of VILLAGES.entries()) {
      assert.ok(arrive(t,at(v.stops[0]),i));
      let prev;
      for (const [n,threshold] of v.stops.entries()) {
        if (n) {
          assert.ok(dialogue(t,i).line.includes(prev.token));
          assert.equal(decide(t,at(threshold-1),i,n,0),null);
        }
        prev=decide(t,at(threshold),i,n,(mask>>n)&1);
        assert.doesNotMatch(prev.line+prev.result,/undefined|[@#*]/);
        assert.deepEqual(dialogue(t,i,n),prev);
      }
      assert.equal(dialogue(t,i),null);
      assert.ok(townStatus(t,at(0),i).open);
      assert.ok(walkWith(t,i));
    }
    assert.equal(new Set(t.road.towns.map(v=>v.friend)).size,4);
    assert.deepEqual(restore(S).trail,t);
  }
});

test('friends vary by save and route preferences and never reroll after meeting',()=>{
  const kinds=new Set();
  let changed=0;
  for(let seed=0;seed<100;seed++){
    const {S,t,at}=setup(seed), alt=structuredClone(t);
    for(const trail of [t,alt]){
      if(trail===alt) trail.weights[0]=3;
      complete(trail,at(4),0);
    }
    const id=t.road.towns[0].friend;
    kinds.add(id);
    if (alt.road.towns[0].friend!==id) changed++;
    assert.ok(walkWith(t,0));
    t.weights.fill(0);
    assert.equal(restore(S).trail.road.towns[0].friend,id);
    assert.ok(walkWith(t,0));
    assert.equal(t.road.walker,null);
  }
  assert.equal(kinds.size,FRIENDS.length);
  assert.ok(changed>0);
});

test('all four local stamps unlock camp fireflies without needing story decisions',()=>{
  const {S,t,at}=setup();
  for (let i=0;i<4;i++) {
    assert.equal(fireflies(t),false);
    assert.equal(collectStamp(t,i),false);
    assert.ok(arrive(t,at(10),i));
    assert.ok(collectStamp(t,i));
    assert.equal(collectStamp(t,i),false);
  }
  assert.equal(fireflies(restore(S).trail),true);
  assert.deepEqual(S.txns,[]);
  assert.equal(computeModel(S,NOW).solo,false);
});

test('letter pickup requires a restored village and another keeper, persists and cannot double-deliver',()=>{
  const {S,t,at}=setup();
  complete(t,at(4),0);
  assert.equal(offer(t,at(4)),null);
  arrive(t,at(4),1);
  decide(t,at(4),1,0,1);
  assert.equal(takePost(t,at(4),1),false);
  arrive(t,at(4),0);
  assert.ok(takePost(t,at(4),0));
  assert.equal(takePost(t,at(4),0),false);
  assert.equal(deliver(t,1),false);
  const copy=restore(S).trail;
  assert.deepEqual(copy.road,t.road);
  assert.equal(nextStop(copy,at(0)),1);
  assert.ok(arrive(copy,at(0),1));
  assert.ok(deliver(copy,1));
  assert.equal(deliver(copy,1),false);
  assert.equal(offer(copy,at(4)),null);
  assert.ok(offer(copy,at(5)));
});

test('a thousand letter runs retain only eight replies and require fresh checkpoints',()=>{
  const {S,t,at}=setup();
  for(let i=0;i<4;i++) complete(t,at(21),i);
  for(let n=0;n<1000;n++) {
    const m=at(n+4), post=offer(t,m);
    assert.notEqual(post.from,post.to);
    assert.notEqual(post.kind,t.road.letters[0]?.kind);
    assert.doesNotMatch(letterText(t,post).join(' '),/[%#]|undefined/);
    arrive(t,m,post.from);
    assert.ok(takePost(t,m,post.from));
    arrive(t,m,post.to);
    assert.ok(deliver(t,post.to));
    assert.equal(offer(t,m),null);
  }
  assert.equal(t.road.count,1000);
  assert.equal(t.road.letters.length,8);
  assert.deepEqual(restore(S).trail,t);
});

test('malformed road data cannot inject content or erase a valid companion or ledger',()=>{
  const {S,t}=setup();
  S.txns.push({amount:2,ts:NOW,type:'expense',category:'Food'});
  t.road={walker:13,at:2,post:{from:4,to:-1}, towns:[{choices:[1,0,7],friend:52},{stamp:true,choices:[3]}],letters:[null],count:-3};
  const copy=normalize(S);
  assert.equal(copy.trail.id,'marten');
  assert.equal(copy.trail.road.post,null);
  assert.equal(copy.trail.road.at,null);
  assert.equal(copy.trail.road.walker,null);
  assert.equal(copy.trail.road.towns[1].stamp,false);
  assert.equal(copy.txns.length,1);
  assert.ok(FRIENDS[copy.trail.road.towns[0].friend]);
});
