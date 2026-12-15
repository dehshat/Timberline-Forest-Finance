// A pocket labels a savings entry. The ledger remains the only source of money.
import { uid, toINR } from './util.js';

export const FLOWERS=[
  {name:'Sunflower',friend:'Bumble',kind:'honeybee',color:'#ffc25a',
    clues:['A sunflower seed ticks like a tiny clock.','Two leaves open. One is already dusted with gold.','A faint hum follows the sun across the sky.','A striped scarf hangs from the tallest bud.'],
    story:'Bumble has flown in circles all afternoon. “I was following the sun home, but it keeps moving.” The sunflower turns to look at you.',
    paths:[['Draw a map in pollen','Bumble traces your map twice, then draws a shortcut straight to your cabin.'],['Give the flower a bell','At dusk a tiny bell rings. Bumble arrives with two thimblefuls of honey.']]},
  {name:'Moon lily',friend:'Lumi',kind:'luna moth',color:'#c5b6ff',
    clues:['A pale seed glows when you close your hands.','The leaves point to an empty patch of sky.','A trail of silver dust leads to the windowsill.','Two feathery antennae peek out of the bud.'],
    story:'Lumi is sewing a torn corner of the night sky. “I’m one star short.” A speck of light glows inside your lily.',
    paths:[['Lend the lily’s light','Lumi stitches the light into the sky. Every night, one star opens like a flower.'],['Leave a tiny window','Through the little gap you can see tomorrow’s sunrise. Lumi curls up beside you to wait.']]},
  {name:'Wild poppy',friend:'Pipkin',kind:'ladybird',color:'#ff9584',
    clues:['The poppy seed has a tiny black dot.','A perfect circle has been nibbled through a leaf.','You find a red button under the watering can.','A voice inside the petals is counting spots.'],
    story:'Pipkin is missing a spot. You find it racing down the stem on six tiny legs. “I think it wants a life of its own.”',
    paths:[['Build it a little house','You turn an acorn cap upside down. Pipkin visits the spot for tea every Sunday.'],['Let it lead the way','The spot leads you to a whole meadow of poppies. Pipkin saves the first seat for you.']]}
];
export const GUEST_BASE=10;
export const pockets=S=>S.trail?.garden?.beds||[];
export const pocketById=(S,id)=>pockets(S).find(p=>p.id===id);
const validKind=k=>Number.isInteger(k)&&k>=0&&k<FLOWERS.length;
const validName=n=>typeof n==='string' && n.length<=32 && n.trim() && !/[\x00-\x1f<>]/.test(n);
const validTarget=n=>Number.isSafeInteger(n)&&n>0&&n<=1e12;
const choice=v=>v===0||v===1;

export function restoreGarden(g){
  if(!Array.isArray(g?.beds) || !Array.isArray(g.friends)) return null;
  const beds=[],friends=FLOWERS.map((_,i)=>choice(g.friends[i])?g.friends[i]:null);
  for(const b of g.beds.slice(0,3)){
    if(!b || typeof b.id!=='string'|| !/^[a-z0-9]{1,48}$/.test(b.id)||beds.some(p=>p.id===b.id) ||
      !validName(b.name)||!validTarget(b.target)||!validKind(b.kind)) continue;
    beds.push({id:b.id,name:b.name.trim(),target:b.target,kind:b.kind});
  }
  return {beds,friends};
}
export function plant(S,name,raw,kind,id=null){
  const t=S.trail, bed=pocketById(S,id);
  if(!t||S.demo||(!bed && (id!==null||pockets(S).length>=3))) return {error:'There is room for three goals.'};
  if(!validName(name)) return {error:'Choose a name up to 32 characters without angle brackets.'};
  name=name.trim();
  if(pockets(S).some(p=>p.id!==id && p.name.toLowerCase()===name.toLowerCase())) return {error:'Give this goal a different name.'};
  if(!validKind(kind) || (bed && bed.kind!==kind)) return {error:'Pick a flower.'};
  const input=String(raw).trim();
  const target=bed && raw===null ? bed.target : /^\d{1,10}(\.\d{1,2})?$/.test(input) ? Math.round(toINR(Number(input),S.currency)*100) : 0;
  if(!validTarget(target)) return {error:'Enter a positive amount with up to two decimal places.'};
  if(bed){ Object.assign(bed,{name,target}); return {bed}; }
  const garden=t.garden??={beds:[],friends:[null,null,null]};
  const created={id:uid(),name,target,kind};
  garden.beds.push(created);
  return {bed:created};
}
export function labelEntry(S,entry,id){
  if(entry.type==='saving' && pocketById(S,id)) entry.pocket=id;
  else delete entry.pocket;
}
export function retire(S,id){
  const beds=pockets(S),i=beds.findIndex(b=>b.id===id);
  if(i<0) return false;
  beds.splice(i,1);
  for(const t of S.txns) if(t.pocket===id) delete t.pocket;
  return true;
}
export function growth(S,bed,now){
  let saved=0,count=0;
  for(const t of S.txns) if(t.type==='saving' && t.pocket===bed.id && t.ts<=now){
    saved+=Math.round(t.amount*100);
    count++;
  }
  const stage=Math.min(4,Math.floor(saved*4/bed.target));
  const next=Math.ceil((stage+1)*bed.target/4);
  const known=choice(S.trail.garden.friends[bed.kind]);
  return {saved,count,stage,known,ready:stage===4&&!known,
    remaining:Math.max(0,bed.target-saved),gap:stage===4?0:next-saved};
}
export function befriend(S,id,path,now){
  const bed=pocketById(S,id);
  if(!bed||!choice(path)||!growth(S,bed,now).ready) return false;
  S.trail.garden.friends[bed.kind]=path;
  return true;
}
export function gardenHint(S,m){
  const beds=pockets(S);
  if(!beds.length) return 'Plant a small savings goal in Ledger. Pick a flower and give your goal a name.';
  const ready=beds.find(b=>growth(S,b,m.now).ready);
  if(ready) return ready.name+' is in bloom. A visitor is waiting.';
  return 'Assign a deposit to one flower. Each quarter of its target unlocks a new stage.';
}
