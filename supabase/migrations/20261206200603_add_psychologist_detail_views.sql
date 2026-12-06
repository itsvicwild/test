
create or replace view public.psychologist_item_answers
with (security_invoker = true)
as
select
  s.id as "ID записи",
  s.participant_code as "Шифр участника",
  case s.sex when 'female' then 'Женский' when 'male' then 'Мужской' end as "Пол",
  s.age as "Возраст",
  (s.bcis_answers ->> 0)::smallint as "BCIS — Вопрос 01",
  (s.bcis_answers ->> 1)::smallint as "BCIS — Вопрос 02",
  (s.bcis_answers ->> 2)::smallint as "BCIS — Вопрос 03",
  (s.bcis_answers ->> 3)::smallint as "BCIS — Вопрос 04",
  (s.bcis_answers ->> 4)::smallint as "BCIS — Вопрос 05",
  (s.bcis_answers ->> 5)::smallint as "BCIS — Вопрос 06",
  (s.bcis_answers ->> 6)::smallint as "BCIS — Вопрос 07",
  (s.bcis_answers ->> 7)::smallint as "BCIS — Вопрос 08",
  (s.bcis_answers ->> 8)::smallint as "BCIS — Вопрос 09",
  (s.bcis_answers ->> 9)::smallint as "BCIS — Вопрос 10",
  (s.bcis_answers ->> 10)::smallint as "BCIS — Вопрос 11",
  (s.bcis_answers ->> 11)::smallint as "BCIS — Вопрос 12",
  (s.bcis_answers ->> 12)::smallint as "BCIS — Вопрос 13",
  (s.bcis_answers ->> 13)::smallint as "BCIS — Вопрос 14",
  (s.bcis_answers ->> 14)::smallint as "BCIS — Вопрос 15",
  (s.mcq30_answers ->> 0)::smallint as "MCQ-30 — Вопрос 01",
  (s.mcq30_answers ->> 1)::smallint as "MCQ-30 — Вопрос 02",
  (s.mcq30_answers ->> 2)::smallint as "MCQ-30 — Вопрос 03",
  (s.mcq30_answers ->> 3)::smallint as "MCQ-30 — Вопрос 04",
  (s.mcq30_answers ->> 4)::smallint as "MCQ-30 — Вопрос 05",
  (s.mcq30_answers ->> 5)::smallint as "MCQ-30 — Вопрос 06",
  (s.mcq30_answers ->> 6)::smallint as "MCQ-30 — Вопрос 07",
  (s.mcq30_answers ->> 7)::smallint as "MCQ-30 — Вопрос 08",
  (s.mcq30_answers ->> 8)::smallint as "MCQ-30 — Вопрос 09",
  (s.mcq30_answers ->> 9)::smallint as "MCQ-30 — Вопрос 10",
  (s.mcq30_answers ->> 10)::smallint as "MCQ-30 — Вопрос 11",
  (s.mcq30_answers ->> 11)::smallint as "MCQ-30 — Вопрос 12",
  (s.mcq30_answers ->> 12)::smallint as "MCQ-30 — Вопрос 13",
  (s.mcq30_answers ->> 13)::smallint as "MCQ-30 — Вопрос 14",
  (s.mcq30_answers ->> 14)::smallint as "MCQ-30 — Вопрос 15",
  (s.mcq30_answers ->> 15)::smallint as "MCQ-30 — Вопрос 16",
  (s.mcq30_answers ->> 16)::smallint as "MCQ-30 — Вопрос 17",
  (s.mcq30_answers ->> 17)::smallint as "MCQ-30 — Вопрос 18",
  (s.mcq30_answers ->> 18)::smallint as "MCQ-30 — Вопрос 19",
  (s.mcq30_answers ->> 19)::smallint as "MCQ-30 — Вопрос 20",
  (s.mcq30_answers ->> 20)::smallint as "MCQ-30 — Вопрос 21",
  (s.mcq30_answers ->> 21)::smallint as "MCQ-30 — Вопрос 22",
  (s.mcq30_answers ->> 22)::smallint as "MCQ-30 — Вопрос 23",
  (s.mcq30_answers ->> 23)::smallint as "MCQ-30 — Вопрос 24",
  (s.mcq30_answers ->> 24)::smallint as "MCQ-30 — Вопрос 25",
  (s.mcq30_answers ->> 25)::smallint as "MCQ-30 — Вопрос 26",
  (s.mcq30_answers ->> 26)::smallint as "MCQ-30 — Вопрос 27",
  (s.mcq30_answers ->> 27)::smallint as "MCQ-30 — Вопрос 28",
  (s.mcq30_answers ->> 28)::smallint as "MCQ-30 — Вопрос 29",
  (s.mcq30_answers ->> 29)::smallint as "MCQ-30 — Вопрос 30"
from public.study_sessions s;

create or replace view public.psychologist_beads_series
with (security_invoker = true)
as
select
  s.id as "ID записи",
  s.participant_code as "Шифр участника",
  bs.series_number as "Номер серии",
  bs.ratio as "Соотношение",
  bs.target_jar as "Банка-цель",
  bs.selected_jar as "Выбор участника",
  case when bs.is_correct then 'Верно' else 'Неверно' end as "Правильность решения",
  bs.draws_to_decision as "Число извлечений",
  bs.initial_probability_a as "Начальная вероятность А, %",
  bs.final_probability_a as "Финальная вероятность А, %",
  bs.probability_change as "Изменение вероятности А, п.п."
from public.study_sessions s
join public.study_beads_series bs on bs.session_id = s.id;

create or replace view public.psychologist_beads_observations
with (security_invoker = true)
as
select
  s.id as "ID записи",
  s.participant_code as "Шифр участника",
  bs.series_number as "Номер серии",
  bs.ratio as "Соотношение",
  (obs.value->>'step_number')::smallint as "Шаг",
  case obs.value->>'bead_color'
    when 'B' then 'Синий' when 'R' then 'Красный'
    when 'G' then 'Зелёный' when 'Y' then 'Жёлтый'
  end as "Цвет бусины",
  (obs.value->>'probability_a')::smallint as "Оценка вероятности А, %",
  (100 - (obs.value->>'probability_a')::smallint) as "Оценка вероятности Б, %",
  case obs.value->>'action'
    when 'draw_next' then 'Запросить следующую бусину'
    when 'choose_A' then 'Выбрать банку А'
    when 'choose_B' then 'Выбрать банку Б'
  end as "Действие после оценки"
from public.study_sessions s
join public.study_beads_series bs on bs.session_id = s.id
cross join lateral jsonb_array_elements(bs.observations) as obs(value);

create or replace view public.psychologist_wcst_responses
with (security_invoker = true)
as
select
  s.id as "ID записи",
  s.participant_code as "Шифр участника",
  (trial.value->>'trial_number')::smallint as "Номер карточки",
  (trial.value->>'category_block')::smallint as "Блок",
  trial.value->>'response_category' as "Категория ответа",
  (trial.value->>'correct')::boolean as "Правильный ответ",
  (trial.value->>'perseverative_response')::boolean as "Персеверативный ответ",
  (trial.value->>'perseverative_error')::boolean as "Персеверативная ошибка"
from public.study_sessions s
cross join lateral jsonb_array_elements(s.wcst_response_sequence) as trial(value);

revoke all on public.psychologist_item_answers from public, anon, authenticated;
revoke all on public.psychologist_beads_series from public, anon, authenticated;
revoke all on public.psychologist_beads_observations from public, anon, authenticated;
revoke all on public.psychologist_wcst_responses from public, anon, authenticated;
grant select on public.psychologist_item_answers to authenticated;
grant select on public.psychologist_beads_series to authenticated;
grant select on public.psychologist_beads_observations to authenticated;
grant select on public.psychologist_wcst_responses to authenticated;
