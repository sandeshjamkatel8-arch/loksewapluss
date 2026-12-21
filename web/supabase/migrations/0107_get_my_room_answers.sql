-- The self-paced room player keeps "which questions I've answered" only
-- in React state - a refresh, a dropped connection, a backgrounded
-- phone tab, or switching devices mid-contest wipes it, and the
-- student lands back on question 1 with no way to tell they'd already
-- answered half the set. That's the actual "room is broken" feeling:
-- real quiz UIs have to survive a reload, this one didn't.
--
-- This RPC lets a student re-fetch their own already-graded answers
-- (plus, only for THOSE already-graded questions, the correct option
-- ids - never for anything still unanswered) so the client can
-- reconstruct exactly where they left off on mount, the same way
-- useOrCreateAttempt already does for solo Practice sets.
create or replace function get_my_room_answers(p_room_id uuid)
returns table (
  question_id uuid,
  selected_option_ids uuid[],
  is_correct boolean,
  marks_awarded numeric,
  correct_option_ids uuid[]
)
language sql
security definer
set search_path = ''
stable
as $$
  select
    aa.question_id,
    aa.selected_option_ids,
    aa.is_correct,
    aa.marks_awarded,
    coalesce((
      select array_agg(o.id order by o.label)
      from public.question_options o
      where o.question_id = aa.question_id and o.is_correct
    ), array[]::uuid[]) as correct_option_ids
  from public.attempt_answers aa
  join public.attempts a on a.id = aa.attempt_id
  where a.room_id = p_room_id
    and a.user_id = auth.uid()
    and aa.is_correct is not null;
$$;

grant execute on function get_my_room_answers(uuid) to authenticated;
