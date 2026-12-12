-- Add after schema.sql. Permissive ownership policies still apply to every action.
-- Use the signed authentication method and provider list, never user_metadata.
create policy social_sessions_only on public.calculator_settings
  as restrictive for all to authenticated
  using (
    (select auth.jwt() -> 'amr' @> '[{"method":"oauth"}]'::jsonb
      and auth.jwt() -> 'app_metadata' -> 'providers' ?| array['google','discord']
      and auth.jwt() ->> 'is_anonymous' = 'false')
  );
