(() => {
  const $ = s => document.querySelector(s);
  const MIN = 12, MAX = 5000;
  const ICON = { Confirmed: '✓', Unclear: '!', Missing: '○' };
  const request = $('#request'), analyzeBtn = $('#analyzeBtn'), notice = $('#notice'), resultsArea = $('#resultsArea');
  const state = { data: null, tab: 'review', filter: 'All', selected: null, briefEdited: false, questionsEdited: false };

  let loading = false;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cls = s => s.toLowerCase().replace(/\s+/g, '-');

  function notify(msg, type = 'info', retry = false) {
    notice.hidden = false;
    notice.className = `notice ${type}`;
    notice.textContent = msg;
    if (retry) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'text-btn'; b.textContent = 'Retry';
      b.addEventListener('click', () => analyze());
      notice.append(' ', b);
    }
  }

  // ---------- input ----------
  function updateInput() {
    const n = request.value.length;
    $('#charCount').textContent = n > MAX ? `${n.toLocaleString()} / 5,000 · too long, please shorten` : `${n.toLocaleString()} / 5,000`;
    $('#charCount').classList.toggle('over', n > MAX);
    analyzeBtn.disabled = request.value.trim().length < MIN || n > MAX;
  }
  request.addEventListener('input', updateInput);

  // ---------- tabs and filters ----------
  function showTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.tab').forEach(b => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    $('#reviewView').hidden = tab !== 'review';
    $('#briefView').hidden = tab !== 'brief';
    $('#questionsView').hidden = tab !== 'questions';
  }
  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  document.querySelectorAll('.filter').forEach(b => b.addEventListener('click', () => { state.filter = b.dataset.filter; renderReview(); }));

  // ---------- review list (one row per finding) ----------
  function renderReview() {
    const rows = state.data.rows;
    const list = state.filter === 'All' ? rows : rows.filter(r => r.status === state.filter);
    $('#reviewList').innerHTML = list.map(r => `
      <button type="button" class="review-row ${state.selected === r.id ? 'selected' : ''}" data-id="${esc(r.id)}" aria-pressed="${state.selected === r.id}">
        <span class="status-tag ${cls(r.status)}">${ICON[r.status]} ${esc(r.status)}</span>
        <span class="row-main"><strong>${esc(r.label)}</strong><span>${esc(r.detail)}</span>
          ${r.status === 'Unclear' && r.reason ? `<small class="no-quote">Why unclear: ${esc(r.reason)}${r.origin === 'code' ? ' (flagged by a code check)' : ''}</small>` : ''}
          ${r.quote ? `<q>${esc(r.quote)}</q>` : '<small class="no-quote">No supporting quote in request</small>'}</span>
        <span class="priority-tag">${esc(r.priority)}</span>
      </button>`).join('') || '<p class="empty-state">No items in this filter.</p>';
    const count = s => rows.filter(r => r.status === s).length;
    $('#allCount').textContent = rows.length;
    $('#confirmedCount').textContent = count('Confirmed');
    $('#unclearCount').textContent = count('Unclear');
    $('#missingCount').textContent = count('Missing');
    document.querySelectorAll('.filter').forEach(b => b.classList.toggle('active', b.dataset.filter === state.filter));
    document.querySelectorAll('.review-row').forEach(b => b.addEventListener('click', () => select(b.dataset.id)));
  }

  // ---------- original text with highlights ----------
  function renderOriginal() {
    const { rows, request: text } = state.data;
    const marks = rows.filter(r => r.quote).sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const host = {};
    let html = '', pos = 0, last = null;
    for (const r of marks) {
      if (r.start < pos) { host[r.id] = last; continue; } // overlaps an earlier highlight
      html += esc(text.slice(pos, r.start));
      html += `<mark tabindex="0" role="button" data-id="${esc(r.id)}" class="mark ${cls(r.status)}">${esc(text.slice(r.start, r.end))}</mark>`;
      pos = r.end; last = r.id;
    }
    html += esc(text.slice(pos));
    $('#originalText').innerHTML = html;
    state.host = host;
    document.querySelectorAll('.mark').forEach(m => {
      const go = () => select(m.dataset.id);
      m.addEventListener('click', go);
      m.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  function select(id) {
    const row = state.data.rows.find(r => r.id === id);
    if (!row) return;
    state.selected = id;
    if (state.filter !== 'All' && state.filter !== row.status) state.filter = 'All';
    showTab('review');
    renderReview();
    document.querySelectorAll('#originalText .mark').forEach(m => m.classList.remove('chosen'));
    const target = $(`#originalText .mark[data-id="${CSS.escape(state.host[id] || id)}"]`);
    if (target) { target.classList.add('chosen'); target.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }
    $(`.review-row[data-id="${CSS.escape(id)}"]`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }

  // ---------- render a result ----------
  function render(d) {
    Object.assign(state, { data: d, filter: 'All', selected: null, briefEdited: false, questionsEdited: false });
    $('#briefEditor').value = d.brief;
    $('#questionsEditor').value = d.questionsText;
    $('#briefEdited').hidden = true;
    $('#questionsEdited').hidden = true;
    $('#briefStatus').textContent = 'Generated from confirmed details only';
    $('#quoteCount').textContent = d.quotesFound;
    $('#readinessText').textContent = `${d.readiness.settled} / ${d.readiness.total}`;
    $('#readinessLabel').textContent = d.readiness.ready ? 'High-priority decisions settled' : 'Not ready';
    $('#meterFill').style.width = `${d.readiness.percent}%`;
    const sample = d.source === 'sample';
    $('#sourceBadge').textContent = sample ? 'SAMPLE · PRE-COMPUTED' : 'LIVE ANALYSIS';
    $('#sourceBadge').className = `source-badge ${sample ? 'sample' : ''}`;
    renderReview();
    renderOriginal();
    showTab('review');
    resultsArea.hidden = false;
  }

  // ---------- analysis ----------
  function setBusy(busy) {
    loading = busy;

    analyzeBtn.innerHTML = busy
      ? '<span>Analyzing…</span><span class="spinner"></span>'
      : '<span>Analyze request</span><span aria-hidden="true">→</span>';

    document.querySelectorAll('[data-sample]').forEach(b => {
      b.disabled = busy;
    });

    if (busy) {
      analyzeBtn.disabled = true;
    } else {
      updateInput();
    }
  }

  async function analyze(sampleId = null) {
    if (loading) return;
    if (!sampleId && (request.value.trim().length < MIN || request.value.length > MAX)) return;
    if ((state.briefEdited || state.questionsEdited) && !confirm('This analysis will replace your edited brief or questions. Continue?')) return;
    setBusy(true);
    notify(sampleId ? 'Loading the pre-computed sample…' : 'Analyzing your request…');
    try {
      const r = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sampleId ? { sample: sampleId } : { request: request.value })
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(data.error || 'Analysis failed.'), { code: data.code });
      if (sampleId) { request.value = data.request; updateInput(); }
      const found = data.rows.some(x => x.status !== 'Missing');
      if (!found) {
        // Nothing usable in the text: say so instead of showing a wall of "Missing" rows.
        resultsArea.hidden = true;
        Object.assign(state, { data: null, briefEdited: false, questionsEdited: false });
        notify('No project details found in this text. Paste a client message that says what they want built.', 'info');
        return;
      }
      render(data);
      if (data.source === 'sample') notify('Sample loaded. The model output was prepared in advance, so no live API call was made. The quote check, brief and questions below were produced by the app’s own code.', 'success');
      else notify(data.removed ? `Analysis complete. ${data.removed} item(s) were removed because their quote was not found in the request.` : 'Analysis complete. Every displayed quote was found in your request.', 'success');
    } catch (e) {
      const unavailable = ['QUOTA', 'NO_API_KEY', 'AUTH_ERROR'].includes(e.code);
      const msg = e instanceof TypeError ? 'Could not reach the server.' : e.message;
      notify(`${msg} Your text is still here.${unavailable ? ' You can try a pre-computed sample.' : ''}`, 'error', !unavailable && e.code !== 'TOO_LONG' && e.code !== 'TOO_SHORT');
    } finally {
      setBusy(false);
    }
  }
  analyzeBtn.addEventListener('click', () => analyze());
  document.querySelectorAll('[data-sample]').forEach(b => b.addEventListener('click', () => analyze(b.dataset.sample)));

  // ---------- editing, copy, download ----------
  $('#briefEditor').addEventListener('input', () => {
    state.briefEdited = true;
    $('#briefEdited').hidden = false;
    $('#briefStatus').textContent = 'Edited by you';
  });
  $('#questionsEditor').addEventListener('input', () => {
    state.questionsEdited = true;
    $('#questionsEdited').hidden = false;
  });

  const reviewText = () => {
    const rows = state.data.rows;

    const escapeCell = value =>
      String(value ?? '')
        .replace(/\|/g, '\\|')
        .replace(/\r?\n/g, ' ');

    return [
      '| Status | Decision | Finding | Reason | Evidence |',
      '|---|---|---|---|---|',
      ...rows.map(r =>
        `| ${escapeCell(r.status)} | ${escapeCell(r.label)} | ${escapeCell(r.detail)} | ${escapeCell(r.reason || '—')} | ${escapeCell(r.quote || 'No supporting quote')} |`
      )
    ].join('\n');
  };
  const sourceNote = () => state.data.source === 'sample' ? '\n\n_Sample: pre-computed AI output, not a live analysis._' : '';
  const fullText = () =>
    `# BriefReady analysis\n\n## Original request\n\n${state.data.request}\n\n## Review\n\n${reviewText()}\n\n## Brief\n\n${$('#briefEditor').value}\n\n## Questions\n\n${$('#questionsEditor').value}\n\n_Note: the quote check shows that the words exist in the request, not that each label is right._${sourceNote()}\n`;
  const currentText = () => state.tab === 'brief' ? $('#briefEditor').value : state.tab === 'questions' ? $('#questionsEditor').value : reviewText();

  $('#copyCurrent').addEventListener('click', async () => {
    if (!state.data) return;
    notify((await BriefExport.copy(currentText())) ? 'Current tab copied.' : 'Could not copy automatically. Select the text and copy it by hand.', 'success');
  });
  $('#copyAll').addEventListener('click', async () => {
    if (!state.data) return;
    notify((await BriefExport.copy(fullText())) ? 'Everything copied.' : 'Could not copy automatically. Select the text and copy it by hand.', 'success');
  });
  $('#downloadMd').addEventListener('click', () => {
    if (!state.data) return;
    BriefExport.download('briefready-project-brief.md', fullText());
    notify('Markdown file prepared.', 'success');
  });

  updateInput();
})();
