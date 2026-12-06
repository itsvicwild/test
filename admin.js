
(function () {
  'use strict';

  const API_URL = 'https://wxfzoceecprlbpitotoj.supabase.co';
  const PUBLISHABLE_KEY = 'sb_publishable_03EaC-pR6pNeVUWpAULbsw_y-4o4DGK';
  const FUNCTION_NAME = 'admin-console';
  const STORAGE_KEY = 'psychology_admin_session';
  const app = document.getElementById('admin-app');
  let rows = [];
  let activeRecord = null;

  const BCIS_ITEMS = [
      "Иногда я ошибался, оценивая отношение других людей ко мне.",
      "Я уверен, что правильно оцениваю то, что со мной происходит.",
      "Окружающие могут лучше понимать причины того необычного, что со мной происходит, нежели я сам.",
      "Порой я слишком быстро делал выводы из ситуации.",
      "Некоторые мои переживания и представления, казавшиеся мне абсолютно реальными, возможно, были плодом моего воображения.",
      "Некоторые мои мысли, в истинности которых я был уверен, оказались ложными.",
      "Если я чувствую, что что-то правда, значит, это действительно правда.",
      "Даже когда я абсолютно уверен, что я прав, я могу ошибаться.",
      "Я лучше кого бы то ни было знаю, в чем заключаются мои проблемы.",
      "Если люди не согласны со мной, обычно они ошибаются.",
      "Я не могу доверять мнению других людей обо мне и о том, что со мной происходит.",
      "Если кто-то уверяет, что мои убеждения ошибочны, я стараюсь к этому прислушаться.",
      "Я всегда могу доверять своим собственным убеждениям.",
      "Чаще всего существует более чем одно возможное объяснение того, почему люди делают то, что они делают.",
      "Мои необычные переживания могут быть связаны с тем, что я расстроился или напряжен."
    ];
  const MCQ_ITEMS = [
      "Волнение помогает мне избежать проблем в будущем.",
      "Моё волнение опасно для меня.",
      "Тревожные мысли не исчезают, несмотря на попытки остановить их.",
      "Беспокойством я могу довести себя до болезни, плохого самочувствия.",
      "Я осознаю, как я мыслю, когда размышляю над решением проблемы.",
      "Если я позволю себе отвлечься от тревожных мыслей и вдруг произойдёт то, чего я опасаюсь, это будет по моей вине.",
      "Волнение помогает мне оставаться собранным(-ой).",
      "Я не уверен(а) в своих способностях запоминать слова и названия.",
      "Я должен(на) всегда контролировать свои мысли.",
      "Волнение помогает мне «разложить всё по полочкам».",
      "Я не могу отвлечься от тревожных мыслей.",
      "Я контролирую свои мысли.",
      "Мне кажется, что я много размышляю о своих мыслях.",
      "Моя память не такая хорошая: порой она может ввести меня в заблуждение, я часто что-то забываю.",
      "Я буду наказан(а) за то, что не контролирую определённые мысли.",
      "Моё волнение может свести меня с ума.",
      "Я непрерывно осознаю ход своих мыслей.",
      "У меня плохая память.",
      "Я обращаю пристальное внимание на то, как работает мой ум.",
      "Волнение помогает мне справляться с трудными жизненными ситуациями.",
      "Неумение контролировать собственные мысли — признак слабости.",
      "Если я начинаю волноваться, то не могу остановиться.",
      "Волнение помогает мне решать проблемы.",
      "У меня плохая память на места.",
      "Некоторые мысли слишком плохие, чтобы держать их в голове.",
      "Я не доверяю моей памяти.",
      "Если я не смогу контролировать свои мысли, я не буду нормально функционировать.",
      "Мне нужно беспокоиться, чтобы справляться с трудностями.",
      "У меня плохая память на события.",
      "Я постоянно изучаю свои мысли."
    ];

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[ch]));

  const token = () => {
    try { return sessionStorage.getItem(STORAGE_KEY) || ''; }
    catch (error) { return ''; }
  };

  async function api(action, payload = {}, sessionToken = token()) {
    const headers = { 'Content-Type':'application/json', 'apikey':PUBLISHABLE_KEY };
    if (sessionToken) headers['x-admin-session'] = sessionToken;
    const response = await fetch(API_URL + '/functions/v1/' + FUNCTION_NAME, {
      method:'POST', headers, body:JSON.stringify({ action, ...payload })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) {
      const error = new Error(data.message || 'Не удалось выполнить запрос.');
      error.code = data.code || 'REQUEST_FAILED';
      if (response.status === 401 && action !== 'login') {
        try { sessionStorage.removeItem(STORAGE_KEY); } catch (storageError) {}
      }
      throw error;
    }
    return data;
  }

  function showLogin(message = '') {
    app.innerHTML =
      '<section class="login-card">' +
        '<div class="eyebrow">Исследовательская система</div>' +
        '<h1>Панель психолога</h1>' +
        '<p>Введите общий административный код доступа, чтобы открыть протоколы исследования.</p>' +
        '<form id="login-form">' +
          '<label class="field-label" for="admin-passphrase">Код доступа</label>' +
          '<input class="field" id="admin-passphrase" type="password" autocomplete="current-password" maxlength="256" placeholder="Административный код" required>' +
          '<div class="button-row"><button class="btn btn-primary" id="login-button" type="submit" style="width:100%">Открыть панель →</button></div>' +
        '</form>' +
        (message ? '<div class="error-box" role="alert">' + esc(message) + '</div>' : '') +
        '<p class="login-footnote">Доступ действует в этой вкладке до восьми часов. Для завершения работы используйте кнопку «Выйти».</p>' +
        '<div class="button-row"><a class="btn btn-quiet" href="./index.html" style="text-decoration:none">Вернуться к исследованию</a></div>' +
      '</section>';

    document.getElementById('login-form').addEventListener('submit', login);
    document.getElementById('admin-passphrase').focus();
  }

  async function login(event) {
    event.preventDefault();
    const input = document.getElementById('admin-passphrase');
    const button = document.getElementById('login-button');
    button.disabled = true;
    button.textContent = 'Проверяем доступ…';
    try {
      const result = await api('login', { passphrase:input.value }, '');
      sessionStorage.setItem(STORAGE_KEY, result.sessionToken);
      await loadRows();
    } catch (error) {
      showLogin(error.message || 'Не удалось проверить доступ.');
    }
  }

  function statusLabel(status) {
    return status === 'reviewed' ? 'Проверена' : status === 'excluded' ? 'Исключена' : 'Ожидает проверки';
  }

  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' :
      date.toLocaleString('ru-RU', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' });
  }

  async function loadRows() {
    app.innerHTML = '<section class="login-card"><div class="eyebrow">Панель психолога</div><h1>Загружаем протоколы…</h1><p>Получаем сводные результаты исследования.</p></section>';
    try {
      const result = await api('list');
      rows = Array.isArray(result.rows) ? result.rows : [];
      renderDashboard();
    } catch (error) {
      if (error.code === 'ADMIN_SESSION_EXPIRED') return showLogin(error.message);
      app.innerHTML =
        '<section class="login-card"><div class="eyebrow">Панель психолога</div><h1>Не удалось загрузить данные</h1><p>' + esc(error.message) + '</p>' +
        '<div class="button-row"><button class="btn btn-primary" id="retry">Повторить</button><button class="btn btn-quiet" id="exit">Выйти</button></div></section>';
      document.getElementById('retry').addEventListener('click', loadRows);
      document.getElementById('exit').addEventListener('click', logout);
    }
  }

  function visibleRows() {
    const query = (document.getElementById('search')?.value || '').trim().toLowerCase();
    const status = document.getElementById('status-filter')?.value || 'all';
    return rows.filter(row => {
      const haystack = [row.participant_code, row.age, row.sex, row.psychologist_note].join(' ').toLowerCase();
      return (!query || haystack.includes(query)) && (status === 'all' || row.review_status === status);
    });
  }

  function renderRows() {
    const target = document.getElementById('participant-rows');
    if (!target) return;
    const filtered = visibleRows();
    if (!filtered.length) {
      target.innerHTML = '<div class="empty">По выбранным условиям протоколов не найдено.</div>';
      return;
    }
    target.innerHTML = filtered.map(row =>
      '<button class="participant-row" type="button" data-id="' + esc(row.id) + '">' +
        '<span><span class="participant-code">' + esc(row.participant_code) + '</span><span class="mobile-age"> · ' + esc(row.age) + ' лет</span></span>' +
        '<span class="muted-cell hide-tablet">' + esc(row.age) + '</span>' +
        '<span class="muted-cell hide-tablet">' + (row.sex === 'female' ? 'Женский' : 'Мужской') + '</span>' +
        '<span class="muted-cell hide-tablet">' + esc(formatDate(row.submitted_at)) + '</span>' +
        '<span class="status-cell"><span class="status ' + esc(row.review_status) + '">' + statusLabel(row.review_status) + '</span></span>' +
        '<span class="muted-cell hide-tablet">BCIS ' + esc(row.bcis_composite) + ' · MCQ ' + esc(row.mcq30_total) + ' · WCST ' + esc(row.wcst_total_errors) + ' ош.</span>' +
      '</button>'
    ).join('');
    target.querySelectorAll('[data-id]').forEach(button => button.addEventListener('click', () => openRecord(button.dataset.id)));
  }

  function renderDashboard() {
    const total = rows.length;
    const fresh = rows.filter(row => row.review_status === 'new').length;
    const reviewed = rows.filter(row => row.review_status === 'reviewed').length;
    const excluded = rows.filter(row => row.review_status === 'excluded').length;
    app.innerHTML =
      '<header class="workspace-header">' +
        '<div><div class="eyebrow">Исследовательская система · администрирование</div><h1>Результаты исследования</h1><p class="subheading">Участники, сводные показатели и проверка протоколов</p></div>' +
        '<div class="header-actions"><button class="btn btn-soft" id="refresh">↻ Обновить</button><button class="btn btn-quiet" id="export">Экспорт CSV</button><button class="btn btn-quiet" id="logout">Выйти</button></div>' +
      '</header>' +
      '<section class="stat-grid">' +
        '<div class="stat-card"><div class="stat-value">' + total + '</div><div class="stat-label">Всего протоколов</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + fresh + '</div><div class="stat-label">Ожидают проверки</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + reviewed + '</div><div class="stat-label">Проверены</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + excluded + '</div><div class="stat-label">Исключены</div></div>' +
      '</section>' +
      '<section class="toolbar">' +
        '<input class="field search-field" id="search" type="search" placeholder="Поиск по шифру, возрасту или заметке…">' +
        '<select class="field filter-field" id="status-filter"><option value="all">Все протоколы</option><option value="new">Ожидают проверки</option><option value="reviewed">Проверены</option><option value="excluded">Исключены</option></select>' +
      '</section>' +
      '<section class="table-shell"><div class="list-heading"><span>Шифр</span><span>Возраст</span><span>Пол</span><span>Отправлен</span><span>Статус</span><span>Краткие результаты</span></div><div id="participant-rows"></div></section>' +
      '<p class="list-footnote">Показаны последние 500 протоколов. Тестовые и синтетические прохождения в этой таблице не отображаются.</p>';
    document.getElementById('refresh').addEventListener('click', loadRows);
    document.getElementById('export').addEventListener('click', exportCsv);
    document.getElementById('logout').addEventListener('click', logout);
    document.getElementById('search').addEventListener('input', renderRows);
    document.getElementById('status-filter').addEventListener('change', renderRows);
    renderRows();
  }

  function download(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = filename;
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  function exportCsv() {
    const columns = [
      ['participant_code','Шифр'], ['age','Возраст'], ['sex','Пол'], ['submitted_at','Дата отправки'],
      ['review_status','Статус проверки'], ['excluded_from_analysis','Исключён из анализа'],
      ['bcis_reflectiveness','BCIS — Саморефлексия'], ['bcis_self_certainty','BCIS — Самоуверенность'], ['bcis_composite','BCIS — Композитный индекс'],
      ['mcq30_positive_beliefs','MCQ-30 — Позитивные убеждения'], ['mcq30_negative_beliefs','MCQ-30 — Негативные убеждения'],
      ['mcq30_memory_distrust','MCQ-30 — Недоверие к памяти'], ['mcq30_control_need','MCQ-30 — Потребность в контроле мыслей'],
      ['mcq30_cognitive_awareness','MCQ-30 — Внимательность к мышлению'], ['mcq30_total','MCQ-30 — Общий балл'],
      ['wcst_presented_cards','WCST — Карточек'], ['wcst_correct_responses','WCST — Правильные ответы'],
      ['wcst_total_errors','WCST — Все ошибки'], ['wcst_perseverative_errors','WCST — Персеверативные ошибки'],
      ['wcst_completed_categories','WCST — Категории'], ['beads_correct_choices','Beads Task — Верные решения из 6'],
      ['beads_total_draws','Beads Task — Всего извлечений'], ['beads_mean_draws','Beads Task — Среднее извлечений'],
      ['psychologist_note','Заметка психолога']
    ];
    const quote = value => '"' + String(value ?? '').replace(/"/g,'""') + '"';
    const lines = [columns.map(col => quote(col[1])).join(';')];
    rows.forEach(row => lines.push(columns.map(([key]) => quote(
      key === 'sex' ? (row.sex === 'female' ? 'Женский' : 'Мужской') :
      key === 'review_status' ? statusLabel(row.review_status) :
      key === 'submitted_at' ? formatDate(row.submitted_at) :
      key === 'excluded_from_analysis' ? (row.excluded_from_analysis ? 'Да' : 'Нет') : row[key]
    )).join(';')));
    download('результаты_исследования.csv','\uFEFF'+lines.join('\r\n'),'text/csv;charset=utf-8');
  }

  async function openRecord(id) {
    app.innerHTML = '<section class="login-card"><div class="eyebrow">Протокол участника</div><h1>Загружаем подробности…</h1></section>';
    try {
      activeRecord = await api('detail', { id });
      renderDetail();
    } catch (error) {
      if (error.code === 'ADMIN_SESSION_EXPIRED') return showLogin(error.message);
      renderDashboard();
      alert(error.message || 'Не удалось открыть протокол.');
    }
  }

  function score(value,label) {
    return '<div class="score"><div class="score-value">' + esc(value ?? '—') + '</div><div class="score-label">' + esc(label) + '</div></div>';
  }

  function answerTable(questions,answers) {
    const values = Array.isArray(answers) ? answers : [];
    return '<div class="table-scroll"><table class="data-table answer-table"><thead><tr><th>№</th><th>Утверждение</th><th>Ответ (1–4)</th></tr></thead><tbody>' +
      values.map((value,index) => '<tr><td>'+(index+1)+'</td><td>'+esc(questions[index] || ('Вопрос '+(index+1)))+'</td><td><strong>'+esc(value)+'</strong></td></tr>').join('') +
      '</tbody></table></div>';
  }

  function renderDetail() {
    const s = activeRecord?.session;
    if (!s) return renderDashboard();
    const beads = activeRecord.beadsSeries || [];
    const seriesRows = beads.map(item =>
      '<tr><td>'+item.series_number+'</td><td>'+esc(item.ratio)+'</td><td>'+item.draws_to_decision+'</td><td>'+item.initial_probability_a+'% → '+item.final_probability_a+'%</td><td>'+item.probability_change+' п.п.</td><td>'+esc(item.selected_jar)+'</td><td>'+(item.is_correct?'Верно':'Неверно')+'</td></tr>'
    ).join('');
    const observationTables = beads.map(item =>
      '<h3>Серия '+item.series_number+' · '+esc(item.ratio)+'</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Шаг</th><th>Бусина</th><th>P(A)</th><th>P(B)</th><th>Действие</th></tr></thead><tbody>'+
      (item.observations || []).map(obs => '<tr><td>'+obs.step_number+'</td><td>'+({B:'Синяя',R:'Красная',G:'Зелёная',Y:'Жёлтая'}[obs.bead_color] || esc(obs.bead_color))+'</td><td>'+obs.probability_a+'%</td><td>'+(100-obs.probability_a)+'%</td><td>'+ (obs.action==='draw_next'?'Продолжить':obs.action==='choose_A'?'Выбор А':'Выбор Б')+'</td></tr>').join('')+
      '</tbody></table></div>'
    ).join('');
    const wcstRows = (s.wcst_response_sequence || []).map(item =>
      '<tr><td>'+item.trial_number+'</td><td>'+item.category_block+'</td><td>'+esc(item.response_category)+'</td><td>'+(item.correct?'Да':'Нет')+'</td><td>'+(item.perseverative_response?'Да':'Нет')+'</td><td>'+(item.perseverative_error?'Да':'Нет')+'</td></tr>'
    ).join('');
    app.innerHTML =
      '<div class="detail-heading"><div><div class="eyebrow">Карточка участника</div><h1>'+esc(s.participant_code)+'</h1><p class="subheading">Завершён '+esc(formatDate(s.completed_at))+'</p></div><div class="detail-actions"><button class="btn btn-quiet" id="back">← К списку</button><button class="btn btn-soft" id="json">Скачать JSON</button></div></div>'+
      '<section class="card"><h2>Участник и протокол</h2><div class="demographic-grid">'+
        '<div class="demographic"><div class="demographic-label">Шифр</div><div class="demographic-value">'+esc(s.participant_code)+'</div></div>'+
        '<div class="demographic"><div class="demographic-label">Возраст</div><div class="demographic-value">'+esc(s.age)+'</div></div>'+
        '<div class="demographic"><div class="demographic-label">Пол</div><div class="demographic-value">'+(s.sex==='female'?'Женский':'Мужской')+'</div></div>'+
        '<div class="demographic"><div class="demographic-label">Отправлен</div><div class="demographic-value">'+esc(formatDate(s.submitted_at))+'</div></div>'+
      '</div></section>'+
      '<section class="card"><h2>BCIS · Инсайт-когниции</h2><div class="score-grid">'+
        score(s.bcis_reflectiveness,'Саморефлексия · 9–36')+score(s.bcis_self_certainty,'Самоуверенность · 6–24')+score(s.bcis_composite,'Композитный индекс')+
      '</div><h3>Ответы по пунктам</h3>'+answerTable(BCIS_ITEMS,s.bcis_answers)+'</section>'+
      '<section class="card"><h2>MCQ-30 · Метакогнитивные убеждения</h2><div class="score-grid five">'+
        score(s.mcq30_positive_beliefs,'Позитивные убеждения')+score(s.mcq30_negative_beliefs,'Негативные убеждения')+
        score(s.mcq30_memory_distrust,'Недоверие к памяти')+score(s.mcq30_control_need,'Потребность в контроле')+
        score(s.mcq30_cognitive_awareness,'Внимательность к мышлению')+score(s.mcq30_total,'Общий балл · 30–120')+
      '</div><h3>Ответы по пунктам</h3>'+answerTable(MCQ_ITEMS,s.mcq30_answers)+'</section>'+
      '<section class="card"><h2>WCST-128 · Когнитивная гибкость</h2><div class="score-grid five">'+
        score(s.wcst_presented_cards,'Предъявлено карточек')+score(s.wcst_correct_responses,'Правильные ответы')+
        score(s.wcst_total_errors,'Все ошибки')+score(s.wcst_perseverative_responses,'Персеверативные ответы')+
        score(s.wcst_perseverative_errors,'Персеверативные ошибки')+score(s.wcst_non_perseverative_errors,'Неперсеверативные ошибки')+
        score(s.wcst_completed_categories,'Завершённые категории')+score(s.wcst_mean_reaction_ms,'Среднее время, мс')+
        score(s.wcst_median_reaction_ms,'Медианное время, мс')+
      '</div><p class="save-hint" style="margin-top:12px">Используется исследовательский прототип подсчёта; его клиническая валидность не установлена.</p><h3>Последовательность ответов</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Карточка</th><th>Блок</th><th>Категория</th><th>Верно</th><th>Персеверативный ответ</th><th>Персеверативная ошибка</th></tr></thead><tbody>'+wcstRows+'</tbody></table></div></section>'+
      '<section class="card"><h2>Beads Task · Задача с бусинами</h2><div class="score-grid">'+
        score(s.beads_correct_choices+' / 6','Правильные решения')+score(s.beads_total_draws,'Всего извлечений')+score(s.beads_mean_draws,'Среднее извлечений на серию')+
      '</div><h3>Итоги шести серий</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Серия</th><th>Соотношение</th><th>Извлечений</th><th>P(A): начало → конец</th><th>Изменение</th><th>Выбор</th><th>Решение</th></tr></thead><tbody>'+seriesRows+'</tbody></table></div>'+observationTables+'</section>'+
      '<section class="card"><h2>Заметка и проверка психолога</h2><div class="review-grid">'+
        '<div class="field-group"><label class="field-label" for="review-status">Статус протокола</label><select class="field" id="review-status"><option value="new"'+(s.review_status==='new'?' selected':'')+'>Ожидает проверки</option><option value="reviewed"'+(s.review_status==='reviewed'?' selected':'')+'>Проверен</option><option value="excluded"'+(s.review_status==='excluded'?' selected':'')+'>Исключён из анализа</option></select></div>'+
        '<div class="field-group"><label class="field-label" for="exclusion-reason">Причина исключения (при необходимости)</label><input class="field" id="exclusion-reason" maxlength="2000" value="'+esc(s.exclusion_reason||'')+'" placeholder="Например, технический сбой"></div>'+
      '</div><div class="field-group" style="margin-top:13px"><label class="field-label" for="psychologist-note">Рабочая заметка психолога</label><textarea class="field field-area" id="psychologist-note" maxlength="6000" placeholder="Наблюдения, комментарии к интерпретации, вопросы для проверки…">'+esc(s.psychologist_note||'')+'</textarea></div>'+
      '<div class="save-row"><span class="save-hint">Исключение не удаляет протокол, а только помечает его для анализа.</span><button class="btn btn-primary" id="save-review">Сохранить изменения</button></div></section>';

    document.getElementById('back').addEventListener('click',renderDashboard);
    document.getElementById('json').addEventListener('click',()=>download('протокол_'+s.participant_code+'.json',JSON.stringify(activeRecord,null,2),'application/json;charset=utf-8'));
    document.getElementById('save-review').addEventListener('click',saveReview);
  }

  async function saveReview() {
    const s = activeRecord?.session;
    if (!s) return;
    const button = document.getElementById('save-review');
    button.disabled = true;
    button.textContent = 'Сохраняем…';
    try {
      await api('update',{
        id:s.id,
        reviewStatus:document.getElementById('review-status').value,
        exclusionReason:document.getElementById('exclusion-reason').value,
        psychologistNote:document.getElementById('psychologist-note').value
      });
      const id=s.id;
      await loadRows();
      await openRecord(id);
    } catch(error) {
      if(error.code==='ADMIN_SESSION_EXPIRED') return showLogin(error.message);
      button.disabled=false;
      button.textContent='Повторить сохранение';
      alert(error.message||'Не удалось сохранить изменения.');
    }
  }

  async function logout() {
    const currentToken=token();
    try { await api('logout',{},currentToken); } catch(error) {}
    try { sessionStorage.removeItem(STORAGE_KEY); } catch(error) {}
    rows=[];
    activeRecord=null;
    showLogin();
  }

  if (token()) loadRows();
  else showLogin();
})();
