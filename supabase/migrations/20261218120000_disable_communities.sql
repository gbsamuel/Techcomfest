begin;

-- Keep existing records while removing access through the application API.
revoke all on table public.communities, public.community_members from public, anon, authenticated;
revoke insert (owner_id, name) on public.communities from public, anon, authenticated;
revoke execute on function public.join_community(uuid), public.community_weekly_work(uuid)
  from public, anon, authenticated;

commit;
