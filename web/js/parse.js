// Turns typed shorthand ("240 coffee", "1.5k groceries", "500 saved") and shared bank
// messages into ledger entries. Runs on the device; nothing is sent anywhere.

import { cap1 } from './util.js';

export const KW = {
  Food: ['coffee', 'chai', 'tea', 'lunch', 'dinner', 'breakfast', 'brunch', 'grocery', 'groceries', 'swiggy', 'zomato', 'food', 'snack', 'snacks', 'pizza', 'burger', 'restaurant', 'cafe', 'café', 'dining', 'bigbasket', 'blinkit', 'zepto', 'instamart', 'milk', 'fruit', 'fruits', 'veggies', 'vegetables', 'sabzi', 'biryani', 'dominos', 'starbucks', 'bakery', 'dmart', 'meal', 'tiffin', 'dosa', 'momos', 'juice', 'eat', 'eating', 'takeout', 'delivery', 'khana', 'kirana', 'maggi', 'thali', 'chaayos', 'mcdonalds', 'kfc', 'subway', 'eggs', 'bread', 'rice', 'atta'],
  Transit: ['uber', 'ola', 'rapido', 'metro', 'bus', 'train', 'cab', 'taxi', 'auto', 'rickshaw', 'fuel', 'petrol', 'diesel', 'parking', 'toll', 'flight', 'irctc', 'commute', 'ride', 'fastag', 'gas station', 'indigo', 'redbus', 'travel'],
  Shopping: ['amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'meesho', 'shoes', 'sneakers', 'clothes', 'shirt', 'jeans', 'dress', 'shopping', 'gadget', 'headphones', 'phone case', 'decathlon', 'ikea', 'gift', 'book', 'books', 'croma', 'store', 'mall', 'kapde', 'jacket', 'watch'],
  Bills: ['rent', 'electricity', 'wifi', 'internet', 'broadband', 'recharge', 'phone bill', 'mobile', 'bill', 'bills', 'water', 'insurance', 'emi', 'maintenance', 'jio', 'airtel', 'vi', 'bsnl', 'utility', 'gas cylinder', 'lpg', 'dth', 'tata play', 'society'],
  Fun: ['netflix', 'spotify', 'prime', 'hotstar', 'movie', 'movies', 'cinema', 'pvr', 'inox', 'concert', 'game', 'games', 'steam', 'bar', 'beer', 'drinks', 'party', 'bowling', 'pub', 'club', 'tickets', 'bookmyshow', 'youtube', 'outing', 'trip'],
  Health: ['pharmacy', 'medicine', 'medicines', 'doctor', 'clinic', 'hospital', 'gym', 'dentist', 'apollo', 'pharmeasy', 'netmeds', '1mg', 'tablets', 'checkup', 'yoga', 'physio', 'dawai'],
};
const ORDER = ['Food', 'Transit', 'Health', 'Shopping', 'Bills', 'Fun'];
export const SAVE_RX = /\b(save|saved|saving|savings|deposit|deposited|stash|stashed|sip|invest|invested|investment|reserve|fd|rd|piggy|bachat|bachaya|bachaye)\b/;
const escRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const KW_RX = Object.fromEntries(ORDER.map(c => [c, new RegExp('(^|[^a-z0-9])(' + KW[c].map(escRx).join('|') + ')($|[^a-z0-9])')]));

export function guessCat(text) {
  const t = ' ' + String(text || '').toLowerCase() + ' ';
  for (const c of ORDER) if (KW_RX[c].test(t)) return c;
  return 'Other';
}

// Reads "240", "1,200", "2.5k", "1.2 lakh", "₹99.50". Returns [value, match] or null.
export function readAmount(s) {
  const m = s.match(/(\d[\d,]*(?:\.\d+)?)(?:\s*(k|thousand|lakhs?|lac|l)(?![a-z]))?/i);
  if (!m) return null;
  let v = parseFloat(m[1].replace(/,/g, ''));
  const u = (m[2] || '').toLowerCase();
  if (u === 'k' || u === 'thousand') v *= 1000;
  else if (u) v *= 100000;
  return [v, m];
}

const FILLER = /\b(on|for|at|to|the|a|an|spent|spend|paid|pay|bought|buy|into|in|my|of|rs|rupees|inr|usd|eur|dollars|euros|log|add|expense|expenses|entry|record|please|pls|today|yesterday|last night|kal|kharcha|kharch|diye|liye|ke|ki|ka|me|mein|ko|i|just|got|was)\b/g;

export function parseEntry(raw, force = null, goalName = 'Reserve fund') {
  const s0 = String(raw || '').toLowerCase().replace(/[₹$€£]|\b(rs\.?|inr|usd|eur)(?=\s|\d|$)/g, ' ');
  const a = readAmount(s0);
  let rest = a ? s0.slice(0, a[1].index) + ' ' + s0.slice(a[1].index + a[1][0].length) : s0;
  rest = rest.replace(/\s+/g, ' ').trim();
  const amount = a ? Math.round(a[0] * 100) / 100 : 0;
  const isSave = force ? force === 'Savings' : SAVE_RX.test(rest);
  const category = force || (isSave ? 'Savings' : guessCat(rest));
  let note = rest.replace(SAVE_RX, ' ').replace(FILLER, ' ').replace(/[^\p{L}\p{N}&'.\- ]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (category === 'Savings' && !note) note = goalName;
  note = note ? cap1(note) : category;
  return { amount, valid: amount > 0 && isFinite(amount) && amount < 1e9, category, type: category === 'Savings' ? 'saving' : 'expense', note: note.slice(0, 40) };
}

/* ---------- shared bank and UPI messages ---------- */
const titleCase = s => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
const CUR = k => {
  k = k.toLowerCase();
  if (k === '₹' || k.startsWith('rs') || k === 'inr') return 'INR';
  if (k === '$' || k === 'usd') return 'USD';
  return 'EUR';
};

// Returns { amount, currency, merchant, category, type } or null when no amount is found.
// type is 'expense', 'saving' or 'income' (income is not logged).
export function parseBankText(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const m = t.match(/(₹|rs\.?|inr|\$|usd|€|eur)\s?([\d,]+(?:\.\d{1,2})?)/i) || t.match(/([\d,]+(?:\.\d{1,2})?)\s?(rs|inr|rupees)\b/i);
  if (!m) return null;
  const [sym, num] = /\d/.test(m[1]) ? [m[2], m[1]] : [m[1], m[2]];
  const amount = parseFloat(num.replace(/,/g, ''));
  if (!(amount > 0)) return null;
  const currency = CUR(sym);
  const lower = t.toLowerCase();
  const saving = /\b(sip|recurring deposit|rd a\/c|fixed deposit|fd|mutual fund|savings pot|moved to savings|transferred to savings)\b/.test(lower);
  const credit = !saving && /\b(credited|received|refund(ed)?|cashback|deposited in your)\b/.test(lower) && !/\b(debited|spent|paid|sent)\b/.test(lower);
  const mm = t.match(/\bVPA\s+([a-z0-9._-]+)@/i)
    || t.match(/\b(?:at|to|towards|for|info:?)\s+([A-Za-z][A-Za-z0-9 &'._-]{1,40}?)(?=\s+(?:via|on|ref|upi|avl|avail|txn|using|from|with|is|was)\b|[.,;]|$)/i);
  let merchant = mm ? mm[1].replace(/[._-]+/g, ' ').trim() : '';
  if (/^(a\/c|ac|account|your|xx)/i.test(merchant)) merchant = '';
  merchant = merchant ? titleCase(merchant).slice(0, 32) : 'Bank payment';
  const type = saving ? 'saving' : credit ? 'income' : 'expense';
  const category = saving ? 'Savings' : guessCat(merchant + ' ' + lower.replace(/a\/c\s*\w+/g, ''));
  return { amount, currency, merchant, category, type };
}
