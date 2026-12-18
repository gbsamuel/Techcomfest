-- =============================================================================
-- Narik Waras - Skrip Uji RLS & Hak Akses API
-- Jalankan di Supabase SQL Editor atau psql terhadap database setelah migrasi.
-- Semua perubahan di dalam BEGIN ... ROLLBACK sehingga tidak mengotori DB.
-- =============================================================================

begin;

-- 1. Buat 2 pengemudi (User A & User B) di auth.users
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'user-a@test.local', '{"display_name":"Driver A","role":"driver"}', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'user-b@test.local', '{"display_name":"Driver B","role":"driver"}', 'authenticated', 'authenticated');

-- 2. Isi data contoh untuk User A sebagai service_role / postgres
insert into public.shifts (user_id, started_at, ended_at)
values ('11111111-1111-1111-1111-111111111111', now() - interval '4 hours', now());

insert into public.checkins (user_id, kss, mood, device_type)
values ('11111111-1111-1111-1111-111111111111', 4, 2, 'touch');

insert into public.pss4 (user_id, q1, q2, q3, q4, total_score)
values ('11111111-1111-1111-1111-111111111111', 1, 2, 2, 1, 6);

-- 3. Simulasikan sesi sebagai User B (driver lain)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

do $$
declare
  cnt int;
begin
  select count(*) into cnt from public.shifts where user_id = '11111111-1111-1111-1111-111111111111';
  if cnt <> 0 then
    raise exception 'RLS FAIL: User B bisa membaca shifts milik User A (count=%)', cnt;
  end if;

  select count(*) into cnt from public.checkins where user_id = '11111111-1111-1111-1111-111111111111';
  if cnt <> 0 then
    raise exception 'RLS FAIL: User B bisa membaca checkins milik User A (count=%)', cnt;
  end if;

  select count(*) into cnt from public.pss4 where user_id = '11111111-1111-1111-1111-111111111111';
  if cnt <> 0 then
    raise exception 'RLS FAIL: User B bisa membaca pss4 milik User A (count=%)', cnt;
  end if;

  select count(*) into cnt from public.profiles where id = '11111111-1111-1111-1111-111111111111';
  if cnt <> 0 then
    raise exception 'RLS FAIL: User B bisa membaca profile milik User A (count=%)', cnt;
  end if;
end $$;

-- 4. Pastikan User B gagal INSERT dengan user_id milik User A
do $$
begin
  begin
    insert into public.shifts (user_id, started_at)
    values ('11111111-1111-1111-1111-111111111111', now());
    raise exception 'RLS FAIL: User B bisa insert shifts atas nama User A';
  exception when insufficient_privilege then
    -- Lolos: ditolak oleh RLS
    null;
  end;
end $$;

-- 5. Pastikan fitur lama tidak dapat dipanggil dari akun aplikasi.
do $$
begin
  if exists (
    select 1 from unnest(array['anon', 'authenticated']) as roles(api_role)
    where has_table_privilege(api_role, 'public.communities', 'SELECT, INSERT, UPDATE, DELETE')
       or has_table_privilege(api_role, 'public.community_members', 'SELECT, INSERT, UPDATE, DELETE')
       or has_function_privilege(api_role, 'public.join_community_by_code(text)', 'EXECUTE')
       or has_function_privilege(api_role, 'public.community_weekly_stats(uuid,date)', 'EXECUTE')
  ) then
    raise exception 'ACCESS FAIL: API fitur yang sudah dinonaktifkan masih dapat diakses';
  end if;
end $$;

-- 6. Pastikan User A bisa membaca datanya sendiri
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

do $$
declare
  cnt int;
begin
  select count(*) into cnt from public.shifts where user_id = '11111111-1111-1111-1111-111111111111';
  if cnt <> 1 then
    raise exception 'RLS FAIL: User A gagal membaca shifts miliknya sendiri';
  end if;
end $$;

rollback;
