// AI 调教页：双通道漏网词扫描（支持后台运行）、候选勾选、手动提示词解析与入库
import {
  AI_SCAN_MAX_CHARS,
  escHtml,
  isSlashRegexSyntax
} from '../constants.js';
import {
  getCustomScheme
} from '../config.js';
import {
  saveScannerSettings
} from '../ai-config.js';
import {
  prepareTextForAiScan,
  formatManualScanPrompt,
  buildContextSnippet,
  countRuleMatchesInText,
  parseAndValidateAiScanCandidates,
  loadPatrolPool,
  savePatrolPool,
  mergeCandidatesIntoPatrolPool,
  applyScannedCandidatesToConfig
} from '../ai-scanner.js';

const DEFAULT_SCAN_STATUS_TEXT =
  '仅在你点击时调用一次 API（或开启首页后台巡检）；支持关闭窗口后台运行，发送前先用现有生效规则预清洗，AI 仅定位 1~4 字漏网词并由本地生成最窄环视正则。';

export function setupAiTab(ctx) {
  const { rt, doc, overlay, state, views, disarmTwoStep, flashSaved, renderHeaderAndTabs } = ctx;
  const {
    configStore,
    notify,
    mutateConfig,
    processMessage,
    findLatestAssistantMessage,
    manualScanState: ms
  } = rt;

  const getEffectiveScanSource = () => {
    const srcEl = overlay.querySelector('#aa-scan-source');
    const domVal = srcEl ? String(srcEl.value || '') : '';
    return domVal || String(ms.sourceText || '');
  };

  const setScanStatus = (tone, text, { persist = true } = {}) => {
    if (persist && typeof rt.setManualScanStatus === 'function') {
      rt.setManualScanStatus(text, tone);
    }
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

  const applyScanRunningButtons = running => {
    for (const sel of ['#aa-btn-scan-latest', '#aa-btn-scan-load', '#aa-btn-scan-text', '#aa-scan-source']) {
      const b = overlay.querySelector(sel);
      if (b) b.disabled = Boolean(running);
    }
    const cancelBtn = overlay.querySelector('#aa-btn-scan-cancel');
    if (cancelBtn) cancelBtn.style.display = running ? '' : 'none';
    const applyBtn = overlay.querySelector('#aa-btn-scan-apply');
    if (applyBtn) {
      const checkedCount = ms.candidates.filter(c => c.checked).length;
      applyBtn.disabled = Boolean(running) || checkedCount === 0;
    }
  };

  const updateScanApplyBtnCount = () => {
    const checkedCount = ms.candidates.filter(c => c.checked).length;
    const btn = overlay.querySelector('#aa-btn-scan-apply');
    if (btn) {
      btn.disabled = Boolean(ms.running) || checkedCount === 0;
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
    if (typeof ms.targetMessageId === 'number' && ms.targetMessageId >= 0) {
      slot.innerHTML = `<label class="aa-row" style="gap:6px;cursor:pointer;font-size:12px;color:#cbd5e1;">
        <input type="checkbox" id="aa-scan-reprocess" ${ms.reprocessChecked ? 'checked' : ''} />
        <span>加入后立即补洗第 ${ms.targetMessageId} 楼</span>
      </label>`;
    } else {
      slot.innerHTML = '<span class="aa-muted">入库后精准环视与长短语优先置于自定义列表顶部</span>';
    }
  };

  const renderScanCandidates = () => {
    const box = overlay.querySelector('#aa-scan-results');
    if (!box) return;
    if (ms.candidates.length === 0) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    const checkedCount = ms.candidates.filter(c => c.checked).length;
    const cardsHtml = ms.candidates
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
      typeof ms.targetMessageId === 'number' && ms.targetMessageId >= 0
        ? `<label class="aa-row" style="gap:6px;cursor:pointer;font-size:12px;color:#cbd5e1;">
             <input type="checkbox" id="aa-scan-reprocess" ${ms.reprocessChecked ? 'checked' : ''} />
             <span>加入后立即补洗第 ${ms.targetMessageId} 楼</span>
           </label>`
        : '<span class="aa-muted">入库后精准环视与长短语优先置于自定义列表顶部</span>';

    box.style.display = 'block';
    box.innerHTML = `
      <div class="aa-row" style="justify-content:space-between;margin-bottom:8px;">
        <span class="aa-sec-title">扫描候选（${ms.candidates.length} 条 · 可切换最窄环视/整词或直接微调）</span>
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
        <button type="button" class="aa-btn primary" id="aa-btn-scan-apply" data-aa-action="ai-scan-apply" ${ms.running || checkedCount === 0 ? 'disabled' : ''}>一键加入已选（${checkedCount} 条）</button>
      </div>
    `;
  };

  const loadLatestIntoScanBox = async () => {
    if (ms.running) return null;
    const mySeq = ++state.scanSourceSeq;
    const latest = await findLatestAssistantMessage();
    if (mySeq !== state.scanSourceSeq || rt.destroyed || !overlay.isConnected) return null;
    if (!latest || !String(latest.message || '').trim()) {
      setScanStatus('warn', '最近楼层中未找到非空 AI 正文，可在下方直接粘贴正文扫描。');
      return null;
    }
    const srcEl = overlay.querySelector('#aa-scan-source');
    if (srcEl) srcEl.value = latest.message;
    ms.sourceText = latest.message;
    ms.targetMessageId = latest.messageId;
    ms.targetChatKey = typeof rt.ensureCurrentChatContext === 'function'
      ? (rt.ensureCurrentChatContext() || rt.getCurrentChatKey?.() || null)
      : null;
    syncScanReprocessUi();
    return latest;
  };

  const updateScanDebugPanel = info => {
    const det = overlay.querySelector('#aa-scan-debug-details');
    const sum = overlay.querySelector('#aa-scan-debug-summary');
    const body = overlay.querySelector('#aa-scan-debug-body');
    if (!det || !body) return;
    if (!info) {
      det.style.display = 'none';
      body.textContent = '';
      return;
    }
    const { cleanedLength = 0, truncated = false, preCleanedCount = 0, rawReply = '', skipped = [] } = info;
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

  const syncManualScanUi = ({ syncSource = false, syncResults = false, syncReprocess = false } = {}) => {
    if (!overlay.isConnected) return;
    if (syncSource) {
      const srcEl = overlay.querySelector('#aa-scan-source');
      if (srcEl) srcEl.value = String(ms.sourceText || '');
    }
    applyScanRunningButtons(ms.running);
    setScanStatus(ms.statusMsg ? (ms.statusTone || 'muted') : 'muted', ms.statusMsg || DEFAULT_SCAN_STATUS_TEXT, {
      persist: false
    });
    if (syncResults) {
      updateScanDebugPanel(ms.debugInfo);
      renderScanCandidates();
    } else if (syncReprocess) {
      syncScanReprocessUi();
    }
  };

  const hydrateManualScanFromRuntime = () => {
    syncManualScanUi({ syncSource: true, syncResults: true, syncReprocess: true });
  };

  const populateCandidatesFromReply = (rawReply, cleanedSourceText, sourceHint = '', meta = {}) => {
    const res = parseAndValidateAiScanCandidates(rawReply, cleanedSourceText, rt.config);
    ms.debugInfo = {
      cleanedLength: meta.cleanedLength ?? String(cleanedSourceText || '').length,
      truncated: Boolean(meta.truncated),
      preCleanedCount: meta.preCleanedCount || 0,
      rawReply,
      skipped: res.skipped || []
    };
    updateScanDebugPanel(ms.debugInfo);
    if (!res.ok) {
      ms.candidates = [];
      renderScanCandidates();
      renderHeaderAndTabs();
      setScanStatus('err', `解析 AI 扫描结果失败：${res.error}`);
      return;
    }
    ms.candidates = res.candidates.map(c => ({ ...c, uid: `sc_${++ms.candidateSeq}` }));
    renderScanCandidates();
    renderHeaderAndTabs();
    const skipNote = res.skipped.length > 0 ? `，已自动过滤 ${res.skipped.length} 条幻觉/短词/白名单/重复项` : '';
    if (ms.candidates.length === 0) {
      setScanStatus('ok', `${sourceHint}扫描完成：未发现需要新增的漏网古风短语${skipNote}（可展开下方「查看本次扫描详情」核对 AI 原始返回）。`);
    } else {
      const defaultChecked = ms.candidates.filter(c => c.checked).length;
      setScanStatus('ok', `${sourceHint}扫描完成：筛选出 ${ms.candidates.length} 条候选（默认勾选 ${defaultChecked} 条高置信短语${skipNote}）。`);
    }
  };

  const runAiScan = async ({ fromLatest = false } = {}) => {
    if (ms.running) return;
    disarmTwoStep('ai-scan-clear-settings');
    state.scannerSettings = views.readScannerDraft();
    saveScannerSettings(state.scannerSettings, configStore);
    views.syncScannerInputs();

    const rawSource = String(overlay.querySelector('#aa-scan-source')?.value || '');
    await rt.startManualScan({
      fromLatest,
      sourceText: rawSource,
      targetMessageId: fromLatest ? null : ms.targetMessageId,
      settingsOverride: state.scannerSettings,
      promptItemsOverride: state.promptItems
    });
  };

  Object.assign(views, {
    setScanStatus,
    updateScanApplyBtnCount,
    renderScanSnippetHtml,
    syncScanReprocessUi,
    renderScanCandidates,
    loadLatestIntoScanBox,
    updateScanDebugPanel,
    populateCandidatesFromReply,
    syncManualScanUi,
    hydrateManualScanFromRuntime,
    runAiScan
  });

  overlay.querySelector('#aa-scan-source')?.addEventListener('input', ev => {
    if (ms.running) return;
    state.scanSourceSeq++;
    const nextVal = String(ev && ev.target ? ev.target.value : overlay.querySelector('#aa-scan-source')?.value || '');
    ms.sourceText = nextVal;
    if (ms.targetMessageId !== null) {
      ms.targetMessageId = null;
      ms.targetChatKey = null;
      syncScanReprocessUi();
    }
  });

  overlay.querySelector('#aa-scan-results')?.addEventListener('change', ev => {
    const t = ev.target;
    if (!t) return;
    if (t.id === 'aa-scan-reprocess') {
      ms.reprocessChecked = Boolean(t.checked);
      return;
    }
    if (t.classList && t.classList.contains('aa-scan-chk')) {
      const idx = Number(t.getAttribute('data-aa-scan-idx'));
      if (ms.candidates[idx]) {
        ms.candidates[idx].checked = Boolean(t.checked);
        updateScanApplyBtnCount();
      }
      return;
    }
    if (t.classList && t.classList.contains('aa-scan-opt-select')) {
      const idx = Number(t.getAttribute('data-aa-scan-idx'));
      const item = ms.candidates[idx];
      if (!item || !Array.isArray(item.options)) return;
      const picked = item.options.find(o => o.id === t.value);
      if (!picked) return;
      item.selectedOptionId = picked.id;
      item.find = picked.find;
      item.replace = picked.replace;
      item.isRegex = Boolean(picked.isRegex);
      item.ruleName = picked.name;
      const curRaw = getEffectiveScanSource();
      const cleaned = curRaw ? prepareTextForAiScan(curRaw, rt.config, Math.max(curRaw.length + 100, AI_SCAN_MAX_CHARS)).text : '';
      item.occurrences = countRuleMatchesInText(cleaned, item.find, item.isRegex);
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
    const item = ms.candidates[idx];
    if (!item) return;
    if (t.classList.contains('aa-scan-find')) {
      item.find = String(t.value || '').trim();
      item.isRegex = isSlashRegexSyntax(item.find);
      item.ruleName = '';
      const curRaw = getEffectiveScanSource();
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
    ms.candidates.forEach(c => {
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
      if (ms.running) {
        setScanStatus('warn', '后台 AI 扫描正在进行中，请等待本次扫描完成后再操作候选。', { persist: false });
        return;
      }
      const selected = ms.candidates.filter(c => c.checked);
      const targetBatch = selected.length > 0 ? selected : ms.candidates;
      if (targetBatch.length === 0) return;
      const srcText = getEffectiveScanSource();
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
      rt.cancelManualScan({ statusMsg: '已取消当前 AI 扫描。', statusTone: 'muted' });
      return;
    },
    'ai-scan-all-narrow': async (btn, ev) => {
      const curRaw = getEffectiveScanSource();
      const cleaned = curRaw ? prepareTextForAiScan(curRaw, rt.config, Math.max(curRaw.length + 100, AI_SCAN_MAX_CHARS)).text : '';
      const narrowOrder = ['both-lookaround', 'lookahead', 'lookbehind', 'whole-after', 'whole-before'];
      for (const item of ms.candidates) {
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
        item.occurrences = countRuleMatchesInText(cleaned, item.find, item.isRegex);
      }
      renderScanCandidates();
      return;
    },
    'ai-scan-select-all': (btn, ev) => handle_ai_scan_select_all('ai-scan-select-all', btn, ev),
    'ai-scan-select-none': (btn, ev) => handle_ai_scan_select_all('ai-scan-select-none', btn, ev),
    'ai-scan-apply': async (btn, ev) => {
      if (ms.running) {
        setScanStatus('warn', '后台 AI 扫描正在进行中，请等待本次扫描完成后再入库。', { persist: false });
        return;
      }
      const selected = ms.candidates.filter(c => c.checked);
      if (selected.length === 0) {
        setScanStatus('warn', '请先勾选至少 1 条候选短语。');
        return;
      }
      const targetScheme = views.resolveActiveScheme();
      const curChatKey = typeof rt.ensureCurrentChatContext === 'function'
        ? (rt.ensureCurrentChatContext() || rt.getCurrentChatKey?.() || null)
        : null;
      const targetSameChat = typeof rt.isSameChatKey === 'function'
        ? rt.isSameChatKey(ms.targetChatKey ?? null, curChatKey)
        : true;
      if (!targetSameChat && ms.targetMessageId !== null) {
        ms.targetMessageId = null;
        ms.targetChatKey = null;
      }
      const targetMsgId = typeof ms.targetMessageId === 'number' && ms.targetMessageId >= 0 ? ms.targetMessageId : null;
      const shouldRewash = Boolean(ms.reprocessChecked && targetMsgId !== null);
      let applyRes = null;
      const saveRes = mutateConfig(latest => {
        applyRes = applyScannedCandidatesToConfig(latest, selected, targetScheme.id);
        return applyRes.config;
      });
      const addedCount = applyRes ? applyRes.added.length : 0;
      const skippedCount = applyRes ? applyRes.skipped.length : 0;
      const addedUidSet = new Set(applyRes && Array.isArray(applyRes.addedUids) ? applyRes.addedUids : []);
      ms.candidates = ms.candidates.filter(c => !addedUidSet.has(c.uid));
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
      let rawSource = getEffectiveScanSource();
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
      if (ms.running) {
        setScanStatus('warn', '后台 AI 扫描正在进行中，请等待本次扫描完成后再解析手动 JSON。', { persist: false });
        return;
      }
      const rawJson = String(overlay.querySelector('#aa-scan-manual-json')?.value || '').trim();
      const rawSource = getEffectiveScanSource();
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
      ms.sourceText = rawSource;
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
