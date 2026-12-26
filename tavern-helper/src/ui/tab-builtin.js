// 内置规则页：298 条内置规则搜索/编辑/历史栈与借用到自定义
import {
  RULE_COUNT,
  COMPILED_RULES,
  BUILTIN_MAP,
  escHtml
} from '../constants.js';
import {
  appendCustomRuleToScheme,
  applyBuiltinOverrideWithHistory,
  restoreBuiltinWithHistory,
  revertBuiltinToHistory
} from '../config.js';

export function setupBuiltinTab(ctx) {
  const { rt, doc, overlay, state, views, armTwoStep, flashSaved, syncMasterToggleBtn, renderHeaderAndTabs, renderAll } = ctx;
  const {
    g,
    notify,
    mutateConfig
  } = rt;

  const renderBuiltinList = () => {
    syncMasterToggleBtn(
      overlay.querySelector('#aa-btn-toggle-all-builtin'),
      rt.config.builtinEnabled,
      '一键关闭内置规则',
      '恢复开启内置规则'
    );
    const closedBanner = overlay.querySelector('#aa-builtin-closed-banner');
    if (closedBanner) {
      closedBanner.style.display = rt.config.builtinEnabled ? 'none' : 'block';
      const closedText = overlay.querySelector('#aa-builtin-closed-text');
      if (closedText) {
        closedText.textContent = rt.config.customEnabled
          ? '当前已一键关闭全部内置规则，仅保留「自定义」规则生效（原有的单条禁用、改写与历史记录均完好保留）。'
          : '当前已一键关闭全部内置规则（自定义规则也已关闭，原有的单条禁用、改写与历史记录均完好保留）。';
      }
    }

    const listBox = overlay.querySelector('#aa-builtin-list');
    const statsBox = overlay.querySelector('#aa-builtin-stats');
    if (!listBox || !statsBox) return;

    const prevScrollTop = listBox.scrollTop;
    let editDraft = null;
    let focusState = null;
    if (state.editingBuiltinName) {
      const curItem = listBox.querySelector('.aa-bi-regex')?.closest('.aa-item');
      if (curItem && curItem.getAttribute('data-aa-rule') === state.editingBuiltinName) {
        const reEl = curItem.querySelector('.aa-bi-regex');
        const repEl = curItem.querySelector('.aa-bi-replace');
        const activeEl = doc.activeElement;
        if (activeEl === reEl || activeEl === repEl) {
          focusState = {
            selector: activeEl === reEl ? '.aa-bi-regex' : '.aa-bi-replace',
            start: typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null,
            end: typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null
          };
        }
        editDraft = {
          ruleName: state.editingBuiltinName,
          regex: reEl?.value ?? null,
          replace: repEl?.value ?? null,
          err: curItem.querySelector('.aa-bi-err')?.textContent ?? ''
        };
      }
    }

    const disabledSet = new Set(rt.config.disabledRules);
    const kw = state.builtinSearch.trim().toLowerCase();

    const matched = COMPILED_RULES.filter(r => {
      const isDisabled = disabledSet.has(r.name);
      const ov = rt.config.ruleOverrides[r.name];
      const hist = rt.config.ruleHistory[r.name] || [];
      const curRegex = ov ? ov.findRegex : r.findRegex;
      const curRep = ov ? ov.replaceString : r.replaceString;

      if (state.builtinFilter === 'enabled' && isDisabled) return false;
      if (state.builtinFilter === 'disabled' && !isDisabled) return false;
      if (state.builtinFilter === 'modified' && !ov) return false;
      if (state.builtinFilter === 'has-history' && hist.length === 0) return false;
      if (!kw) return true;
      return (
        r.name.toLowerCase().includes(kw) ||
        r.file.toLowerCase().includes(kw) ||
        curRegex.toLowerCase().includes(kw) ||
        curRep.toLowerCase().includes(kw)
      );
    });

    const limit = kw || state.builtinFilter !== 'all' ? matched.length : Math.min(matched.length, 100);
    const baseStats =
      limit < matched.length
        ? `共匹配 ${matched.length} 条（当前展示前 ${limit} 条，输入关键词可即时检索全部 ${RULE_COUNT} 条）`
        : `共匹配 ${matched.length} 条`;
    statsBox.textContent = rt.config.builtinEnabled
      ? baseStats
      : rt.config.customEnabled
        ? `${baseStats} ｜ 内置规则总开关已关闭（仅自定义规则生效）`
        : `${baseStats} ｜ 内置与自定义规则总开关均已关闭`;

    if (matched.length === 0) {
      listBox.innerHTML = '<div class="aa-muted">没有匹配的内置规则。</div>';
      return;
    }

    listBox.innerHTML = matched
      .slice(0, limit)
      .map(r => {
        const isDisabled = disabledSet.has(r.name);
        const ov = rt.config.ruleOverrides[r.name];
        const hist = rt.config.ruleHistory[r.name] || [];
        const curRegex = ov ? ov.findRegex : r.findRegex;
        const curRep = ov ? ov.replaceString : r.replaceString;
        const isEditing = state.editingBuiltinName === r.name;
        const isHistOpen = state.expandedHistoryRule === r.name;

        const statusBadge = !rt.config.builtinEnabled
          ? isDisabled
            ? '<span class="aa-badge off">已禁用 · 总关</span>'
            : ov
              ? '<span class="aa-badge warn">已修改</span><span class="aa-badge off">内置总关</span>'
              : '<span class="aa-badge off">内置总关（暂不生效）</span>'
          : isDisabled
            ? '<span class="aa-badge off">已禁用</span>'
            : ov
              ? '<span class="aa-badge warn">已修改</span>'
              : '<span class="aa-badge">默认启用</span>';

        const editBlock = isEditing
          ? `
            <div class="aa-subbox">
              <div class="aa-muted" style="margin-bottom:3px;">正则（如 <code>/原词/g</code>）：</div>
              <input class="aa-input aa-bi-regex" type="text" value="${escHtml(curRegex)}" style="margin-bottom:6px;" />
              <div class="aa-muted" style="margin-bottom:3px;">替换词（留空表示删除）：</div>
              <input class="aa-input aa-bi-replace" type="text" value="${escHtml(curRep)}" style="margin-bottom:6px;" />
              <div class="aa-row">
                <button type="button" class="aa-btn primary sm" data-aa-action="builtin-save-edit" data-aa-name="${escHtml(r.name)}">保存修改（自动留存历史）</button>
                <button type="button" class="aa-btn sm" data-aa-action="builtin-cancel-edit">取消</button>
                <span class="aa-muted aa-bi-err" style="color:#ff8b84;"></span>
              </div>
            </div>`
          : '';

        const histBlock = isHistOpen && hist.length > 0
          ? `
            <div class="aa-subbox">
              <div class="aa-muted" style="margin-bottom:4px;">修改历史（点击即可回退到该版本，当前版本会自动备份）：</div>
              ${hist
                .map(
                  (h, idx) => `
                <div class="aa-row" style="justify-content:space-between;padding:4px 0;border-top:1px solid #1e2833;">
                  <div style="flex:1;min-width:200px;">
                    <code>${escHtml(h.findRegex)}</code> → <b>${escHtml(h.replaceString === '' ? '(空)' : h.replaceString)}</b>
                    <div class="aa-muted" style="font-size:11px;">${escHtml(h.note || '历史快照')} · ${escHtml(h.savedAt.slice(0, 19).replace('T', ' '))}</div>
                  </div>
                  <button type="button" class="aa-btn sm" data-aa-action="builtin-revert-hist" data-aa-name="${escHtml(r.name)}" data-aa-idx="${idx}">回退到此版</button>
                </div>`
                )
                .join('')}
            </div>`
          : '';

        return `
          <div class="aa-item" data-aa-rule="${escHtml(r.name)}">
            <div class="aa-row" style="justify-content:space-between;">
              <div class="aa-row">
                <b>${escHtml(r.name)}</b>
                ${statusBadge}
              </div>
              <div class="aa-row">
                <button type="button" class="aa-btn sm" data-aa-action="builtin-toggle" data-aa-name="${escHtml(r.name)}">${isDisabled ? '启用' : '禁用'}</button>
                <button type="button" class="aa-btn sm" data-aa-action="builtin-edit" data-aa-name="${escHtml(r.name)}">编辑</button>
                <button type="button" class="aa-btn sm" data-aa-action="builtin-copy-to-scheme" data-aa-name="${escHtml(r.name)}" title="复制该规则到当前自定义方案（关闭全部内置时可单挑复用）">借用</button>
                ${hist.length > 0 ? `<button type="button" class="aa-btn sm" data-aa-action="builtin-history" data-aa-name="${escHtml(r.name)}">历史 (${hist.length})</button>` : ''}
                ${ov ? `<button type="button" class="aa-btn sm danger" data-aa-action="builtin-restore" data-aa-name="${escHtml(r.name)}">还原默认</button>` : ''}
              </div>
            </div>
            <div style="margin-top:5px;"><code>${escHtml(curRegex)}</code> → <b>${escHtml(curRep === '' ? '(空)' : curRep)}</b></div>
            ${editBlock}
            ${histBlock}
          </div>
        `;
      })
      .join('');

    if (editDraft) {
      const nextItem = [...listBox.querySelectorAll('.aa-item')].find(
        el => el.getAttribute('data-aa-rule') === editDraft.ruleName
      );
      if (nextItem) {
        const reInp = nextItem.querySelector('.aa-bi-regex');
        const repInp = nextItem.querySelector('.aa-bi-replace');
        const errEl = nextItem.querySelector('.aa-bi-err');
        if (reInp && editDraft.regex !== null) reInp.value = editDraft.regex;
        if (repInp && editDraft.replace !== null) repInp.value = editDraft.replace;
        if (errEl && editDraft.err) errEl.textContent = editDraft.err;
        if (focusState) {
          const targetInp = nextItem.querySelector(focusState.selector);
          if (targetInp && typeof targetInp.focus === 'function') {
            targetInp.focus();
            if (
              focusState.start !== null &&
              focusState.end !== null &&
              typeof targetInp.setSelectionRange === 'function'
            ) {
              try {
                targetInp.setSelectionRange(focusState.start, focusState.end);
              } catch {
                // ignore
              }
            }
          }
        }
      }
    }
    listBox.scrollTop = prevScrollTop;
  };

  Object.assign(views, {
    renderBuiltinList
  });

  overlay.querySelector('#aa-builtin-search').addEventListener('input', ev => {
    state.builtinSearch = ev.target.value || '';
    renderBuiltinList();
  });

  overlay.querySelector('#aa-builtin-filter').addEventListener('change', ev => {
    state.builtinFilter = ev.target.value || 'all';
    renderBuiltinList();
  });

  const actionHandlers = {
    'toggle-all-builtin': async (btn, ev) => {
  const res = mutateConfig(latest => ({ ...latest, builtinEnabled: !latest.builtinEnabled }));
  views.syncGeneralInputs();
  renderAll();
  if (res.saved) {
    flashSaved();
    notify(
      rt.config.builtinEnabled ? 'success' : 'info',
      rt.config.builtinEnabled
        ? '已恢复开启内置规则（原有的单条禁用与改写记录已保留）'
        : rt.config.customEnabled
          ? '已一键关闭全部内置规则，当前仅保留自定义规则生效'
          : '已一键关闭全部内置规则（自定义规则目前也处于关闭状态）'
    );
  }
  return;
    },
    'builtin-toggle': async (btn, ev) => {
  const name = btn.getAttribute('data-aa-name');
  const res = mutateConfig(latest => {
    const set = new Set(latest.disabledRules);
    if (set.has(name)) set.delete(name);
    else set.add(name);
    return { ...latest, disabledRules: [...set] };
  });
  renderHeaderAndTabs();
  renderBuiltinList();
  if (res.saved) flashSaved();
  return;
    },
    'builtin-edit': async (btn, ev) => {
  const name = btn.getAttribute('data-aa-name');
  state.editingBuiltinName = state.editingBuiltinName === name ? null : name;
  renderBuiltinList();
  return;
    },
    'builtin-cancel-edit': async (btn, ev) => {
  state.editingBuiltinName = null;
  renderBuiltinList();
  return;
    },
    'builtin-save-edit': async (btn, ev) => {
  const name = btn.getAttribute('data-aa-name');
  const row = btn.closest('.aa-item');
  const nextRegex = String(row.querySelector('.aa-bi-regex')?.value || '').trim();
  const nextRep = String(row.querySelector('.aa-bi-replace')?.value ?? '');
  const errBox = row.querySelector('.aa-bi-err');
  try {
    const res = mutateConfig(latest => applyBuiltinOverrideWithHistory(latest, name, nextRegex, nextRep, '手动编辑'));
    state.editingBuiltinName = null;
    renderHeaderAndTabs();
    renderBuiltinList();
    if (res.saved) {
      notify('success', `已保存内置规则修改：${name}`);
    }
  } catch (e) {
    if (errBox) errBox.textContent = e.message;
  }
  return;
    },
    'builtin-history': async (btn, ev) => {
  const name = btn.getAttribute('data-aa-name');
  state.expandedHistoryRule = state.expandedHistoryRule === name ? null : name;
  renderBuiltinList();
  return;
    },
    'builtin-revert-hist': async (btn, ev) => {
  const name = btn.getAttribute('data-aa-name');
  const idx = Number(btn.getAttribute('data-aa-idx'));
  try {
    const res = mutateConfig(latest => revertBuiltinToHistory(latest, name, idx));
    renderHeaderAndTabs();
    renderBuiltinList();
    if (res.saved) {
      notify('success', `已将「${name}」回退至历史版本`);
    }
  } catch (e) {
    notify('warning', e.message);
  }
  return;
    },
    'builtin-restore': async (btn, ev) => {
  const name = btn.getAttribute('data-aa-name');
  armTwoStep(`restore:${name}`, btn, '还原默认', '再次点击确认还原', () => {
    const res = mutateConfig(latest => restoreBuiltinWithHistory(latest, name));
    state.editingBuiltinName = null;
    renderHeaderAndTabs();
    renderBuiltinList();
    if (res.saved) {
      notify('success', `已还原默认规则：${name}（旧修改已保存在历史栈）`);
    }
  });
  return;
    },
    'builtin-copy-to-scheme': async (btn, ev) => {
  const name = String(btn.getAttribute('data-aa-name') || '');
  const base = BUILTIN_MAP.get(name);
  if (!base) return;
  const ov = rt.config.ruleOverrides[name];
  const findRegex = ov ? ov.findRegex : base.findRegex;
  const replaceStr = ov ? ov.replaceString : base.replaceString;
  const targetScheme = views.resolveActiveScheme();
  let appendRes = null;
  const res = mutateConfig(latest => {
    appendRes = appendCustomRuleToScheme(latest, targetScheme.id, {
      name: `[借用] ${base.name}`,
      find: findRegex,
      replace: replaceStr,
      isRegex: true,
      enabled: true
    });
    return appendRes.config;
  });
  renderHeaderAndTabs();
  views.renderCustomList();
  if (appendRes && appendRes.duplicate) {
    notify('info', `该内置规则已存在于「${appendRes.schemeName}」`);
  } else if (res.saved && appendRes && appendRes.added) {
    const offNote = views.getSchemeInactiveSuffix(targetScheme.id);
    flashSaved();
    notify('success', `已借用「${base.name}」到「${appendRes.schemeName}」${offNote}`);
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
