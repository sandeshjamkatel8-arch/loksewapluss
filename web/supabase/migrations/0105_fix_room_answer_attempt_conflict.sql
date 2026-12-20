-- Self-paced rooms (students answering with no question_shown event
-- ever pushed) exposed a pre-existing bug: submit_room_answer's insert
-- into attempts had no ON CONFLICT handling, but migration 0031 put a
-- unique index on (user_id, set_id) where status = 'in_progress' - a
-- student who already had an in-progress Practice attempt on the same
-- set (very common: rooms frequently reuse a set that's also played
-- solo) hit that unique violation on their very first click, which the
-- client silently swallowed, making every option look unresponsive.
-- Reusing that existing attempt (and attaching this room to it) fixes
-- it instead of erroring.
create or replace function submit_room_answer(
  p_room_id uuid,
  p_question_id uuid,
  p_selected_option_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
  v_attempt_id uuid;
  v_marks numeric;
  v_negative_marks numeric;
  v_correct_option_ids uuid[];
  v_is_correct boolean;
  v_points numeric := 0;
  v_already_answered boolean;
  v_ends_at timestamptz;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if v_room.id is null then
    raise exception 'Room not found';
  end if;
  if v_room.status <> 'live' then
    raise exception 'Room is not live';
  end if;

  select (payload->>'ends_at')::timestamptz into v_ends_at
  from public.room_events
  where room_id = p_room_id
    and type = 'question_shown'
    and payload->>'question_id' = p_question_id::text
  order by created_at desc
  limit 1;

  if v_ends_at is not null and now() > v_ends_at then
    raise exception 'Time is up for this question';
  end if;

  select id into v_attempt_id from public.attempts
    where room_id = p_room_id and user_id = auth.uid()
    limit 1;

  if v_attempt_id is null then
    insert into public.attempts (user_id, set_id, room_id, status)
    values (auth.uid(), v_room.set_id, p_room_id, 'in_progress')
    on conflict (user_id, set_id) where status = 'in_progress'
    do update set room_id = coalesce(public.attempts.room_id, excluded.room_id)
    returning id into v_attempt_id;
  end if;

  select exists(
    select 1 from public.attempt_answers
    where attempt_id = v_attempt_id and question_id = p_question_id and is_correct is not null
  ) into v_already_answered;

  select marks, negative_marks into v_marks, v_negative_marks
  from public.questions where id = p_question_id;

  select array_agg(id order by label) into v_correct_option_ids
    from public.question_options where question_id = p_question_id and is_correct;

  v_is_correct :=
    array_length(p_selected_option_ids, 1) is not null
    and p_selected_option_ids @> coalesce(v_correct_option_ids, array[]::uuid[])
    and coalesce(v_correct_option_ids, array[]::uuid[]) @> p_selected_option_ids;

  v_points := case when v_is_correct then v_marks else -v_negative_marks end;

  insert into public.attempt_answers (attempt_id, question_id, selected_option_ids, is_correct, marks_awarded)
  values (v_attempt_id, p_question_id, p_selected_option_ids, v_is_correct, v_points)
  on conflict (attempt_id, question_id) do update
    set selected_option_ids = excluded.selected_option_ids,
        is_correct = excluded.is_correct,
        marks_awarded = excluded.marks_awarded
    where public.attempt_answers.is_correct is null;

  if not v_already_answered then
    insert into public.room_participants (room_id, user_id, score)
    values (p_room_id, auth.uid(), greatest(v_points, 0))
    on conflict (room_id, user_id) do update
      set score = public.room_participants.score + greatest(v_points, 0);
  end if;

  return jsonb_build_object(
    'is_correct', v_is_correct,
    'correct_option_ids', to_jsonb(coalesce(v_correct_option_ids, array[]::uuid[])),
    'points', v_points
  );
end;
$$;

-- Remove autopilot: rooms are self-paced per student now, so a cron
-- job pushing synchronized question_shown/answers_locked/ended events
-- every 15 seconds has nothing left to drive, and actively fights each
-- student's own local pacing (e.g. ending a room under students still
-- mid-set).
select cron.unschedule('autopilot-tick') where exists (
  select 1 from cron.job where jobname = 'autopilot-tick'
);
