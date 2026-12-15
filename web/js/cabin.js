// Permanent parcel claims and the selected furniture are the only cabin
// state. Read the weekly letter directly from the ledger on each visit.
import { addDays, sod, DOW, plural } from './util.js';
import { GUEST_BASE } from './garden.js';
import { EXPENSE_CATS } from './catalog.js';

export const SLOTS=['Window','Lamp','Rug','Garden'];
export const ITEMS=[
  ['Sunset ridge','First snow','Peach dawn','Northern lights'],
  ['Amber lantern','Mushroom','Bellflower','Crescent moon'],
  ['Cinnamon','Snowflake','Wild rose','Tidal pool'],
  ['Fern','Silver pine','Cherry blossom','Lotus pond'],
];
export const PARCELS=[
  ['The little key','Log one expense or deposit',[[1,1],[2,1]],
    'The key in the envelope fits the cabin door. # takes one look at the mushroom lamp and whispers, “Do you think it grows if we water it?”'],
  ['A frosty morning','Finish one tracked day under budget',[[0,1],[3,1]],
    'Paw prints stop at the window. Outside, someone has planted a pine in a tea tin. # brings it inside, snow and all.'],
  ['A pocket of spring','Log savings on one day',[[1,2],[3,2]],
    'A tiny bell rings inside the box. When # lifts the lid, pink petals tumble out. One lands on your nose. The bell rings again.'],
  ['The early train','Visit on three different days',[[0,2],[2,2]],
    'A parcel has arrived on the first train of the morning. # unrolls a rug woven from old scarves. You find a familiar patch near the edge.'],
  ['The moon gardener','Grow all seven Wishing Tree leaves',[[1,3],[3,3]],
    'In the middle of the night a frog delivers a pond in a bowl. “Mind the moon,” it says. # fishes out a little crescent and hangs it up to dry.'],
  ['The sky we kept','Log savings on three days or finish seven tracked days under budget',[[0,3],[2,3]],
    'The last roll of cloth looks just like the lake. As # smooths it out, ribbons of green light spill up the walls and into the sky.'],
];

const slotId=i=>Number.isInteger(i) && i>=0 && i<SLOTS.length;
const parcelId=i=>Number.isInteger(i) && i>=0 && i<PARCELS.length;
export const origin=(slot,item)=>PARCELS.findIndex(p=>p[2].some(([s,k])=>s===slot && k===item));
export const owned=(room,s,k)=>slotId(s) && (k===0 || room.opened.includes(origin(s,k)));
export function visitors(t) {
  const tree=t.friend.leaves?.length===7?[-1]:[];
  const bugs=(t.garden?.friends||[]).flatMap((k,i)=>k==null?[]:[GUEST_BASE+i]);
  return [...tree,...(t.ferry?.first||[]).map(([id])=>id),...bugs];
}
export function restoreCabin(t,data) {
  const opened=Array.isArray(data?.opened)?[...new Set(data.opened.slice(0,6).filter(parcelId))]:[];
  const items=SLOTS.map((_,s)=>{
    const k=data?.items?.[s];
    return owned({opened},s,k)?k:0;
  });
  const guest=visitors(t).includes(data?.guest)?data.guest:null;
  return {opened,items,guest};
}
export const roomOf=t=>t.cabin || restoreCabin(t);

export function deliveries(S,m) {
  const t=S.trail, r=roomOf(t);
  const days=new Set(S.visitDays.map(sod)).size;
  const savings=new Set(S.txns.filter(x=>x.type==='saving' && x.ts<=m.now).map(x=>sod(x.ts))).size;
  const leaves=t.friend.leaves?.length||0;
  const ready=[m.hasEntry,m.cleanDays>=1,savings>0,days>=3,leaves===7,savings>=3 || m.cleanDays>=7];
  const counts=['',plural(m.cleanDays,'day')+' under budget',plural(savings,'saving day'),
    plural(days,'visit day'),leaves+' of 7 leaves',plural(savings,'saving day')+' · '+plural(m.cleanDays,'day')+' under budget'];
  return PARCELS.map(([name,hint,items,story],i)=>({
    name,hint,items,story,count:counts[i],opened:r.opened.includes(i),
    ready:!!ready[i] && !r.opened.includes(i)
  }));
}

export function unpack(S,m,i) {
  if(!parcelId(i) || !deliveries(S,m)[i].ready) return false;
  const r=S.trail.cabin??=restoreCabin(S.trail);
  r.opened.push(i);
  return true;
}
export function furnish(t,s,k) {
  if(!owned(roomOf(t),s,k)) return false;
  const r=t.cabin??=restoreCabin(t);
  r.items[s]=k;
  return true;
}
export function invite(t,id) {
  if(id!==null && !visitors(t).includes(id)) return false;
  const r=t.cabin??=restoreCabin(t);
  r.guest=id;
  return true;
}

export function weekLetter(S,m) {
  const days=Array.from({length:7},(_,i)=>{
    const date=addDays(m.t0,i-6);
    return {date,day:DOW[new Date(date).getDay()],spent:0,saved:0,entries:0};
  });
  const byDate=new Map(days.map(d=>[d.date,d]));
  const categories=new Map(EXPENSE_CATS.map(c=>[c,0]));
  for(const txn of S.txns){
    if(txn.ts>m.now) continue;
    const d=byDate.get(sod(txn.ts));
    if(!d) continue;
    d.entries++;
    const amount=Math.round(txn.amount*100);
    if(txn.type==='saving') d.saved+=amount;
    else {
      d.spent+=amount;
      const key=categories.has(txn.category)?txn.category:'Other';
      categories.set(key,categories.get(key)+amount);
    }
  }
  let spent=0,saved=0,logged=0,under=0,over=0;
  for(const d of days){
    spent+=d.spent; saved+=d.saved;
    d.spent/=100;d.saved/=100;
    if(!d.entries) continue;
    logged++;
    if(d.date===m.t0) continue;
    if(m.held(d.date)) under++; else over++;
  }
  const [category,total]=[...categories].sort((a,b)=>b[1]-a[1])[0];
  return {days,logged,under,over,spent:spent/100,saved:saved/100,
    top:total?{category,amount:total/100}:null};
}
