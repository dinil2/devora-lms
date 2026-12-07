-- Devora LMS: Storage Buckets & Policies
-- Version: 202612070003

-- Public buckets (logos, course thumbnails, avatars)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('tenant-assets', 'tenant-assets', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('course-thumbnails', 'course-thumbnails', true, 3145728, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('student-avatars', 'student-avatars', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Private buckets (gated PDFs & bank deposit slips — served via signed URLs only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('lesson-resources', 'lesson-resources', false, 15728640, ARRAY['application/pdf']),
  ('fee-slips', 'fee-slips', false, 3145728, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies (object paths always start with `<tenant_id>/...`)

-- tenant-assets: public read, teacher write to own tenant folder
CREATE POLICY storage_tenant_assets_public_read ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'tenant-assets');

CREATE POLICY storage_tenant_assets_teacher_write ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'tenant-assets'
    AND is_tenant_teacher((storage.foldername(name))[1]::uuid)
  )
  WITH CHECK (
    bucket_id = 'tenant-assets'
    AND is_tenant_teacher((storage.foldername(name))[1]::uuid)
  );

-- course-thumbnails: public read, teacher write to own tenant folder
CREATE POLICY storage_course_thumbs_public_read ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'course-thumbnails');

CREATE POLICY storage_course_thumbs_teacher_write ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'course-thumbnails'
    AND is_tenant_teacher((storage.foldername(name))[1]::uuid)
  )
  WITH CHECK (
    bucket_id = 'course-thumbnails'
    AND is_tenant_teacher((storage.foldername(name))[1]::uuid)
  );

-- student-avatars: public read, authenticated user writes to `<tenant_id>/<user_id>/...`
CREATE POLICY storage_avatars_public_read ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'student-avatars');

CREATE POLICY storage_avatars_user_write ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'student-avatars'
    AND (storage.foldername(name))[2] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'student-avatars'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

-- lesson-resources (PRIVATE): teachers manage own tenant folder; students use signed URLs via Edge Function
CREATE POLICY storage_resources_teacher_all ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'lesson-resources'
    AND is_tenant_teacher((storage.foldername(name))[1]::uuid)
  )
  WITH CHECK (
    bucket_id = 'lesson-resources'
    AND is_tenant_teacher((storage.foldername(name))[1]::uuid)
  );

-- fee-slips (PRIVATE): students upload to `<tenant_id>/<student_id>/...`; teachers read own tenant
CREATE POLICY storage_fee_slips_student_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'fee-slips'
    AND (storage.foldername(name))[1] = current_user_tenant_id()::text
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

CREATE POLICY storage_fee_slips_student_read_own ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'fee-slips'
    AND (storage.foldername(name))[1] = current_user_tenant_id()::text
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

CREATE POLICY storage_fee_slips_teacher_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'fee-slips'
    AND is_tenant_teacher((storage.foldername(name))[1]::uuid)
  );
