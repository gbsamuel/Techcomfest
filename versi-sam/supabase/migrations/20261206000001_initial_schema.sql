-- =============================================================================
-- Narik Waras — Migrasi Awal Skema Database, RLS, Trigger, & Fungsi Agregat
-- Sumber kebenaran: docs/NARIK-WARAS-FINAL.md (Bagian 10) & PROMPT-NARIK-WARAS.md
-- Catatan: Semua timestamp disimpan dalam timestamptz (tampilan Asia/Jakarta).
-- =============================================================================

-- 1. Profil & Pengaturan
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'driver' check (role in ('driver', 'organizer')),
  display_name text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.driver_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  apps text[] not null default '{}',
  vehicle text,
  fuel_cost_per_day_idr int,
  daily_target_idr int,
  max_hours_per_day numeric not null default 8,
  usual_start_time time,
  onboarding_completed boolean not null default false,
  is_demo boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.consents (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  scope text not null check (scope in ('work_data', 'health_data', 'camera', 'notifications', 'community')),
  granted boolean not null,
  policy_version text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. Aktivitas Narik & Tutup Hari (tanpa tangkapan layar & tanpa data penumpang)
create table public.shifts (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  source text not null default 'button' check (source in ('button', 'manual_confirm', 'retrospective')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.breaks (
  id bigserial primary key,
  shift_id bigint references public.shifts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_minutes int,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.block_logs (
  id bigserial primary key,
  shift_id bigint references public.shifts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  order_count int not null default 0 check (order_count >= 0),
  busy_label text check (busy_label in ('ramai', 'biasa', 'sepi')),
  label_source text not null default 'user' check (label_source in ('user', 'quartile')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.busy_hours (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  hour_of_day smallint not null check (hour_of_day between 0 and 23),
  is_busy boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, day, hour_of_day)
);

create table public.daily_summaries (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  online_minutes int not null default 0,
  break_minutes int not null default 0,
  total_orders int not null default 0,
  income_band text check (income_band in ('<100rb', '100-150rb', '150-200rb', '>200rb')),
  gross_idr int,
  income_source text check (income_source in ('manual', 'band', 'voice_regex', 'voice_gemini')),
  fuel_idr int,
  feeling_load text check (feeling_load in ('ringan', 'sedang', 'berat')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- 3. Cek Waras & Indeks Waras (data kesehatan -> butuh consent health_data)
create table public.checkins (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  taken_at timestamptz not null default now(),
  kss smallint check (kss between 1 and 9),
  mood smallint check (mood between 1 and 5),
  sleep_start timestamptz,
  sleep_end timestamptz,
  sleep_hours numeric,
  device_type text check (device_type in ('touch', 'mouse', 'keyboard')),
  is_demo boolean not null default false
);

create table public.pvt_results (
  checkin_id bigint primary key references public.checkins(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_type text not null check (device_type in ('touch', 'mouse', 'keyboard')),
  median_rt_ms int not null,
  lapses smallint not null default 0,
  false_starts smallint not null default 0,
  trials smallint not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- Hanya angka metrik mata; TIDAK pernah menyimpan gambar/video wajah
create table public.eye_metrics (
  checkin_id bigint primary key references public.checkins(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  perclos numeric,
  long_closures smallint,
  blink_rate numeric,
  detection_quality text not null check (detection_quality in ('good', 'poor', 'unavailable')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.waras_index (
  checkin_id bigint primary key references public.checkins(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  color text not null check (color in ('green', 'yellow', 'red')),
  details jsonb not null default '{}'::jsonb,
  rule_version text not null default 'v1',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Lega (Stres & Kesehatan Mental)
create table public.stress_logs (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  mood smallint check (mood between 1 and 5),
  feeling_load text check (feeling_load in ('ringan', 'sedang', 'berat')),
  triggers text[] not null default '{}',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.stress_risk (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  risk_level text not null check (risk_level in ('low', 'medium', 'high')),
  score numeric,
  reasons text[] not null default '{}',
  model_version text not null default 'rules-v1',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

create table public.pss4 (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  taken_at timestamptz not null default now(),
  q1 smallint not null check (q1 between 0 and 4),
  q2 smallint not null check (q2 between 0 and 4),
  q3 smallint not null check (q3 between 0 and 4),
  q4 smallint not null check (q4 between 0 and 4),
  total_score smallint not null check (total_score between 0 and 16),
  is_baseline boolean not null default false,
  is_demo boolean not null default false
);

create table public.screenings (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  taken_at timestamptz not null default now(),
  q1 smallint not null check (q1 between 0 and 3),
  q2 smallint not null check (q2 between 0 and 3),
  q3 smallint not null check (q3 between 0 and 3),
  q4 smallint not null check (q4 between 0 and 3),
  phq4_total smallint not null check (phq4_total between 0 and 12),
  anxiety_score smallint not null check (anxiety_score between 0 and 6),
  depression_score smallint not null check (depression_score between 0 and 6),
  category text check (category in ('normal', 'mild', 'moderate', 'severe')),
  referral_offered boolean not null default false,
  is_demo boolean not null default false
);

create table public.coping_actions (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  stress_log_id bigint references public.stress_logs(id) on delete set null,
  problem text not null,
  suggestions jsonb not null default '[]'::jsonb,
  chosen_action text,
  added_to_schedule boolean not null default false,
  helped boolean,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. Jadwal Waras
create table public.plans (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_type text not null check (plan_type in ('daily', 'weekly')),
  start_date date not null,
  blocks jsonb not null default '[]'::jsonb,
  danger_zones jsonb not null default '[]'::jsonb,
  summary_text text,
  model_version text not null default 'v1',
  edited_by_user boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 6. Notifikasi Push & Log Pengiriman
create table public.push_subscriptions (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  prefs jsonb not null default '{"morning_checkin":true,"break_3_5h":true,"break_4h":true,"daily_limit":true,"bedtime":true}'::jsonb,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.alert_deliveries (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  alert_type text not null check (alert_type in ('morning_checkin', 'break_3_5h', 'break_4h', 'daily_limit', 'bedtime')),
  day_jakarta date not null,
  sent_at timestamptz not null default now(),
  unique (user_id, alert_type, day_jakarta)
);

-- 7. Komunitas (Pengurus hanya melihat agregat >= 10 anggota)
create table public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  organizer_id uuid not null references public.profiles(id) on delete cascade,
  invite_code text not null unique,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  is_demo boolean not null default false,
  primary key (community_id, user_id)
);

-- =============================================================================
-- Indeks untuk query umum
-- =============================================================================
create index idx_consents_user_scope on public.consents (user_id, scope, created_at desc);
create index idx_shifts_user_started on public.shifts (user_id, started_at desc);
create index idx_breaks_user_started on public.breaks (user_id, started_at desc);
create index idx_block_logs_user_started on public.block_logs (user_id, started_at desc);
create index idx_checkins_user_taken on public.checkins (user_id, taken_at desc);
create index idx_stress_logs_user_day on public.stress_logs (user_id, day desc);
create index idx_plans_user_date on public.plans (user_id, plan_type, start_date desc);
create index idx_community_members_user on public.community_members (user_id);

-- =============================================================================
-- Row Level Security (RLS)
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.driver_settings enable row level security;
alter table public.consents enable row level security;
alter table public.shifts enable row level security;
alter table public.breaks enable row level security;
alter table public.block_logs enable row level security;
alter table public.busy_hours enable row level security;
alter table public.daily_summaries enable row level security;
alter table public.checkins enable row level security;
alter table public.pvt_results enable row level security;
alter table public.eye_metrics enable row level security;
alter table public.waras_index enable row level security;
alter table public.stress_logs enable row level security;
alter table public.stress_risk enable row level security;
alter table public.pss4 enable row level security;
alter table public.screenings enable row level security;
alter table public.coping_actions enable row level security;
alter table public.plans enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.alert_deliveries enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;

-- profiles: pemilik boleh baca/ubah profilnya sendiri (id = auth.uid())
create policy "profiles_owner_select" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_owner_insert" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_owner_update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_owner_delete" on public.profiles
  for delete using (auth.uid() = id);

-- Helper DO block untuk menerapkan policy pemilik standar (user_id = auth.uid())
-- pada seluruh tabel data pengemudi dan keanggotaan komunitas.
do $$
declare
  tbl text;
  user_tables text[] := array[
    'driver_settings',
    'consents',
    'shifts',
    'breaks',
    'block_logs',
    'busy_hours',
    'daily_summaries',
    'checkins',
    'pvt_results',
    'eye_metrics',
    'waras_index',
    'stress_logs',
    'stress_risk',
    'pss4',
    'screenings',
    'coping_actions',
    'plans',
    'push_subscriptions',
    'alert_deliveries',
    'community_members'
  ];
begin
  foreach tbl in array user_tables loop
    execute format('create policy %I on public.%I for select using (auth.uid() = user_id)', tbl || '_owner_select', tbl);
    execute format('create policy %I on public.%I for insert with check (auth.uid() = user_id)', tbl || '_owner_insert', tbl);
    execute format('create policy %I on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl || '_owner_update', tbl);
    execute format('create policy %I on public.%I for delete using (auth.uid() = user_id)', tbl || '_owner_delete', tbl);
  end loop;
end $$;

-- communities:
-- Pengurus (organizer_id) bisa CRUD kelompoknya;
-- Anggota yang tergabung bisa melihat nama kelompoknya.
-- Pengurus TIDAK mendapat akses ke tabel community_members maupun tabel pengemudi lain.
create policy "communities_select_organizer_or_member" on public.communities
  for select using (
    auth.uid() = organizer_id
    or exists (
      select 1 from public.community_members cm
      where cm.community_id = communities.id
        and cm.user_id = auth.uid()
    )
  );

create policy "communities_insert_organizer" on public.communities
  for insert with check (
    auth.uid() = organizer_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'organizer'
    )
  );

create policy "communities_update_organizer" on public.communities
  for update using (auth.uid() = organizer_id)
  with check (auth.uid() = organizer_id);

create policy "communities_delete_organizer" on public.communities
  for delete using (auth.uid() = organizer_id);

-- =============================================================================
-- Trigger Profil Otomatis saat User Mendaftar
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_role text;
begin
  user_role := coalesce(new.raw_user_meta_data ->> 'role', 'driver');
  if user_role not in ('driver', 'organizer') then
    user_role := 'driver';
  end if;

  insert into public.profiles (id, role, display_name)
  values (
    new.id,
    user_role,
    coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- Fungsi RPC Bergabung ke Komunitas via Kode Undangan
-- =============================================================================
create or replace function public.join_community_by_code(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_community_id uuid;
  v_has_consent boolean;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  select coalesce((
    select c.granted
    from public.consents c
    where c.user_id = auth.uid()
      and c.scope = 'community'
    order by c.created_at desc, c.id desc
    limit 1
  ), false) into v_has_consent;

  if not v_has_consent then
    raise exception 'Persetujuan komunitas wajib dicentang terlebih dahulu';
  end if;

  select id into v_community_id
  from public.communities
  where lower(invite_code) = lower(trim(p_invite_code))
  limit 1;

  if v_community_id is null then
    raise exception 'Kode undangan tidak ditemukan';
  end if;

  insert into public.community_members (community_id, user_id)
  values (v_community_id, auth.uid())
  on conflict (community_id, user_id) do nothing;

  return v_community_id;
end;
$$;

-- =============================================================================
-- Fungsi Agregat Komunitas (SECURITY DEFINER, ambang minimum >= 10 anggota)
-- Hanya mengembalikan statistik gabungan jika anggota yang setuju >= 10.
-- =============================================================================
create or replace function public.community_weekly_stats(
  p_community uuid,
  p_week_start date
)
returns table (
  consenting_members int,
  avg_daily_hours numeric,
  pct_no_day_off numeric,
  avg_kss numeric
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_organizer boolean;
  v_consenting_count int;
  v_week_end date := p_week_start + 6;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  select exists (
    select 1 from public.communities c
    where c.id = p_community and c.organizer_id = auth.uid()
  ) into v_is_organizer;

  if not v_is_organizer then
    raise exception 'Hanya pengurus kelompok ini yang dapat melihat agregat';
  end if;

  with consenting as (
    select cm.user_id
    from public.community_members cm
    where cm.community_id = p_community
      and coalesce((
        select c.granted
        from public.consents c
        where c.user_id = cm.user_id
          and c.scope = 'community'
        order by c.created_at desc, c.id desc
        limit 1
      ), false) = true
  )
  select count(*)::int into v_consenting_count from consenting;

  if v_consenting_count < 10 then
    return query
    select v_consenting_count, null::numeric, null::numeric, null::numeric;
    return;
  end if;

  return query
  with consenting as (
    select cm.user_id
    from public.community_members cm
    where cm.community_id = p_community
      and coalesce((
        select c.granted
        from public.consents c
        where c.user_id = cm.user_id
          and c.scope = 'community'
        order by c.created_at desc, c.id desc
        limit 1
      ), false) = true
  ),
  work_stats as (
    select
      c.user_id,
      coalesce(sum(ds.online_minutes), 0) as week_minutes,
      count(distinct ds.day) filter (where ds.online_minutes > 0) as work_days
    from consenting c
    left join public.daily_summaries ds
      on ds.user_id = c.user_id
      and ds.day between p_week_start and v_week_end
    group by c.user_id
  ),
  kss_stats as (
    select avg(ch.kss)::numeric as mean_kss
    from consenting c
    join public.checkins ch on ch.user_id = c.user_id
    where (ch.taken_at at time zone 'Asia/Jakarta')::date between p_week_start and v_week_end
      and ch.kss is not null
  )
  select
    v_consenting_count,
    round(avg(ws.week_minutes / 60.0 / nullif(ws.work_days, 0)), 2),
    round((count(*) filter (where ws.work_days >= 7))::numeric * 100.0 / nullif(count(*), 0), 1),
    round((select mean_kss from kss_stats), 2)
  from work_stats ws;
end;
$$;
