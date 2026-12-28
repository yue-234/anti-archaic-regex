// AI 调教页：双通道漏网词扫描、候选勾选、手动提示词解析与入库
import {
  AI_SCAN_MAX_CHARS,
  AI_SCAN_TIMEOUT_MS,
  escHtml,
  isSlashRegexSyntax
} from '../constants.js';
import {
  getCustomScheme
} from '../config.js';
import {
  compileAiScanMessages,
  saveScannerSettings
} from '../ai-config.js';
import {
  prepareTextForAiScan,
  prepareCleanedTextForAiScan,
  formatManualScanPrompt,
  buildContextSnippet,
  countRuleMatchesInText,
  parseAndValidateAiScanCandidates,
  loadPatrolPool,
  savePatrolPool,
  mergeCandidatesIntoPatrolPool,
  applyScannedCandidatesToConfig,
  requestAiArchaicScan
} from '../ai-scanner.js';

export function setupAiTab(ctx) {
  const { rt, doc, overlay, state, views, disarmTwoStep, flashSaved, renderHeaderAndTabs } = ctx;
  const {
    env,
    configStore,
    notify,
    mutateConfig,
    processMessage,
    findLatestAssistantMessage
  } = rt;

  const setScanStatus = (tone, text) => {
    const box = overlay.querySelector('#aa-scan-status');
    const settingsBox = overlay.querySelector('#aa-settings-api-status');
    const colorMap = { ok: '#6ee7b7', warn: '#fde68a', err: '#fca5a5', info: '#bfdbfe', muted: '' };
    if (box) {
      box.style.color = colorMap[tone] || '';
      box.textContent = text;
    }
    if (settingsBox && state.activeTab === 'settings') {
      settingsBox.style.color = colorMap[tone] || '';
      settingsBox.textContent = text;
    }
  };

  const setScanRunningState = (running, statusText = '', tone = 'info') => {
    state.scanRunning = running;
    for (const sel of ['#aa-btn-scan-latest', '#aa-btn-scan-load', '#aa-btn-scan-text']) {
      const b = overlay.querySelector(sel);
      if (b) b.disabled = running;
    }
    const cancelBtn = overlay.querySelector('#aa-btn-scan-cancel');
    if (cancelBtn) cancelBtn.style.display = running ? '' : 'none';
    if (statusText) setScanStatus(tone, statusText);
  };

  const updateScanApplyBtnCount = () => {
    const checkedCount = state.scanCandidates.filter(c => c.checked).length;
    const btn = overlay.querySelector('#aa-btn-scan-apply');
    if (btn) {
      btn.disabled = checkedCount === 0;
      btn.textContent = `一键加入已选（${checkedCount} 条）`;
    }
  };

  const renderScanSnippetHtml = item => {
    const sn = item.snippet || { before: '', match: item.sourceWord || item.find, after: '' };
    const dispWord = item.sourceWord || sn.match || item.find;
    const dispRep = item.sourceReplace !== undefined && item.isRegex ? item.replace : item.replace;
    const replText = dispRep === '' ? '（删除）' : dispRep;
    return `${escHtml(sn.before)}<span class="aa-from">${escHtml(dispWord)}</span> → <span class="aa-to">${escHtml(replText)}</span>${escHtml(sn.after)}`;
  };

  const syncScanReprocessUi = () => {
    const slot = overlay.querySelector('#aa-scan-reprocess-slot');
    if (!slot) return;
    if (typeof state.scanTargetMessageId === 'number' && state.scanTargetMessageId >= 0) {
      slot.innerHTML = `<label class="aa-row" style="gap:6px;cursor:pointer;font-size:12px;color:#cbd5e1;">
        <input type="checkbox" id="aa-scan-reprocess" ${state.scanReprocessChecked ? 'checked' : ''} />
        <span>加入后立即补洗第 ${state.scanTargetMessageId} 楼</span>
      </label>`;
    } else {
      slot.innerHTML = '<span class="aa-muted">入库后精准环视与长短语优先置于自定义列表顶部</span>';
    }
  };

  const renderScanCandidates = () => {
    const box = overlay.querySelector('#aa-scan-results');
    if (!box) return;
    if (state.scanCandidates.length === 0) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    const checkedCount = state.scanCandidates.filter(c => c.checked).length;
    const cardsHtml = state.scanCandidates
      .map((item, idx) => {
        const cardCls = item.builtinOverlap || item.customOverlap
          ? 'aa-scan-card is-overlap'
          : item.batchConflict
            ? 'aa-scan-card is-warn'
            : 'aa-scan-card';
        const isTwoCharWhole = !item.isRegex && String(item.sourceWord || item.find || '').length === 2;
        const modeBadge = item.isRegex
          ? `<span class="aa-badge" data-aa-scan-mode-tag="${idx}">正则</span>`
          : isTwoCharWhole
            ? `<span class="aa-badge warn" data-aa-scan-mode-tag="${idx}" title="2 字整词将全局替换，入库前请确认不易与其他字粘连误杀（如「在下→在下雨」），拿不准请在下方切换为窄环视">2字整词</span>`
            : `<span class="aa-badge ok" data-aa-scan-mode-tag="${idx}">字面</span>`;
        const badges = [
          modeBadge,
          `<span class="aa-badge" data-aa-scan-occ="${idx}">命中 ${item.occurrences} 处</span>`
        ];
        if (item.builtinOverlap) badges.push('<span class="aa-badge off">内置规则已可命中</span>');
        else if (item.builtinOverlapInactive) badges.push('<span class="aa-badge warn">内置已关 · 若开启可命中</span>');
        if (item.customOverlap) badges.push('<span class="aa-badge off">自定义规则已可命中</span>');
        if (item.batchConflict) badges.push(`<span class="aa-badge warn">同批冲突 · 已默认取消勾选</span>`);
        if (item.reason) badges.push(`<span class="aa-muted">${escHtml(item.reason)}</span>`);
        const opts = Array.isArray(item.options) ? item.options : [];
        const optSelectHtml =
          opts.length > 0
            ? `<div style="margin-top:6px;">
                <select class="aa-select aa-scan-opt-select" data-aa-scan-idx="${idx}" style="padding:5px 9px;font-size:12px;">
                  ${opts
                    .map(
                      o =>
                        `<option value="${escHtml(o.id)}" ${o.id === item.selectedOptionId ? 'selected' : ''}>${escHtml(o.label)}</option>`
                    )
                    .join('')}
                </select>
              </div>`
            : '';
        const ruleDisp = `${escHtml(item.find)} → ${escHtml(item.replace === '' ? '（删除）' : item.replace)}`;
        return `
          <div class="${cardCls}" data-aa-scan-idx="${idx}">
            <div class="aa-row" style="justify-content:space-between;">
              <label class="aa-row" style="gap:7px;cursor:pointer;flex:1;min-width:140px;">
                <input type="checkbox" class="aa-scan-chk" data-aa-scan-idx="${idx}" ${item.checked ? 'checked' : ''} />
                <b style="font-size:12.5px;color:#f1f5f9;" data-aa-scan-title="${idx}">${escHtml(item.sourceWord || item.find)} → ${escHtml(item.replace === '' ? '空' : item.replace)}</b>
              </label>
              <div class="aa-row" style="gap:5px;">${badges.join('')}</div>
            </div>
            ${optSelectHtml}
            <div style="margin-top:6px;font-size:12px;">
              <code data-aa-scan-rule-code="${idx}">${ruleDisp}</code>
            </div>
            <div class="aa-scan-edit-row">
              <input type="text" class="aa-input mono aa-scan-find" data-aa-scan-idx="${idx}" value="${escHtml(item.find)}" placeholder="实际匹配规则（支持环视正则或字面）" />
              <input type="text" class="aa-input aa-scan-replace" data-aa-scan-idx="${idx}" value="${escHtml(item.replace)}" placeholder="替换为白话（留空表示删除）" />
            </div>
            <div class="aa-scan-snippet" data-aa-scan-snippet="${idx}">${renderScanSnippetHtml(item)}</div>
          </div>
        `;
      })
      .join('');

    const reprocessHtml =
      typeof state.scanTargetMessageId === 'number' && state.scanTargetMessageId >= 0
        ? `<label class="aa-row" style="gap:6px;cursor:pointer;font-size:12px;color:#cbd5e1;">
             <input type="checkbox" id="aa-scan-reprocess" ${state.scanReprocessChecked ? 'checked' : ''} />
             <span>加入后立即补洗第 ${state.scanTargetMessageId} 楼</span>
           </label>`
        : '<span class="aa-muted">入库后精准环视与长短语优先置于自定义列表顶部</span>';

    box.style.display = 'block';
    box.innerHTML = `
      <div class="aa-row" style="justify-content:space-between;margin-bottom:8px;">
        <span class="aa-sec-title">扫描候选（${state.scanCandidates.length} 条 · 可切换最窄环视/整词或直接微调）</span>
        <div class="aa-row" style="gap:6px;">
          <button type="button" class="aa-btn sm" data-aa-action="ai-scan-to-quarantine">全部放入隔离区</button>
          <button type="button" class="aa-btn sm" data-aa-action="ai-scan-all-narrow">全部切最窄环视</button>
          <button type="button" class="aa-btn sm" data-aa-action="ai-scan-select-all">全选</button>
          <button type="button" class="aa-btn sm" data-aa-action="ai-scan-select-none">全不选</button>
        </div>
      </div>
      <div class="aa-scroll-pane" style="max-height:440px;">${cardsHtml}</div>
      <div class="aa-row" style="justify-content:space-between;margin-top:8px;">
        <div id="aa-scan-reprocess-slot">${reprocessHtml}</div>
        <button type="button" class="aa-btn primary" id="aa-btn-scan-apply" data-aa-action="ai-scan-apply" ${checkedCount === 0 ? 'disabled' : ''}>一键加入已选（${checkedCount} 条）</button>
      </div>
    `;
  };

  const loadLatestIntoScanBox = async () => {
    const mySeq = ++state.scanSourceSeq;
    const latest = await findLatestAssistantMessage();
    if (mySeq !== state.scanSourceSeq || rt.destroyed || !overlay.isConnected) return null;
    if (!latest || !String(latest.message || '').trim()) {
      setScanStatus('warn', '最近楼层中未找到非空 AI 正文，可在下方直接粘贴正文扫描。');
      return null;
    }
    const srcEl = overlay.querySelector('#aa-scan-source');
    if (srcEl) srcEl.value = latest.message;
    state.scanTargetMessageId = latest.messageId;
    syncScanReprocessUi();
    return latest;
  };

  const updateScanDebugPanel = ({ cleanedLength = 0, truncated = false, preCleanedCount = 0, rawReply = '', skipped = [] } = {}) => {
    const det = overlay.querySelector('#aa-scan-debug-details');
    const sum = overlay.querySelector('#aa-scan-debug-summary');
    const body = overlay.querySelector('#aa-scan-debug-body');
    if (!det || !body) return;
    det.style.display = 'block';
    if (sum) {
      sum.textContent = `查看本次扫描详情（实发 ${cleanedLength} 字${truncated ? '·已截断' : ''}${preCleanedCount ? `·预清洗${preCleanedCount}处` : ''} / 原始返回 ${String(rawReply || '').length} 字${skipped.length ? ` / 过滤 ${skipped.length} 条` : ''}）`;
    }
    const skipLines =
      skipped.length > 0
        ? `\n\n--- 本地过滤明细（前 15 条）---\n` +
          skipped
            .slice(0, 15)
            .map(s => `• ${s.find || '(空)'}：${s.reason}`)
            .join('\n')
        : '';
    body.textContent = `--- AI 原始返回 ---\n${String(rawReply || '（空）').slice(0, 2000)}${skipLines}`;
  };

  const populateCandidatesFromReply = (rawReply, cleanedSourceText, sourceHint = '', meta = {}) => {
    const res = parseAndValidateAiScanCandidates(rawReply, cleanedSourceText, rt.config);
    updateScanDebugPanel({
      cleanedLength: meta.cleanedLength ?? String(cleanedSourceText || '').length,
      truncated: Boolean(meta.truncated),
      preCleanedCount: meta.preCleanedCount || 0,
      rawReply,
      skipped: res.skipped || []
    });
    if (!res.ok) {
      state.scanCandidates = [];
      renderScanCandidates();
      setScanStatus('err', `解析 AI 扫描结果失败：${res.error}`);
      return;
    }
    state.scanCandidates = res.candidates.map(c => ({ ...c, uid: `sc_${++state.scanCandidateSeq}` }));
    renderScanCandidates();
    const skipNote = res.skipped.length > 0 ? `，已自动过滤 ${res.skipped.length} 条幻觉/短词/白名单/重复项` : '';
    if (state.scanCandidates.length === 0) {
      setScanStatus('ok', `${sourceHint}扫描完成：未发现需要新增的漏网古风短语${skipNote}（可展开下方「查看本次扫描详情」核对 AI 原始返回）。`);
    } else {
      const defaultChecked = state.scanCandidates.filter(c => c.checked).length;
      setScanStatus('ok', `${sourceHint}扫描完成：筛选出 ${state.scanCandidates.length} 条候选（默认勾选 ${defaultChecked} 条高置信短语${skipNote}）。`);
    }
  };

  const runAiScan = async ({ fromLatest = false } = {}) => {
    if (state.scanRunning) return;
    if (rt.quarantineReviewState && rt.quarantineReviewState.running) {
      setScanStatus('warn', '待审隔离区「AI 挑选」正在后台进行中，请稍候或先到「自定义」页取消挑选后再扫描。');
      return;
    }
    disarmTwoStep('ai-scan-clear-settings');
    state.scannerSettings = views.readScannerDraft();
    saveScannerSettings(state.scannerSettings, configStore);
    views.syncScannerInputs();

    const myGen = ++state.scanGeneration;
    if (state.scanAbortController) {
      try {
        state.scanAbortController.abort();
      } catch {
        // ignore
      }
    }
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    state.scanAbortController = controller;
    let timedOut = false;
    let timeoutHandle = null;
    setScanRunningState(true, fromLatest ? '正在读取最新 1 楼 AI 正文并准备扫描…' : '正在准备正文并请求 AI 扫描…', 'info');

    try {
      let rawSource = String(overlay.querySelector('#aa-scan-source')?.value || '');
      if (fromLatest) {
        const latest = await loadLatestIntoScanBox();
        if (myGen !== state.scanGeneration || rt.destroyed || !overlay.isConnected) return;
        if (!latest) {
          setScanRunningState(false);
          return;
        }
        rawSource = latest.message;
      }
      if (!rawSource.trim()) {
        setScanRunningState(false, '请先点「一键扫描最新 1 楼 AI 正文」，或在下方粘贴一段正文。', 'warn');
        return;
      }

      const prepared = prepareCleanedTextForAiScan(rawSource, rt.config);
      if (!prepared.text) {
        setScanRunningState(false, '剥离代码块、思维链与排除块后无可供扫描的正文内容。', 'warn');
        return;
      }

      const compiled = compileAiScanMessages(state.promptItems, {
        text: prepared.text,
        extraNote: state.scannerSettings.extraNote
      });
      if (!compiled.ok) {
        setScanRunningState(false, `${compiled.error}（请点右上角 🔧 调整提示词条目）`, 'warn');
        return;
      }

      const effortHint =
        state.scannerSettings.reasoningEffort === 'low'
          ? ' · 低思考'
          : state.scannerSettings.reasoningEffort === 'medium'
            ? ' · 中思考'
            : state.scannerSettings.reasoningEffort === 'high'
              ? ' · 高思考'
              : '';
      const viaHint =
        state.scannerSettings.mode === 'tavern'
          ? '酒馆当前 API'
          : `外部接口（${state.scannerSettings.model || '未填模型'}${effortHint}）`;
      const preCleanNote = prepared.preCleanedCount > 0 ? `（已预清洗已有规则命中 ${prepared.preCleanedCount} 处）` : '';
      setScanStatus('info', `正在调用 ${viaHint} 扫描 ${prepared.cleanedLength} 字正文${preCleanNote}${prepared.truncated ? '（超长已自动截断）' : ''}，请稍候…`);

      const messages = compiled.messages;
      const scanPromise = requestAiArchaicScan({
        env,
        settings: state.scannerSettings,
        messages,
        signal: controller ? controller.signal : null
      });
      const timeoutPromise = new Promise((_, reject) => {
        timeoutHandle = setTimeout(() => {
          timedOut = true;
          if (controller) {
            try {
              controller.abort();
            } catch {
              // ignore
            }
          }
          const err = new Error(`请求超时（超过 ${Math.round(AI_SCAN_TIMEOUT_MS / 1000)} 秒），已自动中止等待。`);
          err.name = 'TimeoutError';
          reject(err);
        }, AI_SCAN_TIMEOUT_MS);
      });
      scanPromise.catch(() => {});
      const res = await Promise.race([scanPromise, timeoutPromise]);
      if (myGen !== state.scanGeneration || rt.destroyed || !overlay.isConnected) return;
      setScanRunningState(false);
      const truncHint = prepared.truncated ? '（仅扫前段）' : '';
      populateCandidatesFromReply(res.text, prepared.text, `[${viaHint}${truncHint}] `, {
        cleanedLength: prepared.cleanedLength,
        truncated: prepared.truncated,
        preCleanedCount: prepared.preCleanedCount
      });
    } catch (e) {
      if (myGen !== state.scanGeneration || rt.destroyed || !overlay.isConnected) return;
      setScanRunningState(false);
      if (timedOut || (e && e.name === 'TimeoutError')) {
        setScanStatus('err', e && e.message ? e.message : '扫描请求超时，请检查接口状态后重试。');
      } else if (e && e.name === 'AbortError') {
        setScanStatus('muted', '已取消本次 AI 扫描。');
      } else {
        setScanStatus('err', `扫描失败：${e && e.message ? e.message : String(e)}`);
      }
    } finally {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
        timeoutHandle = null;
      }
      if (myGen === state.scanGeneration) {
        state.scanAbortController = null;
      }
    }
  };

  rt.activeScanInvalidateOnSwipe = swipedMessageId => {
    const isChatChanged = swipedMessageId === null;
    if (state.scanRunning && (isChatChanged || state.scanTargetMessageId === null || state.scanTargetMessageId === swipedMessageId)) {
      state.scanGeneration++;
      state.scanSourceSeq++;
      if (state.scanAbortController) {
        try {
          state.scanAbortController.abort();
        } catch {
          // ignore
        }
        state.scanAbortController = null;
      }
      setScanRunningState(
        false,
        isChatChanged
          ? '检测到已切换聊天对话，已自动取消旧对话扫描。'
          : '检测到聊天楼层已切换（Swipe），已自动取消旧楼层扫描。',
        'warn'
      );
    }
    if (isChatChanged || state.scanTargetMessageId === swipedMessageId) {
      state.scanTargetMessageId = null;
      syncScanReprocessUi();
    }
  };

  Object.assign(views, {
    setScanStatus,
    setScanRunningState,
    updateScanApplyBtnCount,
    renderScanSnippetHtml,
    syncScanReprocessUi,
    renderScanCandidates,
    loadLatestIntoScanBox,
    updateScanDebugPanel,
    populateCandidatesFromReply,
    runAiScan
  });

  overlay.querySelector('#aa-scan-source')?.addEventListener('input', () => {
    state.scanSourceSeq++;
    if (state.scanTargetMessageId !== null) {
      state.scanTargetMessageId = null;
      syncScanReprocessUi();
    }
  });

  overlay.querySelector('#aa-scan-results')?.addEventListener('change', ev => {
    const t = ev.target;
    if (!t) return;
    if (t.id === 'aa-scan-reprocess') {
      state.scanReprocessChecked = Boolean(t.checked);
      return;
    }
    if (t.classList && t.classList.contains('aa-scan-chk')) {
      const idx = Number(t.getAttribute('data-aa-scan-idx'));
      if (state.scanCandidates[idx]) {
        state.scanCandidates[idx].checked = Boolean(t.checked);
        updateScanApplyBtnCount();
      }
      return;
    }
    if (t.classList && t.classList.contains('aa-scan-opt-select')) {
      const idx = Number(t.getAttribute('data-aa-scan-idx'));
      const item = state.scanCandidates[idx];
      if (!item || !Array.isArray(item.options)) return;
      const picked = item.options.find(o => o.id === t.value);
      if (!picked) return;
      item.selectedOptionId = picked.id;
      item.find = picked.find;
      item.replace = picked.replace;
      item.isRegex = Boolean(picked.isRegex);
      item.ruleName = picked.name;
      const curRaw = String(overlay.querySelector('#aa-scan-source')?.value || '');
      const cleaned = curRaw ? prepareTextForAiScan(curRaw, rt.config, Math.max(curRaw.length + 100, AI_SCAN_MAX_CHARS)).text : '';
      item.occurrences = countRuleMatchesInText(cleaned, item.find, item.isRegex) || 1;
      const scanBox = overlay.querySelector('#aa-scan-results');
      const prevPane = scanBox && scanBox.querySelector ? scanBox.querySelector('.aa-scroll-pane') : null;
      const prevScrollTop = prevPane && typeof prevPane.scrollTop === 'number' ? prevPane.scrollTop : 0;
      renderScanCandidates();
      const nextPane = scanBox && scanBox.querySelector ? scanBox.querySelector('.aa-scroll-pane') : null;
      if (nextPane && prevScrollTop > 0) nextPane.scrollTop = prevScrollTop;
      const nextSel = Array.from(overlay.querySelectorAll('.aa-scan-opt-select')).find(
        el => Number(el.getAttribute('data-aa-scan-idx')) === idx
      );
      if (nextSel && typeof nextSel.focus === 'function') nextSel.focus();
    }
  });

  overlay.querySelector('#aa-scan-results')?.addEventListener('input', ev => {
    const t = ev.target;
    if (!t || !t.classList) return;
    const idx = Number(t.getAttribute('data-aa-scan-idx'));
    const item = state.scanCandidates[idx];
    if (!item) return;
    if (t.classList.contains('aa-scan-find')) {
      item.find = String(t.value || '').trim();
      item.isRegex = isSlashRegexSyntax(item.find);
      item.ruleName = '';
      const curRaw = String(overlay.querySelector('#aa-scan-source')?.value || '');
      const cleaned = curRaw ? prepareTextForAiScan(curRaw, rt.config, Math.max(curRaw.length + 100, AI_SCAN_MAX_CHARS)).text : '';
      if (!item.isRegex) {
        item.sourceWord = item.find;
        item.snippet = item.find ? buildContextSnippet(cleaned, item.find) : { before: '', match: '', after: '' };
      }
      item.occurrences = countRuleMatchesInText(cleaned, item.find, item.isRegex);
      const modeTag = overlay.querySelector(`[data-aa-scan-mode-tag="${idx}"]`);
      if (modeTag) {
        const isTwoCharWhole = !item.isRegex && String(item.find || '').length === 2;
        modeTag.textContent = item.isRegex ? '正则' : isTwoCharWhole ? '2字整词' : '字面';
        modeTag.className = item.isRegex ? 'aa-badge' : isTwoCharWhole ? 'aa-badge warn' : 'aa-badge ok';
        modeTag.title = isTwoCharWhole
          ? '2 字整词将全局替换，入库前请确认不易与其他字粘连误杀（如「在下→在下雨」），拿不准请在下方切换为窄环视'
          : '';
      }
      const occEl = overlay.querySelector(`[data-aa-scan-occ="${idx}"]`);
      if (occEl) occEl.textContent = `命中 ${item.occurrences} 处`;
    } else if (t.classList.contains('aa-scan-replace')) {
      item.replace = String(t.value ?? '').trim();
    } else {
      return;
    }
    const titleEl = overlay.querySelector(`[data-aa-scan-title="${idx}"]`);
    if (titleEl) titleEl.textContent = `${item.sourceWord || item.find || '（未填）'} → ${item.replace === '' ? '空' : item.replace}`;
    const codeEl = overlay.querySelector(`[data-aa-scan-rule-code="${idx}"]`);
    if (codeEl) codeEl.textContent = `${item.find} → ${item.replace === '' ? '（删除）' : item.replace}`;
    const snEl = overlay.querySelector(`[data-aa-scan-snippet="${idx}"]`);
    if (snEl) snEl.innerHTML = renderScanSnippetHtml(item);
  });

  const handle_ai_scan_select_all = async (action, btn, ev) => {
  const flag = action === 'ai-scan-select-all';
  state.scanCandidates.forEach(c => {
    c.checked = flag;
  });
  renderScanCandidates();
  return;
  };

  const actionHandlers = {
    'open-settings-for-api': async (btn, ev) => {
  state.pendingPatrolConfirm = false;
  views.renderPatrolConfirmBar('', false);
  state.activeTab = 'settings';
  renderHeaderAndTabs();
  views.syncScannerInputs();
  views.renderPromptItems();
  return;
    },
    'ai-scan-to-quarantine': async (btn, ev) => {
  const selected = state.scanCandidates.filter(c => c.checked);
  const targetBatch = selected.length > 0 ? selected : state.scanCandidates;
  if (targetBatch.length === 0) return;
  const srcText = String(overlay.querySelector('#aa-scan-source')?.value || '');
  const currentPool = loadPatrolPool(configStore);
  const merged = mergeCandidatesIntoPatrolPool(currentPool, targetBatch, srcText, { onlyChecked: false });
  const savedRes = savePatrolPool(merged.items, configStore);
  if (!savedRes.saved) {
    setScanStatus('err', `写入隔离区失败：${savedRes.error || '本地存储不可用'}`);
    return;
  }
  renderHeaderAndTabs();
  views.renderQuarantineBox();
  setScanStatus('ok', `已将 ${targetBatch.length} 条候选放入「自定义」微黄隔离区（新增 ${merged.addedCount} · 合并 ${merged.updatedCount}），可随时勾选批量启用或单条处理。`);
  flashSaved();
  return;
    },
    'ai-scan-load-latest': async (btn, ev) => {
  const latest = await loadLatestIntoScanBox();
  if (latest) {
    setScanStatus('info', `已载入第 ${latest.messageId} 楼 AI 正文（共 ${latest.message.length} 字），点击「扫描下方正文」即可开始。`);
  }
  return;
    },
    'ai-scan-latest': async (btn, ev) => {
  await runAiScan({ fromLatest: true });
  return;
    },
    'ai-scan-text': async (btn, ev) => {
  await runAiScan({ fromLatest: false });
  return;
    },
    'ai-scan-cancel': async (btn, ev) => {
  state.scanGeneration++;
  if (state.scanAbortController) {
    try {
      state.scanAbortController.abort();
    } catch {
      // ignore
    }
    state.scanAbortController = null;
  }
  setScanRunningState(false, '已取消当前 AI 扫描。', 'muted');
  return;
    },
    'ai-scan-all-narrow': async (btn, ev) => {
  const curRaw = String(overlay.querySelector('#aa-scan-source')?.value || '');
  const cleaned = curRaw ? prepareTextForAiScan(curRaw, rt.config, Math.max(curRaw.length + 100, AI_SCAN_MAX_CHARS)).text : '';
  const narrowOrder = ['both-lookaround', 'lookahead', 'lookbehind', 'whole-after', 'whole-before'];
  for (const item of state.scanCandidates) {
    if (!Array.isArray(item.options) || item.options.length === 0) continue;
    let picked = null;
    for (const pref of narrowOrder) {
      picked = item.options.find(o => o.id === pref);
      if (picked) break;
    }
    if (!picked) continue;
    item.selectedOptionId = picked.id;
    item.find = picked.find;
    item.replace = picked.replace;
    item.isRegex = Boolean(picked.isRegex);
    item.ruleName = picked.name;
    item.occurrences = countRuleMatchesInText(cleaned, item.find, item.isRegex) || 1;
  }
  renderScanCandidates();
  return;
    },
    'ai-scan-select-all': (btn, ev) => handle_ai_scan_select_all('ai-scan-select-all', btn, ev),
    'ai-scan-select-none': (btn, ev) => handle_ai_scan_select_all('ai-scan-select-none', btn, ev),
    'ai-scan-apply': async (btn, ev) => {
  const selected = state.scanCandidates.filter(c => c.checked);
  if (selected.length === 0) {
    setScanStatus('warn', '请先勾选至少 1 条候选短语。');
    return;
  }
  const targetScheme = views.resolveActiveScheme();
  const targetMsgId = typeof state.scanTargetMessageId === 'number' && state.scanTargetMessageId >= 0 ? state.scanTargetMessageId : null;
  const shouldRewash = Boolean(state.scanReprocessChecked && targetMsgId !== null);
  let applyRes = null;
  const saveRes = mutateConfig(latest => {
    applyRes = applyScannedCandidatesToConfig(latest, selected, targetScheme.id);
    return applyRes.config;
  });
  const addedCount = applyRes ? applyRes.added.length : 0;
  const skippedCount = applyRes ? applyRes.skipped.length : 0;
  const addedUidSet = new Set(applyRes && Array.isArray(applyRes.addedUids) ? applyRes.addedUids : []);
  state.scanCandidates = state.scanCandidates.filter(c => !addedUidSet.has(c.uid));
  renderHeaderAndTabs();
  views.renderCustomList();
  views.renderHistory();
  renderScanCandidates();

  if (addedCount === 0) {
    const reasonHint = applyRes && applyRes.skipped[0] ? `（${applyRes.skipped[0].reason}）` : '';
    setScanStatus('warn', `未写入新规则${reasonHint}，请检查词条是否过短、命中白名单、重复或含非法正则语法。`);
    return;
  }

  const latestScheme = getCustomScheme(rt.config, targetScheme.id) || targetScheme;
  let rewashMsg = '';
  if (shouldRewash) {
    if (!rt.config.customEnabled) {
      rewashMsg = '；当前「自定义规则总开关」处于关闭状态，恢复开启后即可生效';
    } else if (!latestScheme.enabled) {
      rewashMsg = `；当前目标方案「${latestScheme.name}」处于关闭状态，仅入库未补洗`;
    } else {
      try {
        const pRes = await processMessage(targetMsgId, { force: true });
        rewashMsg = pRes && pRes.changed
          ? `，已顺手补洗第 ${targetMsgId} 楼 ${pRes.hitCount} 处`
          : `，第 ${targetMsgId} 楼无需补洗`;
        if (pRes && pRes.changed && overlay.isConnected) {
          views.renderHistory();
          views.renderMistakeRecentHits();
        }
      } catch (e) {
        rewashMsg = `，补洗第 ${targetMsgId} 楼失败（${e && e.message ? e.message : String(e)}）`;
      }
    }
  }
  if (rt.destroyed || !overlay.isConnected) return;
  const skipTxt = skippedCount > 0 ? `（跳过 ${skippedCount} 条无效或重复项）` : '';
  const storageHint = saveRes.saved ? '' : '（注意：写入本地存储失败，仅本页临时生效）';
  const inactiveHint = !rewashMsg ? views.getSchemeInactiveSuffix(latestScheme.id) : '';
  const fullMsg = `已一键加入 ${addedCount} 条窄规则至「${latestScheme.name}」顶部${skipTxt}${rewashMsg}${inactiveHint}${storageHint}。`;
  setScanStatus(saveRes.saved ? 'ok' : 'warn', fullMsg);
  if (saveRes.saved) {
    notify('success', `已加入 ${addedCount} 条 AI 扫描规则至「${latestScheme.name}」${rewashMsg}${inactiveHint}`);
  }
  return;
    },
    'ai-scan-copy-prompt': async (btn, ev) => {
  let rawSource = String(overlay.querySelector('#aa-scan-source')?.value || '');
  if (!rawSource.trim()) {
    const latest = await loadLatestIntoScanBox();
    if (!latest) return;
    rawSource = latest.message;
  }
  const prepared = prepareTextForAiScan(rawSource, rt.config);
  if (!prepared.text) {
    setScanStatus('warn', '剥离保护区后无可供扫描的正文内容。');
    return;
  }
  state.scannerSettings = views.readScannerDraft();
  const promptText = formatManualScanPrompt(prepared.text, state.scannerSettings.extraNote, state.promptItems);
  try {
    const clip = doc.defaultView?.navigator?.clipboard || (typeof navigator !== 'undefined' ? navigator.clipboard : null);
    if (clip && typeof clip.writeText === 'function') {
      await clip.writeText(promptText);
      setScanStatus('ok', `已复制脱敏扫描 Prompt（正文 ${prepared.cleanedLength} 字${prepared.truncated ? '，已截断' : ''}），发给外部 AI 后将 JSON 贴回下方即可。`);
      notify('success', '已复制脱敏扫描 Prompt');
    } else {
      setScanStatus('warn', '当前浏览器环境不支持自动剪贴板写入，请检查浏览器权限。');
    }
  } catch (e) {
    setScanStatus('warn', `复制失败：${e && e.message ? e.message : String(e)}`);
  }
  return;
    },
    'ai-scan-parse-manual': async (btn, ev) => {
  const rawJson = String(overlay.querySelector('#aa-scan-manual-json')?.value || '').trim();
  const rawSource = String(overlay.querySelector('#aa-scan-source')?.value || '');
  if (!rawSource.trim()) {
    setScanStatus('warn', '请先载入或粘贴对应正文，再解析外部 AI 返回的 JSON（用于反查防幻觉）。');
    return;
  }
  if (!rawJson) {
    setScanStatus('warn', '请先粘贴外部 AI 返回的 JSON 数组。');
    return;
  }
  const cleanedForCheck = prepareTextForAiScan(rawSource, rt.config, Math.max(rawSource.length + 100, AI_SCAN_MAX_CHARS)).text;
  if (!cleanedForCheck) {
    setScanStatus('warn', '剥离保护区后无可供反查的正文内容。');
    return;
  }
  populateCandidatesFromReply(rawJson, cleanedForCheck, '[手动粘贴 JSON] ');
  if (state.activeTab === 'settings') {
    state.activeTab = 'ai';
    state.lastMainTab = 'ai';
    renderHeaderAndTabs();
  }
  return;
    }
  };

  return {
    handleAction: async (action, btn, ev) => {
      const fn = actionHandlers[action];
      if (!fn) return false;
      await fn(btn, ev);
      return true;
    }
  };
}
