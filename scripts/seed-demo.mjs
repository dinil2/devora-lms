/**
 * Seeds 12 Sri Lankan demo students + demo teacher login + sample LKR fees & attendance
 * for the "al-chemistry-demo" classroom.
 *
 * Requires VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.
 * Usage: npm run seed:demo
 */
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_STUDENTS = [
  { name: 'Kavindi Perera', email: 'kavindi.demo@devoralms.lk', phone: '0771122334', school: 'Visakha Vidyalaya', district: 'Colombo', medium: 'sinhala' },
  { name: 'Tharindu Jayasinghe', email: 'tharindu.demo@devoralms.lk', phone: '0712233445', school: 'Royal College', district: 'Colombo', medium: 'english' },
  { name: 'Nethmi Senanayake', email: 'nethmi.demo@devoralms.lk', phone: '0763344556', school: 'Mahamaya Girls College', district: 'Kandy', medium: 'sinhala' },
  { name: 'Sahan Bandara', email: 'sahan.demo@devoralms.lk', phone: '0774455667', school: 'Dharmaraja College', district: 'Kandy', medium: 'sinhala' },
  { name: 'Aishwarya Sivakumar', email: 'aishwarya.demo@devoralms.lk', phone: '0755566778', school: 'Vembadi Girls High School', district: 'Jaffna', medium: 'tamil' },
  { name: 'Dinithi Wickramasinghe', email: 'dinithi.demo@devoralms.lk', phone: '0776677889', school: 'Southlands College', district: 'Galle', medium: 'sinhala' },
  { name: 'Pasindu Rathnayake', email: 'pasindu.demo@devoralms.lk', phone: '0717788990', school: 'Maliyadeva College', district: 'Kurunegala', medium: 'sinhala' },
  { name: 'Fathima Rizwan', email: 'fathima.demo@devoralms.lk', phone: '0778899001', school: 'Muslim Ladies College', district: 'Colombo', medium: 'english' },
  { name: 'Chamindu Fernando', email: 'chamindu.demo@devoralms.lk', phone: '0769900112', school: 'St. Josephs College', district: 'Gampaha', medium: 'english' },
  { name: 'Hiruni Dissanayake', email: 'hiruni.demo@devoralms.lk', phone: '0711011121', school: 'Devi Balika Vidyalaya', district: 'Colombo', medium: 'sinhala' },
  { name: 'Kaveesha Madushanka', email: 'kaveesha.demo@devoralms.lk', phone: '0772122232', school: 'Rahula College', district: 'Matara', medium: 'sinhala' },
  { name: 'Praveen Rajendran', email: 'praveen.demo@devoralms.lk', phone: '0753233343', school: 'St. Michaels College', district: 'Batticaloa', medium: 'tamil' },
];

async function ensureUser(email, password, fullName) {
  const { data: list } = await admin.auth.admin.listUsers();
  const found = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (found) return found.id;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) throw error;
  return data.user.id;
}

async function main() {
  const { data: tenant } = await admin
    .from('tenants')
    .select('id')
    .eq('slug', 'al-chemistry-demo')
    .single();
  if (!tenant) throw new Error('Demo tenant al-chemistry-demo not found. Apply migrations first.');

  const { data: courses } = await admin
    .from('courses')
    .select('id, monthly_fee_lkr')
    .eq('tenant_id', tenant.id);

  // Create Demo Teacher login
  const teacherId = await ensureUser('teacher.demo@devoralms.lk', 'DemoTeacher123!', 'Kasun Perera (Demo Teacher)');
  await admin.from('profiles').upsert({
    id: teacherId,
    tenant_id: tenant.id,
    role: 'teacher',
    full_name: 'Kasun Perera (Demo Teacher)',
    email: 'teacher.demo@devoralms.lk',
    phone: '0771234567',
    preferred_language: 'en',
    must_change_password: false,
    is_active: true,
  });

  // Create 12 Demo Students
  const statuses = ['paid', 'paid', 'paid', 'pending', 'pending', 'overdue', 'waived'];
  for (let i = 0; i < DEMO_STUDENTS.length; i++) {
    const s = DEMO_STUDENTS[i];
    const uid = await ensureUser(s.email, 'Student123!', s.name);
    await admin.from('profiles').upsert({
      id: uid,
      tenant_id: tenant.id,
      role: 'student',
      full_name: s.name,
      email: s.email,
      phone: s.phone,
      preferred_language: s.medium === 'sinhala' ? 'si' : s.medium === 'tamil' ? 'ta' : 'en',
      must_change_password: false,
      is_active: true,
      last_seen_at: i < 9 ? new Date().toISOString() : new Date(Date.now() - 10 * 86400_000).toISOString(),
    });
    await admin.from('students').upsert({
      id: uid,
      tenant_id: tenant.id,
      student_code: `DEV-2026-${String(i + 1).padStart(3, '0')}`,
      grade: 'A/L',
      exam_year: '2026',
      medium: s.medium,
      school: s.school,
      district: s.district,
      guardian_phone: s.phone,
    });

    if (courses && courses.length > 0) {
      const c = courses[0];
      await admin.from('enrollments').upsert(
        { tenant_id: tenant.id, course_id: c.id, student_id: uid, status: 'active', is_free_card: i === 6 },
        { onConflict: 'course_id,student_id' }
      );
      await admin.from('fees').upsert(
        {
          tenant_id: tenant.id,
          student_id: uid,
          course_id: c.id,
          billing_month: '2026-12',
          amount_lkr: c.monthly_fee_lkr,
          status: statuses[i % statuses.length],
          payment_method: i === 6 ? 'free_card' : 'bank_slip',
          slip_reference: `CDM-2026-${1000 + i}`,
        },
        { onConflict: 'student_id,course_id,billing_month' }
      );
      await admin.from('attendance').insert({
        tenant_id: tenant.id,
        course_id: c.id,
        student_id: uid,
        session_date: new Date().toISOString().slice(0, 10),
        mode: i % 2 === 0 ? 'online' : 'physical',
        status: i === 11 ? 'absent' : 'present',
        marked_by: teacherId,
      });
    }
  }

  console.log('Seeded demo teacher + 12 Sri Lankan students, enrollments, LKR fees, and attendance.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
