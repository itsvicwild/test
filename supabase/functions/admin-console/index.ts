const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, x-client-info, x-admin-session",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function fail(message: string, status = 400, code = "ADMIN_REQUEST_FAILED") {
  return jsonResponse({ ok: false, code, message }, status);
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function safeText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail("Метод не поддерживается", 405, "METHOD_NOT_ALLOWED");

  try {
    const keyMap = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    const expectedApiKey = keyMap.default;
    if (!expectedApiKey || req.headers.get("apikey") !== expectedApiKey) {
      return fail("Неверный ключ приложения", 401, "INVALID_API_KEY");
    }

    const raw = await req.text();
    if (raw.length > 300000) return fail("Слишком большой запрос", 413, "PAYLOAD_TOO_LARGE");

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw);
    } catch {
      return fail("Не удалось прочитать запрос", 400, "INVALID_JSON");
    }

    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const secretKey = secretKeys.default;
    const projectUrl = Deno.env.get("SUPABASE_URL");
    if (!secretKey || !projectUrl) {
      console.error("Admin backend environment is incomplete");
      return fail("Серверная панель не настроена", 500, "SERVER_CONFIGURATION_ERROR");
    }

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(projectUrl, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });

    const action = safeText(body.action, 32);

    if (action === "login") {
      const passphrase = typeof body.passphrase === "string" ? body.passphrase : "";
      const normalizedPassphrase = passphrase.trim().toLowerCase();
      if (normalizedPassphrase.length < 5 || normalizedPassphrase.length > 256) {
        return fail("Проверьте административный код доступа", 401, "INVALID_ADMIN_CREDENTIALS");
      }

      const sessionToken = randomToken();
      const sessionHash = await sha256Hex(sessionToken);
      const passphraseHash = await sha256Hex(normalizedPassphrase);
      const forwardedFor = req.headers.get("x-forwarded-for") || "";
      const clientIp = forwardedFor.split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "unknown";
      const ipHash = await sha256Hex(clientIp);

      const { data: accepted, error } = await supabase.rpc("admin_create_session", {
        p_passphrase_hash: passphraseHash,
        p_session_hash: sessionHash,
        p_ip_hash: ipHash,
      });
      if (error) {
        console.error("Admin login storage error:", error.code || "unknown");
        return fail("Не удалось проверить доступ. Попробуйте позже.", 500, "ADMIN_AUTH_ERROR");
      }
      if (accepted !== true) {
        return fail("Код доступа неверен или временно заблокирован. Проверьте ввод и попробуйте позже.", 401, "INVALID_ADMIN_CREDENTIALS");
      }

      return jsonResponse({
        ok: true,
        sessionToken,
        expiresInSeconds: 8 * 60 * 60,
      });
    }

    const sessionToken = req.headers.get("x-admin-session") || "";
    const sessionHash = await sha256Hex(sessionToken);
    const { data: validSession, error: sessionError } = await supabase.rpc("admin_check_session", {
      p_session_hash: sessionHash,
    });
    if (sessionError || validSession !== true) {
      return fail("Сеанс администратора истёк. Войдите повторно.", 401, "ADMIN_SESSION_EXPIRED");
    }

    if (action === "logout") {
      const { error } = await supabase.rpc("admin_revoke_session", { p_session_hash: sessionHash });
      if (error) return fail("Не удалось завершить сеанс", 500, "ADMIN_LOGOUT_ERROR");
      return jsonResponse({ ok: true });
    }

    if (action === "list") {
      const { data, error } = await supabase
        .from("study_sessions")
        .select([
          "id", "participant_code", "age", "sex", "started_at", "completed_at", "submitted_at",
          "review_status", "excluded_from_analysis", "psychologist_note", "exclusion_reason",
          "bcis_reflectiveness", "bcis_self_certainty", "bcis_composite",
          "mcq30_positive_beliefs", "mcq30_negative_beliefs", "mcq30_memory_distrust",
          "mcq30_control_need", "mcq30_cognitive_awareness", "mcq30_total",
          "wcst_presented_cards", "wcst_correct_responses", "wcst_total_errors",
          "wcst_perseverative_errors", "wcst_completed_categories",
          "beads_correct_choices", "beads_total_draws", "beads_mean_draws",
        ].join(","))
        .order("submitted_at", { ascending: false })
        .limit(500);
      if (error) {
        console.error("Admin list error:", error.code || "unknown");
        return fail("Не удалось загрузить список протоколов", 500, "ADMIN_LIST_ERROR");
      }
      return jsonResponse({ ok: true, rows: data || [] });
    }

    if (action === "detail") {
      const id = safeText(body.id, 64);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        return fail("Некорректный идентификатор протокола");
      }

      const [sessionResult, beadsResult] = await Promise.all([
        supabase.from("study_sessions").select("*").eq("id", id).maybeSingle(),
        supabase.from("study_beads_series").select("*").eq("session_id", id).order("series_number", { ascending: true }),
      ]);

      if (sessionResult.error || beadsResult.error) {
        console.error("Admin detail error:", sessionResult.error?.code || beadsResult.error?.code || "unknown");
        return fail("Не удалось загрузить подробности протокола", 500, "ADMIN_DETAIL_ERROR");
      }
      if (!sessionResult.data) return fail("Протокол не найден", 404, "PROTOCOL_NOT_FOUND");
      return jsonResponse({ ok: true, session: sessionResult.data, beadsSeries: beadsResult.data || [] });
    }

    if (action === "update") {
      const id = safeText(body.id, 64);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        return fail("Некорректный идентификатор протокола");
      }
      const reviewStatus = safeText(body.reviewStatus, 16);
      if (!["new", "reviewed", "excluded"].includes(reviewStatus)) {
        return fail("Неизвестный статус проверки");
      }
      const note = safeText(body.psychologistNote, 6000);
      const exclusionReason = safeText(body.exclusionReason, 2000);
      const excluded = reviewStatus === "excluded";
      const update = {
        review_status: reviewStatus,
        excluded_from_analysis: excluded,
        exclusion_reason: excluded ? (exclusionReason || null) : null,
        psychologist_note: note || null,
        reviewed_at: reviewStatus === "new" ? null : new Date().toISOString(),
      };
      const { data, error } = await supabase
        .from("study_sessions")
        .update(update)
        .eq("id", id)
        .select("id, review_status, excluded_from_analysis, exclusion_reason, psychologist_note, reviewed_at")
        .maybeSingle();
      if (error) {
        console.error("Admin update error:", error.code || "unknown");
        return fail("Не удалось сохранить заметку и статус", 500, "ADMIN_UPDATE_ERROR");
      }
      if (!data) return fail("Протокол не найден", 404, "PROTOCOL_NOT_FOUND");
      return jsonResponse({ ok: true, record: data });
    }

    return fail("Неизвестное действие панели", 400, "UNKNOWN_ACTION");
  } catch (error) {
    console.error("Admin function unexpected error:", error instanceof Error ? error.message : "unknown");
    return fail("Внутренняя ошибка панели. Попробуйте ещё раз.", 500, "ADMIN_INTERNAL_ERROR");
  }
});
