# pgTAP tests

Run with `npm run test:db` (local Supabase must be running). Each file is one transaction that ends in `rollback`.

## RLS matrix (DEVELOPMENT-PLAN §3.2)

Every table in `public` needs tests for **anon, teacher, student A (owner), student B (other), inactive user** × **select, insert, update, delete**, and a marker line in the test file:

```sql
-- rls-matrix: <table_name>
```

`npm run check:rls` (also in CI) fails when a table created in `supabase/migrations/` has no marker.

### Acting as a user

```sql
-- anon
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

-- signed-in user (auth.uid() reads "sub")
select set_config('request.jwt.claims', '{"sub":"<uuid>","role":"authenticated"}', true);
set local role authenticated;

-- back to the table owner (fixtures, effect checks)
reset role;
```

Create users by inserting into `auth.users`; the `on_auth_user_created` trigger makes their `profiles` row (always `student`). Make the teacher with `update public.profiles set role = 'teacher'` as the owner, exactly like the bootstrap script.

Fixed UUIDs used so far: teacher `f1111111-…`, student A `f2222222-…`, student B `f3333333-…`, inactive `f4444444-…` (see `010_profiles_students_rls.test.sql`). `supabase/seed.sql` is loaded before the tests (CI and `supabase db reset`), so never reuse seed ids or emails, and count only your own fixtures.

### What "denied" looks like

| Situation                                      | Result                                               |
| ---------------------------------------------- | ---------------------------------------------------- |
| No table privilege (anon; DELETE for everyone) | error `42501` → `throws_ok(..., '42501', null, ...)` |
| Privilege but no RLS policy for SELECT/UPDATE  | zero rows → `is_empty(...)`                          |
| Privilege but INSERT fails the policy          | error `42501`                                        |
| Trigger guard                                  | error `P0001`                                        |
