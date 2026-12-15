import { importJSON, exportJSON } from './state.js';
import { CHIP_CATS } from './catalog.js';
import { KINDS } from './directives.js';
import { SPX } from './species.js';
import { computeModel } from './model.js';

const enc = new TextEncoder();
const aad = enc.encode('Timberline private backup 2');
const MAX_BYTES = 16 * 1024 * 1024;
function encode(bytes) {
  let s = '';
  for (let i=0; i<bytes.length; i+=8192) s += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(s);
}
const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function key(password, salt) {
  const raw = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt, iterations:600000},
    raw, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
}

export async function seal(state, password) {
  if (password.trim().length < 10) throw new Error('Use at least 10 characters.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = enc.encode(exportJSON(state));
  const encrypted = await crypto.subtle.encrypt({name:'AES-GCM', iv, additionalData:aad}, await key(password,salt), data);
  const file = JSON.stringify({app:'timberline',format:2,salt:encode(salt),iv:encode(iv),data:encode(new Uint8Array(encrypted))});
  if (file.length > MAX_BYTES) throw new Error('Backup exceeds 16 MB.');
  return file;
}

// Old backup files are untrusted. Never restore executable chat actions or
// start a new reminder on a different device.
function verified(text) {
  const raw=JSON.parse(text);
  const {state:s}=importJSON(text);
  const goodTime=t=>Number.isFinite(t) && t>=0 && t<8640000000000000;
  const amount=n=>Number.isFinite(n) && n>0 && n<=Number.MAX_SAFE_INTEGER;
  if (!s || s.demo || raw.format!==1 || !['INR','USD','EUR'].includes(s.currency) ||
      !amount(s.budget) || !amount(s.goal?.target) || typeof s.goal?.name!=='string' ||
      !Number.isFinite(s.reserveBase) || s.reserveBase<0 || !amount(s.treeUnit) ||
      !goodTime(s.ledgerStart) || s.dayOffset!==0 || !goodTime(s.nurseryStart) ||
      raw.state.txns.length!==s.txns.length || !s.txns.every(t=>goodTime(t.ts) && amount(t.amount) &&
        CHIP_CATS.includes(t.category) && t.type===(t.category==='Savings'?'saving':'expense') &&
        (t.note==null || typeof t.note==='string') && typeof t.id==='string')) throw new Error();
  for (const k of ['visitDays','claims','sightings','directives','dispatches','chat','residing','inbox'])
    if (!Array.isArray(s[k]) || s[k].some(v=>v==null)) throw new Error();
  if (!s.visitDays.every(goodTime) || s.claims.some(c=>!goodTime(c.ts))) throw new Error();
  if (raw.state.trail && !s.trail) throw new Error();
  if (!s.residing.every(id=>Object.hasOwn(SPX,id)) ||
      !s.sightings.every(r=>Object.hasOwn(SPX,r.species) && goodTime(r.ts)) ||
      !s.directives.every(d=>KINDS.includes(d.kind) && goodTime(d.issued) &&
        (d.kind!=='cap' || CHIP_CATS.includes(d.cat))) ||
      !Number.isInteger(s.view.level) || s.view.level<1 || s.view.level>1000 ||
      new Set(s.txns.map(t=>t.id)).size!==s.txns.length) throw new Error();
  for (const k of ['seen','arrived','left','patches']) {
    if (!s[k] || typeof s[k]!=='object' || Array.isArray(s[k])) throw new Error();
  }
  s.chat=s.chat.filter(m=>typeof m.text==='string').map(({id,t,role,text})=>({id,t,role,text}));
  s.dispatches=s.dispatches.filter(m=>typeof m.text==='string').map(({id,t,text,kind})=>({id,t,text,kind}));
  s.settings.reminder={on:false,time:'20:30'};
  s.enc.active=null;
  computeModel(s,Date.now());
  return s;
}

export async function unseal(text,password) {
  try {
    if (typeof text!=='string' || enc.encode(text).length>MAX_BYTES) throw new Error();
    const o=JSON.parse(text);
    if (o.app!=='timberline') throw new Error();
    if (o.format===1) return {state:verified(text),legacy:true};
    if (o.format!==2 || o.salt?.length!==24 || o.iv?.length!==16 || typeof o.data!=='string') throw new Error();
    const salt=decode(o.salt), iv=decode(o.iv);
    if (salt.length!==16 || iv.length!==12) throw new Error();
    if (password===undefined) return {locked:true};
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad}, await key(password,salt), decode(o.data));
    return {state:verified(new TextDecoder().decode(plain))};
  } catch {
    return {error:password===undefined?'This file is not a valid personal backup.':'Check your password and backup file. Nothing was replaced.'};
  }
}
