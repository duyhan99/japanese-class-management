#!/usr/bin/env node
// Teacher bootstrap & recovery (Phase 2, OD-14, ADR-012).
//
// Creates the teacher account with a temporary password (shown ONCE here),
// or — with --reset — resets an existing account's password and makes sure it
// is an active teacher. The teacher must change the password at first sign-in.
//
// The email is passed on the command line and is NOT stored in the repository.
//
// Usage (production values come from a local, never-committed env file):
//   node --env-file=.env.production.local scripts/bootstrap-teacher.mjs --email you@example.com --name "Cô Huế"
//   node --env-file=.env.production.local scripts/bootstrap-teacher.mjs --email you@example.com --reset
//
// Needs: NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SECRET_KEY.
import { webcrypto } from 'node:crypto';
import { parseArgs } from 'node:util';

import { createClient } from '@supabase/supabase-js';

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    name: { type: 'string' },
    reset: { type: 'boolean', default: false },
  },
});

const email = values.email?.trim().toLowerCase();
if (!email || !/^[^@\s]+@[^@\s]+$/.test(email)) {
  console.error('Missing or invalid --email');
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error(
    'Missing NEXT_PUBLIC_SUPABASE_URL/SUPABASE_URL or SUPABASE_SECRET_KEY in the environment.',
  );
  process.exit(1);
}

// Same alphabet/length as src/features/accounts/logic.ts (no look-alike characters).
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
function tempPassword(length = 14) {
  const limit = 256 - (256 % ALPHABET.length);
  let out = '';
  while (out.length < length) {
    for (const b of webcrypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < limit) out += ALPHABET[b % ALPHABET.length];
      if (out.length === length) break;
    }
  }
  return out;
}

const admin = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

async function findUserByEmail(target) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === target);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

const password = tempPassword();
let userId;

const existing = await findUserByEmail(email);
if (existing && !values.reset) {
  console.error(`An account for ${email} already exists. Use --reset to reset its password.`);
  process.exit(1);
}
if (!existing && values.reset) {
  console.error(`No account for ${email}. Run without --reset to create it.`);
  process.exit(1);
}

if (existing) {
  const { error } = await admin.auth.admin.updateUserById(existing.id, {
    password,
    ban_duration: 'none',
  });
  if (error) throw error;
  userId = existing.id;
} else {
  const displayName = values.name?.trim() || 'Giáo viên';
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (error) throw error;
  userId = data.user.id;
}

// The service role is the only role allowed to set profiles.role.
const update = { role: 'teacher', status: 'active', must_change_password: true };
if (values.name?.trim()) update.display_name = values.name.trim().slice(0, 100);
const { error: profileError } = await admin.from('profiles').update(update).eq('id', userId);
if (profileError) throw profileError;

console.log(`\nTeacher account ready: ${email}`);
console.log(`Temporary password (shown once): ${password}`);
console.log('Sign in at /login — you will be asked to set a new password.\n');
