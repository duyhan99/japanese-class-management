-- Phase 8d: grades and feedback (OD-11, AC8.4) — grade_submission() rules,
-- hidden until release_results(), resubmission lock and reopen, max-score
-- guard, role checks, erasure.
begin;
create extension if not exists pgtap with schema extensions;

select plan(33);

-- Fixtures (owner). Users cb…, data db…. A: active in GRD-1. B: active in
-- GRD-2. I: inactive login.
insert into auth.users (id, email, raw_user_meta_data) values
  ('cb111111-1111-4111-8111-111111111111', 't14@test.local', '{"display_name":"Cô"}'),
  ('cb222222-2222-4222-8222-222222222222', 'a14@test.local', '{"display_name":"A"}'),
  ('cb333333-3333-4333-8333-333333333333', 'b14@test.local', '{"display_name":"B"}'),
  ('cb444444-4444-4444-8444-444444444444', 'i14@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'cb111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'cb444444-4444-4444-8444-444444444444';
insert into public.students (id, profile_id, full_name, email) values
  ('dba00000-0000-4000-8000-00000000000a', 'cb222222-2222-4222-8222-222222222222', 'A', 'a14@test.local'),
  ('dba00000-0000-4000-8000-00000000000b', 'cb333333-3333-4333-8333-333333333333', 'B', 'b14@test.local');
insert into public.classes (id, code, name) values
  ('dbc00000-0000-4000-8000-000000000001', 'GRD-1', 'Lớp chấm 1'),
  ('dbc00000-0000-4000-8000-000000000002', 'GRD-2', 'Lớp chấm 2');
update public.classes set status = 'open' where id::text like 'dbc00000-%';
insert into public.enrollments (student_id, class_id, source, start_date) values
  ('dba00000-0000-4000-8000-00000000000a', 'dbc00000-0000-4000-8000-000000000001', 'direct', '2030-01-01'),
  ('dba00000-0000-4000-8000-00000000000b', 'dbc00000-0000-4000-8000-000000000002', 'direct', '2030-01-01');
-- S scored (max 10), F feedback-only, D draft.
insert into public.assignments (id, class_id, title, status, max_score) values
  ('dbd00000-0000-4000-8000-0000000000a1', 'dbc00000-0000-4000-8000-000000000001', 'Có điểm', 'published', 10),
  ('dbd00000-0000-4000-8000-0000000000a2', 'dbc00000-0000-4000-8000-000000000001', 'Nhận xét', 'published', null),
  ('dbd00000-0000-4000-8000-0000000000a3', 'dbc00000-0000-4000-8000-000000000001', 'Nháp', 'draft', 10);

-- A submits both (note only).
set local role authenticated;
set local request.jwt.claims = '{"sub":"cb222222-2222-4222-8222-222222222222","role":"authenticated"}';
select public.submit_assignment('dbd00000-0000-4000-8000-0000000000a1', 'Bài của em', '[]');
select public.submit_assignment('dbd00000-0000-4000-8000-0000000000a2', 'Bài nhận xét', '[]');
reset role;
create temp table ids as
  select (select id from public.submissions where assignment_id = 'dbd00000-0000-4000-8000-0000000000a1') as s1,
         (select id from public.submissions where assignment_id = 'dbd00000-0000-4000-8000-0000000000a2') as s2;
grant select on ids to authenticated, anon;

-- ---------------------------------------------------------------------------
-- teacher: grading rules
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"cb111111-1111-4111-8111-111111111111","role":"authenticated"}';
select throws_ok($$ select public.grade_submission((select s1 from ids), 10.5, null) $$,
  '22023', null, 'a score above the maximum is refused');
select throws_ok($$ select public.grade_submission((select s1 from ids), -1, null) $$,
  '22023', null, 'a negative score is refused');
select throws_ok($$ select public.grade_submission((select s1 from ids), null, 'Tốt') $$,
  '22023', null, 'a scored assignment needs a score');
select throws_ok($$ select public.grade_submission((select s1 from ids), 8.333, null) $$,
  '22023', null, 'scores have at most two decimals');
select lives_ok($$ select public.grade_submission((select s1 from ids), 8.5, null) $$,
  'teacher grades with a score and no feedback');
select ok((select score = 8.5 and feedback is null and graded_at is not null
             and graded_by = 'cb111111-1111-4111-8111-111111111111'
           from public.submissions where id = (select s1 from ids)),
  'score, grader and time are stored');
select throws_ok($$ select public.grade_submission((select s2 from ids), 7, 'Tốt') $$,
  '22023', null, 'a feedback-only assignment takes no score');
select throws_ok($$ select public.grade_submission((select s2 from ids), null, '  ') $$,
  '22023', null, 'a feedback-only assignment needs feedback');
select lives_ok($$ select public.grade_submission((select s2 from ids), null, 'Viết đẹp lắm') $$,
  'teacher gives feedback only');
select throws_ok($$ select public.grade_submission('dbd00000-0000-4000-8000-0000000000ff', 1, null) $$,
  'P0002', null, 'unknown submission');
select throws_ok($$ update public.assignments set max_score = 8 where id = 'dbd00000-0000-4000-8000-0000000000a1' $$,
  'JC034', null, 'the maximum cannot drop below a given score');
select throws_ok($$ update public.assignments set max_score = null where id = 'dbd00000-0000-4000-8000-0000000000a1' $$,
  'JC034', null, 'an assignment with scores cannot become feedback-only');
select lives_ok($$ update public.assignments set max_score = 20 where id = 'dbd00000-0000-4000-8000-0000000000a1' $$,
  'the maximum can go up');
update public.assignments set max_score = 10 where id = 'dbd00000-0000-4000-8000-0000000000a1';
select throws_ok($$ select public.release_results('dbd00000-0000-4000-8000-0000000000a3') $$,
  'P0002', null, 'a draft has no results to release');

-- ---------------------------------------------------------------------------
-- student A before release: locked, nothing visible
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"cb222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is(public.get_my_assignment('dbd00000-0000-4000-8000-0000000000a1') #>> '{submission,score}', null,
  'A cannot see the score before "Chấm xong"');
select is(public.get_my_assignment('dbd00000-0000-4000-8000-0000000000a2') #>> '{submission,feedback}', null,
  'A cannot see the feedback before "Chấm xong"');
select is((public.get_my_assignment('dbd00000-0000-4000-8000-0000000000a1') #>> '{submission,is_graded}')::boolean, true,
  'A knows the submission is being graded');
select is((select score from public.get_my_assignments() where id = 'dbd00000-0000-4000-8000-0000000000a1'), null,
  'the list hides the score before release');
select throws_ok($$ select public.submit_assignment('dbd00000-0000-4000-8000-0000000000a1', 'Nộp lại', '[]') $$,
  'JC033', null, 'a graded submission cannot be resubmitted');
select throws_ok($$ select public.grade_submission((select s1 from ids), 10, null) $$,
  '42501', null, 'a student cannot grade');
select throws_ok($$ select public.release_results('dbd00000-0000-4000-8000-0000000000a1') $$,
  '42501', null, 'a student cannot release results');
select throws_ok($$ select public.reopen_submission((select s1 from ids)) $$,
  '42501', null, 'a student cannot reopen');

-- ---------------------------------------------------------------------------
-- teacher releases; A sees the results
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"cb111111-1111-4111-8111-111111111111","role":"authenticated"}';
select public.release_results('dbd00000-0000-4000-8000-0000000000a1');
select public.release_results('dbd00000-0000-4000-8000-0000000000a2');
set local request.jwt.claims = '{"sub":"cb222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((public.get_my_assignment('dbd00000-0000-4000-8000-0000000000a1') #>> '{submission,score}')::numeric, 8.5,
  'A sees the score after "Chấm xong"');
select is(public.get_my_assignment('dbd00000-0000-4000-8000-0000000000a2') #>> '{submission,feedback}', 'Viết đẹp lắm',
  'A sees the feedback after "Chấm xong"');
select ok((select score = 8.5 and max_score = 10 from public.get_my_assignments() where id = 'dbd00000-0000-4000-8000-0000000000a1'),
  'the list shows the score and maximum');

-- ---------------------------------------------------------------------------
-- student B, inactive, anon
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"cb333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is(public.get_my_assignment('dbd00000-0000-4000-8000-0000000000a1'), null, 'B cannot see A''s graded assignment');
select throws_ok($$ select public.grade_submission((select s1 from ids), 0, null) $$,
  '42501', null, 'B cannot grade');
set local request.jwt.claims = '{"sub":"cb444444-4444-4444-8444-444444444444","role":"authenticated"}';
select throws_ok($$ select public.grade_submission((select s1 from ids), 0, null) $$,
  '42501', null, 'an inactive user cannot grade');
reset role;
set local role anon;
select throws_ok($$ select public.grade_submission((select s1 from ids), 0, null) $$,
  '42501', null, 'anon cannot grade');

-- ---------------------------------------------------------------------------
-- reopen ("Cho nộp lại"), regrade after release, erasure
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"cb111111-1111-4111-8111-111111111111","role":"authenticated"}';
select public.grade_submission((select s1 from ids), 8.5, 'Sửa câu 3 nhé');
select public.reopen_submission((select s1 from ids));
select ok((select score is null and graded_at is null and feedback = 'Sửa câu 3 nhé'
           from public.submissions where id = (select s1 from ids)),
  'reopening clears the score and keeps the feedback');
set local request.jwt.claims = '{"sub":"cb222222-2222-4222-8222-222222222222","role":"authenticated"}';
select lives_ok($$ select public.submit_assignment('dbd00000-0000-4000-8000-0000000000a1', 'Em sửa rồi ạ', '[]') $$,
  'A resubmits after reopening');
set local request.jwt.claims = '{"sub":"cb111111-1111-4111-8111-111111111111","role":"authenticated"}';
select public.grade_submission((select s1 from ids), 9.75, null);
set local request.jwt.claims = '{"sub":"cb222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((public.get_my_assignment('dbd00000-0000-4000-8000-0000000000a1') #>> '{submission,score}')::numeric, 9.75,
  'a grade given after release is visible at once');
reset role;
update public.students set anonymized_at = now() where id = 'dba00000-0000-4000-8000-00000000000a';
select ok((select bool_and(feedback is null and note is null) from public.submissions
           where student_id = 'dba00000-0000-4000-8000-00000000000a'),
  'erasure clears feedback and notes of graded submissions (OD-19)');

select * from finish();
rollback;
