-- push-due (service role) reads each owner's nag_count / nag_gap. user_profiles had no grant for
-- service_role, so the function fell back to the defaults (2 extra nags, 10 minutes apart).
grant select (user_id, nag_count, nag_gap) on public.user_profiles to service_role;
