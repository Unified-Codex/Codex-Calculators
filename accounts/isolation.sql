-- No logins, passwords or emails. Roll back all test identities and data.
begin;
select set_config('test.one',gen_random_uuid()::text,true) is not null,
       set_config('test.two',gen_random_uuid()::text,true) is not null;
insert into auth.users (id) values (current_setting('test.one')::uuid),(current_setting('test.two')::uuid);
set local role authenticated;
do $test$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub',current_setting('test.one'),
    'amr','[{"method":"oauth"}]'::jsonb,'is_anonymous',false,
    'app_metadata','{"providers":["google"]}'::jsonb)::text,true);
  insert into public.calculator_settings (preferences) values ('{"rc-pal":"gold"}');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('test.two'),
    'amr','[{"method":"oauth"}]'::jsonb,'is_anonymous',false,
    'app_metadata','{"providers":["discord"]}'::jsonb)::text,true);
  if exists(select from public.calculator_settings) then raise exception 'Foreign read'; end if;
  update public.calculator_settings set preferences='{}';
  if found then raise exception 'Foreign update'; end if;
  begin
    insert into public.calculator_settings (user_id,preferences) values (current_setting('test.one')::uuid,'{}');
    raise exception 'Foreign insert';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.calculator_settings (preferences) values ('{"portau":true}');
    raise exception 'Unexpected field';
  exception when check_violation then null; end;
  insert into public.calculator_settings (preferences) values ('{}');
  update public.calculator_settings set preferences='{"rc-pal":"red"}',revision=gen_random_uuid();
  if not found then raise exception 'Self update failed'; end if;
  begin
    update public.calculator_settings set user_id=current_setting('test.one')::uuid;
    raise exception 'Ownership transfer';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('test.one'),
    'amr','[{"method":"oauth"}]'::jsonb,'is_anonymous',false,
    'app_metadata','{"providers":["google","discord"]}'::jsonb)::text,true);
  if (select count(*) from public.calculator_settings) <> 1 or
     (select preferences->>'rc-pal' from public.calculator_settings) <> 'gold'
  then raise exception 'Isolation failure'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('test.one'),
    'amr','[{"method":"password"}]'::jsonb,'is_anonymous',false,
    'app_metadata','{"providers":["google"]}'::jsonb)::text,true);
  if exists(select from public.calculator_settings) then raise exception 'Non-OAuth read'; end if;
  update public.calculator_settings set preferences='{}';
  if found then raise exception 'Non-OAuth write'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('test.one'),
    'amr','[{"method":"oauth"}]'::jsonb,'is_anonymous',false,
    'app_metadata','{"providers":["other"]}'::jsonb,
    'user_metadata','{"providers":["google"]}'::jsonb)::text,true);
  if exists(select from public.calculator_settings) then raise exception 'Unexpected provider'; end if;
end
$test$;
set local role anon;
do $test$
begin
  begin
    perform 1 from public.calculator_settings;
    raise exception 'Guest read';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.calculator_settings (preferences) values ('{}');
    raise exception 'Guest insert';
  exception when insufficient_privilege then null; end;
end
$test$;
reset role;
select 'OAuth-only checks, owner read/write, cross-account isolation, guest denial and field restriction passed' as checks;
rollback;
