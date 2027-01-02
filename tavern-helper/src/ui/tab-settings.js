// 设置与备份页：AI 接口、获取模型、提示词条目编排、导入差异预览与热更新
import {
  SCRIPT_VERSION,
  VERSION_REPO,
  DEFAULT_CONFIG,
  GLOBAL_KEY,
  escHtml
} from '../constants.js';
import {
  exportConfigData,
  describeRuleHuman,
  describeRuleDiffHuman,
  previewImportConfigData,
  importConfigData
} from '../import-export.js';
import {
  isDefaultScannerPromptItems,
  isLegacyDefaultScannerPromptItems,
  saveScannerPromptItems,
  resetScannerPromptItems,
  exportScannerPromptsData,
  importScannerPromptsData,
  compileAiScanMessages,
  normalizeScannerSettings,
  saveScannerSettings,
  clearScannerSettings,
  fetchOpenAiModels
} from '../ai-config.js';
import {
  clearPatrolPool
} from '../ai-scanner.js';
import {
  loadPreferredCdnHost,
  rememberPreferredCdnHost,
  buildCdnCandidateUrls,
  parseSemver,
  compareSemver,
  pickPersistableModuleUrl,
  validateHotReloadSource,
  checkForUpdates
} from '../updater.js';
import {
  triggerDownloadJson
} from '../env.js';

export function setupSettingsTab(ctx) {
  const { rt, doc, overlay, state, views, twoStep, disarmTwoStep, armTwoStep, flashSaved, showActionFeedback, renderAll } = ctx;
  const {
    customEnv,
    env,
    g,
    hostGlobal,
    configStore,
    bgPatrolState,
    clearBgPatrol,
    persistSessionState,
    notify,
    syncConfigFromStorage,
    mutateConfig,
    fetchTextWithTimeout,
    scanHostScopes,
    persistScriptUpdate,
    detectOlderHostScript,
    closePanel,
    openPanel
  } = rt;

  const renderUpdateStatus = info => {
    const dot = overlay.querySelector('#aa-update-dot');
    const box = overlay.querySelector('#aa-update-summary');
    const hint = overlay.querySelector('#aa-update-hint');
    const copyBtn = overlay.querySelector('#aa-btn-copy-import');
    const reloadBtn = overlay.querySelector('#aa-btn-hot-reload');
    const syncHostBtn = overlay.querySelector('#aa-btn-sync-host-script');
    const diffBtn = overlay.querySelector('#aa-btn-toggle-diff');
    const diffBox = overlay.querySelector('#aa-update-diff-box');
    if (!box) return;

    if (!info) {
      box.innerHTML = `当前脚本：<b>${escHtml(SCRIPT_VERSION)}</b> ｜ 正在后台静默检查远端版本与规则库...`;
      if (dot) dot.style.display = 'none';
      return;
    }

    if (dot) dot.style.display = info.hasUpdate ? 'inline-block' : 'none';
    const latestLabel = info.latestVersion ? escHtml(info.latestVersion) : '暂无正式 Tag';
    const badgeHtml = info.hasUpdate
      ? '<span class="aa-badge warn">有新版本 / 规则变动</span>'
      : info.status === 'error'
        ? '<span class="aa-badge off">检查失败</span>'
        : '<span class="aa-badge ok">✓ 已是最新</span>';
    const chHtml = info.channel && info.channel !== 'none'
      ? ` <span class="aa-muted">通道：${escHtml(info.channel)}${info.fromCache ? '（缓存）' : ''}</span>`
      : '';
    const rd = info.ruleDiff;
    const diffLine = rd
      ? `<div class="aa-muted" style="margin-top:4px;">规则库对比：本地 ${rd.localCount} 条 vs 远端 ${rd.remoteCount} 条 ｜ 新增 <b>+${rd.added.length}</b> · 修改 <b>~${rd.modified.length}</b> · 删除 <b>-${rd.removed.length}</b>${rd.conflictCount > 0 ? ` · <span style="color:#f2cc60;">与本地修改冲突 ${rd.conflictCount} 条</span>` : ''}</div>`
      : '';

    box.innerHTML = `当前脚本：<b>${escHtml(info.currentVersion)}</b> ｜ 远端最新：<b>${latestLabel}</b> ${badgeHtml}${chHtml}${diffLine}`;

    if (copyBtn) copyBtn.style.display = info.hasUpdate ? '' : 'none';
    if (reloadBtn) {
      reloadBtn.style.display = info.hasUpdate ? '' : 'none';
      if (info.hasUpdate) {
        reloadBtn.textContent = `立即热更新并固定新版（@${info.targetRef || 'main'}）`;
      }
    }
    if (syncHostBtn) {
      const applyOlderHostState = older => {
        if (syncHostBtn.isConnected) {
          syncHostBtn.style.display = older && (!info || !info.hasUpdate) ? '' : 'none';
        }
      };
      if (typeof state.cachedOlderHost === 'boolean') {
        applyOlderHostState(state.cachedOlderHost);
      } else {
        detectOlderHostScript()
          .then(older => {
            state.cachedOlderHost = older;
            applyOlderHostState(older);
          })
          .catch(() => {});
      }
    }
    if (diffBtn) {
      diffBtn.style.display = rd && rd.hasRuleChanges ? '' : 'none';
      diffBtn.textContent = state.expandedRuleDiff ? '收起规则增删改明细' : '展开规则增删改明细';
    }
    if (hint) {
      hint.innerHTML = info.hasUpdate
        ? `最新加载代码：<code>${escHtml(info.importSnippet)}</code>`
        : escHtml(info.message || '');
    }

    if (diffBox) {
      if (rd && rd.hasRuleChanges && state.expandedRuleDiff) {
        const parts = [];
        if (rd.added.length > 0) {
          parts.push(`<div><b>新增规则（${rd.added.length}）：</b></div>` + rd.added.map(a => `<div class="aa-muted">+ ${escHtml(a.scriptName)}：<code>${escHtml(a.findRegex)}</code> → <b>${escHtml(a.replaceString || '(空)')}</b></div>`).join(''));
        }
        if (rd.modified.length > 0) {
          parts.push(`<div style="margin-top:6px;"><b>修改规则（${rd.modified.length}）：</b></div>` + rd.modified.map(m => `<div class="aa-muted">~ ${escHtml(m.scriptName)}${m.localConflict ? ' <span class="aa-badge warn">与本地冲突</span>' : ''}：<code>${escHtml(m.newFindRegex)}</code> → <b>${escHtml(m.newReplaceString || '(空)')}</b></div>`).join(''));
        }
        if (rd.removed.length > 0) {
          parts.push(`<div style="margin-top:6px;"><b>删除规则（${rd.removed.length}）：</b></div>` + rd.removed.map(x => `<div class="aa-muted">- ${escHtml(x.scriptName)}（${escHtml(x.file)}）</div>`).join(''));
        }
        diffBox.innerHTML = parts.join('');
        diffBox.style.display = 'block';
      } else {
        diffBox.style.display = 'none';
      }
    }
  };

  const runUpdateCheck = async (force = false) => {
    if (force) {
      state.cachedOlderHost = null;
      const box = overlay.querySelector('#aa-update-summary');
      if (box) box.textContent = `当前脚本：${SCRIPT_VERSION} ｜ 正在强制检查远端版本与规则差异...`;
    }
    const info = await checkForUpdates({ force, userConfig: rt.config });
    rt.lastUpdateInfo = info;
    if (overlay.isConnected) renderUpdateStatus(info);
  };

  const setPromptMsg = (tone, text) => {
    const box = overlay.querySelector('#aa-prompt-msg');
    if (!box) return;
    const colorMap = { ok: '#6ee7b7', warn: '#fde68a', err: '#fca5a5', info: '#bfdbfe', muted: '' };
    box.style.color = colorMap[tone] || '';
    box.textContent = text;
  };

  const renderPromptPreview = () => {
    const box = overlay.querySelector('#aa-prompt-preview-box');
    const btn = overlay.querySelector('#aa-prompt-preview-btn');
    if (!box) return;
    if (!state.promptPreviewVisible) {
      box.style.display = 'none';
      if (btn) btn.textContent = '预览发送内容';
      return;
    }
    if (btn) btn.textContent = '收起预览';
    const sampleBody = String(overlay.querySelector('#aa-scan-source')?.value || '').trim() || '（示例正文：我归时正逢梅子黄时雨，舟子立于渡口。）';
    const compiled = compileAiScanMessages(state.promptItems, {
      text: sampleBody.slice(0, 600),
      extraNote: state.scannerSettings.extraNote
    });
    box.style.display = 'block';
    if (!compiled.ok) {
      box.style.color = '#fca5a5';
      box.textContent = compiled.error;
      return;
    }
    box.style.color = '#dbeafe';
    const roleMap = { system: '系统 (system)', user: '用户 (user)', assistant: '助手 (assistant)' };
    const lines = compiled.messages.map((m, i) => `=== 消息 #${i + 1} [${roleMap[m.role] || m.role}] ===\n${m.content}`);
    if (compiled.endsWithAssistant) {
      lines.push('\n[提醒] 末尾条目为「助手」预填角色，部分中转站或模型可能不支持末尾 assistant 预填。');
    }
    box.textContent = lines.join('\n\n');
  };

  const renderPromptItems = () => {
    const listBox = overlay.querySelector('#aa-prompt-list');
    const sumEl = overlay.querySelector('#aa-prompt-summary');
    const enabledCount = state.promptItems.filter(it => it.enabled).length;
    const isDef = isDefaultScannerPromptItems(state.promptItems);
    if (sumEl) {
      sumEl.textContent = `${isDef ? '默认' : '已自定义'} · 启用 ${enabledCount}/${state.promptItems.length} 条`;
      sumEl.className = `aa-badge ${enabledCount === 0 ? 'off' : isDef ? 'ok' : 'warn'}`;
    }
    if (typeof ctx.renderPromptUpgradeBanner === 'function') {
      ctx.renderPromptUpgradeBanner();
    }
    if (!listBox) return;
    if (state.promptItems.length === 0) {
      listBox.innerHTML = '<div class="aa-empty">当前没有提示词条目 · 请点击下方「新建条目」或「恢复默认」</div>';
      renderPromptPreview();
      return;
    }
    const roleLabelMap = { system: '系统', user: '用户', assistant: '助手' };
    listBox.innerHTML = state.promptItems
      .map((it, idx) => {
        const isOpen = state.expandedPromptIds.has(it.id);
        const hasBodyVar = String(it.content || '').includes('{{正文}}');
        return `
          <div class="aa-prompt-item ${it.enabled ? '' : 'is-disabled'}" data-aa-pidx="${idx}">
            <div class="aa-prompt-head">
              <div class="aa-row" style="gap:6px;flex:1;min-width:160px;">
                <input type="checkbox" class="aa-prompt-chk" data-aa-pidx="${idx}" ${it.enabled ? 'checked' : ''} title="启用/禁用此条目" />
                <button type="button" class="aa-prompt-title-btn" data-aa-action="prompt-toggle-expand" data-aa-pid="${escHtml(it.id)}">
                  <span style="font-size:10px;color:#93a1b8;">${isOpen ? '▾' : '▸'}</span>
                  <span>${escHtml(it.title)}</span>
                </button>
                <span class="aa-badge">${escHtml(roleLabelMap[it.role] || it.role)}</span>
                ${hasBodyVar ? '<span class="aa-badge ok">含正文数据</span>' : ''}
              </div>
              <div class="aa-row" style="gap:4px;">
                <button type="button" class="aa-btn sm" data-aa-action="prompt-move-up" data-aa-pidx="${idx}" ${idx === 0 ? 'disabled' : ''} title="上移">↑</button>
                <button type="button" class="aa-btn sm" data-aa-action="prompt-move-down" data-aa-pidx="${idx}" ${idx === state.promptItems.length - 1 ? 'disabled' : ''} title="下移">↓</button>
                <button type="button" class="aa-btn sm danger" data-aa-action="prompt-delete" data-aa-pidx="${idx}">删除</button>
              </div>
            </div>
            ${
              isOpen
                ? `<div class="aa-prompt-body">
                    <div class="aa-row">
                      <input type="text" class="aa-input aa-prompt-title-input" data-aa-pidx="${idx}" value="${escHtml(it.title)}" style="flex:1;min-width:140px;" placeholder="条目标题" />
                      <select class="aa-select aa-prompt-role-select" data-aa-pidx="${idx}" style="width:auto;">
                        <option value="system" ${it.role === 'system' ? 'selected' : ''}>系统 (system)</option>
                        <option value="user" ${it.role === 'user' ? 'selected' : ''}>用户 (user)</option>
                        <option value="assistant" ${it.role === 'assistant' ? 'selected' : ''}>助手 (assistant)</option>
                      </select>
                    </div>
                    <textarea class="aa-textarea mono aa-prompt-content-input" data-aa-pidx="${idx}" rows="5" placeholder="支持 {{正文}} 与 {{附加要求}} 占位符...">${escHtml(it.content)}</textarea>
                  </div>`
                : ''
            }
          </div>`;
      })
      .join('');
    renderPromptPreview();
  };

  const renderModelPicker = () => {
    const wrap = overlay.querySelector('#aa-model-picker-wrap');
    const listEl = overlay.querySelector('#aa-model-list');
    if (!wrap || !listEl) return;
    if (!state.modelPickerOpen || state.fetchedModels.length === 0) {
      wrap.style.display = 'none';
      return;
    }
    wrap.style.display = 'block';
    const kw = state.modelFilterKeyword.trim().toLowerCase();
    const filtered = kw ? state.fetchedModels.filter(m => m.toLowerCase().includes(kw)) : state.fetchedModels;
    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="aa-muted" style="padding:8px;text-align:center;">未匹配到对应模型</div>';
      return;
    }
    listEl.innerHTML = filtered
      .map(
        m =>
          `<button type="button" class="aa-model-opt" data-aa-action="ai-scan-pick-model" data-aa-model="${escHtml(m)}">${escHtml(m)}</button>`
      )
      .join('');
  };

  const renderPatrolConfirmBar = (html = '', show = false) => {
    const bar = overlay.querySelector('#aa-patrol-confirm-bar');
    if (!bar) return;
    bar.style.display = show ? 'block' : 'none';
    bar.innerHTML = show ? html : '';
  };

  const syncScannerInputs = () => {
    const modeEl = overlay.querySelector('#aa-scan-mode');
    const customWrap = overlay.querySelector('#aa-scan-custom-cfg');
    const badge = overlay.querySelector('#aa-scan-mode-badge');
    const quickBadge = overlay.querySelector('#aa-scan-quick-badge');
    const cardCustom = overlay.querySelector('#aa-api-card-custom');
    const cardTavern = overlay.querySelector('#aa-api-card-tavern');
    const urlEl = overlay.querySelector('#aa-scan-api-url');
    const keyEl = overlay.querySelector('#aa-scan-api-key');
    const modelEl = overlay.querySelector('#aa-scan-model');
    const effortEl = overlay.querySelector('#aa-scan-reasoning-effort');
    const noteEl = overlay.querySelector('#aa-scan-extra-note');
    const patrolEl = overlay.querySelector('#aa-auto-patrol');

    if (modeEl) modeEl.value = state.scannerSettings.mode;
    if (cardCustom) cardCustom.classList.toggle('active', state.scannerSettings.mode === 'custom');
    if (cardTavern) cardTavern.classList.toggle('active', state.scannerSettings.mode !== 'custom');
    if (customWrap) customWrap.style.display = state.scannerSettings.mode === 'custom' ? 'block' : 'none';
    const badgeLabel = state.scannerSettings.mode === 'custom'
      ? state.scannerSettings.model
        ? `外部接口 · ${state.scannerSettings.model.slice(0, 22)}`
        : '外部 AI 接口（未填模型）'
      : '酒馆当前 API';
    if (badge) badge.textContent = badgeLabel;
    if (quickBadge) quickBadge.textContent = badgeLabel;
    if (urlEl) urlEl.value = state.scannerSettings.apiUrl;
    if (keyEl) keyEl.value = state.scannerSettings.apiKey;
    if (modelEl) modelEl.value = state.scannerSettings.model;
    if (effortEl) effortEl.value = state.scannerSettings.reasoningEffort || '';
    if (noteEl) noteEl.value = state.scannerSettings.extraNote;
    if (patrolEl) patrolEl.checked = Boolean(state.scannerSettings.autoPatrolEnabled);
  };

  const readScannerDraft = () =>
    normalizeScannerSettings({
      mode: overlay.querySelector('#aa-scan-mode')?.value || state.scannerSettings.mode,
      apiUrl: overlay.querySelector('#aa-scan-api-url')?.value ?? state.scannerSettings.apiUrl,
      apiKey: overlay.querySelector('#aa-scan-api-key')?.value ?? state.scannerSettings.apiKey,
      model: overlay.querySelector('#aa-scan-model')?.value ?? state.scannerSettings.model,
      reasoningEffort: overlay.querySelector('#aa-scan-reasoning-effort')?.value ?? state.scannerSettings.reasoningEffort,
      extraNote: overlay.querySelector('#aa-scan-extra-note')?.value ?? state.scannerSettings.extraNote,
      autoPatrolEnabled: state.scannerSettings.autoPatrolEnabled
    });

  const setImportRawVisible = visible => {
    const wrap = overlay.querySelector('#aa-import-raw-wrap');
    const toggleBtn = overlay.querySelector('#aa-toggle-import-raw');
    if (wrap) wrap.style.display = visible ? 'block' : 'none';
    if (toggleBtn) toggleBtn.textContent = visible ? '收起源码' : '粘贴 / 查看源码';
  };

  const resetImportConfirmBtn = btn => {
    disarmTwoStep('import-replace-confirm');
    if (!btn) return;
    btn.disabled = true;
    btn.style.display = 'none';
    btn.classList.remove('danger', 'arming');
    btn.classList.add('primary');
  };

  const clearPendingImportPreview = ({ hidePreview = false } = {}) => {
    state.pendingImportPreview = null;
    state.pendingImportMeta = null;
    state.loadedImportFileName = '';
    const ftag = overlay.querySelector('#aa-import-file-tag');
    if (ftag) ftag.style.display = 'none';
    if (hidePreview) {
      const pvBox = overlay.querySelector('#aa-import-preview-box');
      if (pvBox) pvBox.style.display = 'none';
    }
    resetImportConfirmBtn(overlay.querySelector('#aa-import-confirm-btn'));
  };

  function runImportPreview({ collapseRaw = true, scrollIntoView = true } = {}) {
    const rawText = String(overlay.querySelector('#aa-import-text')?.value || '');
    const mode = overlay.querySelector('#aa-import-mode')?.value === 'replace' ? 'replace' : 'merge';
    const msgBox = overlay.querySelector('#aa-import-msg');
    const pvBox = overlay.querySelector('#aa-import-preview-box');
    const confirmBtn = overlay.querySelector('#aa-import-confirm-btn');
    disarmTwoStep('import-replace-confirm');
    if (!rawText.trim()) {
      state.pendingImportPreview = null;
      state.pendingImportMeta = null;
      resetImportConfirmBtn(confirmBtn);
      if (pvBox) pvBox.style.display = 'none';
      if (msgBox) {
        msgBox.style.color = '#fbbf24';
        msgBox.textContent = '请先选择 .json 文件，或点击「粘贴 / 查看源码」贴入配置内容。';
      }
      return false;
    }

    try {
      syncConfigFromStorage();
      const pv = previewImportConfigData(rawText, rt.config, { mode });
      state.pendingImportPreview = pv;
      state.pendingImportMeta = { rawText, mode, confirmLabel: '' };
      if (collapseRaw) setImportRawVisible(false);

      const totalChanges =
        pv.flagChanges.length +
        pv.addedWhitelist.length +
        pv.removedWhitelist.length +
        (pv.addedExcludeBlocks?.length || 0) +
        (pv.removedExcludeBlocks?.length || 0) +
        (pv.addedExcludeVarKeys?.length || 0) +
        (pv.removedExcludeVarKeys?.length || 0) +
        pv.addedDisabled.length +
        pv.removedDisabled.length +
        pv.overrideChanges.length +
        pv.removedOverrides.length +
        pv.addedCustom.length +
        pv.updatedCustom.length +
        pv.removedCustom.length +
        (pv.addedSchemes?.length || 0) +
        (pv.updatedSchemes?.length || 0) +
        (pv.removedSchemes?.length || 0);

      const pills = [];
      if (pv.addedWhitelist.length) pills.push(`<span class="aa-pv-pill add">+ 白名单 ${pv.addedWhitelist.length} 个</span>`);
      if (pv.removedWhitelist.length) pills.push(`<span class="aa-pv-pill del">- 移除白名单 ${pv.removedWhitelist.length} 个</span>`);
      if (pv.addedExcludeBlocks?.length) pills.push(`<span class="aa-pv-pill add">+ 排除块 ${pv.addedExcludeBlocks.length} 项</span>`);
      if (pv.removedExcludeBlocks?.length) pills.push(`<span class="aa-pv-pill del">- 移除排除块 ${pv.removedExcludeBlocks.length} 项</span>`);
      if (pv.addedExcludeVarKeys?.length) pills.push(`<span class="aa-pv-pill add">+ 排除变量 ${pv.addedExcludeVarKeys.length} 项</span>`);
      if (pv.removedExcludeVarKeys?.length) pills.push(`<span class="aa-pv-pill del">- 移除排除变量 ${pv.removedExcludeVarKeys.length} 项</span>`);
      if (pv.overrideChanges.length) pills.push(`<span class="aa-pv-pill ${pv.conflicts.length ? 'warn' : 'add'}">调整内置规则 ${pv.overrideChanges.length} 条</span>`);
      if (pv.removedOverrides.length) pills.push(`<span class="aa-pv-pill del">清空内置改写 ${pv.removedOverrides.length} 条</span>`);
      if (pv.addedDisabled.length) pills.push(`<span class="aa-pv-pill warn">停用内置规则 ${pv.addedDisabled.length} 条</span>`);
      if (pv.removedDisabled.length) pills.push(`<span class="aa-pv-pill add">恢复内置规则 ${pv.removedDisabled.length} 条</span>`);
      if (pv.addedCustom.length) pills.push(`<span class="aa-pv-pill add">+ 自定义规则 ${pv.addedCustom.length} 条</span>`);
      if (pv.updatedCustom.length) pills.push(`<span class="aa-pv-pill warn">更新自定义 ${pv.updatedCustom.length} 条</span>`);
      if (pv.removedCustom.length) pills.push(`<span class="aa-pv-pill del">- 移除自定义 ${pv.removedCustom.length} 条</span>`);
      if (pv.addedSchemes?.length) pills.push(`<span class="aa-pv-pill add">+ 新方案 ${pv.addedSchemes.length} 个</span>`);
      if (pv.updatedSchemes?.length) pills.push(`<span class="aa-pv-pill warn">更新方案 ${pv.updatedSchemes.length} 个</span>`);
      if (pv.removedSchemes?.length) pills.push(`<span class="aa-pv-pill del">- 移除方案 ${pv.removedSchemes.length} 个</span>`);
      if (pv.flagChanges.length) pills.push(`<span class="aa-pv-pill">常规开关变动 ${pv.flagChanges.length} 项</span>`);

      const sourceTitle =
        pv.sourceKind === 'studio-patch'
          ? '工作台分享补丁'
          : pv.sourceKind === 'scheme-pack'
            ? '单方案分享包'
            : '配置文件';
      const packReplaceWarnHtml =
        pv.sourceKind === 'scheme-pack' && mode === 'replace'
          ? '<div class="aa-pv-card del" style="margin-bottom:8px;"><b>⚠ 注意：</b>你正在导入一份「单方案分享包」，选择覆盖模式会清空你现有的白名单、内置改写与其他方案！建议将上方下拉框改选为「合并导入」。</div>'
          : '';

      const headerHtml = `
        <div class="aa-pv-header">
          <div style="font-size:13px;">
            <b>${sourceTitle}</b>
            <span class="aa-muted"> · ${mode === 'replace' ? '覆盖模式（以导入为准）' : '合并模式（保留你现有配置）'}</span>
          </div>
          <div class="aa-pv-pills">
            ${pills.length > 0 ? pills.join('') : '<span class="aa-pv-pill add">✓ 与当前配置完全一致</span>'}
          </div>
        </div>
        ${packReplaceWarnHtml}
      `;

      const sections = [];

      if (pv.addedWhitelist.length > 0 || pv.removedWhitelist.length > 0) {
        const chips = [
          ...pv.addedWhitelist.map(
            w => `<span class="aa-pv-pill add" style="font-size:12px;">+ ${escHtml(w)}</span>`
          ),
          ...pv.removedWhitelist.map(
            w => `<span class="aa-pv-pill del" style="font-size:12px;text-decoration:line-through;">- ${escHtml(w)}</span>`
          )
        ];
        sections.push(`
          <div class="aa-pv-sec">
            <div class="aa-pv-sec-title">白名单保护词</div>
            <div class="aa-pv-card add" style="margin-bottom:0;">
              <div class="aa-pv-note" style="margin-top:0;margin-bottom:6px;">绿色为新增保护词（命中时原样保留不被替换），红色删除线为覆盖模式将移除的词：</div>
              <div class="aa-chip-box">${chips.join('')}</div>
            </div>
          </div>
        `);
      }

      if ((pv.addedExcludeBlocks && pv.addedExcludeBlocks.length > 0) || (pv.removedExcludeBlocks && pv.removedExcludeBlocks.length > 0)) {
        const chips = [
          ...(pv.addedExcludeBlocks || []).map(
            item => `<span class="aa-pv-pill add" style="font-size:12px;">+ ${escHtml(item.startsWith('/') ? item : `<${item}>`)}</span>`
          ),
          ...(pv.removedExcludeBlocks || []).map(
            item => `<span class="aa-pv-pill del" style="font-size:12px;text-decoration:line-through;">- ${escHtml(item.startsWith('/') ? item : `<${item}>`)}</span>`
          )
        ];
        sections.push(`
          <div class="aa-pv-sec">
            <div class="aa-pv-sec-title">自定义排除标签 / 正则块</div>
            <div class="aa-pv-card add" style="margin-bottom:0;">
              <div class="aa-pv-note" style="margin-top:0;margin-bottom:6px;">命中这些标签或正则的整块内容将原样跳过（请核对新增的正则表达式）：</div>
              <div class="aa-chip-box">${chips.join('')}</div>
            </div>
          </div>
        `);
      }

      if ((pv.addedExcludeVarKeys && pv.addedExcludeVarKeys.length > 0) || (pv.removedExcludeVarKeys && pv.removedExcludeVarKeys.length > 0)) {
        const chips = [
          ...(pv.addedExcludeVarKeys || []).map(
            item => `<span class="aa-pv-pill add" style="font-size:12px;">+ ${escHtml(item)}</span>`
          ),
          ...(pv.removedExcludeVarKeys || []).map(
            item => `<span class="aa-pv-pill del" style="font-size:12px;text-decoration:line-through;">- ${escHtml(item)}</span>`
          )
        ];
        sections.push(`
          <div class="aa-pv-sec">
            <div class="aa-pv-sec-title">排除变量键名 / 前缀</div>
            <div class="aa-pv-card add" style="margin-bottom:0;">
              <div class="aa-pv-note" style="margin-top:0;margin-bottom:6px;">净化变量时将跳过以下键名或前缀：</div>
              <div class="aa-chip-box">${chips.join('')}</div>
            </div>
          </div>
        `);
      }

      if (pv.overrideChanges.length > 0 || pv.removedOverrides.length > 0) {
        const cards = [];
        for (const o of pv.overrideChanges) {
          const prevObj = o.kind === 'overwrite' ? o.local : o.base;
          const humanLines = describeRuleDiffHuman(prevObj, o.incoming);
          const isConflict = o.kind === 'overwrite';
          const badge = isConflict
            ? '<span class="aa-badge warn">将覆盖你本地的修改（旧版会自动存入历史栈）</span>'
            : '<span class="aa-badge ok">改写内置规则</span>';
          const techLines = [];
          if (prevObj) {
            techLines.push(
              `<div>原规则：<del class="aa-diff-del">${escHtml(prevObj.findRegex)} → ${escHtml(prevObj.replaceString === '' ? '（删除）' : prevObj.replaceString)}</del></div>`
            );
          }
          techLines.push(
            `<div style="margin-top:3px;">新规则：<ins class="aa-diff-ins">${escHtml(o.incoming.findRegex)} → ${escHtml(o.incoming.replaceString === '' ? '（删除）' : o.incoming.replaceString)}</ins></div>`
          );
          cards.push(`
            <div class="aa-pv-card ${isConflict ? 'warn' : 'add'}">
              <div class="aa-row" style="justify-content:space-between;">
                <b style="font-size:13px;">${escHtml(o.name)}</b>
                ${badge}
              </div>
              ${humanLines.map(t => `<div class="aa-pv-line">· ${escHtml(t)}</div>`).join('')}
              <details class="aa-tech-details">
                <summary>查看正则细节</summary>
                <div class="aa-tech-body">${techLines.join('')}</div>
              </details>
            </div>
          `);
        }
        for (const o of pv.removedOverrides) {
          cards.push(`
            <div class="aa-pv-card del">
              <div class="aa-row" style="justify-content:space-between;">
                <b style="font-size:13px;">${escHtml(o.name)}</b>
                <span class="aa-badge off">覆盖模式将恢复为官方默认</span>
              </div>
              <div class="aa-pv-line">· 你之前对这条内置规则的本地修改将被清空，恢复出厂默认行为</div>
              <details class="aa-tech-details">
                <summary>查看被清空的本地正则</summary>
                <div class="aa-tech-body"><del class="aa-diff-del">${escHtml(o.local.findRegex)} → ${escHtml(o.local.replaceString === '' ? '（删除）' : o.local.replaceString)}</del></div>
              </details>
            </div>
          `);
        }
        sections.push(`
          <div class="aa-pv-sec">
            <div class="aa-pv-sec-title">内置规则调整（${cards.length} 条）</div>
            ${cards.join('')}
          </div>
        `);
      }

      if (pv.addedCustom.length > 0 || pv.updatedCustom.length > 0 || pv.removedCustom.length > 0) {
        const cards = [];
        for (const r of pv.addedCustom) {
          const desc = describeRuleHuman(r);
          cards.push(`
            <div class="aa-pv-card add">
              <div class="aa-row" style="justify-content:space-between;">
                <b style="font-size:13px;">${escHtml(r.name)}</b>
                <div class="aa-row" style="gap:5px;">
                  <span class="aa-badge ok">新增自定义规则</span>
                  ${r.enabled ? '' : '<span class="aa-badge off">默认禁用</span>'}
                </div>
              </div>
              <div class="aa-pv-line">· ${escHtml(desc.headline)}</div>
              ${desc.notes.map(n => `<div class="aa-pv-note">· ${escHtml(n)}</div>`).join('')}
              <details class="aa-tech-details">
                <summary>查看规则表达式</summary>
                <div class="aa-tech-body"><code>${escHtml(r.find)}</code> → <b>${escHtml(r.replace === '' ? '（删除）' : r.replace)}</b></div>
              </details>
            </div>
          `);
        }
        for (const u of pv.updatedCustom) {
          const desc = describeRuleHuman(u.incoming);
          cards.push(`
            <div class="aa-pv-card warn">
              <div class="aa-row" style="justify-content:space-between;">
                <b style="font-size:13px;">${escHtml(u.incoming.name)}</b>
                <span class="aa-badge warn">更新已有自定义规则</span>
              </div>
              <div class="aa-pv-line">· 名称/状态：<del class="aa-diff-del">${escHtml(u.local.name)}（${u.local.enabled ? '启用' : '停用'}）</del> → <ins class="aa-diff-ins">${escHtml(u.incoming.name)}（${u.incoming.enabled ? '启用' : '停用'}）</ins></div>
              <div class="aa-pv-note">· 效果：${escHtml(desc.headline)}</div>
            </div>
          `);
        }
        for (const r of pv.removedCustom) {
          const desc = describeRuleHuman(r);
          cards.push(`
            <div class="aa-pv-card del">
              <div class="aa-row" style="justify-content:space-between;">
                <b style="font-size:13px;">${escHtml(r.name)}</b>
                <span class="aa-badge off">覆盖模式将被移除</span>
              </div>
              <div class="aa-pv-line">· ${escHtml(desc.headline)}</div>
            </div>
          `);
        }
        sections.push(`
          <div class="aa-pv-sec">
            <div class="aa-pv-sec-title">自定义规则变更（${cards.length} 条）</div>
            ${cards.join('')}
          </div>
        `);
      }

      if ((pv.addedSchemes?.length || 0) > 0 || (pv.updatedSchemes?.length || 0) > 0 || (pv.removedSchemes?.length || 0) > 0) {
        const cards = [];
        const ruleBrief = list =>
          list.length > 0
            ? `<div class="aa-pv-note">· 规则：${escHtml(list.slice(0, 8).map(r => r.name).join('、'))}${list.length > 8 ? ` 等 ${list.length} 条` : ''}</div>`
            : '';
        for (const item of pv.addedSchemes || []) {
          cards.push(`
            <div class="aa-pv-card add">
              <div class="aa-row" style="justify-content:space-between;">
                <b style="font-size:13px;">${escHtml(item.scheme.name)}</b>
                <span class="aa-badge ok">新增方案（${item.rules.length} 条规则）</span>
              </div>
              <div class="aa-pv-line">· 将作为独立题材方案加入，可在「自定义」页单独开关</div>
              ${ruleBrief(item.rules)}
            </div>
          `);
        }
        for (const item of pv.updatedSchemes || []) {
          const notes = [];
          if (item.enabledFrom !== item.enabledTo) notes.push(`方案开关：${item.enabledFrom ? '开启' : '关闭'} → ${item.enabledTo ? '开启' : '关闭'}`);
          if (item.added.length) notes.push(`新增 ${item.added.length} 条`);
          if (item.updated.length) notes.push(`更新 ${item.updated.length} 条`);
          if (item.removed.length) notes.push(`移除 ${item.removed.length} 条`);
          cards.push(`
            <div class="aa-pv-card warn">
              <div class="aa-row" style="justify-content:space-between;">
                <b style="font-size:13px;">${escHtml(item.incomingName)}</b>
                <span class="aa-badge warn">按同名合并更新方案</span>
              </div>
              <div class="aa-pv-line">· ${escHtml(notes.join('，') || '同步方案状态')}</div>
              ${ruleBrief([...item.added, ...item.updated.map(u => u.incoming)])}
            </div>
          `);
        }
        for (const s of pv.removedSchemes || []) {
          cards.push(`
            <div class="aa-pv-card del">
              <div class="aa-row" style="justify-content:space-between;">
                <b style="font-size:13px;">${escHtml(s.name)}</b>
                <span class="aa-badge off">覆盖模式将移除此方案</span>
              </div>
              <div class="aa-pv-line">· 包含的 ${s.rules.length} 条规则将一并移除</div>
            </div>
          `);
        }
        sections.push(`
          <div class="aa-pv-sec">
            <div class="aa-pv-sec-title">题材方案变更（${cards.length} 项）</div>
            ${cards.join('')}
          </div>
        `);
      }

      if (pv.addedDisabled.length > 0 || pv.removedDisabled.length > 0) {
        const rows = [
          ...pv.addedDisabled.map(
            d => `<div class="aa-pv-line">· <span class="aa-badge warn">停用</span> <b>${escHtml(d)}</b>（导入后这条内置规则不再自动替换）</div>`
          ),
          ...pv.removedDisabled.map(
            d => `<div class="aa-pv-line">· <span class="aa-badge ok">重新启用</span> <b>${escHtml(d)}</b></div>`
          )
        ];
        sections.push(`
          <div class="aa-pv-sec">
            <div class="aa-pv-sec-title">内置规则开关（${rows.length} 条）</div>
            <div class="aa-pv-card warn">${rows.join('')}</div>
          </div>
        `);
      }

      if (pv.flagChanges.length > 0) {
        const rows = pv.flagChanges.map(
          f =>
            `<div class="aa-pv-line">· ${escHtml(f.label)}：<del class="aa-diff-del">${f.from ? '开启' : '关闭'}</del> → <ins class="aa-diff-ins">${f.to ? '开启' : '关闭'}</ins></div>`
        );
        sections.push(`
          <div class="aa-pv-sec">
            <div class="aa-pv-sec-title">常规功能开关（${pv.flagChanges.length} 项）</div>
            <div class="aa-pv-card">${rows.join('')}</div>
          </div>
        `);
      }

      if (sections.length === 0) {
        sections.push(
          '<div class="aa-empty" style="margin-top:6px;">这份配置与你当前的本地设置完全一致，没有任何新增、修改或移除项。</div>'
        );
      }

      pvBox.style.maxHeight = 'min(46vh, 420px)';
      pvBox.style.overflowY = 'auto';
      pvBox.innerHTML = headerHtml + sections.join('');
      pvBox.style.display = 'block';

      const isReplaceWithChanges = mode === 'replace' && totalChanges > 0;
      const confirmLabel =
        totalChanges > 0
          ? isReplaceWithChanges
            ? `覆盖现有配置（共 ${totalChanges} 项变更）`
            : `确认并应用以上 ${totalChanges} 项变更`
          : '配置已完全一致，无需重复导入';
      state.pendingImportMeta.confirmLabel = confirmLabel;

      if (confirmBtn) {
        confirmBtn.style.display = '';
        confirmBtn.disabled = totalChanges === 0;
        confirmBtn.classList.remove('arming');
        confirmBtn.classList.toggle('danger', isReplaceWithChanges);
        confirmBtn.classList.toggle('primary', !isReplaceWithChanges);
        confirmBtn.textContent = confirmLabel;
      }
      if (msgBox) {
        msgBox.style.color = totalChanges > 0 ? (isReplaceWithChanges ? '#fde68a' : '#6ee7b7') : '#94a3b8';
        msgBox.textContent =
          totalChanges > 0
            ? isReplaceWithChanges
              ? '覆盖模式将完全替换本地配置（不可逆），请核对清单后点击左侧红色按钮并再次点击确认。'
              : '请核对上方清单，确认没问题后点击左侧蓝色按钮生效。'
            : '没有检测到任何需要更新的内容。';
      }
      if (scrollIntoView && typeof pvBox.scrollIntoView === 'function') {
        pvBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      return true;
    } catch (e) {
      state.pendingImportPreview = null;
      state.pendingImportMeta = null;
      resetImportConfirmBtn(confirmBtn);
      if (pvBox) pvBox.style.display = 'none';
      if (msgBox) {
        msgBox.style.color = '#ff8b84';
        msgBox.textContent = e.message;
      }
      return false;
    }
  }

  Object.assign(views, {
    renderUpdateStatus,
    runUpdateCheck,
    setPromptMsg,
    renderPromptPreview,
    renderPromptItems,
    renderModelPicker,
    renderPatrolConfirmBar,
    syncScannerInputs,
    readScannerDraft,
    setImportRawVisible,
    resetImportConfirmBtn,
    clearPendingImportPreview,
    runImportPreview
  });

  overlay.querySelector('#aa-auto-patrol')?.addEventListener('change', () => {
    const el = overlay.querySelector('#aa-auto-patrol');
    if (!el) return;
    const wantOn = Boolean(el.checked);
    if (!wantOn) {
      state.pendingPatrolConfirm = false;
      renderPatrolConfirmBar('', false);
      state.scannerSettings = normalizeScannerSettings({ ...state.scannerSettings, autoPatrolEnabled: false });
      saveScannerSettings(state.scannerSettings, configStore);
      clearBgPatrol();
      syncScannerInputs();
      flashSaved();
      return;
    }
    // 开启前按当前接口做防烧额度与完整性检查
    if (state.scannerSettings.mode === 'custom') {
      if (!state.scannerSettings.apiUrl || !state.scannerSettings.model) {
        el.checked = false;
        renderPatrolConfirmBar(
          `<div class="aa-row" style="justify-content:space-between;">
            <span style="color:#fca5a5;">尚未配置外部 AI 接口地址或模型，无法开启后台巡检。</span>
            <button type="button" class="aa-btn sm primary" data-aa-action="open-settings-for-api">去 🔧 配置 API</button>
          </div>`,
          true
        );
        return;
      }
      state.pendingPatrolConfirm = false;
      state.scannerSettings = normalizeScannerSettings({ ...state.scannerSettings, autoPatrolEnabled: true });
      saveScannerSettings(state.scannerSettings, configStore);
      syncScannerInputs();
      renderPatrolConfirmBar(
        `<div class="aa-row" style="justify-content:space-between;">
          <span style="color:#fde68a;">已开启后台巡检（使用外部接口 <b>${escHtml(state.scannerSettings.model)}</b>）：每来 1 楼新回复都会静默扫描 1 次并消耗 API 额度。</span>
          <button type="button" class="aa-btn sm" data-aa-action="patrol-confirm-cancel">知道了</button>
        </div>`,
        true
      );
      flashSaved();
      return;
    }
    if (typeof env.generateRaw !== 'function') {
      el.checked = false;
      renderPatrolConfirmBar(
        `<div class="aa-row" style="justify-content:space-between;">
          <span style="color:#fca5a5;">当前宿主未检测到酒馆 generateRaw 接口，请先在 🔧 设置页配置「外部 AI 接口」。</span>
          <button type="button" class="aa-btn sm primary" data-aa-action="open-settings-for-api">去 🔧 配置外部 API</button>
        </div>`,
        true
      );
      return;
    }
    // 酒馆当前 API：弹二次确认防误触烧主模型
    el.checked = false;
    state.pendingPatrolConfirm = true;
    renderPatrolConfirmBar(
      `<div style="margin-bottom:6px;color:#fde68a;">
        <b>防误触提醒：</b>当前未配置外部独立 API，开启后台巡检将复用「酒馆当前 API」——<b>每来 1 楼新回复都会额外消耗 1 次主模型调用与额度</b>（仅静默收集到「自定义」微黄隔离区，绝不擅自改写正文）。
      </div>
      <div class="aa-row">
        <button type="button" class="aa-btn sm primary" data-aa-action="patrol-confirm-tavern">确认开启（消耗主模型）</button>
        <button type="button" class="aa-btn sm" data-aa-action="open-settings-for-api">去 🔧 配外部小模型</button>
        <button type="button" class="aa-btn sm" data-aa-action="patrol-confirm-cancel">取消</button>
      </div>`,
      true
    );
  });

  overlay.querySelector('#aa-model-filter')?.addEventListener('input', ev => {
    state.modelFilterKeyword = String(ev.target?.value || '');
    renderModelPicker();
  });

  overlay.querySelector('#aa-prompt-list')?.addEventListener('change', ev => {
    const t = ev.target;
    if (!t || !t.classList) return;
    const idx = Number(t.getAttribute('data-aa-pidx'));
    if (!Number.isInteger(idx) || !state.promptItems[idx]) return;
    if (t.classList.contains('aa-prompt-chk')) {
      state.promptItems[idx] = { ...state.promptItems[idx], enabled: Boolean(t.checked) };
      saveScannerPromptItems(state.promptItems, configStore);
      renderPromptItems();
      flashSaved();
    } else if (t.classList.contains('aa-prompt-role-select')) {
      const nextRole = t.value === 'user' || t.value === 'assistant' ? t.value : 'system';
      state.promptItems[idx] = { ...state.promptItems[idx], role: nextRole };
      saveScannerPromptItems(state.promptItems, configStore);
      renderPromptItems();
      flashSaved();
    }
  });

  overlay.querySelector('#aa-prompt-list')?.addEventListener('input', ev => {
    const t = ev.target;
    if (!t || !t.classList) return;
    const idx = Number(t.getAttribute('data-aa-pidx'));
    if (!Number.isInteger(idx) || !state.promptItems[idx]) return;
    if (t.classList.contains('aa-prompt-title-input')) {
      state.promptItems[idx] = { ...state.promptItems[idx], title: String(t.value || '').slice(0, 40) || `条目 ${idx + 1}` };
      saveScannerPromptItems(state.promptItems, configStore);
    } else if (t.classList.contains('aa-prompt-content-input')) {
      state.promptItems[idx] = { ...state.promptItems[idx], content: String(t.value ?? '').slice(0, 12000) };
      saveScannerPromptItems(state.promptItems, configStore);
      renderPromptPreview();
    }
  });

  overlay.querySelector('#aa-prompt-import-file')?.addEventListener('change', ev => {
    const file = ev.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importScannerPromptsData(String(reader.result || ''));
      if (!res.ok) {
        setPromptMsg('err', res.error);
        return;
      }
      if (isLegacyDefaultScannerPromptItems(res.items)) {
        const resetRes = resetScannerPromptItems(configStore);
        state.promptItems = resetRes.items;
        state.expandedPromptIds.clear();
        renderPromptItems();
        if (resetRes.saved) {
          setPromptMsg('ok', '检测到导入的是旧版内置默认提示词，已自动升级为新版默认并保持自动跟随。');
          flashSaved();
        } else {
          setPromptMsg('err', '检测到旧版内置默认提示词，但写入本地存储失败，已仅在当前页面载入新版默认。');
        }
        return;
      }
      state.promptItems = res.items;
      state.expandedPromptIds.clear();
      const saveRes = saveScannerPromptItems(state.promptItems, configStore);
      renderPromptItems();
      if (saveRes.saved) {
        setPromptMsg('ok', `已成功导入 ${state.promptItems.length} 条提示词条目（仅存本机浏览器）。`);
        flashSaved();
      } else {
        setPromptMsg('err', `已载入 ${state.promptItems.length} 条提示词，但写入本地存储失败（${saveRes.error || '存储受限'}）。`);
      }
    };
    reader.readAsText(file, 'utf-8');
    ev.target.value = '';
  });

  overlay.querySelector('#aa-scan-mode')?.addEventListener('change', () => {
    disarmTwoStep('ai-scan-clear-settings');
    state.scannerSettings = readScannerDraft();
    saveScannerSettings(state.scannerSettings, configStore);
    syncScannerInputs();
  });

  overlay.querySelector('#aa-scan-reasoning-effort')?.addEventListener('change', () => {
    state.scannerSettings = readScannerDraft();
    saveScannerSettings(state.scannerSettings, configStore);
    syncScannerInputs();
    flashSaved();
  });

  overlay.querySelector('#aa-import-text').addEventListener('input', () => {
    clearPendingImportPreview();
  });

  overlay.querySelector('#aa-import-mode').addEventListener('change', () => {
    const hasRaw = String(overlay.querySelector('#aa-import-text')?.value || '').trim().length > 0;
    if (hasRaw && state.pendingImportPreview) {
      runImportPreview({ collapseRaw: false, scrollIntoView: false });
    } else {
      state.pendingImportPreview = null;
      state.pendingImportMeta = null;
      resetImportConfirmBtn(overlay.querySelector('#aa-import-confirm-btn'));
    }
  });

  overlay.querySelector('#aa-import-file').addEventListener('change', ev => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.loadedImportFileName = file.name;
      overlay.querySelector('#aa-import-text').value = String(reader.result || '');
      const ftag = overlay.querySelector('#aa-import-file-tag');
      if (ftag) {
        ftag.textContent = `已载入：${file.name}`;
        ftag.style.display = 'inline-flex';
      }
      runImportPreview({ collapseRaw: true, scrollIntoView: true });
    };
    reader.readAsText(file, 'utf-8');
    ev.target.value = '';
  });

  const handle_prompt_move_up = async (action, btn, ev) => {
  const idx = Number(btn.getAttribute('data-aa-pidx'));
  const swapIdx = action === 'prompt-move-up' ? idx - 1 : idx + 1;
  if (!Number.isInteger(idx) || swapIdx < 0 || swapIdx >= state.promptItems.length) return;
  const copy = [...state.promptItems];
  const tmp = copy[idx];
  copy[idx] = copy[swapIdx];
  copy[swapIdx] = tmp;
  state.promptItems = copy;
  saveScannerPromptItems(state.promptItems, configStore);
  renderPromptItems();
  flashSaved();
  return;
  };

  const actionHandlers = {
    'patrol-confirm-tavern': async (btn, ev) => {
  if (!state.pendingPatrolConfirm) return;
  state.pendingPatrolConfirm = false;
  state.scannerSettings = normalizeScannerSettings({ ...state.scannerSettings, autoPatrolEnabled: true });
  saveScannerSettings(state.scannerSettings, configStore);
  syncScannerInputs();
  renderPatrolConfirmBar('', false);
  showActionFeedback('ok', '已开启 AI 后台自动巡检（复用酒馆当前 API，每来 1 楼新回复静默扫 1 次，仅亮角标不改写正文）。');
  flashSaved();
  return;
    },
    'patrol-confirm-cancel': async (btn, ev) => {
  state.pendingPatrolConfirm = false;
  renderPatrolConfirmBar('', false);
  return;
    },
    'select-scan-mode': async (btn, ev) => {
  const nextMode = btn.getAttribute('data-aa-mode') === 'custom' ? 'custom' : 'tavern';
  disarmTwoStep('ai-scan-clear-settings');
  const modeEl = overlay.querySelector('#aa-scan-mode');
  if (modeEl) modeEl.value = nextMode;
  state.scannerSettings = normalizeScannerSettings({ ...readScannerDraft(), mode: nextMode });
  saveScannerSettings(state.scannerSettings, configStore);
  syncScannerInputs();
  flashSaved();
  return;
    },
    'ai-scan-fetch-models': async (btn, ev) => {
  state.scannerSettings = readScannerDraft();
  saveScannerSettings(state.scannerSettings, configStore);
  const msgEl = overlay.querySelector('#aa-model-fetch-msg');
  const fetchBtn = overlay.querySelector('#aa-btn-fetch-models');
  if (state.modelsFetchAbort) {
    try {
      state.modelsFetchAbort.abort();
    } catch {
      // ignore
    }
  }
  state.modelsFetchAbort = typeof AbortController === 'function' ? new AbortController() : null;
  if (fetchBtn) {
    fetchBtn.disabled = true;
    fetchBtn.textContent = '获取中…';
  }
  if (msgEl) {
    msgEl.style.color = '#bfdbfe';
    msgEl.textContent = '正在拉取模型列表…';
  }
  try {
    const res = await fetchOpenAiModels({
      apiUrl: state.scannerSettings.apiUrl,
      apiKey: state.scannerSettings.apiKey,
      env,
      fetchImpl: customEnv && typeof customEnv.fetch === 'function' ? customEnv.fetch : null,
      signal: state.modelsFetchAbort ? state.modelsFetchAbort.signal : null
    });
    if (!overlay.isConnected) return;
    state.fetchedModels = res.models || [];
    state.modelFilterKeyword = '';
    const filterEl = overlay.querySelector('#aa-model-filter');
    if (filterEl) filterEl.value = '';
    if (state.fetchedModels.length === 0) {
      state.modelPickerOpen = false;
      renderModelPicker();
      if (msgEl) {
        msgEl.style.color = '#fde68a';
        msgEl.textContent = '接口返回了空模型列表，请直接手动输入模型名。';
      }
    } else {
      state.modelPickerOpen = true;
      renderModelPicker();
      if (msgEl) {
        const viaText =
          res.via === 'tavern-getModelList'
            ? '经酒馆助手免跨域'
            : res.via === 'tavern-proxy'
              ? '经酒馆 /proxy/'
              : '浏览器直连';
        msgEl.style.color = '#6ee7b7';
        msgEl.textContent = `已获取 ${state.fetchedModels.length} 个可用模型（${viaText}），点选即可填入。`;
      }
    }
  } catch (e) {
    if (!overlay.isConnected) return;
    state.modelPickerOpen = false;
    renderModelPicker();
    if (msgEl) {
      msgEl.style.color = '#fca5a5';
      msgEl.textContent = e && e.message ? e.message : String(e);
    }
  } finally {
    state.modelsFetchAbort = null;
    if (fetchBtn && fetchBtn.isConnected) {
      fetchBtn.disabled = false;
      fetchBtn.textContent = '获取模型';
    }
  }
  return;
    },
    'ai-scan-pick-model': async (btn, ev) => {
  const pickedModel = String(btn.getAttribute('data-aa-model') || '').trim();
  if (!pickedModel) return;
  const modelEl = overlay.querySelector('#aa-scan-model');
  if (modelEl) modelEl.value = pickedModel;
  state.scannerSettings = normalizeScannerSettings({ ...readScannerDraft(), model: pickedModel });
  saveScannerSettings(state.scannerSettings, configStore);
  state.modelPickerOpen = false;
  renderModelPicker();
  syncScannerInputs();
  flashSaved();
  return;
    },
    'ai-scan-close-models': async (btn, ev) => {
  state.modelPickerOpen = false;
  renderModelPicker();
  return;
    },
    'prompt-toggle-expand': async (btn, ev) => {
  const pid = String(btn.getAttribute('data-aa-pid') || '');
  if (!pid) return;
  if (state.expandedPromptIds.has(pid)) state.expandedPromptIds.delete(pid);
  else state.expandedPromptIds.add(pid);
  renderPromptItems();
  return;
    },
    'prompt-move-up': (btn, ev) => handle_prompt_move_up('prompt-move-up', btn, ev),
    'prompt-move-down': (btn, ev) => handle_prompt_move_up('prompt-move-down', btn, ev),
    'prompt-delete': async (btn, ev) => {
  const idx = Number(btn.getAttribute('data-aa-pidx'));
  if (!Number.isInteger(idx) || !state.promptItems[idx]) return;
  const target = state.promptItems[idx];
  state.expandedPromptIds.delete(target.id);
  state.promptItems = state.promptItems.filter((_, i) => i !== idx);
  saveScannerPromptItems(state.promptItems, configStore);
  renderPromptItems();
  setPromptMsg('info', `已删除提示词条目「${target.title}」（可随时点「恢复默认」找回）。`);
  flashSaved();
  return;
    },
    'prompt-add': async (btn, ev) => {
  if (state.promptItems.length >= 50) {
    setPromptMsg('warn', '提示词条目数量已达上限（50 条）。');
    return;
  }
  const newItem = {
    id: `aa_p_custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: `自定义条目 ${state.promptItems.length + 1}`,
    role: 'system',
    content: '',
    enabled: true
  };
  state.promptItems = [...state.promptItems, newItem];
  state.expandedPromptIds.add(newItem.id);
  saveScannerPromptItems(state.promptItems, configStore);
  renderPromptItems();
  setPromptMsg('ok', '已新建提示词条目并展开编辑。');
  flashSaved();
  return;
    },
    'prompt-import': async (btn, ev) => {
  overlay.querySelector('#aa-prompt-import-file')?.click?.();
  return;
    },
    'prompt-export': async (btn, ev) => {
  const payload = exportScannerPromptsData(state.promptItems);
  const ok = triggerDownloadJson(doc, payload, 'anti-archaic-prompts.json');
  setPromptMsg(ok ? 'ok' : 'warn', ok ? '已导出提示词条目文件（绝不含 API 密钥）。' : '当前环境不支持直接下载文件。');
  return;
    },
    'prompt-reset': async (btn, ev) => {
  armTwoStep('prompt-reset', btn, '恢复默认', '再次点击确认还原', () => {
    const res = resetScannerPromptItems(configStore);
    state.promptItems = res.items;
    state.expandedPromptIds.clear();
    renderPromptItems();
    if (res.saved) {
      setPromptMsg('ok', '已恢复为内置 6 条默认提示词（后续将自动跟随版本升级）。');
      flashSaved();
    } else {
      setPromptMsg('err', '本地存储写入失败，已仅在当前页面恢复内置默认提示词。');
    }
  });
  return;
    },
    'prompt-preview': async (btn, ev) => {
  state.promptPreviewVisible = !state.promptPreviewVisible;
  renderPromptPreview();
  return;
    },
    'ai-scan-save-settings': async (btn, ev) => {
  disarmTwoStep('ai-scan-clear-settings');
  state.scannerSettings = readScannerDraft();
  const saved = saveScannerSettings(state.scannerSettings, configStore);
  syncScannerInputs();
  if (saved.saved) {
    views.setScanStatus('ok', '扫描接口配置已保存到本机浏览器独立存储（导出配置绝不包含 API Key）。');
    flashSaved();
  } else {
    views.setScanStatus('warn', `接口配置仅临时生效（写入本机存储失败：${saved.error || '未知错误'}）。`);
  }
  return;
    },
    'ai-scan-clear-settings': async (btn, ev) => {
  armTwoStep('ai-scan-clear-settings', btn, '清空本机 Key', '再次点击确认清空', () => {
    const cleared = clearScannerSettings(configStore);
    state.scannerSettings = cleared.settings;
    syncScannerInputs();
    views.setScanStatus('info', '已清空本机保存的独立 API 地址、模型与 Key，并切回「复用酒馆当前 API」。');
  });
  return;
    },
    'check-update': async (btn, ev) => {
  await runUpdateCheck(true);
  return;
    },
    'toggle-rule-diff': async (btn, ev) => {
  state.expandedRuleDiff = !state.expandedRuleDiff;
  renderUpdateStatus(rt.lastUpdateInfo);
  return;
    },
    'copy-update-import': async (btn, ev) => {
  if (!rt.lastUpdateInfo || !rt.lastUpdateInfo.importSnippet) return;
  const snippet = rt.lastUpdateInfo.importSnippet;
  try {
    const clip = doc.defaultView?.navigator?.clipboard || (typeof navigator !== 'undefined' ? navigator.clipboard : null);
    if (clip && typeof clip.writeText === 'function') {
      await clip.writeText(snippet);
      notify('success', `已复制最新 import 代码`);
    } else {
      clearPendingImportPreview({ hidePreview: true });
      setImportRawVisible(true);
      overlay.querySelector('#aa-import-text').value = snippet;
      notify('info', '已将新版 import 代码填入下方文本框，可手动复制');
    }
  } catch {
    clearPendingImportPreview({ hidePreview: true });
    setImportRawVisible(true);
    overlay.querySelector('#aa-import-text').value = snippet;
    notify('info', '剪贴板不可用，已将新版 import 代码填入下方文本框');
  }
  return;
    },
    'hot-reload-update': async (btn, ev) => {
  if (btn.disabled || !rt.lastUpdateInfo || !rt.lastUpdateInfo.moduleUrl) return;
  const targetRef = rt.lastUpdateInfo.targetRef || 'main';
  if (parseSemver(targetRef) && compareSemver(targetRef, SCRIPT_VERSION) <= 0) {
    notify('warning', `目标版本 ${targetRef} 不高于当前版本 ${SCRIPT_VERSION}，已阻止降级热加载`);
    return;
  }
  btn.disabled = true;
  try {
    // 先拉取源码做安全验身，国内四节点 jsDelivr 轮询 + 节点记忆，杜绝 CDN 返回史前无版本缓存或旧版脚本
    const candidateUrls = buildCdnCandidateUrls('dist/anti-archaic.js', targetRef, {
      repo: VERSION_REPO,
      preferredHost: loadPreferredCdnHost(),
      primaryUrl: rt.lastUpdateInfo.moduleUrl
    });
    let verifiedCode = null;
    let verifiedUrl = null;
    let lastRejectMsg = '';
    for (const candidate of candidateUrls) {
      try {
        const fetched = await fetchTextWithTimeout(`${candidate}?t=${Date.now()}`, 8000);
        if (!fetched.ok) {
          lastRejectMsg = `HTTP ${fetched.status}`;
          continue;
        }
        const code = fetched.text;
        const check = validateHotReloadSource(code, SCRIPT_VERSION);
        if (check.ok) {
          verifiedCode = code;
          verifiedUrl = candidate;
          rememberPreferredCdnHost(candidate);
          break;
        }
        lastRejectMsg = check.message;
      } catch (err) {
        lastRejectMsg = err && err.message ? err.message : String(err);
      }
    }
    if (rt.destroyed) return;
    if (!verifiedCode) {
      notify('warning', `热加载已拦截：${lastRejectMsg || '所有源均未通过新版脚本验身'}`);
      return;
    }

    persistSessionState();
    // 绝不把 raw.githubusercontent.com 持久化进 ES Module import，避免刷新后触发 MIME 拦截
    const persistModuleUrl = pickPersistableModuleUrl(verifiedUrl, rt.lastUpdateInfo.moduleUrl, targetRef, VERSION_REPO);

    // 先清理旧模态框，避免 updateScriptTreesWith 触发宿主立刻重建脚本 iframe 时在顶层页面留下死掉的全屏遮罩
    closePanel();

    const persistRes = await persistScriptUpdate(persistModuleUrl, { fullSource: verifiedCode });
    if (rt.destroyed) {
      if (persistRes.reason !== 'destroyed' && persistRes.reason !== 'no-script-api') {
        notify('success', `已更新并固定新版 @${targetRef}`);
      }
      return;
    }

    let loaded = false;
    const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    const URLApi = win?.URL || (typeof URL !== 'undefined' ? URL : null);
    const BlobCtor = win?.Blob || (typeof Blob !== 'undefined' ? Blob : null);
    if (URLApi && BlobCtor) {
      const blobUrl = URLApi.createObjectURL(new BlobCtor([verifiedCode], { type: 'text/javascript' }));
      try {
        await import(blobUrl);
        loaded = true;
      } catch {
        // 宿主 CSP 限制 blob: import 时，仅当已通过验身的源本身是 jsDelivr 时才尝试直接 import
      } finally {
        try {
          URLApi.revokeObjectURL(blobUrl);
        } catch {
          // ignore
        }
      }
    }
    if (!loaded) {
      const isVerifiedJsDelivr =
        typeof verifiedUrl === 'string' && /^https:\/\/(?:[a-z0-9-]+\.)?jsdelivr\.net\/gh\//i.test(verifiedUrl);
      if (!isVerifiedJsDelivr) {
        throw new Error('宿主 CSP 禁止 blob: 加载且 CDN 源未通过新版验身，请刷新页面或点「复制新版 import 代码」');
      }
      await import(`${verifiedUrl.replace(/[?#].*$/, '')}?t=${Date.now()}`);
    }
    const nextApi = !customEnv ? (g[GLOBAL_KEY] || (hostGlobal ? hostGlobal[GLOBAL_KEY] : null)) : null;
    if (nextApi && nextApi !== rt.api && typeof nextApi.openPanel === 'function') {
      nextApi.openPanel('io');
    }
    if (persistRes.updated) {
      notify('success', `已更新并固定新版 @${targetRef}（已写入酒馆脚本，刷新页面不会回退）`);
    } else {
      notify('warning', `已热加载新版 @${targetRef}，但未能自动修改宿主脚本内容，刷新前请点「复制新版 import 代码」手动更新`);
    }
  } catch (e) {
    notify('warning', `热加载失败：${e && e.message ? e.message : String(e)}`);
  } finally {
    if (btn.isConnected) btn.disabled = false;
  }
  return;
    },
    'sync-host-script': async (btn, ev) => {
  if (btn.disabled) return;
  const selfSem = parseSemver(SCRIPT_VERSION);
  if (!selfSem) return;
  btn.disabled = true;
  const canonicalSelfUrl = `https://gcore.jsdelivr.net/gh/${VERSION_REPO}@${selfSem.normalized}/dist/anti-archaic.js`;
  try {
    // 若宿主保存的是内嵌完整源码，尝试拉取当前正式版源码一并替换；若为 URL 形式则直接改写 URL
    let selfFullSource = null;
    let needsInlineSource = false;
    const scan = await scanHostScopes(canonicalSelfUrl, {
      onlyIfOlderThan: selfSem.normalized,
      detectOnly: true
    });
    if (rt.destroyed) return;
    if (scan.anyChanged && scan.modes.includes('inline')) {
      needsInlineSource = true;
      const fetchCandidates = buildCdnCandidateUrls('dist/anti-archaic.js', selfSem.normalized, {
        repo: VERSION_REPO,
        preferredHost: loadPreferredCdnHost(),
        primaryUrl: canonicalSelfUrl
      });
      for (const u of fetchCandidates) {
        try {
          const fetched = await fetchTextWithTimeout(`${u}?t=${Date.now()}`, 8000);
          if (!fetched.ok) continue;
          const txt = fetched.text;
          const m = /\bexport\s+const\s+SCRIPT_VERSION\s*=\s*['"]([^'"]+)['"]/.exec(txt);
          if (m && parseSemver(m[1])?.normalized === selfSem.normalized && txt.includes('__ANTI_ARCHAIC_HELPER__')) {
            selfFullSource = txt;
            rememberPreferredCdnHost(u);
            break;
          }
        } catch {
          // ignore
        }
      }
    }
    if (rt.destroyed) return;
    if (needsInlineSource && !selfFullSource) {
      notify('warning', '宿主为内嵌源码模式，但拉取当前版本源码失败，请稍后重试或复制加载代码手动替换');
      return;
    }

    closePanel();
    const res = await persistScriptUpdate(canonicalSelfUrl, {
      fullSource: selfFullSource,
      onlyIfOlderThan: selfSem.normalized
    });
    if (rt.destroyed) {
      if (res.reason !== 'destroyed' && res.reason !== 'no-script-api') {
        notify('success', `已将宿主脚本固定为 ${selfSem.normalized}，刷新页面不再回退`);
      }
      return;
    }
    openPanel('io');
    notify(
      res.updated ? 'success' : 'warning',
      res.updated
        ? `已将宿主脚本固定为 ${selfSem.normalized}，刷新页面不再回退`
        : '未找到可自动更新的旧版脚本项，请复制加载代码手动替换'
    );
  } finally {
    if (btn.isConnected) btn.disabled = false;
  }
  return;
    },
    'export-file': async (btn, ev) => {
  syncConfigFromStorage();
  const payload = exportConfigData(rt.config);
  const ok = triggerDownloadJson(doc, payload, 'anti-archaic-helper-config.json');
  notify(ok ? 'success' : 'warning', ok ? '已导出配置文件 (.json)' : '当前环境不支持直接下载，请使用复制功能');
  return;
    },
    'export-copy': async (btn, ev) => {
  syncConfigFromStorage();
  const payload = exportConfigData(rt.config);
  const text = JSON.stringify(payload, null, 2);
  try {
    const clip = doc.defaultView?.navigator?.clipboard || (typeof navigator !== 'undefined' ? navigator.clipboard : null);
    if (clip && typeof clip.writeText === 'function') {
      await clip.writeText(text);
      notify('success', '已复制配置 JSON 到剪贴板');
    } else {
      clearPendingImportPreview({ hidePreview: true });
      setImportRawVisible(true);
      overlay.querySelector('#aa-import-text').value = text;
      notify('info', '已将导出 JSON 填入下方文本框，可手动复制');
    }
  } catch {
    clearPendingImportPreview({ hidePreview: true });
    setImportRawVisible(true);
    overlay.querySelector('#aa-import-text').value = text;
    notify('info', '剪贴板不可用，已将导出 JSON 填入下方文本框');
  }
  return;
    },
    'pick-import-file': async (btn, ev) => {
  overlay.querySelector('#aa-import-file').click();
  return;
    },
    'toggle-import-raw': async (btn, ev) => {
  const wrap = overlay.querySelector('#aa-import-raw-wrap');
  const nextVis = !wrap || wrap.style.display === 'none';
  setImportRawVisible(nextVis);
  if (nextVis) overlay.querySelector('#aa-import-text')?.focus?.();
  return;
    },
    'import-preview': async (btn, ev) => {
  runImportPreview({ collapseRaw: true, scrollIntoView: true });
  return;
    },
    'import-confirm': async (btn, ev) => {
  if (btn.disabled || !state.pendingImportPreview || !state.pendingImportMeta) return;
  if (syncConfigFromStorage()) {
    notify('info', '检测到本地配置已更新，已自动刷新差异预览，请重新核对后再确认');
    return;
  }
  const executeImportConfirm = () => {
    if (!state.pendingImportPreview || !state.pendingImportMeta) return;
    let s = state.pendingImportPreview.summary;
    let saveRes = null;
    try {
      saveRes = mutateConfig(latest => {
        const res = importConfigData(state.pendingImportMeta.rawText, latest, { mode: state.pendingImportMeta.mode });
        s = res.summary;
        return res.config;
      });
    } catch (e) {
      notify('warning', e && e.message ? e.message : String(e));
      return;
    }
    clearPendingImportPreview({ hidePreview: true });
    overlay.querySelector('#aa-import-text').value = '';
    state.customBatchMode = false;
    state.customSelectedIds.clear();
    views.syncGeneralInputs();
    views.resetCustomForm();
    state.editingBuiltinName = null;
    renderAll();
    const msgBox = overlay.querySelector('#aa-import-msg');
    if (saveRes && saveRes.saved) {
      msgBox.style.color = '#6ee7b7';
      const switchNotes = `${rt.config.builtinEnabled ? '' : '内置已总关 ｜ '}${rt.config.customEnabled ? '' : '自定义已总关 ｜ '}`;
      msgBox.textContent = `导入已生效（${switchNotes}白名单 ${s.whitelistCount} 个 ｜ 停用内置 ${s.disabledCount} 条 ｜ 改写内置 ${s.overrideCount} 条 ｜ 自定义 ${s.customRuleCount} 条 ｜ 附加方案 ${s.schemeCount || 0} 个）`;
      notify('success', '配置导入成功');
    } else {
      msgBox.style.color = '#fde68a';
      msgBox.textContent = '配置已临时应用于当前页面，但写入本地存储失败，刷新后将无法保留（建议导出 JSON 备份）。';
    }
  };

  if (state.pendingImportMeta.mode === 'replace') {
    const defaultLabel = state.pendingImportMeta.confirmLabel || btn.textContent || '覆盖现有配置';
    armTwoStep('import-replace-confirm', btn, defaultLabel, '再次点击确认覆盖现有配置', executeImportConfirm);
  } else {
    executeImportConfirm();
  }
  return;
    },
    'reset-all': async (btn, ev) => {
  armTwoStep('reset-all', btn, '恢复出厂默认设置', '再次点击确认重置', () => {
    bgPatrolState.chatEpoch++;
    clearBgPatrol({ abortOnly: true });
    rt.cancelQuarantineReview({ silent: true });
    if (typeof rt.cancelManualScan === 'function') {
      rt.cancelManualScan({ silent: true, clearResults: true });
    }
    const res = mutateConfig(() => DEFAULT_CONFIG);
    clearPatrolPool(configStore);
    state.editingQuarantineId = null;
    state.activeCustomSchemeId = '';
    state.customBatchMode = false;
    state.customSelectedIds.clear();
    views.closeSchemeInlineForm();
    views.syncGeneralInputs();
    views.resetCustomForm({ collapse: true });
    views.resetCustomSearch();
    state.editingBuiltinName = null;
    state.expandedHistoryRule = null;
    renderAll();
    if (state.pendingImportPreview || twoStep.isArmed('import-replace-confirm')) {
      disarmTwoStep('import-replace-confirm');
      if (state.pendingImportPreview) runImportPreview({ collapseRaw: false, scrollIntoView: false });
    }
    btn.textContent = '恢复出厂默认设置';
    btn.classList.remove('arming');
    if (res.saved) {
      notify('success', '已恢复出厂默认设置并清空待审隔离区');
    }
  });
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
