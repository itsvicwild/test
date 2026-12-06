import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const PROTOCOL_VERSION = "bcis_mcq30_beads_wcst_v1_2026-12-06";
const SCORING_VERSION = "server_scoring_1";
const RULES = ["C", "F", "N", "C", "F", "N"] as const;

const BEADS_SEQUENCES = [
  ["B","B","B","R","B","B","B","B","R","B","B","B","R","B","B","B","B","B","R","B"],
  ["R","R","B","R","R","R","R","B","R","R","R","R","R","B","R","R","B","R","R","R"],
  ["B","B","R","B","B","B","B","B","R","B","B","R","B","B","B","B","R","B","B","B"],
  ["G","Y","G","G","Y","G","Y","G","G","G","Y","Y","G","G","Y","G","G","Y","G","G"],
  ["Y","G","Y","Y","G","Y","G","Y","Y","G","Y","Y","G","G","Y","Y","G","Y","Y","G"],
  ["G","G","Y","G","Y","Y","G","G","Y","G","G","Y","G","Y","G","G","Y","G","Y","G"],
];

const BCIS_REFLECTIVENESS_ITEMS = [1, 3, 4, 5, 6, 8, 12, 14, 15];
const BCIS_SELF_CERTAINTY_ITEMS = [2, 7, 9, 10, 11, 13];
const MCQ_SCALES = {
  mcq30_positive_beliefs: [1, 7, 10, 20, 23, 28],
  mcq30_negative_beliefs: [2, 3, 4, 11, 16, 22],
  mcq30_memory_distrust: [8, 14, 18, 24, 26, 29],
  mcq30_control_need: [6, 9, 15, 21, 25, 27],
  mcq30_cognitive_awareness: [5, 12, 13, 17, 19, 30],
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function fail(message: string, status = 400, code = "INVALID_DATA") {
  return jsonResponse({ ok: false, code, message }, status);
}

function isInteger(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
}

function parseDate(value: unknown, label: string): Date {
  if (typeof value !== "string") throw new Error("Некорректное поле даты: " + label);
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) throw new Error("Некорректное поле даты: " + label);
  return parsed;
}

function validateAnswers(value: unknown, count: number, label: string): number[] {
  if (!Array.isArray(value) || value.length !== count ||
      value.some((item) => !isInteger(item, 1, 4))) {
    throw new Error(label + ": требуется ровно " + count + " ответов со значениями от 1 до 4");
  }
  return value as number[];
}

function sumItems(answers: number[], items: number[]): number {
  return items.reduce((sum, item) => sum + answers[item - 1], 0);
}

function median(values: number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  if (!ordered.length) return 0;
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2
    ? ordered[middle]
    : Math.round((ordered[middle - 1] + ordered[middle]) / 2);
}

type WcstTrial = {
  categoryBlock: number;
  responseCategory: string;
  correct: boolean;
  reactionTimeMs: number;
};

function scorePerseverations(rawTrials: WcstTrial[]) {
  const scored = rawTrials.map((trial) => ({
    ...trial,
    perseverativeResponse: false,
    perseverativeError: false,
  }));
  const blockIds = [...new Set(scored.map((trial) => trial.categoryBlock))];

  for (let blockPosition = 0; blockPosition < blockIds.length; blockPosition++) {
    const block = scored.filter((trial) => trial.categoryBlock === blockIds[blockPosition]);
    if (!block.length) continue;

    let principle: string | null = blockPosition === 0 ? null : RULES[blockPosition - 1];
    let firstEstablishingError: (typeof block)[number] | null = null;

    if (principle === null) {
      firstEstablishingError = block.find(
        (trial) => !trial.correct && ["C", "F", "N"].includes(trial.responseCategory),
      ) ?? null;
      if (!firstEstablishingError) continue;
      principle = firstEstablishingError.responseCategory;
    }

    const perseverativeErrorPositions: number[] = [];
    let candidate: string | null = null;
    let candidatePositions: number[] = [];
    let candidateValid = true;

    for (let i = 0; i < block.length; i++) {
      const trial = block[i];
      if (trial === firstEstablishingError) continue;
      const response = trial.responseCategory;
      const unambiguousError = !trial.correct && ["C", "F", "N"].includes(response);

      if (unambiguousError && response === principle) {
        trial.perseverativeResponse = true;
        trial.perseverativeError = true;
        perseverativeErrorPositions.push(i);
        candidate = null;
        candidatePositions = [];
        candidateValid = true;

        if (perseverativeErrorPositions.length >= 2) {
          const left = perseverativeErrorPositions[perseverativeErrorPositions.length - 2];
          const right = perseverativeErrorPositions[perseverativeErrorPositions.length - 1];
          for (let j = left + 1; j < right; j++) {
            if (block[j].responseCategory.includes(principle)) {
              block[j].perseverativeResponse = true;
              if (!block[j].correct) block[j].perseverativeError = true;
            }
          }
        }
        continue;
      }

      if (unambiguousError && response !== principle) {
        if (candidate === response && candidateValid) {
          candidatePositions.push(i);
        } else {
          candidate = response;
          candidatePositions = [i];
          candidateValid = true;
        }

        if (candidatePositions.length >= 3) {
          const second = candidatePositions[candidatePositions.length - 2];
          const third = candidatePositions[candidatePositions.length - 1];
          for (let j = second; j <= third; j++) {
            if (block[j].responseCategory.includes(candidate)) {
              block[j].perseverativeResponse = true;
              if (!block[j].correct) block[j].perseverativeError = true;
            }
          }
          principle = candidate;
          perseverativeErrorPositions.length = 0;
          candidate = null;
          candidatePositions = [];
          candidateValid = true;
        }
        continue;
      }

      if (response !== "O" && response.length > 1) {
        if (candidate && !response.includes(candidate)) {
          candidate = null;
          candidatePositions = [];
          candidateValid = true;
        }
      } else if (response === "O" || trial.correct) {
        // Correct and O responses do not establish a new perseverative principle.
      } else if (unambiguousError) {
        candidate = null;
        candidatePositions = [];
        candidateValid = true;
      }
    }
  }

  return {
    trials: scored,
    perseverativeResponses: scored.filter((trial) => trial.perseverativeResponse).length,
    perseverativeErrors: scored.filter((trial) => trial.perseverativeError).length,
  };
}

function validateWcst(raw: unknown, wcstStartedAt: Date, wcstCompletedAt: Date) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 128) {
    throw new Error("WCST: некорректное количество ответов");
  }

  const allowedCategories = new Set(["O", "C", "F", "N", "CF", "CN", "FN", "CFN"]);
  let completedCategories = 0;
  let correctStreak = 0;
  const times: number[] = [];
  const trials: WcstTrial[] = [];

  for (const [index, item] of raw.entries()) {
    if (!item || typeof item !== "object") throw new Error("WCST: некорректная запись ответа");
    const block = (item as Record<string, unknown>).categoryBlock;
    const category = (item as Record<string, unknown>).responseCategory;
    const reaction = (item as Record<string, unknown>).reactionTimeMs;

    if (!isInteger(block, 1, 6) || block !== completedCategories + 1) {
      throw new Error("WCST: нарушена последовательность блоков на карточке " + (index + 1));
    }
    if (typeof category !== "string" || !allowedCategories.has(category)) {
      throw new Error("WCST: неизвестная категория ответа на карточке " + (index + 1));
    }
    if (!isInteger(reaction, 0, 120000)) {
      throw new Error("WCST: некорректное время ответа на карточке " + (index + 1));
    }

    const correct = category.includes(RULES[block - 1]);
    trials.push({
      categoryBlock: block,
      responseCategory: category,
      correct,
      reactionTimeMs: reaction,
    });
    times.push(reaction);

    if (correct) correctStreak++;
    else correctStreak = 0;

    if (correctStreak >= 10) {
      completedCategories++;
      correctStreak = 0;
    }
  }

  if (raw.length !== 128 && completedCategories !== 6) {
    throw new Error("WCST: задание завершено до достижения допустимого условия остановки");
  }

  const scoring = scorePerseverations(trials);
  const totalErrors = trials.length - trials.filter((trial) => trial.correct).length;
  const meanReaction = times.length
    ? Math.round(times.reduce((sum, value) => sum + value, 0) / times.length)
    : 0;
  const duration = wcstCompletedAt.getTime() - wcstStartedAt.getTime();
  if (duration < 0 || duration > 86400000) throw new Error("WCST: некорректная продолжительность задания");

  return {
    presented: trials.length,
    correct: trials.length - totalErrors,
    errors: totalErrors,
    perseverativeResponses: scoring.perseverativeResponses,
    perseverativeErrors: scoring.perseverativeErrors,
    nonPerseverativeErrors: totalErrors - scoring.perseverativeErrors,
    completedCategories,
    meanReactionMs: meanReaction,
    medianReactionMs: median(times),
    durationMs: duration,
    responseSequence: scoring.trials.map((trial, index) => ({
      trial_number: index + 1,
      category_block: trial.categoryBlock,
      response_category: trial.responseCategory,
      correct: trial.correct,
      perseverative_response: trial.perseverativeResponse,
      perseverative_error: trial.perseverativeError,
    })),
  };
}

function validateBeads(raw: unknown) {
  if (!Array.isArray(raw) || raw.length !== 6) {
    throw new Error("Beads Task: необходимо ровно шесть завершённых серий");
  }

  const targetJarCounts = { A: 0, B: 0 };
  for (const candidate of raw) {
    const assignedJar = (candidate as Record<string, unknown>)?.targetJar;
    if (assignedJar === "A") targetJarCounts.A++;
    if (assignedJar === "B") targetJarCounts.B++;
  }
  if (targetJarCounts.A !== 3 || targetJarCounts.B !== 3) {
    throw new Error("Beads Task: требуется сбалансированное назначение — три серии для банки А и три для банки Б");
  }

  const seriesRows = [];
  const seriesStats = [];
  let totalDraws = 0;
  let correctChoices = 0;
  let correct8515 = 0;
  let correct6040 = 0;

  for (let i = 0; i < 6; i++) {
    const series = raw[i] as Record<string, unknown>;
    const expectedRatio = i < 3 ? "85:15" : "60:40";
    const expectedMajorPercent = i < 3 ? 85 : 60;
    const sequence = BEADS_SEQUENCES[i];

    if (!series || typeof series !== "object" ||
        series.seriesNumber !== i + 1 ||
        series.ratio !== expectedRatio ||
        series.majorPercent !== expectedMajorPercent) {
      throw new Error("Beads Task: неверные параметры серии " + (i + 1));
    }

    const targetJar = series.targetJar;
    const selectedJar = series.selectedJar;
    if (!["A", "B"].includes(String(targetJar)) || !["A", "B"].includes(String(selectedJar))) {
      throw new Error("Beads Task: отсутствует выбор банки в серии " + (i + 1));
    }

    const draws = series.draws;
    if (!Array.isArray(draws) || draws.length < 1 || draws.length > 20) {
      throw new Error("Beads Task: некорректное число извлечений в серии " + (i + 1));
    }

    const observations = [];
    for (let j = 0; j < draws.length; j++) {
      const draw = draws[j] as Record<string, unknown>;
      if (!draw || draw.stepNumber !== j + 1 ||
          draw.beadColor !== sequence[j] ||
          !isInteger(draw.probabilityJarAPct, 0, 100)) {
        throw new Error("Beads Task: некорректное измерение в серии " + (i + 1) + ", шаг " + (j + 1));
      }
      const expectedAction = j === draws.length - 1 ? "choose_" + selectedJar : "draw_next";
      if (draw.action !== expectedAction) {
        throw new Error("Beads Task: последовательность действий повреждена в серии " + (i + 1));
      }
      observations.push({
        step_number: j + 1,
        bead_color: draw.beadColor,
        probability_a: draw.probabilityJarAPct,
        action: draw.action,
      });
    }

    const initialProbability = observations[0].probability_a;
    const finalProbability = observations[observations.length - 1].probability_a;
    const change = finalProbability - initialProbability;
    const isCorrect = selectedJar === targetJar;
    totalDraws += draws.length;
    if (isCorrect) {
      correctChoices++;
      if (i < 3) correct8515++;
      else correct6040++;
    }

    seriesStats.push({
      draws: draws.length,
      initialProbability,
      finalProbability,
      change,
    });
    seriesRows.push({
      series_number: i + 1,
      ratio: expectedRatio,
      major_percent: expectedMajorPercent,
      target_jar: targetJar,
      selected_jar: selectedJar,
      is_correct: isCorrect,
      draws_to_decision: draws.length,
      initial_probability_a: initialProbability,
      final_probability_a: finalProbability,
      probability_change: change,
      observations,
    });
  }

  const average = (values: number[]) =>
    Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 100) / 100;

  return {
    rows: seriesRows,
    completed: 6,
    totalDraws,
    correctChoices,
    meanDraws: average(seriesStats.map((item) => item.draws)),
    meanInitialProbability: average(seriesStats.map((item) => item.initialProbability)),
    meanFinalProbability: average(seriesStats.map((item) => item.finalProbability)),
    meanProbabilityChange: average(seriesStats.map((item) => item.change)),
    correct8515,
    correct6040,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail("Метод не поддерживается", 405, "METHOD_NOT_ALLOWED");

  const contentLength = Number(req.headers.get("content-length") || "0");
  if (contentLength > 350000) return fail("Размер протокола слишком велик", 413, "PAYLOAD_TOO_LARGE");

  try {
    const keyMap = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    const expectedApiKey = keyMap.default;
    const suppliedApiKey = req.headers.get("apikey");
    if (!expectedApiKey || suppliedApiKey !== expectedApiKey) {
      return fail("Неверный ключ приложения", 401, "INVALID_API_KEY");
    }

    const rawText = await req.text();
    if (rawText.length > 350000) return fail("Размер протокола слишком велик", 413, "PAYLOAD_TOO_LARGE");

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawText);
    } catch {
      return fail("Не удалось прочитать протокол", 400, "INVALID_JSON");
    }

    if (body.testCodeMode === true || body.testMode === true ||
        body.testRunId || body.syntheticData ||
        String(body.participantCode || "").trim().toLowerCase() === "test") {
      return fail("Тестовые и синтетические данные не принимаются в исследовательскую базу", 400, "TEST_DATA_REJECTED");
    }

    if (body.studyProtocolVersion !== PROTOCOL_VERSION) {
      return fail("Версия протокола не поддерживается сервером", 400, "UNSUPPORTED_PROTOCOL");
    }

    const clientSessionId = String(body.clientSessionId || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientSessionId)) {
      return fail("Некорректный идентификатор сессии", 400, "INVALID_SESSION_ID");
    }

    const participantCode = String(body.participantCode || "").trim().toUpperCase();
    if (!/^[A-ZА-ЯЁ0-9_-]{3,32}$/.test(participantCode)) {
      return fail("Некорректный исследовательский шифр", 400, "INVALID_PARTICIPANT_CODE");
    }

    const demographics = body.demographics as Record<string, unknown> | null;
    if (!demographics || !isInteger(demographics.age, 0, 120) ||
        !["female", "male"].includes(String(demographics.sex))) {
      return fail("Необходимо указать корректные возраст и пол", 400, "INVALID_DEMOGRAPHICS");
    }

    const startedAt = parseDate(body.startedAt, "начала прохождения");
    const completedAt = parseDate(body.completedAt, "завершения прохождения");
    if (completedAt.getTime() < startedAt.getTime() ||
        completedAt.getTime() > Date.now() + 5 * 60 * 1000) {
      return fail("Некорректные даты прохождения", 400, "INVALID_DATES");
    }

    const bcis = validateAnswers(body.bcisAnswers, 15, "BCIS");
    const bcisReflectiveness = sumItems(bcis, BCIS_REFLECTIVENESS_ITEMS);
    const bcisSelfCertainty = sumItems(bcis, BCIS_SELF_CERTAINTY_ITEMS);
    const bcisComposite = bcisReflectiveness - bcisSelfCertainty;

    const mcq = validateAnswers(body.mcq30Answers, 30, "MCQ-30");
    const mcqScores = Object.fromEntries(
      Object.entries(MCQ_SCALES).map(([key, items]) => [key, sumItems(mcq, items)]),
    ) as Record<keyof typeof MCQ_SCALES, number>;
    const mcqTotal = mcq.reduce((sum, value) => sum + value, 0);

    const wcstStartedAt = parseDate(body.wcstStartedAt, "начала WCST");
    const wcstCompletedAt = parseDate(body.wcstCompletedAt, "завершения WCST");
    const wcst = validateWcst(body.wcstTrials, wcstStartedAt, wcstCompletedAt);
    const beads = validateBeads(body.beadsSeries);

    const record = {
      client_session_id: clientSessionId,
      participant_code: participantCode,
      age: demographics.age,
      sex: demographics.sex,
      study_protocol_version: PROTOCOL_VERSION,
      scoring_version: SCORING_VERSION,
      started_at: startedAt.toISOString(),
      completed_at: completedAt.toISOString(),

      bcis_answers: bcis,
      bcis_reflectiveness: bcisReflectiveness,
      bcis_self_certainty: bcisSelfCertainty,
      bcis_composite: bcisComposite,

      mcq30_answers: mcq,
      mcq30_positive_beliefs: mcqScores.mcq30_positive_beliefs,
      mcq30_negative_beliefs: mcqScores.mcq30_negative_beliefs,
      mcq30_memory_distrust: mcqScores.mcq30_memory_distrust,
      mcq30_control_need: mcqScores.mcq30_control_need,
      mcq30_cognitive_awareness: mcqScores.mcq30_cognitive_awareness,
      mcq30_total: mcqTotal,

      wcst_presented_cards: wcst.presented,
      wcst_correct_responses: wcst.correct,
      wcst_total_errors: wcst.errors,
      wcst_perseverative_responses: wcst.perseverativeResponses,
      wcst_perseverative_errors: wcst.perseverativeErrors,
      wcst_non_perseverative_errors: wcst.nonPerseverativeErrors,
      wcst_completed_categories: wcst.completedCategories,
      wcst_mean_reaction_ms: wcst.meanReactionMs,
      wcst_median_reaction_ms: wcst.medianReactionMs,
      wcst_duration_ms: wcst.durationMs,
      wcst_response_sequence: wcst.responseSequence,

      beads_series_completed: beads.completed,
      beads_total_draws: beads.totalDraws,
      beads_correct_choices: beads.correctChoices,
      beads_mean_draws: beads.meanDraws,
      beads_mean_initial_probability_a: beads.meanInitialProbability,
      beads_mean_final_probability_a: beads.meanFinalProbability,
      beads_mean_probability_change: beads.meanProbabilityChange,
      beads_correct_85_15: beads.correct8515,
      beads_correct_60_40: beads.correct6040,
      beads_series: beads.rows,
    };

    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const secretKey = secretKeys.default;
    if (!secretKey) {
      console.error("SUPABASE_SECRET_KEYS.default is unavailable");
      return fail("Сервер не настроен для сохранения результатов", 500, "SERVER_CONFIGURATION_ERROR");
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL") || "", secretKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });

    const { data, error } = await supabase.rpc("store_research_submission", { p_record: record });
    if (error) {
      if (error.code === "23505") {
        return fail("Этот исследовательский шифр уже зарегистрирован. Обратитесь к организатору исследования.", 409, "PARTICIPANT_CODE_ALREADY_USED");
      }
      console.error("Submission storage error:", error.code || "unknown", error.message || "unknown");
      return fail("Не удалось сохранить результаты на сервере. Попробуйте отправить их ещё раз.", 500, "DATABASE_WRITE_FAILED");
    }

    return jsonResponse({
      ok: true,
      sessionId: data?.id || null,
      alreadySubmitted: data?.already_submitted === true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Некорректный исследовательский протокол";
    return fail(message, 400, "INVALID_DATA");
  }
});
