// 酒馆助手设置面板主壳：维护共享状态、视口自适应、顶栏导航、跨 Tab 调度与清理生命周期
import {
  RULE_COUNT,
  PANEL_ID,
  BUILTIN_MAP,
  DEFAULT_SCANNER_PROMPT_REV,
  DEFAULT_SCANNER_PROMPT_UPDATE_NOTE,
  escHtml
} from '../constants.js';
import {
  createTwoStepController,
  iterCustomRules
} from '../config.js';
import {
  loadScannerPromptItems,
  loadScannerSettings,
  resetScannerPromptItems,
  markScannerPromptRevSeen,
  hasPendingScannerPromptUpgrade
} from '../ai-config.js';
import {
  loadPatrolPool
} from '../ai-scanner.js';
import {
  getUiDocument
} from '../env.js';
import { PANEL_ICONS, buildPanelHtml } from './panel-template.js';
import { setupGeneralTab } from './tab-general.js';
import { setupBuiltinTab } from './tab-builtin.js';
import { setupCustomTab } from './tab-custom.js';
import { setupMistakeTab } from './tab-mistake.js';
import { setupAiTab } from './tab-ai.js';
import { setupSettingsTab } from './tab-settings.js';

export function openTavernPanel(rt, initialTab = 'general') {
  const {
    configStore,
    historyList,
    syncConfigFromStorage,
    closePanel
  } = rt;
  const doc = getUiDocument();
  if (!doc) return false;
  closePanel({ reopening: true });
  syncConfigFromStorage();

  const state = {
    activeTab: initialTab,
    lastMainTab: initialTab === 'settings' ? 'general' : initialTab,
    builtinSearch: '',
    builtinFilter: 'all',
    customSearch: '',
    customFilter: 'all',
    activeCustomSchemeId: '',
    schemeInlineMode: '',
    customBatchMode: false,
    customSelectedIds: new Set(),
    customMoveTargetId: '',
    lastRenderedCustomMatchedIds: [],
    lastRenderedGroupIdsMap: new Map(),
    editingBuiltinName: null,
    expandedHistoryRule: null,
    editingCustomId: null,
    quarantineCollapsed: false,
    editingQuarantineId: null,
    scannerSettings: loadScannerSettings(configStore),
    promptItems: loadScannerPromptItems(configStore),
    expandedPromptIds: new Set(),
    promptPreviewVisible: false,
    fetchedModels: [],
    modelPickerOpen: false,
    modelFilterKeyword: '',
    modelsFetchAbort: null,
    expandedAiGroups: new Set(),
    scanSourceSeq: 0,
    pendingPatrolConfirm: false,
    mistakeInputTimer: null,
    expandedLogMessageId: null,
    expandedRuleDiff: false,
    cachedOlderHost: null,
    pendingImportPreview: null,
    pendingImportMeta: null,
    lastSuspects: [],
    lastAnalysis: null,
    loadedDiffBase: null,
    lastDiffSegments: [],
    mistakePreviewMode: 'auto',
    loadedImportFileName: '',
    savedPillTimer: null,
    actionFeedbackTimer: null
  };

  const twoStep = createTwoStepController();
  const disarmTwoStep = key => twoStep.disarm(key);
  const armTwoStep = (key, btn, defaultText, armedText, onConfirm, opts) =>
    twoStep.arm(key, btn, defaultText, armedText, onConfirm, opts);

  const overlay = doc.createElement('div');
  overlay.id = PANEL_ID;
  overlay.style.cssText =
    'position:fixed !important;top:0 !important;left:0 !important;right:0 !important;bottom:0 !important;width:100vw !important;height:100dvh !important;margin:0 !important;transform:none !important;z-index:2147483000 !important;background:rgba(5,8,15,0.72) !important;backdrop-filter:blur(8px) !important;-webkit-backdrop-filter:blur(8px) !important;display:flex !important;align-items:center !important;justify-content:center !important;padding:14px !important;overflow:hidden !important;box-sizing:border-box !important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",system-ui,sans-serif !important;color:#edf2f7 !important;-webkit-font-smoothing:antialiased !important;';

  const uiWin = doc.defaultView || (typeof window !== 'undefined' ? window : null);
  const syncViewportBounds = () => {
    if (!overlay.isConnected || !uiWin) return;
    const vv = uiWin.visualViewport;
    const w = Math.round(vv ? vv.width : uiWin.innerWidth || 0);
    const h = Math.round(vv ? vv.height : uiWin.innerHeight || 0);
    const top = Math.round(vv ? vv.offsetTop : 0);
    const left = Math.round(vv ? vv.offsetLeft : 0);
    if (w > 0 && h > 0) {
      overlay.style.setProperty('top', `${top}px`, 'important');
      overlay.style.setProperty('left', `${left}px`, 'important');
      overlay.style.setProperty('width', `${w}px`, 'important');
      overlay.style.setProperty('height', `${h}px`, 'important');
    }
    const isMobile = w > 0 && w <= 720;
    overlay.classList.toggle('aa-mobile', isMobile);
    overlay.style.setProperty('padding', isMobile ? '0px' : '14px', 'important');
    overlay.style.setProperty('align-items', isMobile ? 'stretch' : 'center', 'important');
  };

  const ic = PANEL_ICONS;
  overlay.innerHTML = buildPanelHtml();
  const views = {};

  const flashSaved = () => {
    const pill = overlay.querySelector('#aa-saved-pill');
    if (!pill) return;
    pill.classList.add('show');
    if (state.savedPillTimer) clearTimeout(state.savedPillTimer);
    state.savedPillTimer = setTimeout(() => {
      if (pill && pill.isConnected) pill.classList.remove('show');
    }, 1600);
  };

  const showActionFeedback = (tone, message) => {
    if (!overlay || !overlay.isConnected) return;
    const box = overlay.querySelector('#aa-action-feedback');
    if (!box) return;
    const palette = {
      ok: { color: '#6ee7b7', border: 'rgba(52,211,153,0.34)', bg: 'rgba(52,211,153,0.1)' },
      warn: { color: '#fde68a', border: 'rgba(251,191,36,0.36)', bg: 'rgba(251,191,36,0.1)' },
      info: { color: '#bfdbfe', border: 'rgba(91,140,255,0.32)', bg: 'rgba(91,140,255,0.1)' }
    }[tone] || { color: '#cbd5e1', border: 'rgba(148,163,184,0.28)', bg: 'rgba(255,255,255,0.04)' };
    box.style.display = 'block';
    box.style.color = palette.color;
    box.style.borderColor = palette.border;
    box.style.background = palette.bg;
    box.textContent = message;
    if (state.actionFeedbackTimer) clearTimeout(state.actionFeedbackTimer);
    state.actionFeedbackTimer = setTimeout(() => {
      if (box && box.isConnected) box.style.display = 'none';
    }, 5500);
  };

  const syncMasterToggleBtn = (btn, enabled, offLabel, onLabel) => {
    if (!btn) return;
    btn.textContent = enabled ? offLabel : onLabel;
    btn.classList.toggle('danger', enabled);
    btn.classList.toggle('primary', !enabled);
  };

  const renderPromptUpgradeBanner = () => {
    const banner = overlay.querySelector('#aa-prompt-upgrade-banner');
    if (!banner) return;
    if (
      (rt.dismissedScannerPromptRev || 0) >= DEFAULT_SCANNER_PROMPT_REV ||
      !hasPendingScannerPromptUpgrade(configStore)
    ) {
      banner.style.display = 'none';
      banner.innerHTML = '';
      return;
    }
    banner.style.display = 'block';
    banner.innerHTML = `<div class="aa-row" style="justify-content:space-between;gap:10px;align-items:center;">
      <span><b>内置 AI 扫描提示词已更新</b>（${escHtml(DEFAULT_SCANNER_PROMPT_UPDATE_NOTE)}），检测到你曾自定义过提示词，是否替换为新版默认？</span>
      <div class="aa-row" style="gap:6px;flex-wrap:wrap;">
        <button type="button" class="aa-btn sm primary" data-aa-action="prompt-upgrade-apply">替换为新版默认</button>
        <button type="button" class="aa-btn sm" data-aa-action="prompt-upgrade-keep">保留我的自定义</button>
      </div>
    </div>`;
  };

  const renderHeaderAndTabs = () => {
    const disabledCount = rt.config.disabledRules.filter(name => BUILTIN_MAP.has(name)).length;
    const overrideCount = Object.keys(rt.config.ruleOverrides).filter(name => BUILTIN_MAP.has(name)).length;
    const activeBuiltin = rt.config.builtinEnabled ? RULE_COUNT - disabledCount : 0;
    const allCustomCount = iterCustomRules(rt.config, { enabledOnly: false }).length;
    const activeCustom = iterCustomRules(rt.config, { enabledOnly: true }).length;
    const builtinSummary = rt.config.builtinEnabled
      ? `内置 ${activeBuiltin}/${RULE_COUNT}`
      : `内置 已全关(0/${RULE_COUNT})`;
    const customSummary = rt.config.customEnabled
      ? `自定义 ${activeCustom}`
      : `自定义 已全关(0/${allCustomCount})`;
    overlay.querySelector('#aa-summary-badge').textContent =
      `${rt.config.enabled ? '生效中' : '已暂停'} · 共 ${activeBuiltin + activeCustom} 条（${builtinSummary} · ${customSummary} · 改写 ${overrideCount} · 白名单 ${rt.config.whitelist.length}）`;
    const builtinCntEl = overlay.querySelector('#aa-tab-builtin-cnt');
    if (builtinCntEl) {
      builtinCntEl.textContent = rt.config.builtinEnabled ? String(RULE_COUNT) : '已关';
      builtinCntEl.classList.toggle('off', !rt.config.builtinEnabled);
    }
    const customCntEl = overlay.querySelector('#aa-tab-custom-cnt');
    if (customCntEl) {
      customCntEl.textContent = rt.config.customEnabled ? String(allCustomCount) : '已关';
      customCntEl.classList.toggle('off', !rt.config.customEnabled);
    }

    const patrolCnt = loadPatrolPool(configStore).length;
    const patrolCntEl = overlay.querySelector('#aa-tab-patrol-cnt');
    if (patrolCntEl) {
      patrolCntEl.style.display = patrolCnt > 0 ? 'inline-flex' : 'none';
      patrolCntEl.textContent = patrolCnt > 0 ? `+${patrolCnt}` : '';
      patrolCntEl.title = rt.quarantineReviewState && rt.quarantineReviewState.running
        ? 'AI 挑选正在后台进行中'
        : '';
    }

    const scanCntEl = overlay.querySelector('#aa-tab-scan-cnt');
    if (scanCntEl) {
      const ms = rt.manualScanState;
      const isScanRunning = Boolean(ms && ms.running);
      const scanCandCnt = ms && Array.isArray(ms.candidates) ? ms.candidates.length : 0;
      if (isScanRunning) {
        scanCntEl.style.display = 'inline-flex';
        scanCntEl.textContent = '扫描中';
        scanCntEl.classList.add('running');
        scanCntEl.title = 'AI 手动扫描正在后台进行中';
      } else if (scanCandCnt > 0) {
        scanCntEl.style.display = 'inline-flex';
        scanCntEl.textContent = String(scanCandCnt);
        scanCntEl.classList.remove('running');
        scanCntEl.title = `有 ${scanCandCnt} 条已扫描候选待处理`;
      } else {
        scanCntEl.style.display = 'none';
        scanCntEl.textContent = '';
        scanCntEl.classList.remove('running');
        scanCntEl.title = '';
      }
    }

    const settingsBtn = overlay.querySelector('#aa-btn-settings');
    if (settingsBtn) {
      settingsBtn.classList.toggle('active', state.activeTab === 'settings');
    }

    const flowBanner = overlay.querySelector('#aa-tune-flow-banner');
    if (flowBanner) {
      if (rt.config.builtinEnabled) {
        flowBanner.style.borderColor = 'rgba(91,140,255,0.34)';
        flowBanner.style.background = 'rgba(91,140,255,0.08)';
        flowBanner.style.color = '#dbeafe';
        flowBanner.innerHTML = `<div class="aa-row" style="justify-content:space-between;">
          <span><b>当前流派：内置 ${RULE_COUNT} 条打底 + AI 补漏</b>（适合省心开箱，扫前自动预清洗已有规则）</span>
          <button type="button" class="aa-btn sm" data-aa-action="toggle-all-builtin">切纯 AI 极窄流（关闭内置）</button>
        </div>`;
      } else {
        flowBanner.style.borderColor = 'rgba(52,211,153,0.34)';
        flowBanner.style.background = 'rgba(52,211,153,0.08)';
        flowBanner.style.color = '#d1fae5';
        flowBanner.innerHTML = `<div class="aa-row" style="justify-content:space-between;">
          <span><b>当前流派：纯 AI 极窄养成流</b>（全部内置已关闭，扫到内置已有词也会正常收集进隔离区）</span>
          <button type="button" class="aa-btn sm primary" data-aa-action="toggle-all-builtin">恢复内置打底</button>
        </div>`;
      }
    }

    overlay.querySelectorAll('.aa-tab').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-aa-tab') === state.activeTab);
    });
    overlay.querySelectorAll('.aa-sec').forEach(sec => {
      sec.classList.toggle('active', sec.getAttribute('data-aa-sec') === state.activeTab);
    });
    renderPromptUpgradeBanner();
  };

  const renderAll = ({ skipBuiltin = false } = {}) => {
    renderHeaderAndTabs();
    views.renderHistory();
    if (!skipBuiltin) views.renderBuiltinList();
    views.renderQuarantineBox();
    views.renderCustomList();
    views.renderUpdateStatus(rt.lastUpdateInfo);
    views.refreshLoadedMistakePreview();
  };

  const ctx = {
    rt,
    doc,
    overlay,
    ic,
    state,
    views,
    twoStep,
    disarmTwoStep,
    armTwoStep,
    flashSaved,
    showActionFeedback,
    syncMasterToggleBtn,
    renderHeaderAndTabs,
    renderPromptUpgradeBanner,
    renderAll
  };

  const tabs = [
    setupGeneralTab(ctx),
    setupBuiltinTab(ctx),
    setupCustomTab(ctx),
    setupMistakeTab(ctx),
    setupAiTab(ctx),
    setupSettingsTab(ctx)
  ];

  rt.activePanelSyncHistory = () => {
    if (!overlay.isConnected) return;
    views.renderHistory();
    if (typeof views.renderMistakeRecentHits === 'function') {
      views.renderMistakeRecentHits();
    }
  };

  rt.activePanelSyncScanner = () => {
    const activeEl = doc.activeElement;
    const isEditingScanner = Boolean(
      activeEl &&
      overlay.contains(activeEl) &&
      (['aa-scan-api-url', 'aa-scan-api-key', 'aa-scan-model', 'aa-scan-reasoning-effort', 'aa-scan-extra-note'].includes(activeEl.id) ||
        (activeEl.classList &&
          (activeEl.classList.contains('aa-prompt-title-input') || activeEl.classList.contains('aa-prompt-content-input'))))
    );
    if (!isEditingScanner) {
      state.scannerSettings = loadScannerSettings(configStore);
      state.promptItems = loadScannerPromptItems(configStore);
      views.syncScannerInputs();
      views.renderPromptItems();
    }
    renderPromptUpgradeBanner();
  };

  rt.activePanelSyncPatrol = (opts = null) => {
    if (!overlay.isConnected) return;
    renderHeaderAndTabs();
    const activeEl = doc.activeElement;
    if (activeEl && overlay.contains && overlay.contains(activeEl) && activeEl.classList?.contains('aa-q-edit-input')) {
      return;
    }
    views.renderQuarantineBox();
    if (opts && opts.flash) {
      flashSaved();
    }
  };

  rt.activePanelSyncManualScan = (opts = null) => {
    if (!overlay.isConnected) return;
    renderHeaderAndTabs();
    if (typeof views.syncManualScanUi === 'function') {
      views.syncManualScanUi(opts || {});
    }
  };

  views.syncGeneralInputs();

  views.syncScannerInputs();

  views.renderPromptItems();

  if (typeof views.hydrateManualScanFromRuntime === 'function') {
    views.hydrateManualScanFromRuntime();
  }

  renderAll();

  let panelSyncingFromStorage = false;

  rt.activePanelSyncUi = () => {
    if (panelSyncingFromStorage) return;
    panelSyncingFromStorage = true;
    try {
      const activeEl = doc.activeElement;
      const isEditingBuiltinInput = Boolean(
        activeEl &&
        overlay.contains(activeEl) &&
        activeEl.classList &&
        (activeEl.classList.contains('aa-bi-regex') || activeEl.classList.contains('aa-bi-replace'))
      );
      if (state.editingCustomId && !iterCustomRules(rt.config, { enabledOnly: false }).some(e => e.rule.id === state.editingCustomId)) {
        views.resetCustomForm({ collapse: false });
      }
      views.syncGeneralInputs();
      renderAll({ skipBuiltin: isEditingBuiltinInput });
      if (state.pendingImportPreview || twoStep.isArmed('import-replace-confirm')) {
        disarmTwoStep('import-replace-confirm');
        if (state.pendingImportPreview && typeof views.runImportPreview === 'function') {
          views.runImportPreview({ collapseRaw: false, scrollIntoView: false });
        }
      }
    } finally {
      panelSyncingFromStorage = false;
    }
  };

  if (rt.configLoadCorrupted) {
    showActionFeedback('warn', '检测到本地配置 JSON 损坏，已自动备份至浏览器存储并暂时载入默认设置。');
  }

  views.runUpdateCheck(false);

  const closePanelByUser = () => {
    closePanel();
  };

  overlay.addEventListener('click', async ev => {
    if (ev.target === overlay) {
      closePanelByUser();
      return;
    }

    const tabBtn = ev.target && ev.target.closest ? ev.target.closest('[data-aa-tab]') : null;
    if (tabBtn) {
      const nextTab = tabBtn.getAttribute('data-aa-tab');
      const changed = nextTab !== state.activeTab;
      state.activeTab = nextTab;
      if (nextTab !== 'settings') state.lastMainTab = nextTab;
      renderHeaderAndTabs();
      if (state.activeTab === 'general' && changed) views.renderHistory();
      if (state.activeTab === 'builtin') views.renderBuiltinList();
      if (state.activeTab === 'custom') views.renderCustomList();
      if (state.activeTab === 'mistake' && changed) views.refreshLoadedMistakePreview();
      return;
    }

    const btn = ev.target && ev.target.closest ? ev.target.closest('[data-aa-action]') : null;
    if (!btn) return;
    const action = btn.getAttribute('data-aa-action');

    if (action === 'toggle-settings') {
      state.activeTab = state.activeTab === 'settings' ? state.lastMainTab : 'settings';
      renderHeaderAndTabs();
      if (state.activeTab === 'settings') {
        views.syncScannerInputs();
        views.renderPromptItems();
      }
      return;
    }

    if (action === 'prompt-upgrade-apply') {
      const res = resetScannerPromptItems(configStore);
      state.promptItems = res.items;
      state.expandedPromptIds.clear();
      if (!res.saved) {
        rt.dismissedScannerPromptRev = DEFAULT_SCANNER_PROMPT_REV;
      }
      views.renderPromptItems();
      renderPromptUpgradeBanner();
      if (res.saved) {
        flashSaved();
        rt.notify('success', '已切换为新版内置 AI 扫描提示词（后续将自动跟随版本升级）');
      } else {
        rt.notify('warning', '本地存储写入失败，已仅在本次会话切换为新版内置提示词');
      }
      return;
    }

    if (action === 'prompt-upgrade-keep') {
      const ok = markScannerPromptRevSeen(configStore);
      if (!ok) {
        rt.dismissedScannerPromptRev = DEFAULT_SCANNER_PROMPT_REV;
      }
      renderPromptUpgradeBanner();
      if (ok) {
        rt.notify('info', '已保留当前自定义提示词（后续可在 🔧 设置页随时恢复默认）');
      } else {
        rt.notify('warning', '本地存储写入失败，已仅在本次会话隐藏提示');
      }
      return;
    }

    if (action === 'close') {
      closePanelByUser();
      return;
    }

    try {
      for (const tab of tabs) {
        if (await tab.handleAction(action, btn, ev)) return;
      }
    } catch (err) {
      console.error('[古法杀古风] 面板操作异常:', err);
      showActionFeedback('warn', `操作执行异常：${err && err.message ? err.message : String(err)}`);
    }
  });

  const mountRoot = doc.documentElement || doc.body;
  mountRoot.appendChild(overlay);
  syncViewportBounds();

  const onVpChange = () => syncViewportBounds();
  const onKeyDown = ev => {
    if (ev.key === 'Escape') {
      closePanelByUser();
    }
  };
  if (uiWin) {
    uiWin.addEventListener('resize', onVpChange);
    uiWin.addEventListener('keydown', onKeyDown);
    if (uiWin.visualViewport) {
      uiWin.visualViewport.addEventListener('resize', onVpChange);
      uiWin.visualViewport.addEventListener('scroll', onVpChange);
    }
  }
  rt.panelCleanup = () => {
    rt.activePanelSyncUi = null;
    rt.activePanelSyncHistory = null;
    rt.activePanelSyncScanner = null;
    rt.activePanelSyncPatrol = null;
    rt.activePanelSyncManualScan = null;
    state.scanSourceSeq++;
    if (state.modelsFetchAbort) {
      try {
        state.modelsFetchAbort.abort();
      } catch {
        // ignore
      }
      state.modelsFetchAbort = null;
    }
    if (state.mistakeInputTimer) {
      clearTimeout(state.mistakeInputTimer);
      state.mistakeInputTimer = null;
    }
    if (state.savedPillTimer) {
      clearTimeout(state.savedPillTimer);
      state.savedPillTimer = null;
    }
    if (state.actionFeedbackTimer) {
      clearTimeout(state.actionFeedbackTimer);
      state.actionFeedbackTimer = null;
    }
    twoStep.clearAll();
    if (uiWin) {
      uiWin.removeEventListener('resize', onVpChange);
      uiWin.removeEventListener('keydown', onKeyDown);
      if (uiWin.visualViewport) {
        uiWin.visualViewport.removeEventListener('resize', onVpChange);
        uiWin.visualViewport.removeEventListener('scroll', onVpChange);
      }
    }
  };
  return true;
}
