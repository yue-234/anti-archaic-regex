// 概览与记录页：总控开关、白名单/排除项、测试区与最近替换记录
import {
  BUILTIN_MAP,
  escHtml
} from '../constants.js';
import {
  normalizeExcludeBlockEntry,
  normalizeConfig,
  getCustomScheme,
  iterCustomRules
} from '../config.js';
import {
  applyAntiArchaic,
  extractVarLeafKey
} from '../engine.js';
import {
  formatPairsPreview
} from '../env.js';

export function setupGeneralTab(ctx) {
  const { rt, overlay, state, views, armTwoStep, flashSaved, showActionFeedback, renderHeaderAndTabs } = ctx;
  const {
    historyList,
    notify,
    syncConfigFromStorage,
    mutateConfig,
    sanitizeVariablesNow,
    processLatestAssistant,
    revertLast
  } = rt;

  const renderWhitelistChips = () => {
    const box = overlay.querySelector('#aa-wl-chips');
    if (!box) return;
    if (rt.config.whitelist.length === 0) {
      box.innerHTML = '<span class="aa-muted" style="font-size:11.5px;">暂无白名单词（例如：午后茶会、同僚、角色专有名词）</span>';
      return;
    }
    box.innerHTML = rt.config.whitelist
      .map(
        w =>
          `<span class="aa-chip">${escHtml(w)}<button type="button" class="aa-chip-x" data-aa-action="remove-wl-chip" data-aa-word="${escHtml(w)}" title="移除">×</button></span>`
      )
      .join('');
  };

  const renderExcludeChips = () => {
    const sum = overlay.querySelector('#aa-ex-summary');
    if (sum) {
      sum.textContent = `高级排除项（排除块/标签 ${rt.config.excludeBlocks.length} · 排除变量 ${rt.config.excludeVarKeys.length}）`;
    }
    const bBox = overlay.querySelector('#aa-exblock-chips');
    if (bBox) {
      if (rt.config.excludeBlocks.length === 0) {
        bBox.innerHTML = '<span class="aa-muted" style="font-size:11px;">暂无自定义排除块（已内置思考链标签，支持填标签名如 summary / 小剧场 或 /正则/）</span>';
      } else {
        bBox.innerHTML = rt.config.excludeBlocks
          .map(
            item =>
              `<span class="aa-chip">${escHtml(item.startsWith('/') ? item : `<${item}>`)}<button type="button" class="aa-chip-x" data-aa-action="remove-exblock-chip" data-aa-val="${escHtml(item)}" title="移除">×</button></span>`
          )
          .join('');
      }
    }
    const vBox = overlay.querySelector('#aa-exvar-chips');
    if (vBox) {
      if (rt.config.excludeVarKeys.length === 0) {
        vBox.innerHTML = '<span class="aa-muted" style="font-size:11px;">暂无额外排除变量（支持键名如 地点、前缀如 sys_*、路径如 群像助手.*.地点；已内置跳过 VOID*）</span>';
      } else {
        vBox.innerHTML = rt.config.excludeVarKeys
          .map(
            item =>
              `<span class="aa-chip">${escHtml(item)}<button type="button" class="aa-chip-x" data-aa-action="remove-exvar-chip" data-aa-val="${escHtml(item)}" title="移除">×</button></span>`
          )
          .join('');
      }
    }
  };

  const syncQuickExcludeVarButtons = (fallbackBtn = null) => {
    const excludedSet = new Set(
      rt.config.excludeVarKeys.map(x => String(x || '').trim().toLowerCase()).filter(Boolean)
    );
    const seen = new Set();
    const targets = [];
    const nodes = overlay.querySelectorAll?.('[data-aa-action="quick-exclude-var"]') || [];
    for (const node of nodes) {
      if (node && !seen.has(node)) {
        seen.add(node);
        targets.push(node);
      }
    }
    if (fallbackBtn && fallbackBtn.isConnected && !seen.has(fallbackBtn)) {
      targets.push(fallbackBtn);
    }
    for (const b of targets) {
      const k = String(b.getAttribute?.('data-aa-varkey') || '').trim();
      if (!k) continue;
      const excluded = excludedSet.has(k.toLowerCase());
      const shortLeaf = k.length > 8 ? `${k.slice(0, 8)}…` : k;
      b.textContent = excluded ? `已排除「${shortLeaf}」` : `+ 排除「${shortLeaf}」`;
      if (excluded) b.classList.remove('primary');
      else b.classList.add('primary');
      b.title = excluded
        ? `变量「${k}」已在排除列表中`
        : `将变量键「${k}」加入排除变量项（后续跳过该字段的 MVU 变量与 JSONPatch 净化，不影响正文）`;
    }
  };

  const syncGeneralInputs = () => {
    overlay.querySelector('#aa-enabled').checked = rt.config.enabled;
    const ml = overlay.querySelector('#aa-master-label');
    if (ml) {
      ml.textContent = rt.config.enabled ? '运行中' : '已暂停';
      ml.style.color = rt.config.enabled ? '#6ee7b7' : '#93a1b8';
    }
    const biEl = overlay.querySelector('#aa-builtin-enabled');
    if (biEl) biEl.checked = rt.config.builtinEnabled;
    const cuEl = overlay.querySelector('#aa-custom-enabled');
    if (cuEl) cuEl.checked = rt.config.customEnabled;
    const protectEl = overlay.querySelector('#aa-protect');
    if (protectEl) protectEl.checked = rt.config.protectCodeAndTags;
    const swipeEl = overlay.querySelector('#aa-swipe');
    if (swipeEl) swipeEl.checked = rt.config.handleSwipe;
    const thinkEl = overlay.querySelector('#aa-think');
    if (thinkEl) thinkEl.checked = rt.config.skipThinkBlock;
    const toastEl = overlay.querySelector('#aa-toast');
    if (toastEl) toastEl.checked = rt.config.showToast;
    const capsuleEl = overlay.querySelector('#aa-capsule');
    if (capsuleEl) capsuleEl.checked = rt.config.showCapsule;
    const varEl = overlay.querySelector('#aa-sanitize-vars');
    if (varEl) varEl.checked = rt.config.sanitizeVariables;
    const chatVarEl = overlay.querySelector('#aa-sanitize-chat-vars');
    if (chatVarEl) chatVarEl.checked = rt.config.sanitizeChatVariables;
    const chatVarBadge = overlay.querySelector('#aa-chat-var-warn-badge');
    if (chatVarBadge) chatVarBadge.style.display = rt.config.sanitizeChatVariables ? 'inline-flex' : 'none';
    const varBtn = overlay.querySelector('#aa-btn-sanitize-vars');
    if (varBtn) {
      varBtn.style.opacity = rt.config.sanitizeVariables ? '1' : '0.68';
      varBtn.title = rt.config.sanitizeVariables
        ? '立刻扫描并净化当前楼层变量中的古风词（仅改文本值，不动键名与结构）'
        : '「同步净化变量」当前未开启，仍可点此手动净化一次当前楼层变量';
    }
    const patrolEl = overlay.querySelector('#aa-auto-patrol');
    if (patrolEl) patrolEl.checked = Boolean(state.scannerSettings.autoPatrolEnabled);
    renderWhitelistChips();
    renderExcludeChips();
    syncQuickExcludeVarButtons();
  };

  const readGeneralDraft = () => ({
    ...rt.config,
    enabled: Boolean(overlay.querySelector('#aa-enabled')?.checked),
    builtinEnabled: overlay.querySelector('#aa-builtin-enabled')
      ? Boolean(overlay.querySelector('#aa-builtin-enabled').checked)
      : rt.config.builtinEnabled,
    customEnabled: overlay.querySelector('#aa-custom-enabled')
      ? Boolean(overlay.querySelector('#aa-custom-enabled').checked)
      : rt.config.customEnabled,
    protectCodeAndTags: Boolean(overlay.querySelector('#aa-protect')?.checked),
    handleSwipe: Boolean(overlay.querySelector('#aa-swipe')?.checked),
    skipThinkBlock: Boolean(overlay.querySelector('#aa-think')?.checked),
    showToast: Boolean(overlay.querySelector('#aa-toast')?.checked),
    showCapsule: Boolean(overlay.querySelector('#aa-capsule')?.checked),
    sanitizeVariables: Boolean(overlay.querySelector('#aa-sanitize-vars')?.checked),
    sanitizeChatVariables: Boolean(overlay.querySelector('#aa-sanitize-chat-vars')?.checked),
    whitelist: [...rt.config.whitelist],
    excludeBlocks: [...rt.config.excludeBlocks],
    excludeVarKeys: [...rt.config.excludeVarKeys]
  });

  const addExcludeBlocksFromInput = () => {
    const inp = overlay.querySelector('#aa-exblock-input');
    if (!inp) return;
    const raw = String(inp.value || '').trim();
    if (!raw) return;
    // 若整段像 /regex/flags 字面量，按单条解析，否则按逗号/换行拆分多个标签名
    const items = raw.startsWith('/') && raw.lastIndexOf('/') > 0
      ? [raw]
      : raw.split(/[\r\n,，、]+/).map(s => s.trim()).filter(Boolean);
    const valid = [];
    const invalid = [];
    for (const it of items) {
      const norm = normalizeExcludeBlockEntry(it);
      if (norm) valid.push(norm);
      else invalid.push(it);
    }
    if (invalid.length > 0) {
      showActionFeedback('warn', `以下排除块格式无效（标签名不得含空格/引号，正则须合法且不匹配空串）：${invalid.join('、')}`);
    }
    if (valid.length === 0) return;
    const res = mutateConfig(latest => ({
      ...latest,
      excludeBlocks: Array.from(new Set([...latest.excludeBlocks, ...valid]))
    }));
    inp.value = '';
    renderExcludeChips();
    if (res.saved) flashSaved();
  };

  const addExcludeVarKeysFromInput = () => {
    const inp = overlay.querySelector('#aa-exvar-input');
    if (!inp) return;
    const raw = String(inp.value || '').trim();
    if (!raw) return;
    const keys = raw.split(/[\r\n,，、]+/).map(s => s.trim()).filter(Boolean);
    if (keys.length === 0) return;
    const res = mutateConfig(latest => {
      const seen = new Set(latest.excludeVarKeys.map(x => String(x || '').trim().toLowerCase()));
      const next = [...latest.excludeVarKeys];
      for (const k of keys) {
        const lk = k.toLowerCase();
        if (!seen.has(lk)) {
          seen.add(lk);
          next.push(k);
        }
      }
      return { ...latest, excludeVarKeys: next };
    });
    inp.value = '';
    renderExcludeChips();
    renderHistory();
    syncQuickExcludeVarButtons();
    if (res.saved) flashSaved();
  };

  const addWhitelistWordsFromInput = () => {
    const inp = overlay.querySelector('#aa-wl-input');
    if (!inp) return;
    const raw = String(inp.value || '').trim();
    if (!raw) return;
    const words = raw.split(/[\r\n,，、]+/).map(s => s.trim()).filter(Boolean);
    if (words.length === 0) return;
    const res = mutateConfig(latest => ({
      ...latest,
      whitelist: Array.from(new Set([...latest.whitelist, ...words]))
    }));
    inp.value = '';
    renderWhitelistChips();
    renderHeaderAndTabs();
    if (res.saved) flashSaved();
  };

  const renderDetailsHtml = details => {
    if (!details || details.length === 0) {
      return '<div class="aa-muted" style="padding:4px 0;">无具体替换明细</div>';
    }
    return details
      .map((d, idx) => {
        const toBadgeHtml = d.to === ''
          ? '<span class="aa-badge off">（删除）</span>'
          : `<ins class="aa-diff-ins">${escHtml(d.to)}</ins>`;
        const ctxInsHtml = d.to !== '' ? `<ins class="aa-diff-ins">${escHtml(d.to)}</ins>` : '';
        const ctxHtml = (d.contextBefore || d.contextAfter)
          ? `<div class="aa-muted" style="font-size:11px;margin-top:3px;line-height:1.6;">上下文：${escHtml(d.contextBefore)}<del class="aa-diff-del">${escHtml(d.from)}</del>${ctxInsHtml}${escHtml(d.contextAfter)}</div>`
          : '';
        const matchedCustomEntry = d.isCustom
          ? iterCustomRules(rt.config, { enabledOnly: false }).find(
              e => e.rule.name === d.rule && (d.schemeId === undefined || e.schemeId === d.schemeId)
            ) || iterCustomRules(rt.config, { enabledOnly: false }).find(e => e.rule.name === d.rule)
          : null;
        const jumpBtn = !d.isCustom && BUILTIN_MAP.has(d.rule)
          ? `<button type="button" class="aa-btn sm" data-aa-action="jump-builtin" data-aa-name="${escHtml(d.rule)}">查看规则</button>`
          : matchedCustomEntry
            ? `<button type="button" class="aa-btn sm" data-aa-action="jump-custom" data-aa-scheme-id="${escHtml(matchedCustomEntry.schemeId)}" data-aa-name="${escHtml(d.rule)}">查看规则</button>`
            : '';
        const customLabelPrefix = d.schemeId && d.schemeName ? d.schemeName : '自定义';
        const fixBtn = !d.varPath && d.from
          ? `<button type="button" class="aa-btn sm primary" data-aa-action="fix-detail-item" data-aa-from="${escHtml(d.from)}" data-aa-to="${escHtml(d.to ?? '')}" data-aa-cb="${escHtml(d.contextBefore || '')}" data-aa-ca="${escHtml(d.contextAfter || '')}">误杀修补</button>`
          : '';
        const varLeafKey = d.varPath ? extractVarLeafKey(d.varPath) : '';
        const isVarExcluded = varLeafKey
          ? rt.config.excludeVarKeys.some(x => String(x || '').trim().toLowerCase() === varLeafKey.toLowerCase())
          : false;
        const shortVarLeaf = varLeafKey.length > 8 ? `${varLeafKey.slice(0, 8)}…` : varLeafKey;
        const excludeVarBtn = varLeafKey
          ? `<button type="button" class="aa-btn sm${isVarExcluded ? '' : ' primary'}" data-aa-action="quick-exclude-var" data-aa-varkey="${escHtml(varLeafKey)}" title="${escHtml(isVarExcluded ? `变量「${varLeafKey}」已在排除列表中` : `将变量键「${varLeafKey}」加入排除变量项（后续跳过该字段的 MVU 变量与 JSONPatch 净化，不影响正文）`)}">${isVarExcluded ? `已排除「${escHtml(shortVarLeaf)}」` : `+ 排除「${escHtml(shortVarLeaf)}」`}</button>`
          : '';
        return `
          <div class="aa-detail-row">
            <div style="flex:1;min-width:220px;">
              <span class="aa-muted">#${idx + 1}</span>
              <del class="aa-diff-del">${escHtml(d.from)}</del>
              <span> → </span>
              ${toBadgeHtml}
              <span class="aa-badge" style="margin-left:6px;">${escHtml(d.isCustom ? `${customLabelPrefix}:${d.rule}` : d.rule)}</span>
              ${d.varPath ? `<span class="aa-badge warn aa-var-tag" style="margin-left:4px;">变量:${escHtml(d.varPath)}</span>` : ''}
              ${ctxHtml}
            </div>
            <div class="aa-row">
              ${fixBtn}
              ${excludeVarBtn}
              <button type="button" class="aa-btn sm" data-aa-action="quick-whitelist" data-aa-word="${escHtml(d.from)}">+ 白名单</button>
              ${jumpBtn}
            </div>
          </div>
        `;
      })
      .join('');
  };

  const renderHistory = () => {
    const box = overlay.querySelector('#aa-history');
    if (!box) return;
    const latest = historyList[0];
    if (!latest) {
      box.innerHTML = '<div class="aa-empty">当前尚无本轮替换记录 · AI 回复或点击「重配最新回复」后会在这里展示最新 1 楼的红绿对比</div>';
      return;
    }
    const isOpen = state.expandedLogMessageId === latest.messageId;
    const details = Array.isArray(latest.details) ? latest.details : [];
    const timeStr = new Date(latest.timestamp).toLocaleTimeString();
    const summaryPairs = formatPairsPreview(details, 6) || '无明细';
    const floorTitle = latest.entryType === 'variables'
      ? (latest.messageId >= 0 ? `#${latest.messageId} 楼 · 变量` : '聊天变量')
      : `#${latest.messageId} 楼`;
    box.innerHTML = `
      <div class="aa-item" style="padding:8px 10px;margin-bottom:0;">
        <div class="aa-row" style="justify-content:space-between;cursor:pointer;" data-aa-action="toggle-log" data-aa-mid="${latest.messageId}">
          <div>
            <b>${escHtml(floorTitle)}</b>
            <span class="aa-badge ok" style="margin-left:4px;">共 ${latest.hitCount} 处</span>
            <span class="aa-muted" style="margin-left:6px;">${escHtml(timeStr)}</span>
            ${!isOpen ? `<span class="aa-muted" style="margin-left:8px;">${escHtml(summaryPairs)}</span>` : ''}
          </div>
          <button type="button" class="aa-btn sm" data-aa-action="toggle-log" data-aa-mid="${latest.messageId}">${isOpen ? '收起' : `展开全部 ${details.length} 处`}</button>
        </div>
        ${isOpen ? `<div style="margin-top:6px;">${renderDetailsHtml(details)}</div>` : ''}
      </div>
    `;
  };

  Object.assign(views, {
    renderWhitelistChips,
    renderExcludeChips,
    syncGeneralInputs,
    readGeneralDraft,
    addExcludeBlocksFromInput,
    addExcludeVarKeysFromInput,
    addWhitelistWordsFromInput,
    renderDetailsHtml,
    renderHistory
  });

  const CHECKBOX_FIELD_MAP = {
    '#aa-enabled': 'enabled',
    '#aa-builtin-enabled': 'builtinEnabled',
    '#aa-custom-enabled': 'customEnabled',
    '#aa-protect': 'protectCodeAndTags',
    '#aa-swipe': 'handleSwipe',
    '#aa-think': 'skipThinkBlock',
    '#aa-toast': 'showToast',
    '#aa-capsule': 'showCapsule',
    '#aa-sanitize-vars': 'sanitizeVariables',
    '#aa-sanitize-chat-vars': 'sanitizeChatVariables'
  };

  Object.entries(CHECKBOX_FIELD_MAP).forEach(([sel, field]) => {
    const el = overlay.querySelector(sel);
    if (el) {
      el.addEventListener('change', () => {
        const checked = Boolean(el.checked);
        const res = mutateConfig(latest => ({ ...latest, [field]: checked }));
        syncGeneralInputs();
        renderHeaderAndTabs();
        if (sel === '#aa-builtin-enabled' || sel === '#aa-custom-enabled') {
          views.renderBuiltinList();
          views.renderCustomList();
          views.refreshLoadedMistakePreview();
        }
        if (res.saved) flashSaved();
      });
    }
  });

  overlay.querySelector('#aa-wl-input').addEventListener('keydown', ev => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      addWhitelistWordsFromInput();
    }
  });

  overlay.querySelector('#aa-exblock-input')?.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      addExcludeBlocksFromInput();
    }
  });

  overlay.querySelector('#aa-exvar-input')?.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      addExcludeVarKeysFromInput();
    }
  });

  overlay.querySelector('#aa-test-input').addEventListener('keydown', ev => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      overlay.querySelector('[data-aa-action="test"]')?.click();
    }
  });

  const actionHandlers = {
    'add-wl-chip': async (btn, ev) => {
  addWhitelistWordsFromInput();
  return;
    },
    'remove-wl-chip': async (btn, ev) => {
  const word = String(btn.getAttribute('data-aa-word') || '');
  armTwoStep(
    `remove-wl:${word}`,
    btn,
    '×',
    '确认删除',
    () => {
      const res = mutateConfig(latest => ({
        ...latest,
        whitelist: latest.whitelist.filter(w => w !== word)
      }));
      renderWhitelistChips();
      renderHeaderAndTabs();
      if (res.saved) flashSaved();
    },
    { armParentSelector: '.aa-chip', defaultTitle: '移除', armedTitle: '再次点击确认移除' }
  );
  return;
    },
    'add-exblock-chip': async (btn, ev) => {
  addExcludeBlocksFromInput();
  return;
    },
    'remove-exblock-chip': async (btn, ev) => {
  const val = String(btn.getAttribute('data-aa-val') || '');
  armTwoStep(
    `remove-exblock:${val}`,
    btn,
    '×',
    '确认删除',
    () => {
      const res = mutateConfig(latest => ({
        ...latest,
        excludeBlocks: latest.excludeBlocks.filter(x => x !== val)
      }));
      renderExcludeChips();
      if (res.saved) flashSaved();
    },
    { armParentSelector: '.aa-chip', defaultTitle: '移除', armedTitle: '再次点击确认移除' }
  );
  return;
    },
    'add-exvar-chip': async (btn, ev) => {
  addExcludeVarKeysFromInput();
  return;
    },
    'remove-exvar-chip': async (btn, ev) => {
  const val = String(btn.getAttribute('data-aa-val') || '');
  armTwoStep(
    `remove-exvar:${val}`,
    btn,
    '×',
    '确认删除',
    () => {
      const res = mutateConfig(latest => ({
        ...latest,
        excludeVarKeys: latest.excludeVarKeys.filter(x => x !== val)
      }));
      renderExcludeChips();
      renderHistory();
      syncQuickExcludeVarButtons();
      if (res.saved) flashSaved();
    },
    { armParentSelector: '.aa-chip', defaultTitle: '移除', armedTitle: '再次点击确认移除' }
  );
  return;
    },
    'run-latest': async (btn, ev) => {
  syncConfigFromStorage();
  btn.disabled = true;
  try {
    const r = await processLatestAssistant();
    renderHistory();
    if (r && r.reason === 'chat-changed') {
      showActionFeedback('warn', '操作期间检测到切换存档，已自动取消本次重配以防串文。');
    } else if (r && r.restoredToRaw) {
      showActionFeedback(
        'ok',
        r.varChanged
          ? `已重配第 ${r.messageId} 楼：正文已恢复原文，变量净化 ${r.hitCount} 处。`
          : `已重配第 ${r.messageId} 楼：已按当前配置恢复原文。`
      );
    } else if (r && r.changed) {
      showActionFeedback('ok', `已重配第 ${r.messageId} 楼（共处理 ${r.hitCount} 处替换）。`);
    } else if (r && r.reason === 'no-assistant') {
      showActionFeedback('warn', '最近楼层中未找到 AI 回复。');
    } else {
      showActionFeedback('info', '最新 AI 回复按当前配置无需改动。');
    }
  } finally {
    if (btn.isConnected) btn.disabled = false;
  }
  return;
    },
    'sanitize-vars': async (btn, ev) => {
  syncConfigFromStorage();
  btn.disabled = true;
  try {
    const vRes = await sanitizeVariablesNow({ force: true, silent: false, recordUndo: true });
    renderHistory();
    if (vRes.changed) {
      showActionFeedback('ok', `已净化变量 ${vRes.hitCount} 处（${formatPairsPreview(vRes.details)}），并刷新状态栏显示。`);
    } else if (vRes.reason === 'chat-changed') {
      showActionFeedback('warn', '操作期间检测到切换存档，已自动取消本次变量净化以防串写。');
    } else if (vRes.reason === 'no-variable-api') {
      showActionFeedback('warn', '当前环境未检测到酒馆变量接口，无法读取变量。');
    } else {
      showActionFeedback(
        'info',
        vRes.messageId >= 0
          ? (rt.config.sanitizeChatVariables
              ? `已扫描第 ${vRes.messageId} 楼与聊天变量，未命中古风词。`
              : `已扫描第 ${vRes.messageId} 楼变量，未命中古风词（默认不扫聊天级变量）。`)
          : (rt.config.sanitizeChatVariables
              ? '已扫描当前聊天变量，未命中古风词。'
              : '未找到可扫描的楼层变量（如需扫描聊天级变量请先开启「含聊天级变量」）。')
      );
    }
  } finally {
    if (btn.isConnected) btn.disabled = false;
  }
  return;
    },
    'revert': async (btn, ev) => {
  btn.disabled = true;
  try {
    const rev = await revertLast();
    renderHistory();
    if (rev && rev.reverted) {
      showActionFeedback('ok', rev.varsReverted ? '已撤回上次替换与变量修改。' : '已撤回上次替换。');
    } else if (rev && rev.reason === 'content-mismatch') {
      showActionFeedback('warn', `第 ${rev.messageId} 楼正文已变动或已切换分支/存档，为防覆盖当前内容已取消撤回。`);
    } else if (rev && rev.reason === 'chat-changed') {
      showActionFeedback('warn', '已切换聊天存档，无法撤回上一对话的替换记录。');
    } else {
      showActionFeedback('warn', '当前会话暂无可撤回的替换记录。');
    }
  } finally {
    if (btn.isConnected) btn.disabled = false;
  }
  return;
    },
    'test': async (btn, ev) => {
  const sample = String(overlay.querySelector('#aa-test-input')?.value || '');
  const outBox = overlay.querySelector('#aa-test-output');
  if (!outBox) return;
  if (!sample.trim()) {
    outBox.style.display = 'none';
    outBox.innerHTML = '';
    return;
  }
  const draft = normalizeConfig(readGeneralDraft());
  const res = applyAntiArchaic(sample, { ...draft, enabled: true });
  outBox.style.display = 'block';
  if (!res.changed) {
    const hasActiveCustom = iterCustomRules(draft, { enabledOnly: true }).length > 0;
    const emptyHint = !draft.builtinEnabled && !hasActiveCustom
      ? '未命中任何规则（当前内置规则与自定义规则均未启用生效，原样保留）'
      : '未命中任何规则（原样保留）';
    outBox.innerHTML = `<div class="aa-subbox aa-muted" style="margin-top:0;">${emptyHint}</div>`;
  } else {
    outBox.innerHTML = `
      <div class="aa-subbox" style="margin-top:0;">
        <div style="margin-bottom:6px;line-height:1.7;word-break:break-word;"><b>红绿对比：</b>${views.renderInlineDiffHtml(sample, res.text, false)}</div>
        ${renderDetailsHtml(res.details)}
      </div>
    `;
  }
  return;
    },
    'toggle-log': async (btn, ev) => {
  const mid = Number(btn.getAttribute('data-aa-mid'));
  state.expandedLogMessageId = state.expandedLogMessageId === mid ? null : mid;
  renderHistory();
  return;
    },
    'quick-exclude-var': async (btn, ev) => {
  const varKey = String(btn.getAttribute('data-aa-varkey') || '').trim();
  if (!varKey) return;
  const exists = rt.config.excludeVarKeys.some(x => String(x || '').trim().toLowerCase() === varKey.toLowerCase());
  if (exists) {
    showActionFeedback('info', `变量「${varKey}」已在排除列表中（如需恢复本轮变量，可点「撤回上次替换」）。`);
    return;
  }
  const res = mutateConfig(latest => ({
    ...latest,
    excludeVarKeys: latest.excludeVarKeys.some(x => String(x || '').trim().toLowerCase() === varKey.toLowerCase())
      ? latest.excludeVarKeys
      : [...latest.excludeVarKeys, varKey]
  }));
  syncGeneralInputs();
  renderHistory();
  syncQuickExcludeVarButtons(btn);
  if (res.saved) {
    flashSaved();
    showActionFeedback(
      'ok',
      `已将变量「${varKey}」加入排除项，后续净化变量与 JSONPatch 将跳过该字段（不影响正文）；如需还原刚才的变量改动，请点「撤回上次替换」。`
    );
    notify('success', `已将变量「${varKey}」加入排除项（可在高级排除项中改写为路径如 群像助手.*.${varKey}）`);
  }
  return;
    },
    'quick-whitelist': async (btn, ev) => {
  const word = String(btn.getAttribute('data-aa-word') || '').trim();
  if (!word) return;
  const res = mutateConfig(latest => ({
    ...latest,
    whitelist: latest.whitelist.includes(word) ? latest.whitelist : [...latest.whitelist, word]
  }));
  syncGeneralInputs();
  renderHeaderAndTabs();
  if (res.saved) {
    notify('success', `已将「${word}」加入白名单（可点“立即重配最新 AI 楼层”立刻生效）`);
  }
  return;
    },
    'jump-builtin': async (btn, ev) => {
  const name = String(btn.getAttribute('data-aa-name') || '');
  state.activeTab = 'builtin';
  state.builtinSearch = name;
  state.builtinFilter = 'all';
  state.editingBuiltinName = name;
  overlay.querySelector('#aa-builtin-search').value = name;
  overlay.querySelector('#aa-builtin-filter').value = 'all';
  renderHeaderAndTabs();
  views.renderBuiltinList();
  return;
    },
    'jump-custom': async (btn, ev) => {
  const name = String(btn.getAttribute('data-aa-name') || '');
  const reqSchemeId = btn.getAttribute('data-aa-scheme-id');
  if (reqSchemeId !== null && getCustomScheme(rt.config, reqSchemeId)) {
    state.activeCustomSchemeId = reqSchemeId;
  } else {
    const hit = iterCustomRules(rt.config, { enabledOnly: false }).find(e => e.rule.name === name);
    if (hit) state.activeCustomSchemeId = hit.schemeId;
  }
  state.activeTab = 'custom';
  state.lastMainTab = 'custom';
  state.customBatchMode = false;
  state.customSelectedIds.clear();
  state.customSearch = name;
  state.customFilter = 'all';
  views.closeSchemeInlineForm();
  views.resetCustomForm({ collapse: true });
  const searchEl = overlay.querySelector('#aa-custom-search');
  const filterEl = overlay.querySelector('#aa-custom-filter');
  if (searchEl) searchEl.value = name;
  if (filterEl) filterEl.value = 'all';
  renderHeaderAndTabs();
  views.renderCustomList();
  return;
    },
    'fix-detail-item': async (btn, ev) => {
  const from = String(btn.getAttribute('data-aa-from') || '');
  const to = String(btn.getAttribute('data-aa-to') || '');
  if (!from) return;
  const ctxBefore = String(btn.getAttribute('data-aa-cb') || '').replace(/^\.\.\.|^…/, '');
  const ctxAfter = String(btn.getAttribute('data-aa-ca') || '').replace(/\.\.\.$|…$/, '');
  state.activeTab = 'mistake';
  state.lastMainTab = 'mistake';
  renderHeaderAndTabs();
  views.renderMistakeRecentHits();
  const mkM = overlay.querySelector('#aa-mk-mistaken');
  const mkE = overlay.querySelector('#aa-mk-expected');
  if (mkM) mkM.value = `${ctxBefore}${to}${ctxAfter}`;
  if (mkE) mkE.value = `${ctxBefore}${from}${ctxAfter}`;
  views.renderSuspectPreview();
  views.runMistakeAnalysis();
  overlay.querySelector('#aa-mk-analysis')?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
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
