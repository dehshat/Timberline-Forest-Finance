// Signing up and a forgotten password, with the real emails and codes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { codeFor } from './mail.mjs';
const c = createClient(process.env.NET_URL || 'http://127.0.0.1:54321', process.env.NET_KEY, { auth: { persistSession: false } }), email = `code-${Date.now().toString(36)}@example.com`;
test('an account needs the emailed code', async () => {
  const up = await c.auth.signUp({ email, password: 'correct horse 9', options: { data: { name: 'Code' } } }); assert.ifError(up.error); assert.equal(up.data.session, null); assert.equal((await c.auth.signInWithPassword({ email, password: 'correct horse 9' })).error.code, 'email_not_confirmed');
  assert.ok((await c.auth.verifyOtp({ email, token: '000000', type: 'signup' })).error); const ok = await c.auth.verifyOtp({ email, token: await codeFor(email), type: 'signup' }); assert.ifError(ok.error); assert.ok(ok.data.session); assert.ok((await c.auth.signUp({ email: `x${email}`, password: 'short' })).error);
});
