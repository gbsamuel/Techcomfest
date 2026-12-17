begin;

insert into auth.users (id, email) values
  ('5469cab8-374b-4c42-9880-d97507a438f0', 'jadwal-a@example.test'),
  ('b27a8977-bbf9-4ffb-ab0a-3a18c23ff9a5', 'jadwal-b@example.test');

insert into public.consents (user_id, purpose, granted)
values ('5469cab8-374b-4c42-9880-d97507a438f0', 'health', true);

set local role service_role;
do $$
declare
  v_owner uuid := '5469cab8-374b-4c42-9880-d97507a438f0';
  v_day date := date '2026-12-18';
  v_plan jsonb := '{"blocks":[],"reasons":[],"cap_hours":8,"pikiran":"ringan","prediksi_pikiran_tinggi":false}';
  v_pred jsonb := '{"level":"rendah","method":"aturan","probability":null,"factors":[]}';
  v_rev timestamptz;
begin
  if public.save_jadwal_waras('b27a8977-bbf9-4ffb-ab0a-3a18c23ff9a5', v_day, now(), v_plan, v_pred) then
    raise exception 'Accepted a save without health consent';
  end if;
  if not public.save_jadwal_waras(v_owner, v_day, now(), v_plan, v_pred) then
    raise exception 'Could not save schedule and prediction';
  end if;

  v_rev := (select updated_at from public.plans where user_id = v_owner and date = v_day);
  if not public.save_jadwal_waras(v_owner, v_day, now(), v_plan, null, v_rev) then
    raise exception 'Could not save an edit with the current revision';
  end if;
  if public.save_jadwal_waras(v_owner, v_day, now(), v_plan, null, v_rev) then
    raise exception 'Accepted an edit with a stale revision';
  end if;

  perform public.save_jadwal_waras(v_owner, v_day, now() + interval '1 minute',
    jsonb_set(v_plan, '{cap_hours}', '6'), jsonb_set(v_pred, '{level}', '"tinggi"'));
  perform public.save_jadwal_waras(v_owner, v_day, now(), v_plan, v_pred);
  if not exists (select 1 from public.plans where user_id = v_owner and source = 'edited' and cap_hours = 8) then
    raise exception 'Automatic job overwrote an edited plan';
  end if;
  if (select count(*) from public.pikiran_predictions where user_id = v_owner and for_date = v_day) <> 1
    or not exists (select 1 from public.pikiran_predictions where user_id = v_owner and level = 'tinggi') then
    raise exception 'Retry duplicated or replaced the latest prediction';
  end if;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b27a8977-bbf9-4ffb-ab0a-3a18c23ff9a5', true);

do $$
begin
  if exists (select 1 from public.plans where user_id = '5469cab8-374b-4c42-9880-d97507a438f0')
    or exists (select 1 from public.pikiran_predictions where user_id = '5469cab8-374b-4c42-9880-d97507a438f0') then
    raise exception 'An unrelated account can read the schedule or prediction';
  end if;
  begin
    perform public.save_jadwal_waras(auth.uid(), current_date, now(), null, null);
    raise exception 'An authenticated client called the server-only RPC';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;

select 'PASS' as jadwal_waras;
