-- =============================================================================
-- Narik Waras — Skrip Uji RLS & Kebijakan Privasi Komunitas
-- Jalankan di Supabase SQL Editor atau psql terhadap database setelah migrasi.
-- Semua perubahan di dalam BEGIN ... ROLLBACK sehingga tidak mengotori DB.
-- =============================================================================

begin;

-- 1. Buat 2 pengemudi (User A & User B) dan 1 pengurus (Organizer) di auth.users
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'user-a@test.local', '{"display_name":"Driver A","role":"driver"}', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'user-b@test.local', '{"display_name":"Driver B","role":"driver"}', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'org@test.local', '{"display_name":"Pengurus","role":"organizer"}', 'authenticated', 'authenticated');

-- 2. Isi data contoh untuk User A sebagai service_role / postgres
insert into public.consents (user_id, scope, granted, policy_version)
values ('11111111-1111-1111-1111-111111111111', 'community', true, 'v1');

insert into public.shifts (user_id, started_at, ended_at)
values ('11111111-1111-1111-1111-111111111111', now() - interval '4 hours', now());

insert into public.checkins (user_id, kss, mood, device_type)
values ('11111111-1111-1111-1111-111111111111', 4, 2, 'touch');

insert into public.pss4 (user_id, q1, q2, q3, q4, total_score)
values ('11111111-1111-1111-1111-111111111111', 1, 2, 2, 1, 6);

insert into public.communities (id, name, organizer_id, invite_code)
values ('99999999-9999-9999-9999-999999999999', 'Paguyuban Uji', '33333333-3333-3333-3333-333333333333', 'UJI100');

insert into public.community_members (community_id, user_id)
values ('99999999-9999-9999-9999-999999999999', '11111111-1111-1111-1111-111111111111');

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

-- 5. Simulasikan sesi sebagai Pengurus (Organizer)
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);

do $$
declare
  cnt int;
  v_members int;
  v_avg numeric;
begin
  -- Pengurus TIDAK boleh bisa membaca baris community_members ataupun checkins/shifts anggota
  select count(*) into cnt from public.community_members;
  if cnt <> 0 then
    raise exception 'RLS FAIL: Pengurus bisa membaca baris community_members (count=%)', cnt;
  end if;

  select count(*) into cnt from public.checkins;
  if cnt <> 0 then
    raise exception 'RLS FAIL: Pengurus bisa membaca baris checkins anggota (count=%)', cnt;
  end if;

  -- Agregat dengan < 10 anggota harus mengembalikan NULL untuk angka statistik
  select consenting_members, avg_daily_hours
    into v_members, v_avg
  from public.community_weekly_stats('99999999-9999-9999-9999-999999999999', current_date - 3);

  if v_members <> 1 or v_avg is not null then
    raise exception 'AGGREGATE FAIL: Statistik harus NULL jika anggota < 10 (members=%, avg=%)', v_members, v_avg;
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
