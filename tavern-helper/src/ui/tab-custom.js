// 自定义页：多方案管理、批量移动、[AI]分组折叠、规则表单与微黄隔离区
import {
  RULE_COUNT,
  AI_SCAN_TIMEOUT_MS,
  PATROL_POOL_MAX_ITEMS,
  escHtml
} from '../constants.js';
import {
  parseRulePattern,
  filterCustomRules,
  getCustomScheme,
  iterCustomRules,
  mutateCustomRuleById,
  appendCustomRuleToScheme,
  addCustomScheme,
  renameCustomScheme,
  removeCustomScheme,
  setCustomSchemeEnabled,
  useOnlyCustomScheme,
  exportSchemeData,
  moveCustomRulesToScheme
} from '../config.js';
import {
  extractAiRuleGroupMeta,
  groupCustomRulesForDisplay
} from '../mistake-analyzer.js';
import {
  loadScannerSettings
} from '../ai-config.js';
import {
  loadPatrolPool,
  savePatrolPool,
  clearPatrolPool,
  canTogglePatrolPoolItemMode,
  togglePatrolPoolItemMode,
  updatePatrolPoolItemReplace,
  promotePatrolPoolItems,
  applyPatrolReviewDecisions,
  requestPatrolPoolAiReview
} from '../ai-scanner.js';
import {
  triggerDownloadJson
} from '../env.js';

export function setupCustomTab(ctx) {
  const { rt, doc, overlay, state, views, armTwoStep, disarmTwoStep, flashSaved, syncMasterToggleBtn, renderHeaderAndTabs, renderAll } = ctx;
  const {
    env,
    g,
    configStore,
    notify,
    syncConfigFromStorage,
    mutateConfig
  } = rt;

  const resolveActiveScheme = () => {
    let scheme = getCustomScheme(rt.config, state.activeCustomSchemeId);
    if (!scheme) {
      state.activeCustomSchemeId = '';
      scheme = getCustomScheme(rt.config, '');
    }
    return scheme;
  };

  const getSchemeInactiveSuffix = schemeId => {
    if (!rt.config.customEnabled) return '（注意：自定义规则总开关已关闭，暂不生效）';
    const sc = getCustomScheme(rt.config, schemeId);
    if (sc && !sc.enabled) return `（注意：方案「${sc.name}」当前已关闭，暂不生效）`;
    return '';
  };

  const closeSchemeInlineForm = () => {
    state.schemeInlineMode = '';
    const box = overlay.querySelector('#aa-scheme-inline-form');
    if (box) box.style.display = 'none';
    const inp = overlay.querySelector('#aa-scheme-name-input');
    if (inp) inp.value = '';
    const err = overlay.querySelector('#aa-scheme-inline-err');
    if (err) err.textContent = '';
  };

  const resetCustomSearch = () => {
    state.customSearch = '';
    state.customFilter = 'all';
    const searchEl = overlay.querySelector('#aa-custom-search');
    const filterEl = overlay.querySelector('#aa-custom-filter');
    if (searchEl) searchEl.value = '';
    if (filterEl) filterEl.value = 'all';
  };

  const resetCustomForm = ({ collapse = false } = {}) => {
    state.editingCustomId = null;
    const scheme = resolveActiveScheme();
    const titleEl = overlay.querySelector('#aa-custom-form-title');
    if (titleEl) titleEl.textContent = `+ 手动新增规则到「${scheme.name}」`;
    const subEl = overlay.querySelector('#aa-cf-submit-btn');
    if (subEl) subEl.textContent = `添加到「${scheme.name}」`;
    const cancelEl = overlay.querySelector('#aa-cf-cancel-btn');
    if (cancelEl) cancelEl.style.display = 'none';
    const findEl = overlay.querySelector('#aa-cf-find');
    if (findEl) findEl.value = '';
    const repEl = overlay.querySelector('#aa-cf-replace');
    if (repEl) repEl.value = '';
    const nameEl = overlay.querySelector('#aa-cf-name');
    if (nameEl) nameEl.value = '';
    const regexEl = overlay.querySelector('#aa-cf-regex');
    if (regexEl) regexEl.checked = false;
    const msgEl = overlay.querySelector('#aa-cf-msg');
    if (msgEl) msgEl.textContent = '';
    if (collapse) {
      const det = overlay.querySelector('#aa-custom-form-details');
      if (det) det.open = false;
    }
  };

  const updateCustomBatchUi = () => {
    const cnt = state.customSelectedIds.size;
    const cntEl = overlay.querySelector('#aa-custom-batch-count');
    if (cntEl) cntEl.textContent = String(cnt);
    const moveBtn = overlay.querySelector('#aa-btn-custom-batch-move');
    if (moveBtn) {
      moveBtn.disabled = cnt === 0;
      moveBtn.textContent = cnt > 0 ? `确认移动 (${cnt})` : '确认移动';
    }
    if (!state.customBatchMode) return;
    overlay.querySelectorAll('#aa-custom-list .aa-custom-grp-chk').forEach(chk => {
      const gkey = chk.getAttribute('data-aa-gkey') || '';
      const gids = state.lastRenderedGroupIdsMap.get(gkey) || [];
      let hit = 0;
      for (const id of gids) {
        if (state.customSelectedIds.has(id)) hit++;
      }
      chk.checked = gids.length > 0 && hit === gids.length;
      chk.indeterminate = hit > 0 && hit < gids.length;
    });
  };

  const renderSingleCustomItemHtml = (r, { nested = false, schemeEnabled = true, batchMode = false, selected = false } = {}) => {
    const statusBadge = !rt.config.customEnabled
      ? r.enabled
        ? '<span class="aa-badge off">自定义总关（暂不生效）</span>'
        : '<span class="aa-badge off">已禁用 · 总关</span>'
      : !schemeEnabled
        ? r.enabled
          ? '<span class="aa-badge off">方案已关（暂不生效）</span>'
          : '<span class="aa-badge off">已禁用 · 方案关</span>'
        : `<span class="aa-badge ${r.enabled ? '' : 'off'}">${r.enabled ? '已启用' : '已禁用'}</span>`;
    const styleParts = [];
    if (nested) styleParts.push('margin-bottom:6px;padding:9px 11px;background:rgba(7,10,16,0.5);');
    if (batchMode && selected) styleParts.push('border-color:rgba(96,165,250,0.55);background:rgba(59,130,246,0.08);');
    const extraStyle = styleParts.join('');
    const chkHtml = batchMode
      ? `<input type="checkbox" class="aa-custom-chk" data-aa-cid="${escHtml(r.id)}" ${selected ? 'checked' : ''} style="width:15px;height:15px;accent-color:#60a5fa;cursor:pointer;flex:none;margin:0;" title="勾选此规则以批量移动到其他方案" />`
      : '';
    return `
      <div class="aa-item" data-aa-custom-item="${escHtml(r.id)}" ${extraStyle ? `style="${extraStyle}"` : ''}>
        <div class="aa-row" style="justify-content:space-between;">
          <div class="aa-row">
            ${chkHtml}
            <b>${escHtml(r.name)}</b>
            <span class="aa-badge">${r.isRegex ? '正则' : '字面量'}</span>
            ${statusBadge}
          </div>
          <div class="aa-row">
            <button type="button" class="aa-btn sm" data-aa-action="custom-toggle" data-aa-id="${escHtml(r.id)}">${r.enabled ? '禁用' : '启用'}</button>
            <button type="button" class="aa-btn sm" data-aa-action="custom-edit" data-aa-id="${escHtml(r.id)}">编辑</button>
            <button type="button" class="aa-btn sm danger" data-aa-action="custom-delete" data-aa-id="${escHtml(r.id)}">删除</button>
          </div>
        </div>
        <div style="margin-top:5px;"><code>${escHtml(r.find)}</code> → <b>${escHtml(r.replace === '' ? '(空)' : r.replace)}</b></div>
      </div>`;
  };

  const renderCustomList = () => {
    const scheme = resolveActiveScheme();
    const schemeLabel = `「${scheme.name}」`;

    // 渲染顶部单行方案栏
    const selEl = overlay.querySelector('#aa-scheme-select');
    if (selEl) {
      const allSchemes = [
        { id: '', name: '通用', enabled: rt.config.defaultSchemeEnabled, rules: rt.config.customRules },
        ...rt.config.customSchemes
      ];
      selEl.innerHTML = allSchemes
        .map(s => {
          const enCnt = s.rules.filter(r => r.enabled).length;
          const offMark = s.enabled ? '' : ' [已关]';
          return `<option value="${escHtml(s.id)}"${s.id === scheme.id ? ' selected' : ''}>${escHtml(s.name)} (${enCnt}/${s.rules.length})${offMark}</option>`;
        })
        .join('');
      selEl.value = scheme.id;
    }
    const schemeEnEl = overlay.querySelector('#aa-scheme-enabled');
    if (schemeEnEl) schemeEnEl.checked = Boolean(scheme.enabled);
    const schemeHintEl = overlay.querySelector('#aa-scheme-hint');
    if (schemeHintEl) {
      const allSchemesForHint = [
        { id: '', name: '通用', enabled: rt.config.defaultSchemeEnabled },
        ...rt.config.customSchemes
      ];
      const activeNames = allSchemesForHint.filter(s => s.enabled).map(s => s.name);
      const pillStyleBase =
        'display:inline-flex;align-items:center;gap:4px;max-width:100%;padding:2px 9px;border-radius:999px;font-weight:600;font-size:11.5px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word;';
      const dotHtml = '<span style="flex-shrink:0;">●</span>';
      let pillHtml = '';
      if (!rt.config.customEnabled) {
        pillHtml = `<span class="aa-scheme-pill is-warn" style="${pillStyleBase}background:rgba(251,191,36,0.13);border:1px solid rgba(251,191,36,0.38);color:#fde68a;">${dotHtml}<span>当前生效方案：无（自定义总开关已关）</span></span>`;
      } else if (activeNames.length === 0) {
        pillHtml = `<span class="aa-scheme-pill is-off" style="${pillStyleBase}background:rgba(148,163,184,0.13);border:1px solid rgba(148,163,184,0.3);color:#cbd5e1;">${dotHtml}<span>当前生效方案：无（均已关闭）</span></span>`;
      } else {
        pillHtml = `<span class="aa-scheme-pill is-active" style="${pillStyleBase}background:rgba(16,185,129,0.16);border:1px solid rgba(52,211,153,0.45);color:#4ade80;">${dotHtml}<span>当前生效方案：${escHtml(activeNames.join(' + '))}</span></span>`;
      }
      const tipText =
        rt.config.customSchemes.length === 0
          ? '多方案可叠加生效，下拉仅切查看与写入（点「+ 新建」按题材分组）'
          : activeNames.length >= 2 && rt.config.customEnabled
            ? '多方案叠加生效，下拉仅切查看与写入（点「仅用此项」可单开当前方案）'
            : '多方案可叠加生效，下拉仅切查看与写入';
      schemeHintEl.innerHTML = `<div class="aa-row" style="gap:6px;align-items:center;">${pillHtml}<span class="aa-muted" style="font-size:11.5px;">${escHtml(tipText)}</span></div>`;
    }
    const onlyBtn = overlay.querySelector('#aa-btn-scheme-only');
    if (onlyBtn) onlyBtn.style.display = rt.config.customSchemes.length > 0 ? '' : 'none';
    const renBtn = overlay.querySelector('#aa-btn-scheme-rename');
    if (renBtn) renBtn.style.display = scheme.isDefault ? 'none' : '';
    const delBtn = overlay.querySelector('#aa-btn-scheme-delete');
    if (delBtn) delBtn.style.display = scheme.isDefault ? 'none' : '';
    if (!state.editingCustomId) {
      const titleEl = overlay.querySelector('#aa-custom-form-title');
      if (titleEl) titleEl.textContent = `+ 手动新增规则到「${scheme.name}」`;
      const subEl = overlay.querySelector('#aa-cf-submit-btn');
      if (subEl) subEl.textContent = `添加到「${scheme.name}」`;
    }

    syncMasterToggleBtn(
      overlay.querySelector('#aa-btn-toggle-all-custom'),
      rt.config.customEnabled,
      '一键关闭自定义规则',
      '恢复开启自定义规则'
    );
    const customClosedBanner = overlay.querySelector('#aa-custom-closed-banner');
    if (customClosedBanner) {
      customClosedBanner.style.display = rt.config.customEnabled ? 'none' : 'block';
    }
    const customBanner = overlay.querySelector('#aa-custom-mode-banner');
    if (customBanner) {
      customBanner.style.display = rt.config.builtinEnabled ? 'none' : 'block';
      customBanner.style.borderColor = rt.config.customEnabled ? 'rgba(52,211,153,0.32)' : 'rgba(251,191,36,0.36)';
      customBanner.style.background = rt.config.customEnabled ? 'rgba(52,211,153,0.09)' : 'rgba(251,191,36,0.09)';
      customBanner.style.color = rt.config.customEnabled ? '#6ee7b7' : '#fde68a';
      const modeText = overlay.querySelector('#aa-custom-mode-text');
      if (modeText) {
        modeText.textContent = rt.config.customEnabled
          ? `当前仅运行自定义规则（全部 ${RULE_COUNT} 条内置规则已关闭）`
          : `全部 ${RULE_COUNT} 条内置规则与自定义规则当前均已关闭（暂不会执行任何替换）`;
      }
    }

    const allCustom = Array.isArray(scheme.rules) ? scheme.rules : [];
    const hasOtherSchemes = rt.config.customSchemes.length > 0;
    if (!hasOtherSchemes) {
      state.customBatchMode = false;
      state.customSelectedIds.clear();
    } else {
      const validIds = new Set(allCustom.map(r => r.id));
      for (const sid of Array.from(state.customSelectedIds)) {
        if (!validIds.has(sid)) state.customSelectedIds.delete(sid);
      }
    }

    const batchToggleBtn = overlay.querySelector('#aa-btn-custom-batch');
    if (batchToggleBtn) {
      batchToggleBtn.style.display = hasOtherSchemes && (allCustom.length > 0 || state.customBatchMode) ? '' : 'none';
      batchToggleBtn.textContent = state.customBatchMode ? '退出移动' : '批量移动';
      batchToggleBtn.classList.toggle('primary', state.customBatchMode);
    }
    const batchBar = overlay.querySelector('#aa-custom-batch-bar');
    if (batchBar) {
      batchBar.style.display = state.customBatchMode && hasOtherSchemes ? 'block' : 'none';
    }
    if (state.customBatchMode && hasOtherSchemes) {
      const moveTargetSel = overlay.querySelector('#aa-custom-move-target');
      const targetOptions = [
        { id: '', name: '通用', enabled: rt.config.defaultSchemeEnabled },
        ...rt.config.customSchemes
      ].filter(s => s.id !== scheme.id);
      if (!targetOptions.some(s => s.id === state.customMoveTargetId)) {
        state.customMoveTargetId = targetOptions.length > 0 ? targetOptions[0].id : '';
      }
      if (moveTargetSel) {
        moveTargetSel.innerHTML = targetOptions
          .map(s => `<option value="${escHtml(s.id)}"${s.id === state.customMoveTargetId ? ' selected' : ''}>${escHtml(s.name)}${s.enabled ? '' : ' [已关]'}</option>`)
          .join('');
        moveTargetSel.value = state.customMoveTargetId;
      }
    }

    const searchActive = Boolean(state.customSearch.trim());
    const isFiltered = searchActive || state.customFilter !== 'all';
    const clearBtn = overlay.querySelector('#aa-custom-clear-search');
    if (clearBtn) {
      clearBtn.style.display = isFiltered ? '' : 'none';
    }

    const otherSchemeMatches = searchActive
      ? iterCustomRules(rt.config, { enabledOnly: false }).filter(
          e => e.schemeId !== scheme.id && filterCustomRules([e.rule], state.customSearch, state.customFilter).length > 0
        ).length
      : 0;
    const otherHint = otherSchemeMatches > 0 ? ` ｜ 其他方案另有 ${otherSchemeMatches} 条匹配` : '';
    const schemeOffHint = !rt.config.customEnabled
      ? ' ｜ 自定义规则总开关已关闭'
      : !scheme.enabled
        ? ' ｜ 当前方案已关闭（暂不生效）'
        : '';

    const statsBox = overlay.querySelector('#aa-custom-stats');
    const box = overlay.querySelector('#aa-custom-list');
    state.lastRenderedCustomMatchedIds = [];
    state.lastRenderedGroupIdsMap = new Map();
    if (!box) return;
    if (allCustom.length === 0) {
      if (statsBox) {
        statsBox.textContent = `${schemeLabel}暂无规则${schemeOffHint}${otherHint}`;
      }
      box.innerHTML = `<div class="aa-empty">${escHtml(schemeLabel)}尚未添加规则 · 可在「AI 调教」/「隔离区」一键入库，或在上方展开手动新增</div>`;
      updateCustomBatchUi();
      return;
    }

    const matched = filterCustomRules(allCustom, state.customSearch, state.customFilter);
    state.lastRenderedCustomMatchedIds = matched.map(r => r.id);
    if (state.customBatchMode && state.customSelectedIds.size > 0) {
      const visibleIdSet = new Set(state.lastRenderedCustomMatchedIds);
      for (const sid of Array.from(state.customSelectedIds)) {
        if (!visibleIdSet.has(sid)) state.customSelectedIds.delete(sid);
      }
    }
    const enabledCount = allCustom.filter(r => r.enabled).length;
    const disabledCount = allCustom.length - enabledCount;
    if (statsBox) {
      const baseStats = isFiltered
        ? `共匹配 ${matched.length} / ${allCustom.length} 条${schemeLabel}规则（已启用 ${enabledCount} · 已禁用 ${disabledCount}）`
        : `共 ${allCustom.length} 条${schemeLabel}规则（已启用 ${enabledCount} · 已禁用 ${disabledCount}）`;
      statsBox.textContent = `${baseStats}${schemeOffHint}${otherHint}`;
    }

    if (matched.length === 0) {
      box.innerHTML = `
        <div class="aa-empty">
          ${escHtml(schemeLabel)}中没有匹配的规则${otherHint ? escHtml(otherHint) : ''} · 可尝试换个关键词或切换方案
          <div style="margin-top:8px;">
            <button type="button" class="aa-btn sm" data-aa-action="custom-clear-search">清空筛选条件</button>
          </div>
        </div>`;
      updateCustomBatchUi();
      return;
    }

    const allGroupCounts = new Map();
    for (const r of allCustom) {
      const m = extractAiRuleGroupMeta(r);
      if (m) allGroupCounts.set(m.groupKey, (allGroupCounts.get(m.groupKey) || 0) + 1);
    }
    const grouped = groupCustomRulesForDisplay(matched);

    box.innerHTML = grouped
      .map(node => {
        if (node.type === 'single') {
          return renderSingleCustomItemHtml(node.item, {
            schemeEnabled: scheme.enabled,
            batchMode: state.customBatchMode,
            selected: state.customSelectedIds.has(node.item.id)
          });
        }
        const gids = node.items.map(r => r.id);
        state.lastRenderedGroupIdsMap.set(node.groupKey, gids);
        const isOpen = searchActive || state.expandedAiGroups.has(node.groupKey);
        const totalInAll = allGroupCounts.get(node.groupKey) || node.totalCount;
        const countBadge = searchActive && totalInAll > node.totalCount
          ? `<span class="aa-badge warn">命中 ${node.totalCount} / 共 ${totalInAll} 条</span>`
          : `<span class="aa-badge">启 ${node.enabledCount} / 共 ${node.totalCount} 条</span>`;
        const headInnerHtml = `
              <span class="aa-row" style="gap:7px;">
                <span style="font-size:11px;color:#93c5fd;">${isOpen ? '▾' : '▸'}</span>
                <b>[AI] ${escHtml(node.coreWord)} → ${escHtml(node.replaceLabel)}</b>
                ${countBadge}
              </span>
              <span class="aa-muted" style="font-size:11.5px;">${isOpen ? '收起分组' : '展开单条管理'}</span>`;
        const headHtml = state.customBatchMode
          ? `<div class="aa-ai-group-head" style="padding:0 14px 0 12px;cursor:default;">
               <input type="checkbox" class="aa-custom-grp-chk" data-aa-gkey="${escHtml(node.groupKey)}" ${gids.every(id => state.customSelectedIds.has(id)) ? 'checked' : ''} style="width:15px;height:15px;accent-color:#60a5fa;cursor:pointer;flex:none;margin:0;" title="勾选/取消本组全部 ${gids.length} 条规则" />
               <button type="button" data-aa-action="toggle-ai-group" data-aa-gkey="${escHtml(node.groupKey)}" style="flex:1;min-width:0;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;background:transparent;border:none;color:inherit;cursor:pointer;font-size:13px;text-align:left;">
                 ${headInnerHtml}
               </button>
             </div>`
          : `<button type="button" class="aa-ai-group-head" data-aa-action="toggle-ai-group" data-aa-gkey="${escHtml(node.groupKey)}">${headInnerHtml}</button>`;
        return `
          <div class="aa-ai-group">
            ${headHtml}
            ${isOpen ? `<div class="aa-ai-group-body">${node.items.map(r => renderSingleCustomItemHtml(r, { nested: true, schemeEnabled: scheme.enabled, batchMode: state.customBatchMode, selected: state.customSelectedIds.has(r.id) })).join('')}</div>` : ''}
          </div>`;
      })
      .join('');
    updateCustomBatchUi();
  };

  const updateQuarantineSelectionUi = poolInput => {
    const pool = Array.isArray(poolInput) ? poolInput : loadPatrolPool(configStore);
    const checkedCount = pool.filter(it => !it.unchecked).length;
    const reviewRunning = Boolean(state.quarantineReviewRunning);
    const countEl = overlay.querySelector('#aa-q-checked-count');
    if (countEl) countEl.textContent = `已勾选 ${checkedCount} / ${pool.length} 条`;
    const aiBtn = overlay.querySelector('#aa-btn-q-ai-review');
    if (aiBtn) {
      aiBtn.disabled = checkedCount === 0 || reviewRunning;
    }
    const applyBtn = overlay.querySelector('#aa-btn-q-promote-selected');
    if (applyBtn) {
      applyBtn.disabled = checkedCount === 0 || reviewRunning;
      applyBtn.textContent = `一键确定已勾选 (${checkedCount})`;
    }
  };

  const renderQuarantineBox = (statusMsg, statusTone = '') => {
    const box = overlay.querySelector('#aa-quarantine-box');
    if (!box) return;
    if (statusMsg !== undefined) {
      state.quarantineStatusMsg = String(statusMsg || '');
      state.quarantineStatusTone = statusTone || '';
    }
    const effectiveStatusMsg = state.quarantineStatusMsg || '';
    const effectiveStatusTone = state.quarantineStatusTone || '';
    const reviewRunning = Boolean(state.quarantineReviewRunning);
    const prevListEl = box.querySelector ? box.querySelector('.aa-q-list') : null;
    const prevScrollTop = prevListEl && typeof prevListEl.scrollTop === 'number' ? prevListEl.scrollTop : 0;
    const prevEditInput = box.querySelector ? box.querySelector('.aa-q-edit-input') : null;
    const prevEditQid = prevEditInput ? prevEditInput.getAttribute('data-aa-qid') : null;
    const prevEditDraft = prevEditInput && typeof prevEditInput.value === 'string' ? prevEditInput.value : null;
    const prevEditFocused = Boolean(prevEditInput && doc.activeElement === prevEditInput);

    const pool = loadPatrolPool(configStore);
    const validIds = new Set(pool.map(it => it.id));
    if (pool.length === 0) {
      state.editingQuarantineId = null;
      state.quarantineStatusMsg = '';
      state.quarantineStatusTone = '';
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    if (state.editingQuarantineId && !validIds.has(state.editingQuarantineId)) {
      state.editingQuarantineId = null;
    }
    const checkedCount = pool.filter(it => !it.unchecked).length;
    const statusColor =
      effectiveStatusTone === 'err'
        ? '#fca5a5'
        : effectiveStatusTone === 'ok'
          ? '#6ee7b7'
          : effectiveStatusTone === 'info'
            ? '#bfdbfe'
            : '#fde68a';
    const notePrefixMap = {
      drop: 'AI 取消勾选：',
      narrow: 'AI 改窄环视：',
      whole: 'AI 改整词：',
      rewrite: 'AI 修替换：',
      keep: 'AI 核验通过：'
    };
    const cardsHtml = state.quarantineCollapsed
      ? ''
      : pool
          .map(it => {
            const checked = !it.unchecked;
            const toggleable = canTogglePatrolPoolItemMode(it);
            const modeLabel = it.isRegex ? '窄环视' : '整词';
            const modeTitle = toggleable
              ? it.isRegex
                ? '当前为最窄环视（防误杀），点击可切为整词长期复用'
                : '当前为整词匹配（高复用），点击可切回最窄环视'
              : '单字或空删规则锁定最窄环视，防止误杀';
            const repDisp = it.sourceReplace === '' ? '（删除）' : it.sourceReplace;
            const isEditing = !reviewRunning && state.editingQuarantineId === it.id;
            const editVal = isEditing && prevEditQid === it.id && prevEditDraft !== null ? prevEditDraft : it.sourceReplace;
            const rightHtml = isEditing
              ? `<div class="aa-row" style="gap:5px;flex-wrap:nowrap;">
                   <input type="text" class="aa-input aa-q-edit-input" data-aa-qid="${escHtml(it.id)}" value="${escHtml(editVal)}" placeholder="替换词（留空删除）" style="width:120px;padding:3px 7px;font-size:12px;" />
                   <button type="button" class="aa-btn sm primary" data-aa-action="quarantine-edit-save" data-aa-qid="${escHtml(it.id)}">保存</button>
                   <button type="button" class="aa-btn sm" data-aa-action="quarantine-edit-cancel">取消</button>
                 </div>`
              : `<div class="aa-row" style="gap:5px;flex-shrink:0;">
                   <button type="button" class="aa-btn sm primary" data-aa-action="quarantine-promote" data-aa-qid="${escHtml(it.id)}" ${reviewRunning ? 'disabled' : ''}>确定使用</button>
                   <button type="button" class="aa-btn sm" data-aa-action="quarantine-edit-start" data-aa-qid="${escHtml(it.id)}" ${reviewRunning ? 'disabled' : ''}>编辑</button>
                   <button type="button" class="aa-btn sm danger" data-aa-action="quarantine-delete" data-aa-qid="${escHtml(it.id)}" ${reviewRunning ? 'disabled' : ''} title="免确认一键删除该暂存词">删除</button>
                 </div>`;
            const reviewNote = it.reviewNote || null;
            const noteText = reviewNote ? `${notePrefixMap[reviewNote.kind] || 'AI 复审：'}${reviewNote.why || ''}` : '';
            const noteKind = reviewNote && notePrefixMap[reviewNote.kind] ? reviewNote.kind : 'keep';
            return `
              <div class="aa-q-card ${checked ? '' : 'is-unchecked'}" data-aa-qid="${escHtml(it.id)}">
                <div class="aa-row" style="justify-content:space-between;gap:8px;align-items:center;">
                  <div class="aa-row" style="gap:7px;flex:1;min-width:160px;align-items:center;">
                    <input type="checkbox" class="aa-q-chk" data-aa-qid="${escHtml(it.id)}" ${checked ? 'checked' : ''} ${reviewRunning ? 'disabled' : ''} title="勾选以纳入「一键确定已勾选」" />
                    <b style="font-size:13px;color:#fef3c7;">${escHtml(it.sourceWord)} → ${escHtml(repDisp)}</b>
                    <span class="aa-badge warn">暂未启用</span>
                    <button type="button" class="aa-q-mode-pill ${it.isRegex ? '' : 'is-whole'}" data-aa-action="quarantine-toggle-mode" data-aa-qid="${escHtml(it.id)}" ${toggleable && !reviewRunning ? '' : 'disabled'} title="${escHtml(modeTitle)}">${modeLabel}${toggleable ? ' ⇄' : ''}</button>
                    ${!it.isRegex && String(it.sourceWord || '').length === 2 ? '<span class="aa-badge warn" title="2 字整词将全局替换，转正前请确认不易与其他字粘连误杀，拿不准可点左侧切回窄环视">2字整词</span>' : ''}
                    ${it.n > 1 ? `<span class="aa-badge">×${it.n}</span>` : ''}
                    <code style="font-size:11px;color:#cbd5e1;opacity:0.85;">${escHtml(it.find)}</code>
                  </div>
                  ${rightHtml}
                </div>
                ${it.snippet ? `<div class="aa-q-snippet">语境：${escHtml(it.snippet)}</div>` : ''}
                ${reviewNote ? `<div class="aa-q-review-note is-${noteKind}" title="${escHtml(noteText)}">${escHtml(noteText)}</div>` : ''}
              </div>
            `;
          })
          .join('');

    const statusBarHtml = effectiveStatusMsg
      ? `<div id="aa-q-status" class="aa-muted" style="margin-top:6px;font-size:11.5px;color:${statusColor};">${escHtml(effectiveStatusMsg)}</div>`
      : '';

    box.style.display = 'block';
    box.innerHTML = `
      <div class="aa-row" style="justify-content:space-between;gap:8px;">
        <div class="aa-row" style="gap:7px;">
          <span class="aa-sec-title" style="color:#fde68a;">待审隔离区（${pool.length}/${PATROL_POOL_MAX_ITEMS} 条 · 暂未生效）</span>
          <button type="button" class="aa-btn sm" data-aa-action="quarantine-toggle-collapse">${state.quarantineCollapsed ? '展开' : '收起'}</button>
        </div>
        <button type="button" class="aa-btn sm danger" data-aa-action="quarantine-clear-all" ${reviewRunning ? 'disabled' : ''}>清空隔离区</button>
      </div>
      ${
        state.quarantineCollapsed
          ? statusBarHtml
          : `
        <div class="aa-q-toolbar">
          <div class="aa-row" style="gap:6px;align-items:center;">
            <button type="button" class="aa-btn sm" data-aa-action="quarantine-select-all" ${reviewRunning ? 'disabled' : ''}>全选</button>
            <button type="button" class="aa-btn sm" data-aa-action="quarantine-select-none" ${reviewRunning ? 'disabled' : ''}>全不选</button>
            <span id="aa-q-checked-count" class="aa-muted" style="font-size:12px;color:#fde68a;">已勾选 ${checkedCount} / ${pool.length} 条</span>
          </div>
          <div class="aa-row" style="gap:6px;align-items:center;">
            ${
              reviewRunning
                ? '<button type="button" class="aa-btn sm danger" id="aa-btn-q-ai-review-cancel" data-aa-action="quarantine-ai-review-cancel">取消挑选</button>'
                : `<button type="button" class="aa-btn sm" id="aa-btn-q-ai-review" data-aa-action="quarantine-ai-review" ${checkedCount === 0 ? 'disabled' : ''} title="用 AI 对已勾选词条做二次严审：取消过度审查或不通顺项，并重判窄环视/整词">AI 挑选</button>`
            }
            <button type="button" class="aa-btn sm primary" id="aa-btn-q-promote-selected" data-aa-action="quarantine-promote-selected" ${checkedCount === 0 || reviewRunning ? 'disabled' : ''}>一键确定已勾选 (${checkedCount})</button>
          </div>
        </div>
        ${statusBarHtml}
        <div class="aa-q-list">${cardsHtml}</div>
      `
      }
    `;
    const nextListEl = box.querySelector ? box.querySelector('.aa-q-list') : null;
    if (nextListEl && prevScrollTop > 0) {
      nextListEl.scrollTop = prevScrollTop;
    }
    if (prevEditFocused && state.editingQuarantineId && prevEditQid === state.editingQuarantineId && box.querySelector) {
      const nextInp = box.querySelector('.aa-q-edit-input');
      if (nextInp && typeof nextInp.focus === 'function') nextInp.focus();
    }
  };

  Object.assign(views, {
    resolveActiveScheme,
    getSchemeInactiveSuffix,
    closeSchemeInlineForm,
    resetCustomSearch,
    resetCustomForm,
    updateCustomBatchUi,
    renderSingleCustomItemHtml,
    renderCustomList,
    updateQuarantineSelectionUi,
    renderQuarantineBox
  });

  overlay.querySelector('#aa-custom-search')?.addEventListener('input', ev => {
    state.customSearch = ev.target.value || '';
    renderCustomList();
  });

  overlay.querySelector('#aa-custom-filter')?.addEventListener('change', ev => {
    state.customFilter = ev.target.value || 'all';
    renderCustomList();
  });

  overlay.querySelector('#aa-scheme-select')?.addEventListener('change', ev => {
    const nextId = String(ev.target?.value || '');
    state.activeCustomSchemeId = nextId;
    state.customBatchMode = false;
    state.customSelectedIds.clear();
    closeSchemeInlineForm();
    resetCustomForm({ collapse: true });
    renderHeaderAndTabs();
    renderCustomList();
  });

  overlay.querySelector('#aa-custom-move-target')?.addEventListener('change', ev => {
    state.customMoveTargetId = String(ev.target?.value || '');
  });

  overlay.querySelector('#aa-custom-list')?.addEventListener('change', ev => {
    const t = ev.target;
    if (!t || !t.classList) return;
    if (t.classList.contains('aa-custom-chk')) {
      const cid = t.getAttribute('data-aa-cid') || '';
      if (!cid) return;
      if (t.checked) state.customSelectedIds.add(cid);
      else state.customSelectedIds.delete(cid);
      const card = t.closest ? t.closest('.aa-item') : null;
      if (card && card.style) {
        card.style.borderColor = t.checked ? 'rgba(96,165,250,0.55)' : '';
        card.style.background = t.checked ? 'rgba(59,130,246,0.08)' : '';
      }
      updateCustomBatchUi();
      return;
    }
    if (t.classList.contains('aa-custom-grp-chk')) {
      const gkey = t.getAttribute('data-aa-gkey') || '';
      const gids = state.lastRenderedGroupIdsMap.get(gkey) || [];
      const checked = Boolean(t.checked);
      for (const id of gids) {
        if (checked) state.customSelectedIds.add(id);
        else state.customSelectedIds.delete(id);
      }
      const gidSet = new Set(gids);
      overlay.querySelectorAll('#aa-custom-list .aa-custom-chk').forEach(chk => {
        const cid = chk.getAttribute('data-aa-cid') || '';
        if (!gidSet.has(cid)) return;
        chk.checked = checked;
        const card = chk.closest ? chk.closest('.aa-item') : null;
        if (card && card.style) {
          card.style.borderColor = checked ? 'rgba(96,165,250,0.55)' : '';
          card.style.background = checked ? 'rgba(59,130,246,0.08)' : '';
        }
      });
      updateCustomBatchUi();
    }
  });

  overlay.querySelector('#aa-scheme-enabled')?.addEventListener('change', ev => {
    const scheme = resolveActiveScheme();
    const wantOn = Boolean(ev.target?.checked);
    const res = mutateConfig(latest => setCustomSchemeEnabled(latest, scheme.id, wantOn));
    renderHeaderAndTabs();
    renderCustomList();
    if (res.saved) flashSaved();
  });

  overlay.querySelector('#aa-scheme-name-input')?.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      overlay.querySelector('[data-aa-action="scheme-inline-save"]')?.click();
    }
  });

  overlay.querySelector('#aa-quarantine-box')?.addEventListener('change', ev => {
    if (state.quarantineReviewRunning) return;
    const t = ev.target;
    if (!t || !t.classList || !t.classList.contains('aa-q-chk')) return;
    const qid = t.getAttribute('data-aa-qid');
    if (!qid) return;
    const cur = loadPatrolPool(configStore);
    const next = cur.map(it => {
      if (it.id !== qid) return it;
      const base = { ...it };
      delete base.reviewNote;
      if (t.checked) delete base.unchecked;
      else base.unchecked = true;
      return base;
    });
    const saved = savePatrolPool(next, configStore);
    const card = t.closest ? t.closest('.aa-q-card') : null;
    if (card) {
      card.classList.toggle('is-unchecked', !t.checked);
      const noteEl = card.querySelector ? card.querySelector('.aa-q-review-note') : null;
      if (noteEl && noteEl.remove) noteEl.remove();
    }
    updateQuarantineSelectionUi(saved.items);
  });

  overlay.querySelector('#aa-quarantine-box')?.addEventListener('keydown', ev => {
    if (state.quarantineReviewRunning) return;
    const t = ev.target;
    if (ev.key === 'Enter' && t && t.classList && t.classList.contains('aa-q-edit-input')) {
      ev.preventDefault();
      const qid = t.getAttribute('data-aa-qid');
      const saveBtn = Array.from(overlay.querySelectorAll('[data-aa-action="quarantine-edit-save"]')).find(
        el => el.getAttribute('data-aa-qid') === qid
      );
      if (saveBtn) saveBtn.click();
    }
  });

  const handle_quarantine_select_all = async (action, btn, ev) => {
  if (state.quarantineReviewRunning) return;
  const cur = loadPatrolPool(configStore);
  const selectAll = action === 'quarantine-select-all';
  const next = cur.map(it => {
    const base = { ...it };
    if (selectAll) delete base.unchecked;
    else base.unchecked = true;
    return base;
  });
  const saved = savePatrolPool(next, configStore);
  overlay.querySelectorAll('#aa-quarantine-box .aa-q-chk').forEach(chk => {
    const checked = selectAll;
    chk.checked = checked;
    const card = chk.closest ? chk.closest('.aa-q-card') : null;
    if (card) card.classList.toggle('is-unchecked', !checked);
  });
  updateQuarantineSelectionUi(saved.items);
  return;
  };

  const handle_scheme_create_open = async (action, btn, ev) => {
  const scheme = resolveActiveScheme();
  if (action === 'scheme-rename-open' && scheme.isDefault) return;
  state.schemeInlineMode = action === 'scheme-create-open' ? 'create' : 'rename';
  const box = overlay.querySelector('#aa-scheme-inline-form');
  const inp = overlay.querySelector('#aa-scheme-name-input');
  const err = overlay.querySelector('#aa-scheme-inline-err');
  if (err) err.textContent = '';
  if (box) box.style.display = 'block';
  if (inp) {
    inp.placeholder = state.schemeInlineMode === 'create' ? '输入新方案名称，例如：西幻 / 现代都市（留空自动命名）' : '输入新方案名称...';
    inp.value = state.schemeInlineMode === 'rename' ? scheme.name : '';
    inp.focus?.();
  }
  return;
  };

  const actionHandlers = {
    'quarantine-toggle-collapse': async (btn, ev) => {
  state.quarantineCollapsed = !state.quarantineCollapsed;
  renderQuarantineBox();
  return;
    },
    'quarantine-toggle-mode': async (btn, ev) => {
  if (state.quarantineReviewRunning) return;
  const qid = btn.getAttribute('data-aa-qid');
  if (!qid) return;
  const cur = loadPatrolPool(configStore);
  const toggled = togglePatrolPoolItemMode(cur, qid);
  if (toggled.changed) {
    savePatrolPool(toggled.items, configStore);
    renderQuarantineBox();
    flashSaved();
  }
  return;
    },
    'quarantine-edit-start': async (btn, ev) => {
  if (state.quarantineReviewRunning) return;
  state.editingQuarantineId = btn.getAttribute('data-aa-qid') || null;
  renderQuarantineBox();
  const inp = overlay.querySelector('.aa-q-edit-input');
  if (inp) inp.focus();
  return;
    },
    'quarantine-edit-cancel': async (btn, ev) => {
  if (state.quarantineReviewRunning) return;
  state.editingQuarantineId = null;
  renderQuarantineBox();
  return;
    },
    'quarantine-edit-save': async (btn, ev) => {
  if (state.quarantineReviewRunning) return;
  const qid = btn.getAttribute('data-aa-qid');
  const inp = Array.from(overlay.querySelectorAll('.aa-q-edit-input')).find(
    el => el.getAttribute('data-aa-qid') === qid
  );
  if (!qid || !inp) return;
  const cur = loadPatrolPool(configStore);
  const upd = updatePatrolPoolItemReplace(cur, qid, inp.value);
  if (!upd.ok) {
    renderQuarantineBox(upd.error || '替换词无效', 'err');
    return;
  }
  state.editingQuarantineId = null;
  if (!upd.changed) {
    renderQuarantineBox();
    return;
  }
  savePatrolPool(upd.items, configStore);
  renderQuarantineBox('已更新该暂存词的替换文本', 'ok');
  flashSaved();
  return;
    },
    'quarantine-delete': async (btn, ev) => {
  if (state.quarantineReviewRunning) return;
  const qid = btn.getAttribute('data-aa-qid');
  if (!qid) return;
  const cur = loadPatrolPool(configStore);
  const next = cur.filter(it => it.id !== qid);
  savePatrolPool(next, configStore);
  if (state.editingQuarantineId === qid) state.editingQuarantineId = null;
  renderHeaderAndTabs();
  renderQuarantineBox();
  flashSaved();
  return;
    },
    'quarantine-clear-all': async (btn, ev) => {
  if (state.quarantineReviewRunning) return;
  armTwoStep('quarantine-clear-all', btn, '清空隔离区', '再次点击清空', () => {
    clearPatrolPool(configStore);
    state.editingQuarantineId = null;
    state.quarantineStatusMsg = '';
    state.quarantineStatusTone = '';
    renderHeaderAndTabs();
    renderQuarantineBox();
    flashSaved();
  });
  return;
    },
    'quarantine-select-all': (btn, ev) => handle_quarantine_select_all('quarantine-select-all', btn, ev),
    'quarantine-select-none': (btn, ev) => handle_quarantine_select_all('quarantine-select-none', btn, ev),
    'quarantine-ai-review-cancel': async (btn, ev) => {
  if (!state.quarantineReviewRunning) return;
  state.quarantineReviewGen++;
  state.quarantineReviewRunning = false;
  if (state.quarantineReviewAbort) {
    try {
      state.quarantineReviewAbort.abort();
    } catch {
      // ignore
    }
    state.quarantineReviewAbort = null;
  }
  renderQuarantineBox('已取消 AI 挑选，隔离区词条保持原状', 'warn');
  return;
    },
    'quarantine-ai-review': async (btn, ev) => {
  if (state.quarantineReviewRunning) return;
  if (state.scanRunning) {
    renderQuarantineBox('AI 扫描正在进行中，请稍候或先取消扫描后再使用 AI 挑选', 'warn');
    return;
  }
  const initialPool = loadPatrolPool(configStore);
  const targetItems = initialPool.filter(it => !it.unchecked);
  if (targetItems.length === 0) {
    renderQuarantineBox('当前没有已勾选的隔离区词条可供 AI 挑选', 'warn');
    return;
  }

  disarmTwoStep('quarantine-clear-all');
  state.editingQuarantineId = null;
  state.scannerSettings =
    typeof views.readScannerDraft === 'function' ? views.readScannerDraft() : loadScannerSettings(configStore);

  const myGen = ++state.quarantineReviewGen;
  if (state.quarantineReviewAbort) {
    try {
      state.quarantineReviewAbort.abort();
    } catch {
      // ignore
    }
  }
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  state.quarantineReviewAbort = controller;
  state.quarantineReviewRunning = true;

  const initialPoolIds = new Set(initialPool.map(it => it.id));
  const snapshotMap = new Map(
    targetItems.map(it => [it.id, { sourceWord: it.sourceWord, sourceReplace: it.sourceReplace }])
  );

  const viaHint =
    state.scannerSettings.mode === 'tavern'
      ? '酒馆当前 API'
      : state.scannerSettings.useTavernProxy && env && typeof env.generateRaw === 'function'
        ? `外部接口（酒馆转发 · ${state.scannerSettings.model || '未填模型'}）`
        : `外部接口（浏览器直连 · ${state.scannerSettings.model || '未填模型'}）`;

  renderQuarantineBox(`正在调用 ${viaHint} 一次性复审 ${targetItems.length} 条已勾选词条，请稍候…`, 'info');

  const reviewTimeoutMs = AI_SCAN_TIMEOUT_MS;
  let timedOut = false;
  let timeoutHandle = null;

  try {
    const reqPromise = requestPatrolPoolAiReview({
      env,
      settings: state.scannerSettings,
      items: targetItems,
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
        const err = new Error(`AI 挑选超时（超过 ${Math.round(reviewTimeoutMs / 1000)} 秒），已自动中止，隔离区保持原状。`);
        err.name = 'TimeoutError';
        reject(err);
      }, reviewTimeoutMs);
    });
    reqPromise.catch(() => {});
    const res = await Promise.race([reqPromise, timeoutPromise]);
    if (myGen !== state.quarantineReviewGen || rt.destroyed || !overlay.isConnected) return;

    state.quarantineReviewRunning = false;
    state.quarantineReviewAbort = null;

    if (!res.ok || !res.parsed) {
      const failMsg = res.error || 'AI 挑选返回异常，隔离区词条保持原状';
      renderQuarantineBox(failMsg, 'err');
      notify('warning', failMsg);
      return;
    }

    const latestPool = loadPatrolPool(configStore);
    const newArrivedCount = latestPool.filter(it => !initialPoolIds.has(it.id)).length;
    const applied = applyPatrolReviewDecisions(latestPool, res.parsed.decisions, { snapshotMap });

    let saveRes = { items: applied.items, saved: true, trimmed: false, error: null };
    if (applied.poolChanged) {
      saveRes = savePatrolPool(applied.items, configStore);
      if (!saveRes.saved) {
        const errMsg = `AI 挑选已完成，但写入本地存储失败（${saveRes.error || '存储空间不足'}），隔离区保持原状`;
        renderHeaderAndTabs();
        renderQuarantineBox(errMsg, 'err');
        notify('error', errMsg);
        return;
      }
    }

    const st = applied.stats;
    const parts = [`AI 挑选完成（审阅 ${st.appliedCount}/${targetItems.length} 条）`];
    const details = [];
    if (st.droppedCount > 0) details.push(`取消勾选 ${st.droppedCount} 条`);
    if (st.rewrittenCount > 0) details.push(`修正替换 ${st.rewrittenCount} 条`);
    if (st.toNarrowCount > 0) details.push(`改窄环视 ${st.toNarrowCount} 条`);
    if (st.toWholeCount > 0) details.push(`改整词 ${st.toWholeCount} 条`);
    if (st.keptUnchangedCount > 0) details.push(`维持不变 ${st.keptUnchangedCount} 条`);
    if (st.rewriteRejectedCount > 0) details.push(`修正未过校验 ${st.rewriteRejectedCount} 条已留原词`);
    if (res.parsed.missingCount > 0) details.push(`未返回 ${res.parsed.missingCount} 条已保持原状`);
    if (res.parsed.salvaged) details.push('输出末尾截断已抢救前半段');
    if (saveRes.trimmed) details.push('存储空间紧张已自动裁剪部分较旧暂存词');
    if (newArrivedCount > 0) details.push(`期间后台新入队 ${newArrivedCount} 条未审`);
    const summaryMsg = `${parts[0]}：${details.join('，') || '无变更'}`;

    renderHeaderAndTabs();
    renderQuarantineBox(summaryMsg, 'ok');
    if (applied.poolChanged || st.droppedCount > 0) {
      flashSaved();
    }
    notify('success', summaryMsg);
  } catch (e) {
    if (myGen !== state.quarantineReviewGen || rt.destroyed || !overlay.isConnected) return;
    state.quarantineReviewRunning = false;
    state.quarantineReviewAbort = null;
    if (timedOut || (e && e.name === 'TimeoutError')) {
      const timeoutMsg = e && e.message ? e.message : 'AI 挑选超时，隔离区保持原状';
      renderQuarantineBox(timeoutMsg, 'err');
      notify('warning', timeoutMsg);
    } else if (e && e.name === 'AbortError') {
      renderQuarantineBox('已取消 AI 挑选，隔离区词条保持原状', 'warn');
    } else {
      const errMsg = `AI 挑选失败：${e && e.message ? e.message : String(e)}`;
      renderQuarantineBox(errMsg, 'err');
      notify('error', errMsg);
    }
  } finally {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
      timeoutHandle = null;
    }
    if (state.quarantineReviewAbort === controller) {
      state.quarantineReviewAbort = null;
    }
  }
  return;
    },
    'quarantine-promote-selected': async (btn, ev) => {
  if (state.quarantineReviewRunning) return;
  const curPool = loadPatrolPool(configStore);
  const chosenIds = curPool.filter(it => !it.unchecked).map(it => it.id);
  if (chosenIds.length === 0) return;
  const targetScheme = resolveActiveScheme();
  let promoteRes = null;
  const saveRes = mutateConfig(
    latest => {
      promoteRes = promotePatrolPoolItems(latest, curPool, chosenIds, targetScheme.id);
      return promoteRes.config;
    },
    { silentWriteError: true, rollbackOnWriteError: true }
  );
  if (!saveRes.saved) {
    const failMsg = '配置写盘失败，已保留隔离区词条未删除';
    renderHeaderAndTabs();
    renderCustomList();
    renderQuarantineBox(failMsg, 'err');
    notify('error', failMsg);
    return;
  }
  if (promoteRes) {
    savePatrolPool(promoteRes.pool, configStore);
  }
  if (state.editingQuarantineId && chosenIds.includes(state.editingQuarantineId)) {
    state.editingQuarantineId = null;
  }
  const addedCnt = promoteRes ? promoteRes.added.length : 0;
  const skippedCnt = promoteRes ? promoteRes.skipped.length : 0;
  const remainCnt = promoteRes ? promoteRes.pool.length : 0;
  const schemeTag = promoteRes && promoteRes.schemeId ? `至「${promoteRes.schemeName}」` : '';
  const offHint = !rt.config.customEnabled
    ? '（当前自定义总闸关闭）'
    : !targetScheme.enabled
      ? '（当前方案已关闭）'
      : '';
  renderHeaderAndTabs();
  renderCustomList();
  const parts = [`已一键启用 ${addedCnt} 条规则${schemeTag}${offHint}`];
  if (skippedCnt > 0) parts.push(`跳过 ${skippedCnt} 条（重复或无效）`);
  if (remainCnt > 0) parts.push(`剩余 ${remainCnt} 条未勾选词条保留在隔离区`);
  const summaryMsg = parts.join('，');
  renderQuarantineBox(remainCnt > 0 ? summaryMsg : '', addedCnt > 0 ? 'ok' : 'err');
  if (addedCnt > 0) {
    flashSaved();
    notify('success', summaryMsg);
  } else if (skippedCnt > 0) {
    notify('warning', summaryMsg);
  }
  return;
    },
    'quarantine-promote': async (btn, ev) => {
  if (state.quarantineReviewRunning) return;
  const qid = btn.getAttribute('data-aa-qid');
  if (!qid) return;
  const curPool = loadPatrolPool(configStore);
  const targetScheme = resolveActiveScheme();
  let promoteRes = null;
  const saveRes = mutateConfig(
    latest => {
      promoteRes = promotePatrolPoolItems(latest, curPool, [qid], targetScheme.id);
      return promoteRes.config;
    },
    { silentWriteError: true, rollbackOnWriteError: true }
  );
  if (!saveRes.saved) {
    const failMsg = '配置写盘失败，已保留该隔离区词条未删除';
    renderHeaderAndTabs();
    renderCustomList();
    renderQuarantineBox(failMsg, 'err');
    notify('error', failMsg);
    return;
  }
  if (promoteRes) {
    savePatrolPool(promoteRes.pool, configStore);
  }
  if (state.editingQuarantineId === qid) state.editingQuarantineId = null;
  renderHeaderAndTabs();
  renderQuarantineBox();
  renderCustomList();
  if (promoteRes && promoteRes.added.length > 0) {
    const schemeTag = promoteRes.schemeId ? `至「${promoteRes.schemeName}」` : '';
    const offNote = getSchemeInactiveSuffix(promoteRes.schemeId);
    flashSaved();
    notify('success', `已正式启用规则${schemeTag}：${promoteRes.added[0].name}${offNote}`);
  } else if (promoteRes && promoteRes.skipped.length > 0) {
    const reason = promoteRes.skipped[0].reason || '已跳过';
    renderQuarantineBox(`未能启用：${reason}`, 'err');
  }
  return;
    },
    'scheme-use-only': async (btn, ev) => {
  const scheme = resolveActiveScheme();
  const res = mutateConfig(latest => useOnlyCustomScheme(latest, scheme.id));
  renderHeaderAndTabs();
  renderCustomList();
  if (res.saved) {
    flashSaved();
    notify('success', `已切换为仅开启「${scheme.name}」（其余方案已关闭）`);
  }
  return;
    },
    'scheme-create-open': (btn, ev) => handle_scheme_create_open('scheme-create-open', btn, ev),
    'scheme-rename-open': (btn, ev) => handle_scheme_create_open('scheme-rename-open', btn, ev),
    'scheme-inline-cancel': async (btn, ev) => {
  closeSchemeInlineForm();
  return;
    },
    'scheme-inline-save': async (btn, ev) => {
  const inp = overlay.querySelector('#aa-scheme-name-input');
  const err = overlay.querySelector('#aa-scheme-inline-err');
  const rawName = String(inp?.value || '');
  try {
    if (state.schemeInlineMode === 'create') {
      let createdId = '';
      let createdName = '';
      const res = mutateConfig(latest => {
        const added = addCustomScheme(latest, rawName);
        createdId = added.schemeId;
        createdName = added.scheme.name;
        return added.config;
      });
      state.activeCustomSchemeId = createdId;
      state.customBatchMode = false;
      state.customSelectedIds.clear();
      closeSchemeInlineForm();
      resetCustomForm({ collapse: true });
      renderHeaderAndTabs();
      renderCustomList();
      if (res.saved) {
        flashSaved();
        notify('success', `已新建方案「${createdName}」`);
      }
    } else if (state.schemeInlineMode === 'rename') {
      const target = resolveActiveScheme();
      const res = mutateConfig(latest => renameCustomScheme(latest, target.id, rawName));
      const nextName = getCustomScheme(rt.config, target.id)?.name || rawName.trim();
      closeSchemeInlineForm();
      resetCustomForm({ collapse: false });
      renderHeaderAndTabs();
      renderCustomList();
      if (res.saved) {
        flashSaved();
        notify('success', `已重命名方案为「${nextName}」`);
      }
    }
  } catch (e) {
    if (err) err.textContent = e && e.message ? e.message : String(e);
  }
  return;
    },
    'scheme-delete': async (btn, ev) => {
  const scheme = resolveActiveScheme();
  if (scheme.isDefault) return;
  armTwoStep(`del-scheme:${scheme.id}`, btn, '删除', '确认删除方案', () => {
    const res = mutateConfig(latest => removeCustomScheme(latest, scheme.id));
    state.activeCustomSchemeId = '';
    state.customBatchMode = false;
    state.customSelectedIds.clear();
    closeSchemeInlineForm();
    resetCustomForm({ collapse: true });
    renderHeaderAndTabs();
    renderCustomList();
    views.renderHistory();
    if (res.saved) {
      flashSaved();
      notify('info', `已删除方案「${scheme.name}」`);
    }
  });
  return;
    },
    'scheme-export': async (btn, ev) => {
  syncConfigFromStorage();
  const scheme = resolveActiveScheme();
  const payload = exportSchemeData(rt.config, scheme.id);
  const safeFileName = `anti-archaic-scheme-${scheme.name.replace(/[\\/:*?"<>|\s]+/g, '_') || 'custom'}.json`;
  const ok = triggerDownloadJson(doc, payload, safeFileName);
  if (ok) {
    notify('success', `已导出方案「${scheme.name}」分享包（群友合并导入即自动建方案）`);
  } else {
    const txt = JSON.stringify(payload, null, 2);
    try {
      const clip = doc.defaultView?.navigator?.clipboard || (typeof navigator !== 'undefined' ? navigator.clipboard : null);
      if (clip && typeof clip.writeText === 'function') {
        await clip.writeText(txt);
        notify('success', `已复制方案「${scheme.name}」JSON 到剪贴板`);
        return;
      }
    } catch {
      // ignore
    }
    notify('warning', '当前环境不支持直接下载，请在同步与备份页使用导出功能');
  }
  return;
    },
    'toggle-ai-group': async (btn, ev) => {
  const gkey = btn.getAttribute('data-aa-gkey');
  if (!gkey) return;
  if (state.expandedAiGroups.has(gkey)) state.expandedAiGroups.delete(gkey);
  else state.expandedAiGroups.add(gkey);
  renderCustomList();
  return;
    },
    'toggle-all-custom': async (btn, ev) => {
  const res = mutateConfig(latest => ({ ...latest, customEnabled: !latest.customEnabled }));
  views.syncGeneralInputs();
  renderAll();
  if (res.saved) {
    flashSaved();
    notify(
      rt.config.customEnabled ? 'success' : 'info',
      rt.config.customEnabled
        ? '已恢复开启自定义规则（原有的单条启用/禁用状态已保留）'
        : rt.config.builtinEnabled
          ? '已一键关闭全部自定义规则，原有的单条启用/禁用状态已保留'
          : '已一键关闭全部自定义规则（内置规则目前也处于关闭状态）'
    );
  }
  return;
    },
    'custom-submit': async (btn, ev) => {
  const find = String(overlay.querySelector('#aa-cf-find')?.value || '').trim();
  const replace = String(overlay.querySelector('#aa-cf-replace')?.value ?? '');
  const name = String(overlay.querySelector('#aa-cf-name')?.value || '').trim();
  const looksLikeLiteral = find.startsWith('/') && find.lastIndexOf('/') > 0;
  const isRegex = Boolean(overlay.querySelector('#aa-cf-regex')?.checked) || looksLikeLiteral;
  const msgBox = overlay.querySelector('#aa-cf-msg');

  const parsed = parseRulePattern(find, isRegex);
  if (!parsed.ok) {
    msgBox.style.color = '#ff8b84';
    msgBox.textContent = parsed.error;
    return;
  }

  const targetScheme = resolveActiveScheme();
  let savedItem = null;
  let appendRes = null;
  let editMissing = false;
  let savedSchemeId = targetScheme.id;
  const editingIdSnapshot = state.editingCustomId;
  const wasEditing = Boolean(editingIdSnapshot);
  const res = mutateConfig(latest => {
    const computedName = name || `${find.slice(0, 18)}→${replace === '' ? '空' : replace.slice(0, 12)}`;
    if (editingIdSnapshot) {
      const mut = mutateCustomRuleById(latest, editingIdSnapshot, prev => {
        savedItem = {
          id: prev.id,
          name: computedName,
          find,
          replace,
          isRegex,
          enabled: prev.enabled
        };
        return savedItem;
      });
      if (mut.found) {
        savedSchemeId = mut.schemeId || '';
        return mut.config;
      }
      editMissing = true;
      return latest;
    }
    appendRes = appendCustomRuleToScheme(latest, targetScheme.id, {
      name: computedName,
      find,
      replace,
      isRegex,
      enabled: true
    });
    savedItem = appendRes.rule;
    savedSchemeId = appendRes.schemeId;
    return appendRes.config;
  });
  if (editMissing) {
    resetCustomForm();
    renderHeaderAndTabs();
    renderCustomList();
    notify('warning', '该规则已被删除，未保存修改');
    return;
  }
  if (!wasEditing && appendRes && appendRes.duplicate) {
    msgBox.style.color = '#fde68a';
    msgBox.textContent = `该规则已存在于「${appendRes.schemeName}」，未重复添加`;
    notify('info', `该规则已存在于「${appendRes.schemeName}」`);
    return;
  }
  resetCustomForm();
  renderHeaderAndTabs();
  renderCustomList();
  views.renderHistory();
  if (
    savedItem &&
    (state.customSearch.trim() || state.customFilter !== 'all') &&
    filterCustomRules([savedItem], state.customSearch, state.customFilter).length === 0
  ) {
    msgBox.style.color = '#fde68a';
    msgBox.textContent = res.saved
      ? `已保存「${savedItem.name}」，但当前搜索/筛选条件未显示该条（点下方“清空筛选”可查看）`
      : `「${savedItem.name}」仅临时生效（写入本地存储失败），且当前搜索/筛选条件未显示该条`;
  }
  if (res.saved) {
    const offNote = getSchemeInactiveSuffix(savedSchemeId);
    const actualSchemeName = appendRes?.schemeName || targetScheme.name;
    notify('success', `${wasEditing ? '自定义规则已保存修改' : `已添加到「${actualSchemeName}」`}${offNote}`);
  }
  return;
    },
    'custom-cancel': async (btn, ev) => {
  resetCustomForm();
  return;
    },
    'custom-clear-search': async (btn, ev) => {
  resetCustomSearch();
  renderCustomList();
  overlay.querySelector('#aa-custom-search')?.focus?.();
  return;
    },
    'custom-batch-toggle': async (btn, ev) => {
  if (rt.config.customSchemes.length === 0) {
    notify('info', '请先点击「+ 新建」创建一个方案后再移动规则');
    return;
  }
  state.customBatchMode = !state.customBatchMode;
  if (!state.customBatchMode) state.customSelectedIds.clear();
  renderCustomList();
  return;
    },
    'custom-batch-select-all': async (btn, ev) => {
  if (!state.customBatchMode) return;
  for (const id of state.lastRenderedCustomMatchedIds) state.customSelectedIds.add(id);
  overlay.querySelectorAll('#aa-custom-list .aa-custom-chk').forEach(chk => {
    const cid = chk.getAttribute('data-aa-cid') || '';
    if (state.customSelectedIds.has(cid)) {
      chk.checked = true;
      const card = chk.closest ? chk.closest('.aa-item') : null;
      if (card && card.style) {
        card.style.borderColor = 'rgba(96,165,250,0.55)';
        card.style.background = 'rgba(59,130,246,0.08)';
      }
    }
  });
  updateCustomBatchUi();
  return;
    },
    'custom-batch-select-none': async (btn, ev) => {
  if (!state.customBatchMode) return;
  state.customSelectedIds.clear();
  overlay.querySelectorAll('#aa-custom-list .aa-custom-chk').forEach(chk => {
    chk.checked = false;
    const card = chk.closest ? chk.closest('.aa-item') : null;
    if (card && card.style) {
      card.style.borderColor = '';
      card.style.background = '';
    }
  });
  updateCustomBatchUi();
  return;
    },
    'custom-batch-move': async (btn, ev) => {
  const scheme = resolveActiveScheme();
  const validSet = new Set(scheme.rules.map(r => r.id));
  const ids = Array.from(state.customSelectedIds).filter(id => validSet.has(id));
  if (ids.length === 0) {
    notify('info', '请先勾选要移动的规则');
    return;
  }
  const targetSel = overlay.querySelector('#aa-custom-move-target');
  const targetId = targetSel ? String(targetSel.value || '') : state.customMoveTargetId;
  const targetScheme = getCustomScheme(rt.config, targetId);
  if (!targetScheme || targetScheme.id === scheme.id) {
    notify('warning', '请选择一个与当前方案不同的目标方案');
    return;
  }
  let moveRes = null;
  const res = mutateConfig(
    latest => {
      moveRes = moveCustomRulesToScheme(latest, ids, targetScheme.id);
      return moveRes.config;
    },
    { rollbackOnWriteError: true }
  );
  if (!res.saved) {
    renderHeaderAndTabs();
    renderCustomList();
    return;
  }
  if (moveRes && moveRes.movedCount > 0) {
    const movedSet = new Set(ids);
    if (state.editingCustomId && movedSet.has(state.editingCustomId)) {
      resetCustomForm({ collapse: true });
    }
    state.customSelectedIds.clear();
    state.customBatchMode = false;
    const dupNote = moveRes.duplicateCount > 0 ? `（其中 ${moveRes.duplicateCount} 条目标方案已存在，已自动去重）` : '';
    const offNote = getSchemeInactiveSuffix(targetScheme.id);
    renderHeaderAndTabs();
    renderCustomList();
    views.renderHistory();
    flashSaved();
    notify('success', `已将 ${moveRes.movedCount} 条规则移至「${moveRes.targetSchemeName}」${dupNote}${offNote}`);
  } else if (moveRes && moveRes.error) {
    renderHeaderAndTabs();
    renderCustomList();
    notify('warning', moveRes.error);
  } else {
    renderHeaderAndTabs();
    renderCustomList();
    notify('info', '没有需要移动的规则');
  }
  return;
    },
    'custom-toggle': async (btn, ev) => {
  const id = btn.getAttribute('data-aa-id');
  const res = mutateConfig(latest => mutateCustomRuleById(latest, id, r => ({ ...r, enabled: !r.enabled })).config);
  renderHeaderAndTabs();
  renderCustomList();
  if (res.saved) flashSaved();
  return;
    },
    'custom-edit': async (btn, ev) => {
  const id = btn.getAttribute('data-aa-id');
  syncConfigFromStorage();
  const foundEntry = iterCustomRules(rt.config, { enabledOnly: false }).find(e => e.rule.id === id);
  const target = foundEntry ? foundEntry.rule : null;
  if (!target) {
    renderHeaderAndTabs();
    renderCustomList();
    notify('warning', '该自定义规则已不存在，列表已刷新');
    return;
  }
  state.activeCustomSchemeId = foundEntry.schemeId;
  state.editingCustomId = target.id;
  const formDet = overlay.querySelector('#aa-custom-form-details');
  if (formDet) formDet.open = true;
  overlay.querySelector('#aa-custom-form-title').textContent = `编辑规则（${foundEntry.schemeName}）：${target.name}`;
  overlay.querySelector('#aa-cf-submit-btn').textContent = '保存修改';
  overlay.querySelector('#aa-cf-cancel-btn').style.display = '';
  overlay.querySelector('#aa-cf-find').value = target.find;
  overlay.querySelector('#aa-cf-replace').value = target.replace;
  overlay.querySelector('#aa-cf-name').value = target.name;
  overlay.querySelector('#aa-cf-regex').checked = Boolean(target.isRegex);
  overlay.querySelector('#aa-cf-msg').textContent = '';
  overlay.querySelector('#aa-custom-form-title')?.closest('.aa-item')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  return;
    },
    'custom-delete': async (btn, ev) => {
  const id = btn.getAttribute('data-aa-id');
  armTwoStep(`del-custom:${id}`, btn, '删除', '确认删除', () => {
    if (state.editingCustomId === id) resetCustomForm();
    const res = mutateConfig(latest => mutateCustomRuleById(latest, id, () => null).config);
    renderHeaderAndTabs();
    renderCustomList();
    views.renderHistory();
    if (res.saved) {
      notify('info', '已删除自定义规则');
    }
  });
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
