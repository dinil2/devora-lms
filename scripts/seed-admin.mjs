/**
 * One-time server-side Super Admin seed script.
 * Reads SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, VITE_SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY
 * from the git-ignored .env file. Never hardcode credentials in frontend code.
 *
 * Usage: npm run seed:admin
 */
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.SEED_ADMIN_EMAIL;
const password = process.env.SEED_ADMIN_PASSWORD;

if (!url || !serviceKey || !email || !password) {
  console.error(
    'Missing required env vars in .env: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD'
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const normalizedEmail = email.trim().toLowerCase();

  // Check if user already exists
  const { data: listData, error: listErr } = await admin.auth.admin.listUsers();
  if (listErr) throw listErr;

  let userId = listData.users.find((u) => u.email?.toLowerCase() === normalizedEmail)?.id;

  if (!userId) {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: 'Platform Super Admin' },
    });
    if (createErr || !created.user) throw createErr ?? new Error('Failed to create user');
    userId = created.user.id;
    console.log('Created super_admin auth user:', normalizedEmail);
  } else {
    console.log('super_admin auth user already exists:', normalizedEmail);
  }

  const { error: profErr } = await admin.from('profiles').upsert(
    {
      id: userId,
      tenant_id: null,
      role: 'super_admin',
      full_name: 'Platform Super Admin',
      email: normalizedEmail,
      preferred_language: 'en',
      must_change_password: true,
      is_active: true,
    },
    { onConflict: 'id' }
  );

  if (profErr) throw profErr;

  console.log('Super Admin seeded successfully with must_change_password=true.');
  console.log('Reminder: Change the seeded admin password immediately after first login.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
