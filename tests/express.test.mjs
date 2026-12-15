import test from 'node:test';
import assert from 'node:assert/strict';
import { newForest, exportJSON, importJSON } from '../web/js/state.js';
import { computeModel } from '../web/js/model.js';
import { respond } from '../web/js/ai/engine.js';
import { addDays } from '../web/js/util.js';
import { makeTrack, newBoard, loadBoard, turn, align, trace } from '../web/js/rail.js';
import { restoreExpress, service, startTrip, finishTrip, depart, chapter, boardSize, season, setPassenger,
  setDate, dayKey, parseDay, plan, money, STOPS } from '../web/js/express.js';
import { NOW } from './helpers.mjs';

const fresh=()=>newForest({now:NOW,starter:'marten',budget:30000,goalTarget:50000});
const model=computeModel(fresh(),NOW);
const progress=(chapters,reservePct=0)=>({...model,chapters,reservePct});
const roundTrip=S=>importJSON(exportJSON(S)).state;
function solve(b) {
  for (let i=0;i<b.pieces.length && !trace(b).connected;i++) assert.ok(Number.isInteger(align(b)));
  assert.ok(trace(b).connected);
  assert.equal(align(b),null);
}

test('3,000 shuffled rail boards start broken and can be connected one hint at a time',()=>{
  for (const size of [3,4,5]) for (let seed=0;seed<1000;seed++) {
    const b=newBoard(seed,size);
    assert.equal(trace(b).connected,false);
    assert.equal(turn(b,-1),false);
    assert.equal(turn(b,size*size),false);
    for (let i=0;i<size*size;i++) if (i%3===0) turn(b,i);
    solve(b);
    const {start,end}=makeTrack(seed,size);
    const {path}=trace(b);
    assert.equal(path[0].cell,start*size);
    assert.equal(path.at(-1).cell,(end+1)*size-1);
    assert.deepEqual(loadBoard(b,size),b);
  }
});

test('a valid alternative path can win, but running off the wrong edge cannot',()=>{
  let seed=0;
  while(makeTrack(seed,3).start!==makeTrack(seed,3).end) seed++;
  const b={seed,pieces:Array(9).fill(0)};
  assert.equal(trace(b).connected,true);
  assert.equal(trace(b).path.length,3);
  b.pieces[makeTrack(seed,3).start*3]=5;
  assert.equal(trace(b).connected,false);
});

test('each stop accepts either qualifying savings or checkpoints, without using them up',()=>{
  const t=fresh().trail, r=t.express;
  const gates=[[1,.05],[2,.1],[4,.25],[7,.5],[10,.75],[14,1]];
  assert.equal(setPassenger(r,1),false);
  for (const [i,[marks,fraction]] of gates.entries()) {
    assert.equal(service(t,progress(marks-1,fraction-.00001)).ready,false);
    assert.equal(startTrip(t,progress(0,0)),false);
    assert.equal(service(t,progress(marks)).ready,true);
    assert.equal(startTrip(t,progress(0,fraction)),true);
    assert.equal(startTrip(t,progress(marks)),false);
    assert.equal(service(t,progress(0)).ready,true);
    assert.equal(depart(r),false);
    assert.equal(finishTrip(t,progress(0),1),null);
    assert.equal(r.run.board.pieces.length,boardSize(i)**2);
    solve(r.run.board);
    assert.equal(depart(r),true);
    assert.equal(depart(r),false);
    assert.equal(finishTrip(t,progress(0),2),null);
    if (i) assert.ok(chapter(t,i).text.includes(STOPS[i-1].paths[(i-1)%2][2]));
    assert.ok(!JSON.stringify(chapter(t,i)).match(/[@#]/));
    assert.ok(finishTrip(t,progress(0,fraction),i%2));
    assert.equal(finishTrip(t,progress(0,fraction),i%2),null);
  }
  assert.equal(t.count,0);
  assert.equal(r.guest,r.first[0].id);
  assert.ok(setPassenger(r,r.first[3].id));
  assert.ok(setPassenger(r,null));
  assert.equal(r.next,2);
  assert.equal(service(t,progress(1,1)).ready,false);
  assert.equal(service(t,progress(2)).ready,true);
});

test('repeated circuits preserve first memories and include each passenger once per season',()=>{
  const t=fresh().trail;
  let first, last;
  for (let i=0;i<1000;i++) {
    const m=progress(14+2*i);
    assert.equal(season(i),Math.floor(i/6)%4);
    assert.equal(startTrip(t,m),true);
    const r=t.express;
    assert.notEqual(r.run.id,last);
    solve(r.run.board);
    depart(r);
    last=finishTrip(t,m,i%2).id;
    if (i===5) first=structuredClone(r.first);
    if (i>=5) {
      assert.equal(r.next,16+2*(i-5));
      assert.deepEqual(r.first,first);
    }
    if (i%6===5) assert.equal(new Set(r.recent.map(e=>e.id)).size,6);
    t.express=restoreExpress(r);
    assert.deepEqual(t.express,r);
  }
});

test('the offline model and forest seed can change the order of encounters',()=>{
  const t=fresh().trail, unique=new Set();
  let changes=0;
  for (let seed=1;seed<=100;seed++) {
    const draw=score=>{
      t.seed=seed;
      t.weights[0]=score;
      t.express=restoreExpress();
      startTrip(t,progress(1));
      return t.express.run.id;
    };
    const id=draw(0);
    unique.add(id);
    assert.equal(draw(0),id);
    if (draw(3)!==id) changes++;
  }
  assert.equal(unique.size,6);
  assert.ok(changes>0);
});

test('backup import keeps a partially repaired track and an unanswered arrival after a ledger correction',()=>{
  let S=fresh();
  delete S.trail.express;
  S=roundTrip(S);
  assert.deepEqual(S.trail.express,restoreExpress());
  startTrip(S.trail,progress(5));
  align(S.trail.express.run.board);
  const restored=roundTrip(S);
  assert.deepEqual(restored.trail.express,S.trail.express);
  const r=restored.trail.express;
  solve(r.run.board);
  depart(r);
  S=roundTrip(restored);
  assert.deepEqual(S.trail.express,r);
  finishTrip(S.trail,model,0);
  assert.deepEqual(roundTrip(S).trail.express,S.trail.express);
  assert.equal(S.trail.express.count,1);
  assert.deepEqual(S.txns,[]);
});

test('invalid rides, tampered tiles, impossible arrivals and locked guests are discarded on import',()=>{
  const b=newBoard(0,3);
  const run={id:3,arrived:true,board:{...b,pieces:Array(9).fill(-99)}};
  const r=restoreExpress({run,guest:3,count:1024,next:-5,first:[null],date:'2027-02-29'});
  assert.deepEqual(r.run.board,b);
  assert.equal(r.run.arrived,false);
  assert.equal(r.count,0);
  assert.equal(r.guest,null);
  assert.equal(r.date,'');
  assert.equal(restoreExpress({run:{...run,id:99}}).run,null);
  assert.equal(loadBoard({seed:-1},5),null);
  assert.equal(loadBoard({seed:2**32},5),null);
  assert.deepEqual(loadBoard({seed:0,pieces:[]},3),b);
});

test('the plan includes today, rounds weekly savings up and respects local dates without changing the budget',()=>{
  const S=fresh(), r=S.trail.express, today=model.t0, before=structuredClone(S);
  assert.equal(parseDay('2025-02-29'),null);
  assert.equal(dayKey(parseDay('2028-02-29')),'2028-02-29');
  assert.equal(setDate(r,'2026-04-31',today),false);
  assert.equal(setDate(r,dayKey(addDays(today,-1)),today),false);
  for (const [n,weeks] of [[0,1],[6,1],[7,2],[30,5],[90,13],[180,26]]) {
    assert.ok(setDate(r,dayKey(addDays(today,n)),today));
    assert.equal(plan(S,model).weeks,weeks);
    assert.equal(plan(S,model).days,n+1);
  }
  assert.equal(roundTrip(S).trail.express.date,r.date);
  assert.match(plan(S,{...model,t0:addDays(today,181)}).line,/passed/);
  assert.match(plan(S,{...model,reserve:50001}).line,/reached/);
  assert.match(plan(S,{...model,reserve:49999.99}).line,/0\.01/);
  assert.equal(money(89,'USD'),'$1.02');
  assert.equal(money(89,'USD',false),'$1.01');
  assert.equal(money(96,'EUR'),'€1');
  assert.equal(setDate(r,'',today),true);
  assert.deepEqual(S,before);
});

test('the Lookout knows the next rail milestone and gives the current weekly estimate',()=>{
  const S=fresh(), M=model;
  const answer=respond('How do I catch the train?',{S,M});
  assert.equal(answer.acts[0].act,'express');
  assert.match(answer.text,/Honeyfield.*5%.*1 more checkpoint/);
  setDate(S.trail.express,dayKey(addDays(M.t0,90)),M.t0);
  const reply=respond('What is my savings plan?',{S,M});
  assert.equal(reply.acts[0].act,'goalPlan');
  assert.equal(reply.text,plan(S,M).line);
});
