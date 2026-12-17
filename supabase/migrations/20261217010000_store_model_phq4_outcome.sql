begin;

alter table public.screenings
  add column outcome text check (outcome in ('lanjut', 'tidak_menonjol'));

create or replace view public.phq4_results with (security_invoker = true) as
select id, user_id, recorded_at as taken_at, gad2_score as anxiety, phq2_score as depression,
  outcome
from public.screenings;

create function public.record_phq4(p_gad2_score smallint, p_phq2_score smallint, p_outcome text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_at timestamptz;
begin
  if v_user is null then return 'unauthenticated'; end if;
  if p_gad2_score is null or p_gad2_score not between 0 and 6
    or p_phq2_score is null or p_phq2_score not between 0 and 6 then return 'invalid_score'; end if;
  if p_outcome is not null and p_outcome not in ('lanjut', 'tidak_menonjol') then return 'invalid_outcome'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('phq4:' || v_user::text, 0));
  perform 1 from public.consents where user_id = v_user and purpose = 'health' and granted for share;
  if not found then return 'consent_required'; end if;

  v_at := pg_catalog.clock_timestamp();
  if exists (
    select 1 from public.screenings where user_id = v_user and recorded_at > v_at - interval '14 days'
  ) then return 'too_soon'; end if;

  insert into public.screenings (user_id, recorded_at, gad2_score, phq2_score, outcome)
  values (v_user, v_at, p_gad2_score, p_phq2_score, p_outcome);
  return 'saved';
end;
$$;

revoke all on function public.record_phq4(smallint, smallint, text) from public, anon, authenticated;
grant execute on function public.record_phq4(smallint, smallint, text) to authenticated;

create or replace function public.record_phq4(p_gad2_score smallint, p_phq2_score smallint)
returns text language sql security invoker set search_path = '' as $$
  select public.record_phq4(p_gad2_score, p_phq2_score, null::text);
$$;

commit;
