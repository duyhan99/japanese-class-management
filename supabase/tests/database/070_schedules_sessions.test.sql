-- Phase 5: weekly slots and lesson sessions — times (AC5.2, AC5.3), idempotent
-- generation (AC5.1), OD-33 overlap blocked, reschedule/cancel (AC5.4), close
-- side effect, student view (AC5.5), RLS matrix.
-- rls-matrix: class_schedules
-- rls-matrix: lesson_sessions
begin;
create extension if not exists pgtap with schema extensions;

select plan(49);

-- Fixtures (owner). Prefix fa… / ea…. Dates in 2030 (always future). 2030-01-07 is a Monday.
insert into auth.users (id, email, raw_user_meta_data) values
  ('fa111111-1111-4111-8111-111111111111', 't8@test.local', '{"display_name":"Cô"}'),
  ('fa222222-2222-4222-8222-222222222222', 'a8@test.local', '{"display_name":"A"}'),
  ('fa333333-3333-4333-8333-333333333333', 'b8@test.local', '{"display_name":"B"}'),
  ('fa444444-4444-4444-8444-444444444444', 'i8@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'fa111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'fa444444-4444-4444-8444-444444444444';
insert into public.students (id, profile_id, full_name, email) values
  ('eaa00000-0000-4000-8000-00000000000a', 'fa222222-2222-4222-8222-222222222222', 'A', 'a8@test.local'),
  ('eaa00000-0000-4000-8000-00000000000b', 'fa333333-3333-4333-8333-333333333333', 'B', 'b8@test.local'),
  ('eaa00000-0000-4000-8000-00000000000e', 'fa444444-4444-4444-8444-444444444444', 'I', 'i8@test.local');

insert into public.locations (id, name, address, map_url) values
  ('eabbbbbb-0000-4000-8000-00000000000b', 'Phòng EA', '1 Lê Lợi', 'https://maps.example.com/ea');
insert into public.classes (id, code, name) values
  ('eac00000-0000-4000-8000-000000000001', 'SCH-1', 'Lớp lịch 1'),
  ('eac00000-0000-4000-8000-000000000002', 'SCH-2', 'Lớp lịch 2'),
  ('eac00000-0000-4000-8000-000000000003', 'SCH-CLOSE', 'Sẽ đóng');
update public.classes set status = 'open' where id::text like 'eac00000-%';

-- A is active in SCH-1 from 2030-01-08; B had SCH-2 only in Jan 2030 (withdrawn, history).
insert into public.enrollments (student_id, class_id, source, start_date) values
  ('eaa00000-0000-4000-8000-00000000000a', 'eac00000-0000-4000-8000-000000000001', 'direct', '2030-01-08');
insert into public.enrollments (student_id, class_id, source, status, start_date, end_date, withdrawn_at) values
  ('eaa00000-0000-4000-8000-00000000000b', 'eac00000-0000-4000-8000-000000000002', 'direct', 'withdrawn', '2030-01-01', '2030-01-31', now());

-- Slot: Monday 18:00–19:30 for SCH-1 (2030).
insert into public.class_schedules (id, class_id, weekday, start_time, end_time, location_id, effective_from, effective_to) values
  ('ead00000-0000-4000-8000-000000000001', 'eac00000-0000-4000-8000-000000000001', 1, '18:00', '19:30', 'eabbbbbb-0000-4000-8000-00000000000b', '2030-01-01', '2030-01-31');

-- ---------------------------------------------------------------------------
-- 1–6: constraints (owner)
-- ---------------------------------------------------------------------------
select throws_ok($$ insert into public.class_schedules (class_id, weekday, start_time, end_time, location_id, effective_from) values ('eac00000-0000-4000-8000-000000000001', 1, '18:00', '18:00', 'eabbbbbb-0000-4000-8000-00000000000b', '2030-01-01') $$,
  '23514', null, 'slot end must be after start');
select throws_ok($$ insert into public.class_schedules (class_id, weekday, start_time, end_time, location_id, effective_from) values ('eac00000-0000-4000-8000-000000000001', 8, '18:00', '19:00', 'eabbbbbb-0000-4000-8000-00000000000b', '2030-01-01') $$,
  '23514', null, 'weekday is 1–7');
select throws_ok($$ insert into public.lesson_sessions (class_id, start_at, end_at, location_id) values ('eac00000-0000-4000-8000-000000000002', '2030-03-01 10:00+07', '2030-03-01 10:00+07', 'eabbbbbb-0000-4000-8000-00000000000b') $$,
  '23514', null, 'session end must be after start (AC5.3)');
select throws_ok($$ insert into public.lesson_sessions (class_id, start_at, end_at, location_id) values ('eac00000-0000-4000-8000-000000000002', '2030-03-01 06:00+07', '2030-03-01 18:01+07', 'eabbbbbb-0000-4000-8000-00000000000b') $$,
  '23514', null, 'a session longer than 12 h is rejected (AC5.3)');
select throws_ok($$ insert into public.lesson_sessions (class_id, start_at, end_at, location_id) values ('eac00000-0000-4000-8000-000000000002', '2030-03-01 23:00+07', '2030-03-02 00:30+07', 'eabbbbbb-0000-4000-8000-00000000000b') $$,
  '23514', null, 'a session crossing local midnight is rejected (E-13)');
select throws_ok($$ insert into public.lesson_sessions (class_id, start_at, end_at) values ('eac00000-0000-4000-8000-000000000002', '2030-03-01 10:00+07', '2030-03-01 11:00+07') $$,
  '23502', null, 'a session needs a location (AC5.3)');

-- ---------------------------------------------------------------------------
-- Teacher
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"fa111111-1111-4111-8111-111111111111","role":"authenticated"}';

-- 7–13: generation (AC5.1, AC5.2)
select is((select count(*)::int from public.generate_sessions('eac00000-0000-4000-8000-000000000001', '2030-01-01', '2030-01-31', true) where result = 'created'), 4,
  'preview: 4 Mondays in Jan 2030 within the slot range');
select is((select count(*)::int from public.lesson_sessions where class_id = 'eac00000-0000-4000-8000-000000000001'), 0,
  'the preview creates nothing');
select is((select count(*)::int from public.generate_sessions('eac00000-0000-4000-8000-000000000001', '2030-01-01', '2030-02-28', false) where result = 'created'), 4,
  'generation creates the sessions (slot ends 31/01)');
select is((select count(*)::int from public.generate_sessions('eac00000-0000-4000-8000-000000000001', '2030-01-01', '2030-02-28', false) where result = 'exists'), 4,
  'running it again creates no duplicates (AC5.1)');
select is((select count(*)::int from public.lesson_sessions where class_id = 'eac00000-0000-4000-8000-000000000001'), 4, 'still 4 sessions');
select is((select start_at from public.lesson_sessions where occurrence_date = '2030-01-07' and class_id = 'eac00000-0000-4000-8000-000000000001'),
  '2030-01-07 11:00:00+00'::timestamptz, 'Mon 18:00 local is stored as 11:00 UTC (AC5.2)');
select is((select end_at from public.lesson_sessions where occurrence_date = '2030-01-07' and class_id = 'eac00000-0000-4000-8000-000000000001'),
  '2030-01-07 12:30:00+00'::timestamptz, 'Mon 19:30 local is stored as 12:30 UTC (AC5.2)');

-- 14–19: OD-33 overlap blocked
select throws_ok($$ insert into public.lesson_sessions (class_id, start_at, end_at, location_id) values ('eac00000-0000-4000-8000-000000000002', '2030-01-07 19:00+07', '2030-01-07 20:00+07', 'eabbbbbb-0000-4000-8000-00000000000b') $$,
  '23P01', null, 'a session overlapping another class''s session is blocked (OD-33)');
select lives_ok($$ insert into public.lesson_sessions (id, class_id, start_at, end_at, location_id, topic) values ('eae00000-0000-4000-8000-000000000001', 'eac00000-0000-4000-8000-000000000002', '2030-01-07 19:30+07', '2030-01-07 21:00+07', 'eabbbbbb-0000-4000-8000-00000000000b', 'Học bù') $$,
  'back-to-back sessions are fine; teacher adds a one-off session (OD-09)');
insert into public.class_schedules (id, class_id, weekday, start_time, end_time, location_id, effective_from, effective_to) values
  ('ead00000-0000-4000-8000-000000000002', 'eac00000-0000-4000-8000-000000000002', 1, '19:00', '20:00', 'eabbbbbb-0000-4000-8000-00000000000b', '2030-01-01', '2030-01-14');
select is((select string_agg(occurrence_date::text || ':' || result, ',' order by occurrence_date) from public.generate_sessions('eac00000-0000-4000-8000-000000000002', '2030-01-01', '2030-01-31', false)),
  '2030-01-07:conflict,2030-01-14:conflict', 'generation skips and reports overlapping occurrences');
update public.lesson_sessions set status = 'cancelled', cancel_reason = 'Cô bận'
 where class_id = 'eac00000-0000-4000-8000-000000000001' and occurrence_date = '2030-01-14';
select is((select string_agg(occurrence_date::text || ':' || result, ',' order by occurrence_date) from public.generate_sessions('eac00000-0000-4000-8000-000000000002', '2030-01-01', '2030-01-31', false)),
  '2030-01-07:conflict,2030-01-14:created', 'a cancelled session frees its time');
select is((select cancelled_at is not null from public.lesson_sessions where class_id = 'eac00000-0000-4000-8000-000000000001' and occurrence_date = '2030-01-14'), true,
  'cancelling stamps the time');

-- 20–25: reschedule and cancel (AC5.4)
select lives_ok($$ update public.lesson_sessions set start_at = '2030-01-21 17:00+07', end_at = '2030-01-21 18:30+07' where class_id = 'eac00000-0000-4000-8000-000000000001' and occurrence_date = '2030-01-21' $$,
  'teacher reschedules a session');
select is((select original_start_at from public.lesson_sessions where class_id = 'eac00000-0000-4000-8000-000000000001' and occurrence_date = '2030-01-21'),
  '2030-01-21 11:00:00+00'::timestamptz, 'the original start is kept');
update public.lesson_sessions set start_at = '2030-01-21 16:00+07', end_at = '2030-01-21 17:30+07'
 where class_id = 'eac00000-0000-4000-8000-000000000001' and occurrence_date = '2030-01-21';
select is((select original_start_at from public.lesson_sessions where class_id = 'eac00000-0000-4000-8000-000000000001' and occurrence_date = '2030-01-21'),
  '2030-01-21 11:00:00+00'::timestamptz, 'a second reschedule keeps the first original start');
select throws_ok($$ update public.lesson_sessions set status = 'cancelled' where class_id = 'eac00000-0000-4000-8000-000000000001' and occurrence_date = '2030-01-28' $$,
  '23514', null, 'cancelling needs a reason (AC5.4)');
select throws_ok($$ update public.lesson_sessions set topic = 'x' where class_id = 'eac00000-0000-4000-8000-000000000001' and occurrence_date = '2030-01-14' $$,
  '55000', null, 'a cancelled session cannot change');
select is((select public.cancel_sessions_in_range('2030-01-28', '2030-01-28', '  Nghỉ   Tết ')), 1,
  'bulk cancel by date range (E-14)');

-- 26–29: delete only future scheduled sessions; history kept
select is_empty($$ delete from public.lesson_sessions where class_id = 'eac00000-0000-4000-8000-000000000001' and occurrence_date = '2030-01-14' returning 1 $$,
  'a cancelled session is not deleted (history)');
select isnt_empty($$ delete from public.lesson_sessions where id = 'eae00000-0000-4000-8000-000000000001' returning 1 $$,
  'a future scheduled session can be deleted (created by mistake)');
select throws_ok($$ delete from public.class_schedules where id = 'ead00000-0000-4000-8000-000000000001' $$,
  '42501', null, 'slots are never deleted (end them instead)');
select lives_ok($$ update public.class_schedules set is_active = false where id = 'ead00000-0000-4000-8000-000000000002' $$,
  'teacher ends a slot');

-- 30–33: closing a class
insert into public.lesson_sessions (class_id, start_at, end_at, location_id) values
  ('eac00000-0000-4000-8000-000000000003', '2030-02-04 08:00+07', '2030-02-04 09:00+07', 'eabbbbbb-0000-4000-8000-00000000000b');
select lives_ok($$ update public.classes set status = 'closed' where id = 'eac00000-0000-4000-8000-000000000003' $$, 'teacher closes a class');
select is((select status::text || '|' || cancel_reason from public.lesson_sessions where class_id = 'eac00000-0000-4000-8000-000000000003'),
  'cancelled|Lớp đã đóng', 'closing cancels the class''s future sessions');
select throws_ok($$ insert into public.lesson_sessions (class_id, start_at, end_at, location_id) values ('eac00000-0000-4000-8000-000000000003', '2030-02-05 08:00+07', '2030-02-05 09:00+07', 'eabbbbbb-0000-4000-8000-00000000000b') $$,
  '55000', null, 'no new session for a closed class');
select throws_ok($$ select * from public.generate_sessions('eac00000-0000-4000-8000-000000000003', '2030-01-01', '2030-01-31', false) $$,
  '55000', null, 'no generation for a closed class');

-- 34: audit
select ok((select count(*) from public.audit_logs where table_name = 'lesson_sessions' and actor_id = 'fa111111-1111-4111-8111-111111111111') >= 5,
  'session changes are audited');

-- ---------------------------------------------------------------------------
-- Student A: no table access; own sessions through get_my_sessions (AC5.5)
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fa222222-2222-4222-8222-222222222222","role":"authenticated"}';
-- 35–41
select is((select count(*)::int from public.lesson_sessions), 0, 'student A reads no session rows directly');
select is((select count(*)::int from public.class_schedules), 0, 'student A reads no slots');
select throws_ok($$ insert into public.lesson_sessions (class_id, start_at, end_at, location_id) values ('eac00000-0000-4000-8000-000000000001', '2030-04-01 08:00+07', '2030-04-01 09:00+07', 'eabbbbbb-0000-4000-8000-00000000000b') $$,
  '42501', null, 'student A cannot create a session');
select is((select string_agg(to_char(start_at at time zone 'Asia/Ho_Chi_Minh', 'MM-DD HH24:MI') || ' ' || status::text, ', ' order by start_at)
           from public.get_my_sessions('2030-01-01', '2030-01-31') where class_code = 'SCH-1'),
  '01-14 18:00 cancelled, 01-21 16:00 scheduled, 01-28 18:00 cancelled',
  'A sees SCH-1 sessions from the enrollment start on, with cancelled ones (not 07/01)');
select is((select location_name || '|' || location_map_url from public.get_my_sessions('2030-01-01', '2030-01-31') limit 1),
  'Phòng EA|https://maps.example.com/ea', 'the location is shown');
select is((select count(*)::int from public.get_my_sessions('2030-01-01', '2030-01-31') where class_code <> 'SCH-1'), 0,
  'A sees no session of a class they are not in (AC5.5)');
select throws_ok($$ select * from public.generate_sessions('eac00000-0000-4000-8000-000000000001', '2030-01-01', '2030-01-31', true) $$,
  '42501', null, 'student A cannot generate sessions');

-- Student B: withdrawn history window (OD-08)
set local request.jwt.claims = '{"sub":"fa333333-3333-4333-8333-333333333333","role":"authenticated"}';
-- 42–45
select is((select count(*)::int from public.get_my_sessions('2030-01-01', '2030-03-31') where class_code = 'SCH-2'), 1,
  'B sees SCH-2 sessions only within the past enrollment');
select is((select count(*)::int from public.get_my_sessions('2030-01-01', '2030-03-31') where class_code = 'SCH-1'), 0,
  'B sees nothing of SCH-1');
select is_empty($$ update public.lesson_sessions set topic = 'hack' returning 1 $$, 'student B updates no session');
select throws_ok($$ select public.cancel_sessions_in_range('2030-01-01', '2030-12-31', 'x') $$,
  '42501', null, 'student B cannot cancel sessions');

-- Inactive user
set local request.jwt.claims = '{"sub":"fa444444-4444-4444-8444-444444444444","role":"authenticated"}';
-- 46–47
select is((select count(*)::int from public.lesson_sessions) + (select count(*)::int from public.class_schedules), 0,
  'inactive user reads nothing');
select throws_ok($$ select * from public.get_my_sessions('2030-01-01', '2030-01-31') $$,
  '42501', null, 'inactive user gets no sessions');

-- Anon
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
-- 48–50
select throws_ok($$ select count(*) from public.lesson_sessions $$, '42501', null, 'anon cannot read sessions');
select throws_ok($$ select count(*) from public.class_schedules $$, '42501', null, 'anon cannot read slots');
select throws_ok($$ select * from public.get_my_sessions('2030-01-01', '2030-01-31') $$,
  '42501', null, 'anon cannot call get_my_sessions');

select * from finish();
rollback;
