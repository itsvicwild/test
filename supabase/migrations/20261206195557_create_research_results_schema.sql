-- Исследовательская база: результаты четырёх методик.
-- Сводка психолога строится как view; отдельные таблицы хранят проверяемые исходные ответы.
create table public.research_admins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  client_session_id uuid not null unique,
  participant_code text not null unique,
  age smallint not null check (age between 0 and 120),
  sex text not null check (sex in ('female', 'male')),
  study_protocol_version text not null,
  scoring_version text not null default 'server_scoring_1',
  started_at timestamptz not null,
  completed_at timestamptz not null,
  submitted_at timestamptz not null default now(),
  bcis_answers jsonb not null check (jsonb_typeof(bcis_answers) = 'array' and jsonb_array_length(bcis_answers) = 15),
  bcis_reflectiveness smallint not null check (bcis_reflectiveness between 9 and 36),
  bcis_self_certainty smallint not null check (bcis_self_certainty between 6 and 24),
  bcis_composite smallint not null check (bcis_composite between -15 and 30),
  mcq30_answers jsonb not null check (jsonb_typeof(mcq30_answers) = 'array' and jsonb_array_length(mcq30_answers) = 30),
  mcq30_positive_beliefs smallint not null check (mcq30_positive_beliefs between 6 and 24),
  mcq30_negative_beliefs smallint not null check (mcq30_negative_beliefs between 6 and 24),
  mcq30_memory_distrust smallint not null check (mcq30_memory_distrust between 6 and 24),
  mcq30_control_need smallint not null check (mcq30_control_need between 6 and 24),
  mcq30_cognitive_awareness smallint not null check (mcq30_cognitive_awareness between 6 and 24),
  mcq30_total smallint not null check (mcq30_total between 30 and 120),
  wcst_presented_cards smallint not null check (wcst_presented_cards between 1 and 128),
  wcst_correct_responses smallint not null check (wcst_correct_responses between 0 and 128),
  wcst_total_errors smallint not null check (wcst_total_errors between 0 and 128),
  wcst_perseverative_responses smallint not null check (wcst_perseverative_responses between 0 and 128),
  wcst_perseverative_errors smallint not null check (wcst_perseverative_errors between 0 and 128),
  wcst_non_perseverative_errors smallint not null check (wcst_non_perseverative_errors between 0 and 128),
  wcst_completed_categories smallint not null check (wcst_completed_categories between 0 and 6),
  wcst_mean_reaction_ms integer check (wcst_mean_reaction_ms between 0 and 120000),
  wcst_median_reaction_ms integer check (wcst_median_reaction_ms between 0 and 120000),
  wcst_duration_ms integer check (wcst_duration_ms between 0 and 86400000),
  wcst_response_sequence jsonb not null check (jsonb_typeof(wcst_response_sequence) = 'array'),
  beads_series_completed smallint not null check (beads_series_completed = 6),
  beads_total_draws smallint not null check (beads_total_draws between 6 and 120),
  beads_correct_choices smallint not null check (beads_correct_choices between 0 and 6),
  beads_mean_draws numeric(5,2) not null check (beads_mean_draws between 1 and 20),
  beads_mean_initial_probability_a numeric(5,2) not null check (beads_mean_initial_probability_a between 0 and 100),
  beads_mean_final_probability_a numeric(5,2) not null check (beads_mean_final_probability_a between 0 and 100),
  beads_mean_probability_change numeric(6,2) not null check (beads_mean_probability_change between -100 and 100),
  beads_correct_85_15 smallint not null check (beads_correct_85_15 between 0 and 3),
  beads_correct_60_40 smallint not null check (beads_correct_60_40 between 0 and 3),
  review_status text not null default 'new' check (review_status in ('new', 'reviewed', 'excluded')),
  excluded_from_analysis boolean not null default false,
  exclusion_reason text,
  psychologist_note text,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  constraint study_sessions_participant_code_format check (
    participant_code = upper(btrim(participant_code))
    and participant_code ~ '^[A-ZА-ЯЁ0-9_-]{3,32}$'
  ),
  constraint study_sessions_error_partition check (
    wcst_total_errors = wcst_perseverative_errors + wcst_non_perseverative_errors
  ),
  constraint study_sessions_correct_error_partition check (
    wcst_presented_cards = wcst_correct_responses + wcst_total_errors
  ),
  constraint study_sessions_review_consistency check (
    (review_status = 'excluded') = excluded_from_analysis
    or review_status in ('new', 'reviewed')
  )
);
create table public.study_beads_series (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.study_sessions(id) on delete cascade,
  series_number smallint not null check (series_number between 1 and 6),
  ratio text not null check (ratio in ('85:15', '60:40')),
  major_percent smallint not null check (major_percent in (60, 85)),
  target_jar text not null check (target_jar in ('A', 'B')),
  selected_jar text not null check (selected_jar in ('A', 'B')),
  is_correct boolean not null,
  draws_to_decision smallint not null check (draws_to_decision between 1 and 20),
  initial_probability_a smallint not null check (initial_probability_a between 0 and 100),
  final_probability_a smallint not null check (final_probability_a between 0 and 100),
  probability_change smallint not null check (probability_change between -100 and 100),
  observations jsonb not null check (jsonb_typeof(observations) = 'array' and jsonb_array_length(observations) between 1 and 20),
  created_at timestamptz not null default now(),
  unique (session_id, series_number),
  constraint study_beads_series_ratio_consistency check (
    (series_number between 1 and 3 and ratio = '85:15' and major_percent = 85)
    or (series_number between 4 and 6 and ratio = '60:40' and major_percent = 60)
  ),
  constraint study_beads_series_correctness check (is_correct = (selected_jar = target_jar))
);
create index study_sessions_submitted_at_idx on public.study_sessions (submitted_at desc);
create index study_sessions_review_status_idx on public.study_sessions (review_status, submitted_at desc);
create index study_beads_series_session_idx on public.study_beads_series (session_id, series_number);
alter table public.research_admins enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_beads_series enable row level security;
revoke all on public.research_admins from public, anon, authenticated;
revoke all on public.study_sessions from public, anon, authenticated;
revoke all on public.study_beads_series from public, anon, authenticated;
grant usage on schema public to authenticated, service_role;
grant select on public.research_admins to authenticated;
grant select on public.study_sessions to authenticated;
grant select on public.study_beads_series to authenticated;
grant update (review_status, excluded_from_analysis, exclusion_reason, psychologist_note, reviewed_at, reviewed_by)
  on public.study_sessions to authenticated;
grant all on public.research_admins to service_role;
grant all on public.study_sessions to service_role;
grant all on public.study_beads_series to service_role;
create policy "research_admins_can_read_own_membership"
  on public.research_admins for select to authenticated
  using (user_id = (select auth.uid()));
create policy "active_research_admins_can_read_sessions"
  on public.study_sessions for select to authenticated
  using (exists (select 1 from public.research_admins a where a.user_id = (select auth.uid()) and a.is_active = true));
create policy "active_research_admins_can_update_review_fields"
  on public.study_sessions for update to authenticated
  using (exists (select 1 from public.research_admins a where a.user_id = (select auth.uid()) and a.is_active = true))
  with check (exists (select 1 from public.research_admins a where a.user_id = (select auth.uid()) and a.is_active = true));
create policy "active_research_admins_can_read_beads_series"
  on public.study_beads_series for select to authenticated
  using (exists (select 1 from public.research_admins a where a.user_id = (select auth.uid()) and a.is_active = true));
create view public.psychologist_results
with (security_invoker = true)
as
select
  s.id as "ID записи",
  s.participant_code as "Шифр участника",
  case s.sex when 'female' then 'Женский' when 'male' then 'Мужской' end as "Пол",
  s.age as "Возраст",
  s.started_at as "Начало прохождения",
  s.completed_at as "Завершение прохождения",
  s.submitted_at as "Дата отправки на сервер",
  s.review_status as "Статус проверки",
  s.excluded_from_analysis as "Исключён из анализа",
  s.psychologist_note as "Заключение психолога",
  s.bcis_reflectiveness as "BCIS — Саморефлексия",
  s.bcis_self_certainty as "BCIS — Самоуверенность",
  s.bcis_composite as "BCIS — Композитный индекс",
  s.mcq30_positive_beliefs as "MCQ-30 — Позитивные убеждения о беспокойстве",
  s.mcq30_negative_beliefs as "MCQ-30 — Негативные убеждения о беспокойстве",
  s.mcq30_memory_distrust as "MCQ-30 — Недоверие к памяти",
  s.mcq30_control_need as "MCQ-30 — Потребность в контроле мыслей",
  s.mcq30_cognitive_awareness as "MCQ-30 — Внимательность к мышлению",
  s.mcq30_total as "MCQ-30 — Общий балл",
  s.wcst_presented_cards as "WCST — Предъявлено карточек",
  s.wcst_correct_responses as "WCST — Правильные ответы",
  s.wcst_total_errors as "WCST — Все ошибки",
  s.wcst_perseverative_responses as "WCST — Персеверативные ответы",
  s.wcst_perseverative_errors as "WCST — Персеверативные ошибки",
  s.wcst_non_perseverative_errors as "WCST — Неперсеверативные ошибки",
  s.wcst_completed_categories as "WCST — Завершённые категории",
  s.wcst_mean_reaction_ms as "WCST — Среднее время ответа, мс",
  s.wcst_median_reaction_ms as "WCST — Медианное время ответа, мс",
  s.wcst_duration_ms as "WCST — Продолжительность, мс",
  'Исследовательский прототип подсчёта; клиническая валидность не установлена'::text as "WCST — Примечание к интерпретации",
  s.beads_series_completed as "Beads Task — Завершённые серии",
  s.beads_correct_choices as "Beads Task — Правильные решения из 6",
  s.beads_total_draws as "Beads Task — Всего извлечений",
  s.beads_mean_draws as "Beads Task — Среднее число извлечений",
  s.beads_mean_initial_probability_a as "Beads Task — Средняя начальная оценка А, %",
  s.beads_mean_final_probability_a as "Beads Task — Средняя финальная оценка А, %",
  s.beads_mean_probability_change as "Beads Task — Среднее изменение оценки А, п.п.",
  s.beads_correct_85_15 as "Beads Task — Правильные решения 85:15 из 3",
  s.beads_correct_60_40 as "Beads Task — Правильные решения 60:40 из 3",
  s.study_protocol_version as "Версия протокола",
  s.scoring_version as "Версия подсчёта"
from public.study_sessions s;
revoke all on public.psychologist_results from public, anon, authenticated;
grant select on public.psychologist_results to authenticated;
create or replace function public.store_research_submission(p_record jsonb)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  v_session_id uuid;
  v_existing_code text;
  v_series jsonb;
begin
  insert into public.study_sessions (
    client_session_id, participant_code, age, sex, study_protocol_version, scoring_version,
    started_at, completed_at, bcis_answers, bcis_reflectiveness, bcis_self_certainty, bcis_composite,
    mcq30_answers, mcq30_positive_beliefs, mcq30_negative_beliefs, mcq30_memory_distrust,
    mcq30_control_need, mcq30_cognitive_awareness, mcq30_total,
    wcst_presented_cards, wcst_correct_responses, wcst_total_errors,
    wcst_perseverative_responses, wcst_perseverative_errors, wcst_non_perseverative_errors,
    wcst_completed_categories, wcst_mean_reaction_ms, wcst_median_reaction_ms, wcst_duration_ms,
    wcst_response_sequence, beads_series_completed, beads_total_draws, beads_correct_choices,
    beads_mean_draws, beads_mean_initial_probability_a, beads_mean_final_probability_a,
    beads_mean_probability_change, beads_correct_85_15, beads_correct_60_40
  )
  values (
    (p_record->>'client_session_id')::uuid, p_record->>'participant_code',
    (p_record->>'age')::smallint, p_record->>'sex', p_record->>'study_protocol_version',
    coalesce(p_record->>'scoring_version', 'server_scoring_1'),
    (p_record->>'started_at')::timestamptz, (p_record->>'completed_at')::timestamptz,
    p_record->'bcis_answers', (p_record->>'bcis_reflectiveness')::smallint,
    (p_record->>'bcis_self_certainty')::smallint, (p_record->>'bcis_composite')::smallint,
    p_record->'mcq30_answers', (p_record->>'mcq30_positive_beliefs')::smallint,
    (p_record->>'mcq30_negative_beliefs')::smallint, (p_record->>'mcq30_memory_distrust')::smallint,
    (p_record->>'mcq30_control_need')::smallint, (p_record->>'mcq30_cognitive_awareness')::smallint,
    (p_record->>'mcq30_total')::smallint, (p_record->>'wcst_presented_cards')::smallint,
    (p_record->>'wcst_correct_responses')::smallint, (p_record->>'wcst_total_errors')::smallint,
    (p_record->>'wcst_perseverative_responses')::smallint, (p_record->>'wcst_perseverative_errors')::smallint,
    (p_record->>'wcst_non_perseverative_errors')::smallint, (p_record->>'wcst_completed_categories')::smallint,
    nullif(p_record->>'wcst_mean_reaction_ms', '')::integer,
    nullif(p_record->>'wcst_median_reaction_ms', '')::integer,
    nullif(p_record->>'wcst_duration_ms', '')::integer, p_record->'wcst_response_sequence',
    (p_record->>'beads_series_completed')::smallint, (p_record->>'beads_total_draws')::smallint,
    (p_record->>'beads_correct_choices')::smallint, (p_record->>'beads_mean_draws')::numeric,
    (p_record->>'beads_mean_initial_probability_a')::numeric,
    (p_record->>'beads_mean_final_probability_a')::numeric,
    (p_record->>'beads_mean_probability_change')::numeric,
    (p_record->>'beads_correct_85_15')::smallint, (p_record->>'beads_correct_60_40')::smallint
  )
  on conflict (client_session_id) do nothing
  returning id into v_session_id;

  if v_session_id is null then
    select id, participant_code into v_session_id, v_existing_code
    from public.study_sessions where client_session_id = (p_record->>'client_session_id')::uuid;
    if v_existing_code is distinct from p_record->>'participant_code' then
      raise exception 'Client session identifier conflict' using errcode = '22000';
    end if;
    return jsonb_build_object('id', v_session_id, 'already_submitted', true);
  end if;

  for v_series in select value from jsonb_array_elements(p_record->'beads_series')
  loop
    insert into public.study_beads_series (
      session_id, series_number, ratio, major_percent, target_jar, selected_jar, is_correct,
      draws_to_decision, initial_probability_a, final_probability_a, probability_change, observations
    )
    values (
      v_session_id, (v_series->>'series_number')::smallint, v_series->>'ratio',
      (v_series->>'major_percent')::smallint, v_series->>'target_jar', v_series->>'selected_jar',
      (v_series->>'is_correct')::boolean, (v_series->>'draws_to_decision')::smallint,
      (v_series->>'initial_probability_a')::smallint, (v_series->>'final_probability_a')::smallint,
      (v_series->>'probability_change')::smallint, v_series->'observations'
    );
  end loop;
  return jsonb_build_object('id', v_session_id, 'already_submitted', false);
end;
$$;
revoke all on function public.store_research_submission(jsonb) from public, anon, authenticated;
grant execute on function public.store_research_submission(jsonb) to service_role;
