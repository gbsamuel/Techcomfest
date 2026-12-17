begin;

insert into auth.users (id, email) values
  ('ea9be894-2372-49a7-b441-2d7795867545', 'model-contract-a@example.test'),
  ('c94000eb-fac3-43d8-8629-52cade4b5a0f', 'model-contract-b@example.test');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'ea9be894-2372-49a7-b441-2d7795867545', true);

do $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_checkin uuid;
  v_hours integer[];
begin
  perform public.save_driver_settings(array['grab'], 480::smallint, time '06:30', time '22:00', time '02:00');
  v_hours := (select quiet_hours from public.model_driver_settings);
  if v_hours is distinct from array[0, 1, 22, 23] then raise exception 'Quiet hours across midnight'; end if;

  update public.quiet_hours set starts_at = null, ends_at = null, hours = array[18, 12, 18]::smallint[];
  perform public.save_driver_settings(array['grab'], null, time '06:30', null, null);
  v_hours := (select quiet_hours from public.model_driver_settings where daily_limit_hours is null);
  if v_hours is distinct from array[12, 18] then raise exception 'Discrete hours or disabled limit'; end if;

  insert into public.checkins (user_id, checkin_date, sleep_hours, sleepiness, mood, health_consent_at)
  values (v_user, v_today, 7, 4, 'terbebani', now()) returning id into v_checkin;
  if not exists (select 1 from public.model_checkins where id = v_checkin and kss is null) then
    raise exception 'Legacy KSS was treated as a 1–9 score';
  end if;
  update public.checkins set scale_version = 2, sleepiness = 6, mood = null,
    triggers = array['keuangan_keluarga', 'cemas_order', 'cemas_nunggu_order'] where id = v_checkin;
  if not exists (select 1 from public.model_checkins where id = v_checkin and kss = 6
    and mood is null and triggers = array['cemas_nunggu_order']) then
    raise exception 'Model check-in projection';
  end if;

  insert into public.pvt_results (user_id, checkin_date, device_type, median_ms, lapse_count, attempt_count, false_starts)
  values (v_user, v_today, 'pointer', 450, 0, 10, 0);
  insert into public.pvt_results (user_id, checkin_date, device_type, median_ms, lapse_count, attempt_count, false_starts)
  values (v_user, v_today, 'pointer', 460, 0, 10, 0)
  on conflict (user_id, checkin_date, device_type) do update set median_ms = excluded.median_ms;
  if not exists (select 1 from public.pvt_results where checkin_id = v_checkin and median_ms = 460) then
    raise exception 'Legacy reaction upsert';
  end if;
  if exists (select 1 from public.model_pvt_results) then
    raise exception 'Legacy pointer result leaked into model baseline';
  end if;

  begin
    insert into public.coping_choices (user_id, date, trigger, step_id) values (v_user, v_today, 'order_sepi', 'napas');
    raise exception 'Missing consent was accepted' using errcode = '22023';
  exception when sqlstate 'P0001' then null;
  end;

  insert into public.consents (user_id, purpose, granted) values (v_user, 'health', true);
  insert into public.pvt_results (user_id, checkin_id, started_at, duration_ms, device_kind,
    stimulus_count, valid_count, lapses, false_starts, timing_fallbacks, stimulus_placement)
  values (v_user, v_checkin, now(), 180000.125, 'mouse', 10, 10, 0, 0, 0, 'random');
  if not exists (select 1 from public.model_pvt_results where checkin_id = v_checkin and device_kind = 'mouse') then
    raise exception 'Model reaction result is missing';
  end if;

  insert into public.eye_metrics (user_id, checkin_id, quality, duration_ms, blink_count, long_blink_count,
    long_closure_count, yawn_count, nod_count, effective_fps, fatigue_level, menyayu_ms)
  values (v_user, v_checkin, 'ok', 50000.4, 9, 1, 0, 0, 0, 29.6, 'agak_lelah', 15000);
  insert into public.coping_choices (user_id, date, trigger, step_id) values (v_user, v_today, 'order_sepi', 'napas');

  if public.record_phq4(3::smallint, 1::smallint, 'belum_lengkap') <> 'invalid_outcome' then
    raise exception 'PHQ-4 accepted an incomplete outcome';
  end if;
  -- Supply a different outcome to ensure the view reads the stored result without recalculating it.
  if public.record_phq4(3::smallint, 1::smallint, 'tidak_menonjol') <> 'saved' then
    raise exception 'PHQ-4 write';
  end if;
  if not exists (select 1 from public.phq4_results where outcome = 'tidak_menonjol' and anxiety = 3) then
    raise exception 'PHQ-4 outcome from the model was not preserved';
  end if;
  if public.record_phq4(0::smallint, 0::smallint) <> 'too_soon' then raise exception 'PHQ-4 interval'; end if;

  begin
    insert into public.plans (user_id, date, blocks, cap_hours, source) values (v_user, v_today, '[]', 8, 'edited');
    raise exception 'Authenticated client wrote a server-only plan';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', 'c94000eb-fac3-43d8-8629-52cade4b5a0f', true);
  if exists (select 1 from public.model_driver_settings) or exists (select 1 from public.model_checkins)
    or exists (select 1 from public.model_pvt_results) or exists (select 1 from public.phq4_results)
    or exists (select 1 from public.eye_metrics) or exists (select 1 from public.coping_choices) then
    raise exception 'Account B can read data belonging to account A';
  end if;

  insert into public.consents (user_id, purpose, granted) values (auth.uid(), 'health', true);
  if public.record_phq4(2::smallint, 1::smallint) <> 'saved' then raise exception 'Legacy PHQ-4 write'; end if;
  if not exists (select 1 from public.phq4_results where outcome is null and anxiety = 2) then
    raise exception 'Legacy PHQ-4 result must have no model outcome';
  end if;
  begin
    insert into public.eye_metrics (user_id, checkin_id, quality, duration_ms, blink_count, long_blink_count,
      long_closure_count, yawn_count, nod_count, effective_fps, fatigue_level)
    values (auth.uid(), v_checkin, 'insufficient', 0, 0, 0, 0, 0, 0, 0, 'tidak_terbaca');
    raise exception 'Account B attached a result to the check-in of account A';
  exception when foreign_key_violation then null;
  end;
end $$;

reset role;
set local role service_role;
insert into public.plans (user_id, date, blocks, cap_hours, source)
values ('ea9be894-2372-49a7-b441-2d7795867545', current_date, '[]', 8, 'auto');
insert into public.pikiran_predictions (user_id, for_date, level, method)
values ('ea9be894-2372-49a7-b441-2d7795867545', current_date, 'rendah', 'aturan');
insert into public.notification_log (user_id, date, type)
values ('ea9be894-2372-49a7-b441-2d7795867545', current_date, 'pra_istirahat');

do $$
begin
  begin
    insert into public.notification_log (user_id, date, type)
    values ('ea9be894-2372-49a7-b441-2d7795867545', current_date, 'pra_istirahat');
    raise exception 'A duplicate daily notification log was accepted';
  exception when unique_violation then null;
  end;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c94000eb-fac3-43d8-8629-52cade4b5a0f', true);
do $$
begin
  if exists (select 1 from public.plans) or exists (select 1 from public.pikiran_predictions)
    or exists (select 1 from public.notification_log) then
    raise exception 'Account B can read scheduled data belonging to account A';
  end if;
end $$;

reset role;
delete from auth.users where id = 'ea9be894-2372-49a7-b441-2d7795867545';

do $$
begin
  if exists (select 1 from public.eye_metrics where user_id = 'ea9be894-2372-49a7-b441-2d7795867545')
    or exists (select 1 from public.pvt_results where user_id = 'ea9be894-2372-49a7-b441-2d7795867545')
    or exists (select 1 from public.screenings where user_id = 'ea9be894-2372-49a7-b441-2d7795867545') then
    raise exception 'Account deletion left linked health data';
  end if;
end $$;

rollback;

select 'PASS' as model_data_contract;
