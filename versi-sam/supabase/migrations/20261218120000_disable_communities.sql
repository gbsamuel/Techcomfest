begin;

revoke all on table public.communities, public.community_members from public, anon, authenticated;
revoke execute on function public.join_community_by_code(text), public.community_weekly_stats(uuid, date)
  from public, anon, authenticated;

commit;
