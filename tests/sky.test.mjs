import test from 'node:test';
import assert from 'node:assert/strict';
import { newForest, exportJSON, importJSON } from '../web/js/state.js';
import { computeModel } from '../web/js/model.js';
import { addDays } from '../web/js/util.js';
import { newTrail } from '../web/js/ai/trail.js';
import { interact, search, searchPlan } from '../web/js/companion.js';
import { respond } from '../web/js/ai/engine.js';
import { chart, chartCount, complete, tapStar, undoStar, hint, available } from '../web/js/constellations.js';
import { beginChart, finishChart, encounter, claimCamp, setGuardian, skyProgress,
  skyHint, skyLead, restoreSky, kindOf } from '../web/js/sky.js';
import { NOW } from './helpers.mjs';

const roundTrip = S=>importJSON(exportJSON(S)).state;
function setup(seed=19) {
  const S=newForest({now:NOW,starter:'pika'});
  const t=S.trail=newTrail('pika',seed);
  const m=computeModel(S,NOW);
  return {S,t,m,at:chapters=>({...m,chapters})};
}
function solve(run) {
  while(!complete(run)){
    const h=hint(run);
    assert.equal(h.back,0);
    assert.ok(tapStar(run,h.next));
  }
  assert.equal(hint(run),null);
}

test('all charts have distinct, reachable links and support undo and non-default paths',()=>{
  for(let shape=0;shape<chartCount;shape++){
    const {links,stars}=chart(shape);
    assert.equal(new Set(links.map(e=>[...e].sort().join('-'))).size,links.length);
    for(const [x,y] of stars) for (const [a,b] of stars) {
      if (a!==x || b!==y) assert.ok(Math.hypot(x-a,y-b)>58);
    }
    for (const next of available({shape,path:[0]})){
      const run={shape,path:[0]};
      assert.ok(!undoStar(run));
      assert.ok(tapStar(run,next));
      assert.ok(!tapStar(run,0));
      assert.ok(!tapStar(run,999));
      assert.ok(undoStar(run));
      assert.ok(tapStar(run,next));
      const tip=hint(run);
      for(let i=0;i<tip.back;i++)undoStar(run);
      solve(run);
      assert.equal(run.path.length,links.length+1);
    }
  }
});

test('a hint returns the shortest number of steps back from a blocked route',()=>{
  const run={shape:2,path:[0]};
  assert.ok(tapStar(run,1));
  assert.ok(tapStar(run,5));
  assert.deepEqual(available(run),[]);
  const h=hint(run);
  assert.equal(h.back,1);
  undoStar(run);
  assert.ok(tapStar(run,h.next));
  solve(run);
});

test('unlocking respects old trail progress and the daily camp bonus needs both actions',()=>{
  const {S,t,m,at}=setup();
  assert.equal(beginChart(t,m),false);
  assert.match(skyHint(t,m),/first entry/);
  assert.equal(respond('How do I meet a guardian?',{S,M:m}).acts[0].act,'sky');
  interact(t,m,'feed');
  assert.equal(claimCamp(t,at(1)),false);
  search(t,m,searchPlan(t,m).site);
  assert.equal(claimCamp(t,m),false);
  assert.ok(claimCamp(t,at(1)));
  assert.equal(claimCamp(roundTrip(S).trail,at(1)),false);
  assert.equal(skyProgress(t,at(2)).ready,2);
  const tomorrow={...computeModel(S,addDays(NOW,1)),chapters:2};
  assert.equal(claimCamp(t,tomorrow),false);
  interact(t,tomorrow,'pet');
  search(t,tomorrow,searchPlan(t,tomorrow).site);
  assert.ok(claimCamp(t,tomorrow));
  assert.equal(skyProgress(t,tomorrow).ready,3);
  assert.deepEqual(S.txns,[]);
});

test('active charts survive corrections, backup and reload before a decision',()=>{
  const {S,t,at}=setup();
  assert.ok(beginChart(t,at(1)));
  assert.equal(beginChart(t,at(4)),false);
  assert.equal(finishChart(t,0),null);
  assert.ok(tapStar(t.sky.run,3));
  const copy=roundTrip(S);
  assert.deepEqual(copy.trail,t);
  solve(copy.trail.sky.run);
  const reloaded=roundTrip(copy).trail;
  assert.deepEqual(reloaded,copy.trail);
  assert.equal(finishChart(reloaded,-1),null);
  const e=finishChart(reloaded,0);
  assert.equal(reloaded.sky.active,e.id);
  assert.equal(finishChart(reloaded,0),null);
  assert.equal(setGuardian(reloaded,4),false);
  assert.equal(beginChart(reloaded,at(0)),false);
  assert.equal(beginChart(reloaded,at(2)),false);
  assert.ok(beginChart(reloaded,at(3)));
});

test('the first twenty encounters are unique, Aster always comes fifth and history stays bounded',()=>{
  const {S,t,at}=setup(), questions=new Set(), ids=new Set();
  for(let n=0;n<300;n++){
    assert.ok(beginChart(t,at(n*2+1)));
    const run=t.sky.run, id=run.id;
    assert.equal(kindOf(id)===4,n%5===4);
    assert.doesNotMatch(skyLead(t),/undefined|null/);
    if(n<20) {
      assert.ok(!ids.has(id));
      questions.add(encounter(t,id).question);
      ids.add(id);
    }
    solve(run);
    const result=finishChart(t,n%2);
    assert.equal(result.id,id);
    assert.ok(setGuardian(t,id));
    assert.equal(skyProgress(t,at(n*2+1)).ready,0);
    if(n%3===0) assert.deepEqual(roundTrip(S).trail,t);
  }
  assert.equal(questions.size,20);
  assert.equal(t.sky.earned.length,20);
  assert.equal(t.sky.count,300);
  assert.equal(t.sky.recent.length,5);
  assert.equal(t.count,0);
  assert.equal(t.road.count,0);
  assert.deepEqual(S.txns,[]);
});

test('drawing a chart uses the saved route model and is reproducible',()=>{
  let changed=0;
  for(let seed=0;seed<60;seed++){
    const {t,at}=setup(seed);
    const copy=structuredClone(t), alt=structuredClone(t);
    alt.weights[6]=3;
    for(const f of [t,copy,alt])beginChart(f,at(1));
    assert.deepEqual(copy.sky.run,t.sky.run);
    if(alt.sky.run.id!==t.sky.run.id)changed++;
  }
  assert.ok(changed>0);
});

test('old and damaged data cannot inject a guardian or a broken chart',()=>{
  const {S}=setup();
  delete S.trail.sky;
  const restored=roundTrip(S);
  assert.deepEqual(restored.trail.sky,restoreSky());
  assert.equal(restored.trail.id,'pika');
  const bad=restoreSky({earned:[{id:4,choice:1}],active:100,count:23,bonus:-2,run:{shape:55,id:10}});
  assert.deepEqual(bad,restoreSky());
  const damaged=restoreSky({run:{id:0,shape:0,path:[0,1,0,2,-1]}});
  assert.deepEqual(damaged.run.path,[0,1]);
});
