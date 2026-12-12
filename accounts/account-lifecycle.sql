-- Run in one migration. No user identifiers are stored in the lifetime counter.
create schema codex_private;
revoke all on schema codex_private from public, anon, authenticated;
grant usage on schema codex_private to anon, authenticated;
create table codex_private.registrations (
  singleton boolean primary key check (singleton),
  total bigint not null check (total>=0)
);
revoke all on codex_private.registrations from public, anon, authenticated;
alter table codex_private.registrations enable row level security;

create function codex_private.count_signup() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update codex_private.registrations set total=total+1 where singleton;
  return new;
end;
$$;
revoke all on function codex_private.count_signup() from public, anon, authenticated;
-- Serialize the initial snapshot and trigger installation against concurrent signups.
create trigger codex_signup after insert on auth.users
  for each row execute function codex_private.count_signup();
insert into codex_private.registrations select true,count(*) from auth.users;

grant select(total) on codex_private.registrations to anon, authenticated;
create policy read_aggregate on codex_private.registrations for select to anon, authenticated using (true);
create function public.total_accounts_created() returns bigint
language sql stable security invoker set search_path='' as $$
  select total from codex_private.registrations
$$;
revoke all on function public.total_accounts_created() from public, anon, authenticated;
grant execute on function public.total_accounts_created() to anon, authenticated;

-- Only the owner can delete. The caller supplies no ID, email or provider.
create function codex_private.remove_current_account(confirmation text) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  subject uuid := auth.uid();
  claims jsonb := auth.jwt();
begin
  if confirmation is distinct from 'DELETE' or subject is null or
     (claims ->> 'role') is distinct from 'authenticated' or
     (claims ->> 'is_anonymous') is distinct from 'false' or
     (claims->'amr' @> '[{"method":"oauth"}]'::jsonb) is not true or
     (claims->'app_metadata'->'providers' ?| array['google','discord']) is not true then
    return false;
  end if;
  delete from auth.users u where u.id=subject and u.email_confirmed_at is not null
    and not u.is_anonymous and exists (
      select 1 from auth.sessions s where s.id=(claims->>'session_id')::uuid
      and s.user_id=subject and s.created_at>=now()-interval '10 minutes'
      and (s.not_after is null or s.not_after>now())
    );
  return found;
end;
$$;
revoke all on function codex_private.remove_current_account(text) from public, anon, authenticated;
grant execute on function codex_private.remove_current_account(text) to authenticated;
create function public.delete_my_calculator_account(confirmation text) returns boolean
language sql security invoker set search_path='' as $$
  select codex_private.remove_current_account(confirmation)
$$;
revoke all on function public.delete_my_calculator_account(text) from public, anon, authenticated;
grant execute on function public.delete_my_calculator_account(text) to authenticated;
