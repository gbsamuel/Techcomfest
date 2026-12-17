begin;

alter table public.plans add column updated_at timestamptz not null default now();

create function public.save_jadwal_waras(
  p_user_id uuid,
  p_date date,
  p_generated_at timestamptz,
  p_plan jsonb,
  p_prediction jsonb,
  p_expected_update timestamptz default null
)
returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  if p_plan is null and p_prediction is null then return false; end if;

  perform 1 from public.consents
  where user_id = p_user_id and purpose = 'health' and granted for share;
  if not found then return false; end if;

  if p_expected_update is not null then
    update public.plans
    set blocks = p_plan -> 'blocks',
      reasons = array(select jsonb_array_elements_text(p_plan -> 'reasons')),
      cap_hours = (p_plan ->> 'cap_hours')::numeric,
      source = 'edited',
      pikiran = p_plan ->> 'pikiran',
      prediksi_pikiran_tinggi = (p_plan ->> 'prediksi_pikiran_tinggi')::boolean,
      updated_at = clock_timestamp()
    where user_id = p_user_id and date = p_date and updated_at = p_expected_update;
    if not found then return false; end if;
  elsif p_plan is not null then
    insert into public.plans (user_id, date, blocks, reasons, cap_hours, source, pikiran,
      prediksi_pikiran_tinggi, created_at)
    values (p_user_id, p_date, p_plan -> 'blocks', array(select jsonb_array_elements_text(p_plan -> 'reasons')),
      (p_plan ->> 'cap_hours')::numeric, 'auto', p_plan ->> 'pikiran',
      (p_plan ->> 'prediksi_pikiran_tinggi')::boolean, p_generated_at)
    on conflict (user_id, date) do update set blocks = excluded.blocks, reasons = excluded.reasons,
      cap_hours = excluded.cap_hours, pikiran = excluded.pikiran,
      prediksi_pikiran_tinggi = excluded.prediksi_pikiran_tinggi, created_at = excluded.created_at,
      updated_at = clock_timestamp()
    where plans.source = 'auto' and plans.created_at < excluded.created_at;
  end if;

  if p_prediction is not null then
    insert into public.pikiran_predictions (user_id, for_date, level, method, probability, factors, created_at)
    values (p_user_id, p_date, p_prediction ->> 'level', p_prediction ->> 'method',
      (p_prediction ->> 'probability')::numeric, array(select jsonb_array_elements_text(p_prediction -> 'factors')),
      p_generated_at)
    on conflict (user_id, for_date) do update set level = excluded.level, method = excluded.method,
      probability = excluded.probability, factors = excluded.factors, created_at = excluded.created_at
    where pikiran_predictions.created_at < excluded.created_at;
  end if;

  return true;
end;
$$;

revoke all on function public.save_jadwal_waras(uuid, date, timestamptz, jsonb, jsonb, timestamptz)
  from public, anon, authenticated;
grant execute on function public.save_jadwal_waras(uuid, date, timestamptz, jsonb, jsonb, timestamptz)
  to service_role;

commit;
