-- Уточнение статусов, русскоязычная сводка и индекс для фильтрации по проверяющему.
alter table public.study_sessions drop constraint study_sessions_review_consistency;
alter table public.study_sessions add constraint study_sessions_review_consistency check (
  (review_status = 'excluded' and excluded_from_analysis = true)
  or (review_status in ('new', 'reviewed') and excluded_from_analysis = false)
);
create index study_sessions_reviewed_by_idx
  on public.study_sessions (reviewed_by)
  where reviewed_by is not null;
create or replace view public.psychologist_results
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
  case s.review_status when 'new' then 'Новая' when 'reviewed' then 'Проверена' when 'excluded' then 'Исключена' end as "Статус проверки",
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
