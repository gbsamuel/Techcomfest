begin;

alter table public.driver_settings
  add column chronotype text not null default 'menengah'
    check (chronotype in ('pagi', 'menengah', 'malam', 'sangat_malam')),
  add column updated_at timestamptz not null default now(),
  alter column daily_limit_minutes drop not null;

create function public.touch_driver_settings()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger driver_settings_updated before update on public.driver_settings
  for each row execute function public.touch_driver_settings();

alter table public.quiet_hours
  alter column starts_at drop not null,
  alter column ends_at drop not null,
  add column updated_at timestamptz not null default now(),
  add column hours smallint[],
  add constraint quiet_hours_format check (
    (hours is null and starts_at is not null and ends_at is not null)
    or (starts_at is null and ends_at is null and hours is not null
      and coalesce(array_ndims(hours), 1) = 1
      and array_position(hours, null) is null
      and hours <@ array[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23]::smallint[])
  );
create trigger quiet_hours_updated before update on public.quiet_hours
  for each row execute function public.touch_driver_settings();

create or replace function public.save_driver_settings(
  p_ride_apps text[], p_daily_limit_minutes smallint, p_departure_time time,
  p_quiet_start time, p_quiet_end time
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null or (p_quiet_start is null) <> (p_quiet_end is null) then
    raise exception 'Invalid driver settings' using errcode = '22023';
  end if;

  insert into public.driver_settings (user_id, ride_apps, daily_limit_minutes, departure_time)
  values (v_user, p_ride_apps, p_daily_limit_minutes, p_departure_time)
  on conflict (user_id) do update set ride_apps = excluded.ride_apps,
    daily_limit_minutes = excluded.daily_limit_minutes, departure_time = excluded.departure_time;

  if p_quiet_start is null then
    -- Submitting the range form with empty times only clears a range.
    delete from public.quiet_hours where user_id = v_user and hours is null;
  else
    insert into public.quiet_hours (user_id, starts_at, ends_at)
    values (v_user, p_quiet_start, p_quiet_end)
    on conflict (user_id) do update set starts_at = excluded.starts_at,
      ends_at = excluded.ends_at, hours = null;
  end if;
end;
$$;

create view public.model_driver_settings with (security_invoker = true) as
select s.user_id, s.ride_apps as apps, s.daily_limit_minutes / 60.0 as daily_limit_hours,
  extract(epoch from s.departure_time) / 3600.0 as usual_start_hour,
  array(
    select h from generate_series(0, 23) as h
    where h = any(q.hours)
      or (q.starts_at < q.ends_at and make_time(h, 0, 0) >= q.starts_at and make_time(h, 0, 0) < q.ends_at)
      or (q.starts_at > q.ends_at and (make_time(h, 0, 0) >= q.starts_at or make_time(h, 0, 0) < q.ends_at))
    order by h
  ) as quiet_hours,
  s.chronotype, greatest(s.updated_at, q.updated_at) as updated_at
from public.driver_settings s left join public.quiet_hours q using (user_id);

alter table public.shifts
  add column ended_at_source text check (ended_at_source in ('button', 'guessed', 'confirmed', 'chat')),
  add constraint shift_end_source_requires_end check (ended_at is not null or ended_at_source is null);

create function public.default_shift_end_source()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if old.ended_at is null and new.ended_at is not null and new.ended_at_source is null then
    new.ended_at_source := 'button';
  end if;
  return new;
end;
$$;
create trigger shift_end_source before update of ended_at on public.shifts
  for each row execute function public.default_shift_end_source();

alter table public.breaks
  add column kss smallint check (kss between 1 and 9),
  add column source text not null default 'button' check (source in ('button', 'asked', 'chat'));

alter table public.checkins
  add column id uuid not null default gen_random_uuid(),
  add column sleep_start timestamptz,
  add column sleep_end timestamptz,
  add column sleep_source text check (sleep_source in ('auto', 'confirmed', 'edited')),
  add column device_kind text check (device_kind in ('touch', 'mouse', 'pen', 'keyboard', 'unknown')),
  add constraint checkins_user_id_ref unique (user_id, id),
  add constraint checkins_sleep_window check (
    (sleep_start is null and sleep_end is null and sleep_source is null)
    or (sleep_start is not null and sleep_end is not null and sleep_source is not null
      and sleep_end > sleep_start and sleep_end - sleep_start <= interval '24 hours')
  ),
  drop constraint checkins_scale_values,
  add constraint checkins_scale_values check (
    (scale_version = 1 and sleepiness between 1 and 5
      and mood is not null and mood in ('tenang', 'biasa', 'terbebani'))
    or (scale_version = 2 and sleepiness between 1 and 9
      and (mood is null or mood in ('tenang', 'cukup_tenang', 'biasa', 'agak_tertekan', 'sangat_tertekan')))
  ),
  alter column mood drop not null,
  drop constraint checkins_triggers_valid,
  add constraint checkins_triggers_valid check (
    array_position(triggers, null) is null and cardinality(triggers) <= 9
    and triggers <@ array['order_sepi', 'akun_anyep', 'cemas_order', 'pelanggan', 'jalan_cuaca',
      'target', 'keuangan_keluarga', 'badan', 'cemas_nunggu_order', 'pelanggan_marah',
      'macet_hujan', 'target_belum_tercapai', 'utang', 'keluarga', 'badan_sakit']::text[]
  );

create view public.model_checkins with (security_invoker = true) as
select c.id, c.user_id, c.checkin_date, c.health_consent_at as at, c.sleep_hours,
  case when c.scale_version = 2 then c.sleepiness end as kss,
  case c.mood when 'tenang' then 1 when 'cukup_tenang' then 2 when 'biasa' then 3
    when 'agak_tertekan' then 4 when 'sangat_tertekan' then 5 end as mood,
  c.sleep_start, c.sleep_end, c.sleep_source, c.previous_day_load as yesterday, c.device_kind,
  array(
    select distinct case v when 'cemas_order' then 'cemas_nunggu_order' when 'pelanggan' then 'pelanggan_marah'
      when 'jalan_cuaca' then 'macet_hujan' when 'target' then 'target_belum_tercapai' when 'badan' then 'badan_sakit'
      else v end as trigger_code
    from unnest(c.triggers) as v where v <> 'keuangan_keluarga' order by trigger_code
  ) as triggers
from public.checkins c;

alter table public.pvt_results
  add column id uuid not null default gen_random_uuid(),
  add column checkin_id uuid,
  add column started_at timestamptz,
  add column duration_ms double precision check (duration_ms > 0 and duration_ms < 'Infinity'::double precision),
  add column device_kind text check (device_kind in ('touch', 'mouse', 'pen', 'keyboard', 'unknown')),
  add column stimulus_count integer check (stimulus_count >= 0),
  add column valid_count integer check (valid_count between 0 and stimulus_count),
  add column lapses integer check (lapses between 0 and stimulus_count),
  add column median_rt_ms double precision check (median_rt_ms >= 0 and median_rt_ms < 'Infinity'::double precision),
  add column mean_response_speed double precision check (mean_response_speed >= 0 and mean_response_speed < 'Infinity'::double precision),
  add column performance_score double precision check (performance_score >= 0 and performance_score < 'Infinity'::double precision),
  add column timing_fallbacks integer check (timing_fallbacks >= 0),
  add column stimulus_placement text check (stimulus_placement in ('center', 'random')),
  drop constraint pvt_results_pkey,
  drop constraint pvt_results_user_id_checkin_date_fkey,
  drop constraint pvt_results_false_starts_check,
  alter column device_type drop not null,
  alter column median_ms drop not null,
  alter column lapse_count drop not null,
  alter column attempt_count drop not null,
  alter column false_starts type integer,
  add primary key (id),
  add constraint pvt_legacy_upsert unique (user_id, checkin_date, device_type),
  add constraint pvt_user_fk foreign key (user_id) references auth.users (id) on delete cascade,
  add constraint pvt_checkin_fk foreign key (user_id, checkin_id) references public.checkins (user_id, id) on delete cascade,
  add constraint pvt_false_starts check (false_starts >= 0 and (device_type is null or false_starts <= 1000)),
  add constraint pvt_payload_format check (
    (device_type is not null and median_ms is not null and lapse_count is not null and attempt_count is not null
      and checkin_id is not null and started_at is null and duration_ms is null and device_kind is null
      and stimulus_count is null and valid_count is null and lapses is null and median_rt_ms is null
      and mean_response_speed is null and performance_score is null and timing_fallbacks is null and stimulus_placement is null)
    or (device_type is null and median_ms is null and lapse_count is null and attempt_count is null
      and started_at is not null and checkin_date = (started_at at time zone 'Asia/Jakarta')::date
      and duration_ms is not null and device_kind is not null and stimulus_count is not null
      and valid_count is not null and lapses is not null and timing_fallbacks is not null and stimulus_placement is not null)
  ) not valid;

-- Backfill links without running the existing consent trigger on historical results.
alter table public.pvt_results disable trigger reaction_health_consent;
update public.pvt_results p set checkin_id = c.id from public.checkins c
  where p.user_id = c.user_id and p.checkin_date = c.checkin_date;
alter table public.pvt_results enable trigger reaction_health_consent;
alter table public.pvt_results validate constraint pvt_payload_format;

create function public.set_pvt_checkin_link()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.device_type is not null then
    select c.id into new.checkin_id from public.checkins c
      where c.user_id = new.user_id and c.checkin_date = new.checkin_date;
  else
    new.checkin_date := coalesce(new.checkin_date, (new.started_at at time zone 'Asia/Jakarta')::date);
    if new.checkin_id is not null and not exists (
      select 1 from public.checkins c where c.user_id = new.user_id and c.id = new.checkin_id
        and c.checkin_date = new.checkin_date
    ) then
      raise exception 'The reaction test and check-in must have the same user and date' using errcode = '23503';
    end if;
  end if;
  return new;
end;
$$;
create trigger set_pvt_checkin_link before insert or update on public.pvt_results
  for each row execute function public.set_pvt_checkin_link();

create index pvt_user_device_history on public.pvt_results (user_id, device_kind, started_at desc)
  where device_type is null;
create index pvt_by_checkin on public.pvt_results (user_id, checkin_id) where checkin_id is not null;

create view public.model_pvt_results with (security_invoker = true) as
select id, user_id, checkin_id, checkin_date, started_at, duration_ms, device_kind,
  stimulus_count, valid_count, lapses, false_starts, median_rt_ms, mean_response_speed,
  performance_score, timing_fallbacks, stimulus_placement
from public.pvt_results where device_type is null;

create view public.phq4_results with (security_invoker = true) as
select id, user_id, recorded_at as taken_at, gad2_score as anxiety, phq2_score as depression,
  case when gad2_score >= 3 or phq2_score >= 3 then 'lanjut' else 'tidak_menonjol' end as outcome
from public.screenings;

create table public.block_logs (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.shifts (id) on delete cascade,
  hour smallint not null check (hour between 0 and 23),
  hours numeric not null check (hours > 0 and hours <= 24),
  level text check (level in ('sedikit', 'sedang', 'banyak')),
  orders integer check (orders >= 0),
  source text not null check (source in ('jeda', 'chat')),
  check (level is not null or orders is not null)
);
create index block_logs_by_shift on public.block_logs (shift_id);

create table public.eye_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  checkin_id uuid,
  quality text not null check (quality in ('ok', 'poor', 'insufficient')),
  source text check (source in ('blendshape', 'ear')),
  duration_ms numeric not null check (duration_ms >= 0 and duration_ms < 'Infinity'::numeric),
  valid_ratio numeric check (valid_ratio between 0 and 1),
  perclos numeric check (perclos between 0 and 1),
  mean_closure numeric check (mean_closure between 0 and 1),
  low_eyelid_ratio numeric check (low_eyelid_ratio between 0 and 1),
  droopy_ratio numeric check (droopy_ratio between 0 and 1),
  blink_count integer not null check (blink_count >= 0),
  blinks_per_minute numeric check (blinks_per_minute >= 0 and blinks_per_minute < 'Infinity'::numeric),
  mean_blink_ms numeric check (mean_blink_ms between 0 and duration_ms),
  long_blink_count integer not null check (long_blink_count between 0 and blink_count),
  long_closure_count integer not null check (long_closure_count >= 0),
  menyayu_ms numeric check (menyayu_ms between 0 and duration_ms),
  yawn_count integer not null check (yawn_count >= 0),
  nod_count integer not null check (nod_count >= 0),
  effective_fps numeric not null check (effective_fps >= 0 and effective_fps < 'Infinity'::numeric),
  fatigue_level text not null check (fatigue_level in ('tidak_ada_tanda', 'agak_lelah', 'lelah', 'tidak_terbaca')),
  created_at timestamptz not null default now(),
  foreign key (user_id, checkin_id) references public.checkins (user_id, id) on delete cascade
);
create index eye_metrics_history on public.eye_metrics (user_id, created_at desc);
create index eye_metrics_by_checkin on public.eye_metrics (user_id, checkin_id) where checkin_id is not null;

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  blocks jsonb not null check (jsonb_typeof(blocks) = 'array'),
  reasons text[] not null default '{}' check (array_position(reasons, null) is null),
  cap_hours numeric not null check (cap_hours between 0 and 24),
  source text not null check (source in ('auto', 'edited')),
  pikiran text check (pikiran in ('ringan', 'sedang', 'berat')),
  prediksi_pikiran_tinggi boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

create table public.pikiran_predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  for_date date not null,
  level text not null check (level in ('rendah', 'sedang', 'tinggi')),
  probability numeric,
  method text not null check (method in ('aturan', 'model')),
  factors text[] not null default '{}' check (
    array_position(factors, null) is null and factors <@ array['SUASANA_HATI_BERAT',
      'JAM_KERJA_PANJANG', 'JAM_KERJA_PANJANG_BERHARI', 'TIDUR_PENDEK', 'TANPA_LIBUR', 'BANYAK_PEMICU']::text[]
  ),
  created_at timestamptz not null default now(),
  unique (user_id, for_date),
  check ((method = 'aturan' and probability is null)
    or (method = 'model' and probability is not null and probability between 0 and 1))
);

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  type text not null check (type in ('cek_waras', 'pra_istirahat', 'istirahat_4_jam', 'pra_batas', 'jam_tidur')),
  sent_at timestamptz not null default now(),
  unique (user_id, date, type)
);

create table public.coping_choices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  trigger text not null check (trigger in ('order_sepi', 'akun_anyep', 'cemas_nunggu_order', 'pelanggan_marah',
    'macet_hujan', 'target_belum_tercapai', 'utang', 'keluarga', 'badan_sakit')),
  step_id text not null check (step_id ~ '^[a-z0-9_-]{1,50}$'),
  scheduled_at timestamptz,
  helpful text check (helpful in ('Membantu', 'Sedikit', 'Nggak', 'Nggak sempat'))
);
create index coping_choices_history on public.coping_choices (user_id, date desc);

create function public.require_model_health_consent()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.consents where user_id = new.user_id and purpose = 'health' and granted for share;
  if not found then
    raise exception 'Health storage consent required' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger eye_metrics_health_consent before insert or update on public.eye_metrics
  for each row execute function public.require_model_health_consent();
create trigger coping_choices_health_consent before insert or update on public.coping_choices
  for each row execute function public.require_model_health_consent();
create trigger predictions_health_consent before insert or update on public.pikiran_predictions
  for each row execute function public.require_model_health_consent();
create trigger model_pvt_health_consent before insert or update on public.pvt_results
  for each row when (new.device_type is null) execute function public.require_model_health_consent();

alter table public.block_logs enable row level security;
alter table public.eye_metrics enable row level security;
alter table public.plans enable row level security;
alter table public.pikiran_predictions enable row level security;
alter table public.notification_log enable row level security;
alter table public.coping_choices enable row level security;

revoke all on public.block_logs, public.eye_metrics, public.plans, public.pikiran_predictions,
  public.notification_log, public.coping_choices, public.model_driver_settings,
  public.model_checkins, public.model_pvt_results, public.phq4_results from public, anon, authenticated;
grant select, insert, update on public.block_logs, public.eye_metrics, public.coping_choices to authenticated;
grant select on public.plans, public.pikiran_predictions, public.notification_log to authenticated;
grant select on public.model_driver_settings, public.model_checkins, public.model_pvt_results,
  public.phq4_results to authenticated, service_role;
grant select on public.driver_settings, public.quiet_hours, public.shifts, public.breaks, public.checkins, public.pvt_results,
  public.screenings, public.consents to service_role;
grant update (granted) on public.consents to service_role;
grant select, insert, update on public.block_logs, public.eye_metrics, public.plans,
  public.pikiran_predictions, public.notification_log, public.coping_choices to service_role;

create policy block_logs_own on public.block_logs for all to authenticated
  using (exists (select 1 from public.shifts s where s.id = shift_id and s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.shifts s where s.id = shift_id and s.user_id = (select auth.uid())));
create policy eye_metrics_own on public.eye_metrics for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy coping_choices_own on public.coping_choices for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy plans_own_read on public.plans for select to authenticated using ((select auth.uid()) = user_id);
create policy predictions_own_read on public.pikiran_predictions for select to authenticated using ((select auth.uid()) = user_id);
create policy notification_log_own_read on public.notification_log for select to authenticated using ((select auth.uid()) = user_id);

revoke all on function public.touch_driver_settings(), public.default_shift_end_source(),
  public.set_pvt_checkin_link(), public.require_model_health_consent() from public, anon, authenticated;

commit;
