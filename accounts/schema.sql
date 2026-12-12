-- This project is independent of the guest site, Portau and feedback.
begin;
create table public.calculator_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  preferences jsonb not null default '{}'::jsonb,
  constraint bounded_settings check (
    jsonb_typeof(preferences) = 'object'
    and octet_length(preferences::text) <= 262144
    and preferences - array[
      'rc-pal','rc-pal-manual','riven-language-preference','codex-timezone-preference-v1',
      'codex-tools-default-page-v1','codex-hidden-tools-v1','codex-tool-order-v2',
      'codex-dashboard-v1','codex-dashboard-intro-v1',
      'codex-calcs-weekly-tracker-v1','codex-calcs-weekly-hidden-v1','codex-teshin-weekly-purchase-v1',
      'codex-circuit-mode-v1','codex-circuit-wishlist-v1','codex-calcs-relic-settings-v1',
      'codex-loadout-settings-v1','riven-calculator-saved-setups-v1',
      'codex-arbitrations-v1','codex-arbitrations-v1-configs','codex-arbitrations-v1-palette',
      'codex-fissure-favorites-v1','codex-bounties-v1','codex-bounties-v1-hidden'
    ]::text[] = '{}'::jsonb
  )
);
alter table public.calculator_settings enable row level security;
revoke all on public.calculator_settings from public, anon, authenticated, service_role;
grant select on public.calculator_settings to authenticated;
grant insert (preferences), update (preferences,revision) on public.calculator_settings to authenticated;

create policy read_own on public.calculator_settings for select to authenticated
  using ((select auth.uid()) = user_id);
create policy create_own on public.calculator_settings for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy change_own on public.calculator_settings for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
commit;
