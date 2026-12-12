-- Only temporary test identities. Roll back the tally and every other test change.
begin;
select set_config('test.v9user',gen_random_uuid()::text,true) is not null,
       set_config('test.v9session',gen_random_uuid()::text,true) is not null,
       set_config('test.original',public.total_accounts_created()::text,true) is not null;
insert into auth.users(id,email_confirmed_at,is_anonymous) values (current_setting('test.v9user')::uuid,now(),false);
insert into auth.sessions(id,user_id,created_at,updated_at) values
(current_setting('test.v9session')::uuid,current_setting('test.v9user')::uuid,now(),now());
insert into public.calculator_settings(user_id) values(current_setting('test.v9user')::uuid);
set local role anon;
do $$
begin
  if public.total_accounts_created() is distinct from current_setting('test.original')::bigint+1
     or has_function_privilege('anon','public.delete_my_calculator_account(text)','execute')
     or has_function_privilege('anon','codex_private.remove_current_account(text)','execute')
     or has_table_privilege('anon','codex_private.registrations','update') then raise exception 'guest access'; end if;
end $$;
set local role authenticated;
do $$
declare
  claims jsonb := jsonb_build_object('sub',current_setting('test.v9user'),'session_id',current_setting('test.v9session'),
    'role','authenticated','is_anonymous',false,'amr','[{"method":"oauth"}]'::jsonb,
    'app_metadata','{"providers":["discord"]}'::jsonb);
begin
  perform set_config('request.jwt.claims',(claims-'amr')::text,true);
  if public.delete_my_calculator_account('DELETE') then raise exception 'missing oauth';end if;
  perform set_config('request.jwt.claims',(claims||jsonb_build_object('session_id',gen_random_uuid()))::text,true);
  if public.delete_my_calculator_account('DELETE') then raise exception 'wrong session';end if;
  perform set_config('request.jwt.claims',claims::text,true);
  if public.delete_my_calculator_account(null) or public.delete_my_calculator_account('no') then raise exception 'no confirmation';end if;
  if not public.delete_my_calculator_account('DELETE') then raise exception 'owner failed';end if;
  if public.delete_my_calculator_account('DELETE') then raise exception 'replay';end if;
end $$;
reset role;
do $$ begin
  if exists(select 1 from auth.users where id=current_setting('test.v9user')::uuid)
     or exists(select 1 from auth.sessions where user_id=current_setting('test.v9user')::uuid)
     or exists(select 1 from public.calculator_settings where user_id=current_setting('test.v9user')::uuid)
     or public.total_accounts_created() is distinct from current_setting('test.original')::bigint+1
  then raise exception 'cascade or count error';end if;
end $$;
select 'Account removal, permissions, cascade and lifetime tally passed' as checks;
rollback;
