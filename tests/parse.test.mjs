import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, parseBankText, guessCat, readAmount } from '../web/js/parse.js';

test('reads shorthand amounts', () => {
  assert.equal(readAmount('240')[0], 240);
  assert.equal(readAmount('1,250')[0], 1250);
  assert.equal(readAmount('2.5k')[0], 2500);
  assert.equal(readAmount('1.2 lakh')[0], 120000);
  assert.equal(readAmount('no number here'), null);
});

test('logs everyday shorthand as expenses', () => {
  const e = parseEntry('240 coffee');
  assert.deepEqual([e.amount, e.category, e.type, e.note, e.valid], [240, 'Food', 'expense', 'Coffee', true]);
  assert.equal(parseEntry('1.2k groceries').amount, 1200);
  assert.equal(parseEntry('₹99.50 chai').amount, 99.5);
  assert.equal(parseEntry('spent 500 on uber yesterday').category, 'Transit');
  assert.equal(parseEntry('spent 500 on uber yesterday').note, 'Uber');
  assert.equal(parseEntry('netflix 649').category, 'Fun');
  assert.equal(parseEntry('random thing 300').category, 'Other');
});

test('recognises savings', () => {
  const s = parseEntry('500 saved', null, 'Trip fund');
  assert.deepEqual([s.amount, s.category, s.type, s.note], [500, 'Savings', 'saving', 'Trip fund']);
  assert.equal(parseEntry('2000 into sip').type, 'saving');
  assert.equal(parseEntry('300 lunch', 'Savings').type, 'saving');
});

test('rejects entries without a usable amount', () => {
  assert.equal(parseEntry('coffee').valid, false);
  assert.equal(parseEntry('0 coffee').valid, false);
});

test('reads shared bank and UPI messages', () => {
  const upi = parseBankText('Rs 1,250.00 debited from a/c XX1234 to VPA swiggy.food@icici on 12-12-26. UPI Ref 4321');
  assert.deepEqual([upi.amount, upi.currency, upi.type, upi.category], [1250, 'INR', 'expense', 'Food']);
  assert.equal(upi.merchant, 'Swiggy Food');
  const card = parseBankText('INR 2,499 spent on your card XX88 at DECATHLON SPORTS on 11 Dec');
  assert.deepEqual([card.amount, card.type, card.category, card.merchant], [2499, 'expense', 'Shopping', 'Decathlon Sports']);
  assert.equal(parseBankText('Rs 5000 credited to your a/c XX99 from ACME PAYROLL').type, 'income');
  assert.equal(parseBankText('Rs 3000 debited towards SIP for HDFC mutual fund').type, 'saving');
  assert.equal(parseBankText('Your OTP is 4821'), null);
});

test('guesses categories from merchant names', () => {
  assert.equal(guessCat('Zomato order'), 'Food');
  assert.equal(guessCat('Apollo Pharmacy'), 'Health');
  assert.equal(guessCat('Airtel recharge'), 'Bills');
});
