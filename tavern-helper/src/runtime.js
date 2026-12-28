// 酒馆助手运行时生命周期（事件监听、楼层处理、变量净化、撤回栈、自动巡检与热更新自愈）
import {
  SCRIPT_VERSION,
  VERSION_REPO,
  RULE_COUNT,
  STORAGE_KEY,
  SCANNER_SECRET_KEY,
  SCANNER_PROMPTS_KEY,
  SCANNER_PROMPT_REV_KEY,
  PATROL_POOL_KEY,
  SESSION_STATE_KEY,
  AI_SCAN_TIMEOUT_MS,
  BG_PATROL_DEBOUNCE_MS,
  BG_PATROL_MIN_CHARS,
  SESSION_HANDOFF_KEY,
  BUTTON_NAME,
  PANEL_ID,
  GLOBAL_KEY,
  MAX_HISTORY_RECORDS,
  MAX_FLOOR_CACHE,
  resolveTopSameOriginWindow,
  getStorage,
  getSessionStorage
} from './constants.js';
import {
  normalizeConfig,
  loadConfigDetailed,
  saveConfigDetailed
} from './config.js';
import {
  exportConfigData,
  previewImportConfigData,
  importConfigData
} from './import-export.js';
import {
  applyAntiArchaic,
  MVU_SKIP_VAR_KEYS,
  isPlainObjectOrArray,
  mergeRuleHitMap,
  hitMapToArray,
  sanitizeVariableTree,
  sanitizeVariableTreeInPlace
} from './engine.js';
import {
  loadScannerPromptItems,
  compileAiScanMessages,
  loadScannerSettings
} from './ai-config.js';
import {
  prepareCleanedTextForAiScan,
  parseAndValidateAiScanCandidates,
  loadPatrolPool,
  savePatrolPool,
  mergeCandidatesIntoPatrolPool,
  applyPatrolReviewDecisions,
  requestAiArchaicScan,
  requestPatrolPoolAiReview
} from './ai-scanner.js';
import {
  parseSemver,
  rewriteAntiArchaicInScriptTrees,
  checkForUpdates
} from './updater.js';
import {
  getUiDocument,
  resolveTavernEnv,
  formatPairsPreview
} from './env.js';
import { openTavernPanel } from './ui/panel.js';

export function initTavernHelper(customEnv = null) {
  const env = resolveTavernEnv(customEnv);
  if (!env.hasTavernHelper) return null;

  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  let hostGlobal = null;
  if (!customEnv && typeof window !== 'undefined') {
    const topWin = resolveTopSameOriginWindow();
    if (topWin && topWin !== window) hostGlobal = topWin;
  }
  const destroyGlobalInstance = holder => {
    if (holder && holder[GLOBAL_KEY] && typeof holder[GLOBAL_KEY].destroy === 'function') {
      try {
        holder[GLOBAL_KEY].destroy();
      } catch {
        // ignore
      }
    }
  };
  if (!customEnv) {
    destroyGlobalInstance(g);
    if (hostGlobal && hostGlobal !== g) destroyGlobalInstance(hostGlobal);
    try {
      const staleDoc = getUiDocument();
      if (staleDoc && typeof staleDoc.querySelectorAll === 'function') {
        staleDoc.querySelectorAll(`#${PANEL_ID}`).forEach(el => el.remove());
      } else if (staleDoc && typeof staleDoc.getElementById === 'function') {
        const stalePanel = staleDoc.getElementById(PANEL_ID);
        if (stalePanel) stalePanel.remove();
      }
    } catch {
      // ignore
    }
  }

  const configStore = getStorage(customEnv);
  const initLoaded = loadConfigDetailed(configStore);
  let config = initLoaded.config;
  let lastConfigRaw = initLoaded.raw;
  let configLoadCorrupted = !initLoaded.ok && initLoaded.reason === 'parse-error';
  let activePanelSyncUi = null;
  let activePanelSyncScanner = null;
  let activePanelSyncPatrol = null;
  let activeScanInvalidateOnSwipe = null;
  let dismissedScannerPromptRev = 0;

  const bgPatrolState = {
    chatEpoch: 0,
    timerId: null,
    inFlight: false,
    abortCtrl: null
  };

  const quarantineReviewState = {
    running: false,
    gen: 0,
    abortCtrl: null,
    statusMsg: '',
    statusTone: '',
    targetCount: 0
  };

  const notifyPanelQuarantineSync = (opts = null) => {
    if (typeof activePanelSyncPatrol === 'function') {
      try {
        activePanelSyncPatrol(opts);
      } catch {
        // ignore
      }
    }
  };

  const setQuarantineStatus = (msg = '', tone = '') => {
    quarantineReviewState.statusMsg = String(msg || '');
    quarantineReviewState.statusTone = tone || '';
  };

  const cancelQuarantineReview = ({
    silent = false,
    statusMsg = '已取消 AI 挑选，隔离区词条保持原状',
    statusTone = 'warn'
  } = {}) => {
    const wasRunning = Boolean(quarantineReviewState.running);
    quarantineReviewState.gen++;
    quarantineReviewState.running = false;
    quarantineReviewState.targetCount = 0;
    if (quarantineReviewState.abortCtrl) {
      try {
        quarantineReviewState.abortCtrl.abort();
      } catch {
        // ignore
      }
      quarantineReviewState.abortCtrl = null;
    }
    if (silent) {
      setQuarantineStatus('', '');
    } else if (wasRunning) {
      setQuarantineStatus(statusMsg, statusTone);
      notifyPanelQuarantineSync();
    }
    return wasRunning;
  };

  const clearBgPatrol = ({ abortOnly = false } = {}) => {
    if (bgPatrolState.timerId !== null) {
      clearTimeout(bgPatrolState.timerId);
      bgPatrolState.timerId = null;
    }
    if (bgPatrolState.abortCtrl) {
      try {
        bgPatrolState.abortCtrl.abort();
      } catch {
        // ignore
      }
      bgPatrolState.abortCtrl = null;
    }
    bgPatrolState.inFlight = false;
    if (!abortOnly && typeof activePanelSyncPatrol === 'function') {
      try {
        activePanelSyncPatrol();
      } catch {
        // ignore
      }
    }
  };

  const isHostGeneratingNow = () => {
    try {
      if (typeof env.isGenerating === 'function' && env.isGenerating()) return true;
      const ctx = env.SillyTavern && typeof env.SillyTavern.getContext === 'function' ? env.SillyTavern.getContext() : null;
      if (ctx && (ctx.streamingProcessor || ctx.is_send_press)) return true;
    } catch {
      // ignore
    }
    return false;
  };

  const processingIds = new Set();
  const sanitizingKeys = new Set();
  const historyList = [];
  const rawOriginMap = new Map();
  const revertedSignatures = new Map();
  const cleanups = [];
  let destroyed = false;
  let revertingVarsDepth = 0;
  let lastUpdateInfo = null;
  let apiRef = null;

  const sessionStore = customEnv ? (customEnv.sessionStorage || null) : getSessionStorage();
  const useMemoryHandoff = !customEnv;

  const deepCloneFallback = (val, seen = new WeakMap(), depth = 0) => {
    if (val === null || val === undefined || typeof val !== 'object' || depth > 32) return val;
    if (seen.has(val)) return seen.get(val);
    if (Array.isArray(val)) {
      const out = [];
      seen.set(val, out);
      for (let i = 0; i < val.length; i++) {
        try {
          out[i] = deepCloneFallback(val[i], seen, depth + 1);
        } catch {
          out[i] = undefined;
        }
      }
      return out;
    }
    if (!isPlainObjectOrArray(val)) return val;
    const out = Object.getPrototypeOf(val) === null ? Object.create(null) : {};
    seen.set(val, out);
    for (const k of Object.keys(val)) {
      try {
        out[k] = deepCloneFallback(val[k], seen, depth + 1);
      } catch {
        // 跳过抛错 getter，避免快照中断
      }
    }
    return out;
  };

  const clonePlainData = value => {
    if (value === null || value === undefined || typeof value !== 'object') return value;
    try {
      if (typeof structuredClone === 'function') return structuredClone(value);
    } catch {
      // ignore
    }
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return deepCloneFallback(value);
    }
  };

  const combineHits = (aHits, bHits) => {
    const map = new Map();
    mergeRuleHitMap(map, aHits);
    mergeRuleHitMap(map, bHits);
    return hitMapToArray(map);
  };

  const mergeVarBackups = (prevBackups, newBackups) => {
    const map = new Map();
    const order = [];
    const addList = list => {
      for (const b of list || []) {
        if (!b || !b.kind) continue;
        const k = `${b.kind}:${b.messageId ?? ''}`;
        if (!map.has(k)) {
          map.set(k, b);
          order.push(k);
        }
      }
    };
    addList(prevBackups);
    addList(newBackups);
    return order.map(k => map.get(k));
  };

  const isVarDetail = d =>
    Boolean(d && typeof d.varPath === 'string' && /^(?:mvu|msg|chat)(?:#\d+)?(?:[.\[(]|$)/.test(d.varPath));

  const buildSessionSnapshot = (limit = MAX_FLOOR_CACHE, includeVarBackups = true) => ({
    version: 1,
    savedAt: Date.now(),
    historyList: historyList
      .filter(h => (typeof h.rawText === 'string' && typeof h.newText === 'string') || h.entryType === 'variables')
      .slice(0, Math.min(limit, MAX_HISTORY_RECORDS))
      .map(h => {
        const snapEntry = {
          messageId: h.messageId,
          entryType: h.entryType || (typeof h.rawText === 'string' ? 'message' : 'variables'),
          rawText: typeof h.rawText === 'string' ? h.rawText : null,
          newText: typeof h.newText === 'string' ? h.newText : null,
          textHitCount: typeof h.textHitCount === 'number' ? h.textHitCount : 0,
          textHits: Array.isArray(h.textHits) ? h.textHits : [],
          varHitCount: typeof h.varHitCount === 'number' ? h.varHitCount : 0,
          varHits: Array.isArray(h.varHits) ? h.varHits : [],
          hitCount: h.hitCount,
          hits: Array.isArray(h.hits) ? h.hits : [],
          details: Array.isArray(h.details) ? h.details : [],
          timestamp: typeof h.timestamp === 'number' ? h.timestamp : Date.now()
        };
        if (includeVarBackups && Array.isArray(h.varBackups) && h.varBackups.length > 0) {
          snapEntry.varBackups = clonePlainData(h.varBackups);
        }
        return snapEntry;
      }),
    rawOrigins: [...rawOriginMap.entries()].slice(-limit),
    reverted: [...revertedSignatures.entries()].slice(-limit)
  });

  const persistSessionState = () => {
    if (useMemoryHandoff) {
      try {
        g[SESSION_HANDOFF_KEY] = buildSessionSnapshot(MAX_FLOOR_CACHE, true);
      } catch {
        // ignore
      }
    }
    if (!sessionStore) return;
    const attempts = [
      [MAX_FLOOR_CACHE, true],
      [3, true],
      [1, true],
      [MAX_FLOOR_CACHE, false],
      [1, false]
    ];
    for (const [lim, withBackups] of attempts) {
      try {
        sessionStore.setItem(SESSION_STATE_KEY, JSON.stringify(buildSessionSnapshot(lim, withBackups)));
        return;
      } catch {
        // 超出 sessionStorage 配额时自动缩减保留条数或裁剪大体积变量快照重试，确保最近楼层原文可恢复
      }
    }
  };

  const hydrateSessionState = () => {
    let snap = null;
    if (useMemoryHandoff && g[SESSION_HANDOFF_KEY] && typeof g[SESSION_HANDOFF_KEY] === 'object') {
      snap = g[SESSION_HANDOFF_KEY];
    } else if (sessionStore) {
      try {
        const raw = sessionStore.getItem(SESSION_STATE_KEY);
        if (raw) snap = JSON.parse(raw);
      } catch {
        snap = null;
      }
    }
    if (!snap || typeof snap !== 'object') return;
    if (Array.isArray(snap.historyList)) {
      for (const h of snap.historyList) {
        if (!h || typeof h.messageId !== 'number') continue;
        const hasMsg = typeof h.rawText === 'string' && typeof h.newText === 'string';
        const isVarOnly = h.entryType === 'variables';
        if (!hasMsg && !isVarOnly) continue;
        const details = Array.isArray(h.details) ? h.details : [];
        const varDetails = details.filter(isVarDetail);
        const textDetails = details.filter(d => !isVarDetail(d));
        const varHitCount = typeof h.varHitCount === 'number' ? h.varHitCount : varDetails.length;
        const totalHitCount = typeof h.hitCount === 'number' ? h.hitCount : details.length;
        const textHitCount = typeof h.textHitCount === 'number'
          ? h.textHitCount
          : (hasMsg ? Math.max(textDetails.length, totalHitCount - varHitCount) : 0);
        const hits = Array.isArray(h.hits) ? h.hits : [];
        historyList.push({
          messageId: h.messageId,
          entryType: isVarOnly ? 'variables' : 'message',
          rawText: hasMsg ? h.rawText : null,
          newText: hasMsg ? h.newText : null,
          textHitCount,
          textHits: Array.isArray(h.textHits) ? h.textHits : (hasMsg && varHitCount === 0 ? hits : []),
          varHitCount,
          varHits: Array.isArray(h.varHits) ? h.varHits : (isVarOnly ? hits : []),
          hitCount: totalHitCount,
          hits,
          details,
          varBackups: Array.isArray(h.varBackups) ? h.varBackups : [],
          timestamp: typeof h.timestamp === 'number' ? h.timestamp : Date.now()
        });
        if (historyList.length >= MAX_HISTORY_RECORDS) break;
      }
    }
    if (Array.isArray(snap.rawOrigins)) {
      for (const item of snap.rawOrigins.slice(-MAX_FLOOR_CACHE)) {
        if (
          Array.isArray(item) &&
          typeof item[0] === 'number' &&
          item[1] &&
          typeof item[1].rawText === 'string' &&
          typeof item[1].lastWrittenText === 'string'
        ) {
          rawOriginMap.set(item[0], { rawText: item[1].rawText, lastWrittenText: item[1].lastWrittenText });
        }
      }
      while (rawOriginMap.size > MAX_FLOOR_CACHE) {
        rawOriginMap.delete(rawOriginMap.keys().next().value);
      }
    }
    if (Array.isArray(snap.reverted)) {
      for (const item of snap.reverted.slice(-MAX_FLOOR_CACHE)) {
        if (Array.isArray(item) && typeof item[0] === 'number' && typeof item[1] === 'string') {
          revertedSignatures.set(item[0], item[1]);
        }
      }
      while (revertedSignatures.size > MAX_FLOOR_CACHE) {
        revertedSignatures.delete(revertedSignatures.keys().next().value);
      }
    }
  };

  hydrateSessionState();

  const notify = (level, msg) => {
    if (!config.showToast && level === 'info') return;
    try {
      if (env.toastr && typeof env.toastr[level] === 'function') {
        env.toastr[level](msg, '古法杀古风');
      }
    } catch {
      // ignore
    }
  };

  const syncConfigFromStorage = () => {
    if (destroyed || !configStore) return false;
    let raw = null;
    try {
      raw = configStore.getItem(STORAGE_KEY);
    } catch {
      return false;
    }
    if (raw === lastConfigRaw) return false;
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
      config = normalizeConfig(parsed);
      lastConfigRaw = raw;
      configLoadCorrupted = false;
      if (typeof activePanelSyncUi === 'function') activePanelSyncUi();
      return true;
    } catch {
      return false;
    }
  };

  const mutateConfig = (updater, { silentWriteError = false, rollbackOnWriteError = false } = {}) => {
    syncConfigFromStorage();
    const nextInput = typeof updater === 'function' ? updater(config) : updater;
    const normalizedNext = normalizeConfig(nextInput);
    const nextSerialized = JSON.stringify(normalizedNext);
    if (lastConfigRaw !== null && nextSerialized === lastConfigRaw) {
      config = normalizedNext;
      return { config: normalizedNext, raw: lastConfigRaw, saved: true, unchanged: true, reason: 'unchanged', error: null };
    }
    const res = saveConfigDetailed(normalizedNext, configStore);
    if (res.saved || !rollbackOnWriteError) {
      config = res.config;
    }
    if (res.saved) {
      lastConfigRaw = res.raw;
      configLoadCorrupted = false;
    } else if (!silentWriteError && (res.reason === 'write-error' || !customEnv)) {
      notify(
        'warning',
        `配置仅在当前页面生效，写入本地存储失败（可能浏览器存储空间已满或处于受限模式）：${res.error || res.reason}`
      );
    }
    return res;
  };

  const trackRawOrigin = (messageId, rawText, lastWrittenText) => {
    if (rawOriginMap.has(messageId)) {
      const prev = rawOriginMap.get(messageId);
      rawOriginMap.delete(messageId);
      rawOriginMap.set(messageId, { rawText: prev.rawText, lastWrittenText });
    } else {
      rawOriginMap.set(messageId, { rawText, lastWrittenText });
      while (rawOriginMap.size > MAX_FLOOR_CACHE) {
        const oldestKey = rawOriginMap.keys().next().value;
        rawOriginMap.delete(oldestKey);
      }
    }
    persistSessionState();
  };

  const trackRevertedSignature = (messageId, rawText) => {
    if (revertedSignatures.has(messageId)) {
      revertedSignatures.delete(messageId);
    }
    revertedSignatures.set(messageId, rawText);
    while (revertedSignatures.size > MAX_FLOOR_CACHE) {
      const oldestKey = revertedSignatures.keys().next().value;
      revertedSignatures.delete(oldestKey);
    }
  };

  const removeHistory = messageId => {
    const idx = historyList.findIndex(x => x.messageId === messageId);
    if (idx >= 0) {
      historyList.splice(idx, 1);
      persistSessionState();
    }
  };

  const clearTextHistory = messageId => {
    const idx = historyList.findIndex(x => x.messageId === messageId);
    if (idx < 0) return;
    const prev = historyList[idx];
    const hasVars =
      (Array.isArray(prev.varBackups) && prev.varBackups.length > 0) ||
      (prev.varHitCount || 0) > 0;
    if (!hasVars) {
      historyList.splice(idx, 1);
    } else {
      const varDetails = Array.isArray(prev.details) ? prev.details.filter(isVarDetail) : [];
      const varHitCount = typeof prev.varHitCount === 'number' ? prev.varHitCount : varDetails.length;
      const varHits = Array.isArray(prev.varHits) ? prev.varHits : [];
      historyList[idx] = {
        messageId,
        entryType: 'variables',
        rawText: null,
        newText: null,
        textHitCount: 0,
        textHits: [],
        varHitCount,
        varHits,
        hitCount: varHitCount,
        hits: varHits,
        details: varDetails,
        varBackups: Array.isArray(prev.varBackups) ? prev.varBackups : [],
        timestamp: Date.now()
      };
    }
    persistSessionState();
  };

  let mvuApi = env.Mvu && typeof env.Mvu === 'object' ? env.Mvu : null;
  let mvuHooked = false;

  const mergeVariableHistory = (messageId, varRes) => {
    if (!varRes || !varRes.changed) return;
    const existingIdx = historyList.findIndex(x => x.messageId === messageId);
    if (existingIdx >= 0) {
      const prev = historyList[existingIdx];
      const textDetails = Array.isArray(prev.details) ? prev.details.filter(d => !isVarDetail(d)) : [];
      const prevVarDetails = Array.isArray(prev.details) ? prev.details.filter(isVarDetail) : [];
      const hasMsg = typeof prev.rawText === 'string';
      const textHitCount = hasMsg
        ? (typeof prev.textHitCount === 'number' ? prev.textHitCount : textDetails.length)
        : 0;
      const textHits = hasMsg
        ? (Array.isArray(prev.textHits) && prev.textHits.length > 0 ? prev.textHits : (prevVarDetails.length === 0 ? prev.hits : []))
        : [];
      const prevVarHits = Array.isArray(prev.varHits) && prev.varHits.length > 0
        ? prev.varHits
        : (!hasMsg ? prev.hits : []);
      const varHits = combineHits(prevVarHits, varRes.hits);
      const varHitCount = (typeof prev.varHitCount === 'number' ? prev.varHitCount : prevVarDetails.length) + varRes.hitCount;
      const mergedDetails = [...textDetails, ...prevVarDetails, ...varRes.details];
      const mergedBackups = mergeVarBackups(prev.varBackups, varRes.backups);
      historyList.splice(existingIdx, 1);
      historyList.unshift({
        ...prev,
        textHitCount,
        textHits,
        varHitCount,
        varHits,
        hitCount: textHitCount + varHitCount,
        hits: combineHits(textHits, varHits),
        details: mergedDetails,
        varBackups: mergedBackups,
        timestamp: Date.now()
      });
    } else {
      historyList.unshift({
        messageId,
        entryType: 'variables',
        rawText: null,
        newText: null,
        textHitCount: 0,
        textHits: [],
        varHitCount: varRes.hitCount,
        varHits: Array.isArray(varRes.hits) ? varRes.hits : [],
        hitCount: varRes.hitCount,
        hits: Array.isArray(varRes.hits) ? varRes.hits : [],
        details: varRes.details,
        varBackups: Array.isArray(varRes.backups) ? varRes.backups : [],
        timestamp: Date.now()
      });
    }
    if (historyList.length > MAX_HISTORY_RECORDS) historyList.length = MAX_HISTORY_RECORDS;
    persistSessionState();
  };

  const recordHistory = entry => {
    const existingIdx = historyList.findIndex(x => x.messageId === entry.messageId);
    if (existingIdx >= 0) {
      const prev = historyList[existingIdx];
      const prevVarDetails = Array.isArray(prev.details) ? prev.details.filter(isVarDetail) : [];
      const prevVarHitCount = typeof prev.varHitCount === 'number' ? prev.varHitCount : prevVarDetails.length;
      const prevVarHits = Array.isArray(prev.varHits) && prev.varHits.length > 0
        ? prev.varHits
        : (typeof prev.rawText !== 'string' ? prev.hits : []);
      const textHitCount = entry.hitCount;
      const textHits = Array.isArray(entry.hits) ? entry.hits : [];
      const mergedBackups = mergeVarBackups(prev.varBackups, entry.varBackups);
      historyList.splice(existingIdx, 1);
      historyList.unshift({
        ...entry,
        entryType: 'message',
        rawText: typeof prev.rawText === 'string' ? prev.rawText : entry.rawText,
        textHitCount,
        textHits,
        varHitCount: prevVarHitCount,
        varHits: prevVarHits,
        hitCount: textHitCount + prevVarHitCount,
        hits: combineHits(textHits, prevVarHits),
        details: [...(entry.details || []), ...prevVarDetails],
        varBackups: mergedBackups
      });
    } else {
      historyList.unshift({
        ...entry,
        entryType: 'message',
        textHitCount: entry.hitCount,
        textHits: Array.isArray(entry.hits) ? entry.hits : [],
        varHitCount: 0,
        varHits: [],
        varBackups: Array.isArray(entry.varBackups) ? entry.varBackups : []
      });
    }
    if (historyList.length > MAX_HISTORY_RECORDS) historyList.length = MAX_HISTORY_RECORDS;
    persistSessionState();
  };

  async function resolveTargetMessageId(explicitId) {
    if (typeof explicitId === 'number' && !Number.isNaN(explicitId) && explicitId >= 0) {
      return explicitId;
    }
    const latest = await findLatestAssistantMessage();
    if (latest && typeof latest.messageId === 'number' && latest.messageId >= 0) {
      return latest.messageId;
    }
    if (typeof env.getLastMessageId === 'function') {
      const lastId = await Promise.resolve(env.getLastMessageId());
      if (typeof lastId === 'number' && !Number.isNaN(lastId) && lastId >= 0) return lastId;
    }
    try {
      const tail = await Promise.resolve(env.getChatMessages(-1));
      if (Array.isArray(tail) && tail[0] && typeof tail[0].message_id === 'number') {
        return tail[0].message_id;
      }
    } catch {
      // ignore
    }
    return -1;
  }

  /**
   * 扫描并净化指定楼层与当前聊天变量中的自然语言古风词（严格只改字符串值，绝不改键名与路径），完成后轻量刷新楼层显示。
   */
  async function sanitizeVariablesNow({
    messageId,
    force = true,
    silent = false,
    skipRefresh = false,
    recordUndo = true,
    includeChatVars = undefined
  } = {}) {
    if (destroyed) return { changed: false, reason: 'destroyed', hitCount: 0, hits: [], details: [], backups: [] };
    syncConfigFromStorage();
    if (!force && !config.enabled) {
      return { changed: false, reason: 'disabled', hitCount: 0, hits: [], details: [], backups: [] };
    }
    const shouldScanChatVars = includeChatVars !== undefined ? Boolean(includeChatVars) : Boolean(config.sanitizeChatVariables);

    if (!mvuApi && !customEnv) {
      const latestMvu = resolveTavernEnv().Mvu;
      if (latestMvu && typeof latestMvu === 'object') {
        mvuApi = latestMvu;
        attachMvuHooks(latestMvu);
      }
    }

    const hasMvu = Boolean(
      mvuApi &&
      typeof mvuApi.getMvuData === 'function' &&
      typeof mvuApi.replaceMvuData === 'function'
    );
    const hasVars = Boolean(
      typeof env.getVariables === 'function' &&
      typeof env.replaceVariables === 'function'
    );
    const hasChatMsgData = Boolean(
      typeof env.getChatMessages === 'function' &&
      typeof env.setChatMessages === 'function'
    );
    if (!hasMvu && !hasVars && !hasChatMsgData) {
      if (!silent) notify('warning', '当前环境未检测到酒馆助手变量接口');
      return { changed: false, reason: 'no-variable-api', hitCount: 0, hits: [], details: [], backups: [] };
    }

    let lastMsgId = -1;
    if (typeof env.getLastMessageId === 'function') {
      try {
        const lid = await Promise.resolve(env.getLastMessageId());
        if (typeof lid === 'number' && !Number.isNaN(lid) && lid >= 0) lastMsgId = lid;
      } catch {
        // ignore
      }
    }
    const targetId = await resolveTargetMessageId(messageId);
    const floorCandidates = [];
    if (targetId >= 0) floorCandidates.push(targetId);
    if (messageId === undefined && lastMsgId >= 0 && lastMsgId !== targetId) {
      floorCandidates.push(lastMsgId);
    }

    const lockKeys = floorCandidates.map(id => `vars:${id}`);
    if (lockKeys.length === 0) lockKeys.push('vars:chat');
    if (lockKeys.some(k => sanitizingKeys.has(k))) {
      return { changed: false, reason: 'reentrant', hitCount: 0, hits: [], details: [], backups: [] };
    }

    for (const k of lockKeys) sanitizingKeys.add(k);
    try {
      const engineCfg = { ...config, enabled: true };
      const backups = [];
      const details = [];
      const hitMap = new Map();
      const touchedMessageIds = new Set();
      let hitCount = 0;
      const multiFloor = floorCandidates.length > 1;

      for (const fid of floorCandidates) {
        const mvuPrefix = multiFloor ? `mvu#${fid}` : 'mvu';
        const msgPrefix = multiFloor ? `msg#${fid}` : 'msg';
        let floorChangedByMvu = false;
        if (hasMvu) {
          try {
            const prevMvu = await Promise.resolve(mvuApi.getMvuData({ type: 'message', message_id: fid }));
            if (prevMvu && typeof prevMvu === 'object') {
              const snapshot = clonePlainData(prevMvu);
              const res = sanitizeVariableTree(prevMvu, engineCfg, { pathPrefix: mvuPrefix });
              if (res.changed) {
                await Promise.resolve(mvuApi.replaceMvuData(res.data, { type: 'message', message_id: fid }));
                backups.push({ kind: 'mvu-message', messageId: fid, snapshot });
                touchedMessageIds.add(fid);
                floorChangedByMvu = true;
                hitCount += res.hitCount;
                mergeRuleHitMap(hitMap, res.hits);
                details.push(...res.details);
              }
            }
          } catch {
            // ignore if this floor has no MVU data yet
          }
        }

        let floorChangedByVars = false;
        if (hasVars) {
          try {
            const prevMsgVars = await Promise.resolve(env.getVariables({ type: 'message', message_id: fid }));
            if (prevMsgVars && typeof prevMsgVars === 'object') {
              const snapshot = clonePlainData(prevMsgVars);
              // 同楼层 MVU 已处理时仅跳过 MVU 专属顶层键，既防双计次又不漏杀同楼层其他平级变量
              const varOpts = floorChangedByMvu
                ? { pathPrefix: msgPrefix, skipKeys: MVU_SKIP_VAR_KEYS }
                : { pathPrefix: msgPrefix };
              const res = sanitizeVariableTree(prevMsgVars, engineCfg, varOpts);
              if (res.changed) {
                await Promise.resolve(env.replaceVariables(res.data, { type: 'message', message_id: fid }));
                backups.push({ kind: 'vars-message', messageId: fid, snapshot });
                touchedMessageIds.add(fid);
                floorChangedByVars = true;
                hitCount += res.hitCount;
                mergeRuleHitMap(hitMap, res.hits);
                details.push(...res.details);
              }
            }
          } catch {
            // ignore
          }
        }

        if (!floorChangedByMvu && !floorChangedByVars && hasChatMsgData) {
          try {
            const msgList = await Promise.resolve(env.getChatMessages(fid));
            const msgObj = Array.isArray(msgList) ? msgList[0] : null;
            if (msgObj && msgObj.data && typeof msgObj.data === 'object') {
              const snapshot = clonePlainData(msgObj.data);
              const res = sanitizeVariableTree(msgObj.data, engineCfg, { pathPrefix: msgPrefix });
              if (res.changed) {
                await Promise.resolve(env.setChatMessages([{ message_id: fid, data: res.data }], { refresh: 'none' }));
                backups.push({ kind: 'chatmsg-data', messageId: fid, snapshot });
                touchedMessageIds.add(fid);
                hitCount += res.hitCount;
                mergeRuleHitMap(hitMap, res.hits);
                details.push(...res.details);
              }
            }
          } catch {
            // ignore
          }
        }
      }

      if (hasVars && shouldScanChatVars) {
        const holdsChatLock = lockKeys.includes('vars:chat');
        const acquiredLocalChatLock = !holdsChatLock && !sanitizingKeys.has('vars:chat');
        if (holdsChatLock || acquiredLocalChatLock) {
          if (acquiredLocalChatLock) sanitizingKeys.add('vars:chat');
          try {
            const prevChatVars = await Promise.resolve(env.getVariables({ type: 'chat' }));
            if (prevChatVars && typeof prevChatVars === 'object') {
              const snapshot = clonePlainData(prevChatVars);
              const res = sanitizeVariableTree(prevChatVars, engineCfg, { pathPrefix: 'chat' });
              if (res.changed) {
                await Promise.resolve(env.replaceVariables(res.data, { type: 'chat' }));
                backups.push({ kind: 'vars-chat', snapshot });
                hitCount += res.hitCount;
                mergeRuleHitMap(hitMap, res.hits);
                details.push(...res.details);
              }
            }
          } catch {
            // ignore
          } finally {
            if (acquiredLocalChatLock) sanitizingKeys.delete('vars:chat');
          }
        }
      }

      const changed = backups.length > 0;
      const hits = hitMapToArray(hitMap);
      const effectiveMessageId = targetId >= 0 ? targetId : lastMsgId;
      const result = { changed, messageId: effectiveMessageId, hitCount, hits, details, backups };

      if (changed) {
        if (!skipRefresh) {
          const refreshIds = touchedMessageIds.size > 0
            ? [...touchedMessageIds]
            : (effectiveMessageId >= 0 ? [effectiveMessageId] : []);
          if (refreshIds.length > 0) {
            try {
              await Promise.resolve(
                env.setChatMessages(refreshIds.map(id => ({ message_id: id })), { refresh: 'affected' })
              );
            } catch {
              // ignore
            }
          }
        }
        if (recordUndo) {
          mergeVariableHistory(effectiveMessageId, result);
        }
        if (!silent) {
          notify('success', `已净化变量 ${hitCount} 处（${formatPairsPreview(details)}）并刷新显示`);
        }
      } else if (!silent) {
        notify('info', shouldScanChatVars ? '当前楼层与聊天变量中未命中古风词' : '当前楼层变量中未命中古风词');
      }

      return result;
    } finally {
      for (const k of lockKeys) sanitizingKeys.delete(k);
    }
  }

  async function processMessage(messageId, { force = false, reprocessFromRaw = false } = {}) {
    if (destroyed) return { changed: false, reason: 'destroyed' };
    syncConfigFromStorage();
    if (!force && !config.enabled) return { changed: false, reason: 'disabled' };
    if (typeof messageId !== 'number' || Number.isNaN(messageId) || messageId < 0) {
      return { changed: false, reason: 'invalid-id' };
    }
    if (processingIds.has(messageId)) return { changed: false, reason: 'reentrant' };

    processingIds.add(messageId);
    try {
      const list = await Promise.resolve(env.getChatMessages(messageId));
      if (!Array.isArray(list) || list.length === 0) return { changed: false, reason: 'not-found' };
      const msg = list[0];
      if (!msg || msg.role !== 'assistant' || typeof msg.message !== 'string' || !msg.message) {
        return { changed: false, reason: 'not-assistant' };
      }

      const originalMessage = msg.message;
      if (!force && revertedSignatures.get(messageId) === originalMessage) {
        return { changed: false, reason: 'reverted-by-user' };
      }

      const origin = rawOriginMap.get(messageId);
      const canReprocessFromRaw = Boolean(reprocessFromRaw && origin && originalMessage === origin.lastWrittenText);
      const baseText = canReprocessFromRaw ? origin.rawText : originalMessage;

      const res = applyAntiArchaic(baseText, { ...config, enabled: true });

      if (canReprocessFromRaw) {
        let textChanged = false;
        let restoredToRaw = false;
        if (res.text !== originalMessage) {
          textChanged = true;
          await Promise.resolve(
            env.setChatMessages([{ message_id: messageId, message: res.text }], { refresh: 'affected' })
          );
          trackRawOrigin(messageId, baseText, res.text);
          if (!res.changed) {
            restoredToRaw = true;
            clearTextHistory(messageId);
            trackRevertedSignature(messageId, baseText);
            persistSessionState();
          } else {
            revertedSignatures.delete(messageId);
            recordHistory({
              messageId,
              rawText: baseText,
              newText: res.text,
              hitCount: res.hitCount,
              hits: res.hits,
              details: res.details,
              timestamp: Date.now()
            });
          }
        }

        const varRes = config.sanitizeVariables
          ? await sanitizeVariablesNow({ messageId, force: true, silent: true, skipRefresh: false, recordUndo: true })
          : { changed: false, hitCount: 0, hits: [], details: [], backups: [] };

        if (restoredToRaw) {
          notify(
            'success',
            varRes.changed
              ? `已自动撤回并重配第 ${messageId} 楼（正文已恢复原文，变量净化 ${varRes.hitCount} 处）`
              : `已自动撤回并重配第 ${messageId} 楼：当前配置下已恢复原文`
          );
          return { changed: true, restoredToRaw: true, fromRaw: true, hitCount: varRes.hitCount, hits: varRes.hits, details: varRes.details, varChanged: varRes.changed, messageId };
        }
        if (textChanged) {
          const extraVar = varRes.changed ? `，变量 ${varRes.hitCount} 处` : '';
          notify('success', `已自动撤回并重配第 ${messageId} 楼（正文 ${res.hitCount} 处${extraVar}：${formatPairsPreview(res.details)}）`);
          return { changed: true, fromRaw: true, hitCount: res.hitCount + varRes.hitCount, hits: res.hits, details: [...res.details, ...varRes.details], varChanged: varRes.changed, messageId };
        }
        if (varRes.changed) {
          notify('success', `第 ${messageId} 楼变量已同步净化 ${varRes.hitCount} 处：${formatPairsPreview(varRes.details)}`);
          return { changed: true, fromRaw: true, hitCount: varRes.hitCount, hits: varRes.hits, details: varRes.details, varChanged: true, messageId };
        }
        return { changed: false, fromRaw: true, hitCount: res.hitCount, hits: res.hits, details: res.details, varChanged: false, messageId };
      }

      if (res.changed) {
        await Promise.resolve(
          env.setChatMessages([{ message_id: messageId, message: res.text }], { refresh: 'affected' })
        );
        revertedSignatures.delete(messageId);
        trackRawOrigin(messageId, originalMessage, res.text);
        recordHistory({
          messageId,
          rawText: originalMessage,
          newText: res.text,
          hitCount: res.hitCount,
          hits: res.hits,
          details: res.details,
          timestamp: Date.now()
        });
      }

      const varRes = config.sanitizeVariables
        ? await sanitizeVariablesNow({ messageId, force: true, silent: true, skipRefresh: false, recordUndo: true })
        : { changed: false, hitCount: 0, hits: [], details: [], backups: [] };

      if (!res.changed && !varRes.changed) {
        return { changed: false, hitCount: 0, hits: [], details: [], varChanged: false };
      }

      if (res.changed && varRes.changed) {
        notify('info', `第 ${messageId} 楼已替换正文 ${res.hitCount} 处、变量 ${varRes.hitCount} 处`);
      } else if (res.changed) {
        notify('info', `第 ${messageId} 楼已替换 ${res.hitCount} 处：${formatPairsPreview(res.details)}`);
      } else {
        notify('info', `第 ${messageId} 楼变量已净化 ${varRes.hitCount} 处：${formatPairsPreview(varRes.details)}`);
      }

      return {
        changed: true,
        hitCount: res.hitCount + varRes.hitCount,
        hits: res.hits,
        details: [...res.details, ...varRes.details],
        varChanged: varRes.changed,
        messageId
      };
    } finally {
      processingIds.delete(messageId);
    }
  }

  async function findLatestAssistantMessage() {
    let lastId = -1;
    if (typeof env.getLastMessageId === 'function') {
      lastId = await Promise.resolve(env.getLastMessageId());
    } else {
      const tail = await Promise.resolve(env.getChatMessages(-1));
      if (Array.isArray(tail) && tail[0] && typeof tail[0].message_id === 'number') {
        lastId = tail[0].message_id;
      }
    }
    if (typeof lastId !== 'number' || lastId < 0) return null;
    for (let id = lastId; id >= Math.max(0, lastId - 8); id--) {
      const list = await Promise.resolve(env.getChatMessages(id));
      if (Array.isArray(list) && list[0] && list[0].role === 'assistant') {
        return { messageId: id, message: list[0].message || '' };
      }
    }
    return null;
  }

  async function processLatestAssistant() {
    const latest = await findLatestAssistantMessage();
    if (!latest) {
      notify('warning', '最近楼层中未找到 AI 回复');
      return { changed: false, reason: 'no-assistant' };
    }
    const res = await processMessage(latest.messageId, { force: true, reprocessFromRaw: true });
    if (!res.changed) {
      notify('info', res.fromRaw ? `第 ${latest.messageId} 楼按最新配置重配后结果无变化` : `第 ${latest.messageId} 楼未命中任何古风词`);
    }
    return res;
  }

  async function revertLast() {
    if (historyList.length === 0) {
      notify('warning', '当前会话暂无可撤回的替换记录');
      return { reverted: false };
    }
    const last = historyList[0];
    const hasRawText = typeof last.rawText === 'string';
    const hasVarBackups = Array.isArray(last.varBackups) && last.varBackups.length > 0;
    const lockId = typeof last.messageId === 'number' && last.messageId >= 0 ? last.messageId : null;
    const affectedIds = new Set();
    if (lockId !== null) affectedIds.add(lockId);
    if (hasVarBackups) {
      for (const b of last.varBackups) {
        if (b && typeof b.messageId === 'number' && b.messageId >= 0) {
          affectedIds.add(b.messageId);
        }
      }
    }
    for (const id of affectedIds) processingIds.add(id);
    if (hasVarBackups) revertingVarsDepth++;
    try {
      if (hasVarBackups) {
        for (let i = last.varBackups.length - 1; i >= 0; i--) {
          const b = last.varBackups[i];
          if (!b) continue;
          if (b.kind === 'mvu-message' && mvuApi && typeof mvuApi.replaceMvuData === 'function') {
            await Promise.resolve(mvuApi.replaceMvuData(clonePlainData(b.snapshot), { type: 'message', message_id: b.messageId }));
          } else if (b.kind === 'vars-message' && typeof env.replaceVariables === 'function') {
            await Promise.resolve(env.replaceVariables(clonePlainData(b.snapshot), { type: 'message', message_id: b.messageId }));
          } else if (b.kind === 'vars-chat' && typeof env.replaceVariables === 'function') {
            await Promise.resolve(env.replaceVariables(clonePlainData(b.snapshot), { type: 'chat' }));
          } else if (b.kind === 'chatmsg-data' && typeof env.setChatMessages === 'function') {
            await Promise.resolve(env.setChatMessages([{ message_id: b.messageId, data: clonePlainData(b.snapshot) }], { refresh: 'none' }));
          }
        }
      }
      if (hasRawText && lockId !== null) {
        trackRevertedSignature(lockId, last.rawText);
        trackRawOrigin(lockId, last.rawText, last.rawText);
        await Promise.resolve(
          env.setChatMessages([{ message_id: lockId, message: last.rawText }], { refresh: 'affected' })
        );
        const extraRefreshIds = [...affectedIds].filter(id => id !== lockId);
        if (extraRefreshIds.length > 0 && typeof env.setChatMessages === 'function') {
          try {
            await Promise.resolve(
              env.setChatMessages(extraRefreshIds.map(id => ({ message_id: id })), { refresh: 'affected' })
            );
          } catch {
            // ignore
          }
        }
      } else if (hasVarBackups && typeof env.setChatMessages === 'function') {
        const refreshIds = [...affectedIds];
        if (refreshIds.length === 0) {
          const fallbackTarget = await resolveTargetMessageId();
          if (fallbackTarget >= 0) {
            affectedIds.add(fallbackTarget);
            processingIds.add(fallbackTarget);
            refreshIds.push(fallbackTarget);
          }
        }
        if (refreshIds.length > 0) {
          try {
            await Promise.resolve(
              env.setChatMessages(refreshIds.map(id => ({ message_id: id })), { refresh: 'affected' })
            );
          } catch {
            // ignore
          }
        }
      }
      const idx = historyList.indexOf(last);
      if (idx >= 0) historyList.splice(idx, 1);
      persistSessionState();
      const label = lockId !== null ? `第 ${lockId} 楼` : '当前聊天';
      if (hasRawText && hasVarBackups) {
        notify('success', `已撤回${label}的杀古风替换与变量修改`);
      } else if (hasVarBackups) {
        notify('success', `已撤回${label}的变量净化`);
      } else {
        notify('success', `已撤回${label}的杀古风替换`);
      }
      return { reverted: true, messageId: last.messageId, varsReverted: hasVarBackups };
    } finally {
      if (hasVarBackups) revertingVarsDepth = Math.max(0, revertingVarsDepth - 1);
      for (const id of affectedIds) processingIds.delete(id);
    }
  }

  function registerListener(eventType, handler) {
    if (!eventType || typeof env.eventOn !== 'function') return;
    const ret = env.eventOn(eventType, handler);
    cleanups.push(() => {
      try {
        if (ret && typeof ret.stop === 'function') ret.stop();
        else if (typeof env.eventRemoveListener === 'function') env.eventRemoveListener(eventType, handler);
      } catch {
        // ignore
      }
    });
  }

  const attachMvuHooks = mvu => {
    if (mvuHooked || destroyed || !mvu || typeof mvu !== 'object') return;
    if (mvu.events && mvu.events.VARIABLE_UPDATE_ENDED) {
      mvuHooked = true;
      registerListener(mvu.events.VARIABLE_UPDATE_ENDED, async variables => {
        if (destroyed || revertingVarsDepth > 0) return;
        syncConfigFromStorage();
        if (!config.enabled || !config.sanitizeVariables) return;
        if (!variables || typeof variables !== 'object') return;
        const prevSnapshot = clonePlainData(variables);
        const res = sanitizeVariableTreeInPlace(variables, { ...config, enabled: true }, { pathPrefix: 'mvu' });
        if (!res.changed) return;
        const targetId = await resolveTargetMessageId();
        if (destroyed) return;
        mergeVariableHistory(targetId, {
          ...res,
          backups: targetId >= 0 ? [{ kind: 'mvu-message', messageId: targetId, snapshot: prevSnapshot }] : []
        });
        notify('info', `已同步净化 MVU 变量 ${res.hitCount} 处：${formatPairsPreview(res.details)}`);
      });
    }
  };

  if (mvuApi) {
    attachMvuHooks(mvuApi);
  } else if (typeof env.waitGlobalInitialized === 'function') {
    Promise.resolve(env.waitGlobalInitialized('Mvu'))
      .then(mod => {
        if (!destroyed && mod && typeof mod === 'object') {
          mvuApi = mod;
          attachMvuHooks(mod);
        }
      })
      .catch(() => {});
  }

  const runBgPatrolForMessage = async (messageId, expectedEpoch) => {
    if (destroyed || expectedEpoch !== bgPatrolState.chatEpoch) return;
    syncConfigFromStorage();
    const s = loadScannerSettings(configStore);
    if (!s.autoPatrolEnabled) return;
    if (s.mode === 'custom') {
      if (!s.apiUrl || !s.model) return;
    } else {
      if (typeof env.generateRaw !== 'function') return;
      if (isHostGeneratingNow()) return;
    }
    if (bgPatrolState.inFlight) {
      clearBgPatrol({ abortOnly: true });
    }
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    bgPatrolState.abortCtrl = ctrl;
    bgPatrolState.inFlight = true;
    let timeoutHandle = null;

    try {
      const msgs = await Promise.resolve(env.getChatMessages(messageId));
      if (destroyed || expectedEpoch !== bgPatrolState.chatEpoch) return;
      const msg = Array.isArray(msgs) ? msgs[0] : msgs;
      if (!msg || msg.role !== 'assistant' || typeof msg.message !== 'string') return;
      const rawText = msg.message;
      const prepared = prepareCleanedTextForAiScan(rawText, config);
      const minChars =
        customEnv && Number.isFinite(Number(customEnv.bgPatrolMinChars))
          ? Math.max(1, Number(customEnv.bgPatrolMinChars))
          : BG_PATROL_MIN_CHARS;
      if (!prepared.text || prepared.cleanedLength < minChars) return;

      const promptItems = loadScannerPromptItems(configStore);
      const compiled = compileAiScanMessages(promptItems, { text: prepared.text, extraNote: s.extraNote });
      if (!compiled.ok || compiled.messages.length === 0) return;

      const scanPromise = requestAiArchaicScan({
        env,
        settings: s,
        messages: compiled.messages,
        fetchImpl: customEnv && typeof customEnv.fetch === 'function' ? customEnv.fetch : null,
        signal: ctrl ? ctrl.signal : null
      });
      const timeoutPromise = new Promise((_, reject) => {
        timeoutHandle = setTimeout(() => {
          if (ctrl) {
            try {
              ctrl.abort();
            } catch {
              // ignore
            }
          }
          const err = new Error('bg-patrol-timeout');
          err.name = 'TimeoutError';
          reject(err);
        }, AI_SCAN_TIMEOUT_MS);
      });
      scanPromise.catch(() => {});
      const res = await Promise.race([scanPromise, timeoutPromise]);
      if (destroyed || expectedEpoch !== bgPatrolState.chatEpoch) return;
      if (ctrl && ctrl.signal && ctrl.signal.aborted) return;

      // 再次确认该楼未被切分支替换
      const recheckMsgs = await Promise.resolve(env.getChatMessages(messageId));
      if (destroyed || expectedEpoch !== bgPatrolState.chatEpoch) return;
      if (ctrl && ctrl.signal && ctrl.signal.aborted) return;
      const recheck = Array.isArray(recheckMsgs) ? recheckMsgs[0] : recheckMsgs;
      if (!recheck || recheck.message !== rawText) return;

      const parsed = parseAndValidateAiScanCandidates(res.text, prepared.text, config);
      if (!parsed.ok) return;
      const validChecked = parsed.candidates.filter(c => c && c.checked);
      if (validChecked.length > 0) {
        const currentPool = loadPatrolPool(configStore);
        const merged = mergeCandidatesIntoPatrolPool(currentPool, validChecked, prepared.text, { onlyChecked: true });
        savePatrolPool(merged.items, configStore);
      }
      if (typeof activePanelSyncPatrol === 'function') {
        try {
          activePanelSyncPatrol();
        } catch {
          // ignore
        }
      }
    } catch {
      // 后台巡检静默失败，绝不弹打扰 Toast
    } finally {
      if (timeoutHandle !== null) clearTimeout(timeoutHandle);
      if (bgPatrolState.abortCtrl === ctrl) {
        bgPatrolState.abortCtrl = null;
        bgPatrolState.inFlight = false;
      }
    }
  };

  const scheduleBgPatrol = messageId => {
    if (destroyed || typeof messageId !== 'number' || messageId < 0) return;
    const s = loadScannerSettings(configStore);
    if (!s.autoPatrolEnabled) return;
    if (bgPatrolState.timerId !== null) {
      clearTimeout(bgPatrolState.timerId);
      bgPatrolState.timerId = null;
    }
    const epoch = bgPatrolState.chatEpoch;
    const delay =
      customEnv && Number.isFinite(Number(customEnv.bgPatrolDebounceMs))
        ? Math.max(0, Number(customEnv.bgPatrolDebounceMs))
        : BG_PATROL_DEBOUNCE_MS;
    bgPatrolState.timerId = setTimeout(() => {
      bgPatrolState.timerId = null;
      runBgPatrolForMessage(messageId, epoch);
    }, delay);
  };

  registerListener(env.tavern_events.MESSAGE_RECEIVED, async messageId => {
    if (typeof messageId === 'number') {
      await processMessage(messageId);
      scheduleBgPatrol(messageId);
    }
  });
  if (env.tavern_events.MESSAGE_SWIPED) {
    registerListener(env.tavern_events.MESSAGE_SWIPED, async messageId => {
      if (typeof activeScanInvalidateOnSwipe === 'function') {
        activeScanInvalidateOnSwipe(messageId);
      }
      clearBgPatrol({ abortOnly: true });
      syncConfigFromStorage();
      if (config.handleSwipe && typeof messageId === 'number') await processMessage(messageId);
      if (typeof messageId === 'number') scheduleBgPatrol(messageId);
    });
  }
  if (env.tavern_events.CHAT_CHANGED) {
    registerListener(env.tavern_events.CHAT_CHANGED, () => {
      bgPatrolState.chatEpoch++;
      clearBgPatrol();
      if (typeof activeScanInvalidateOnSwipe === 'function') {
        activeScanInvalidateOnSwipe(null);
      }
    });
  }

  const resolveCurrentScriptId = () => {
    if (typeof env.getScriptId === 'function') {
      try {
        const id = env.getScriptId();
        if (typeof id === 'string' && id.trim()) return id.trim();
      } catch {
        // ignore
      }
    }
    if (typeof env.getIframeName === 'function') {
      try {
        const name = String(env.getIframeName() || '').trim();
        if (name.startsWith('TH-script--')) {
          const parts = name.split('--');
          const last = parts[parts.length - 1];
          if (last) return last;
        }
      } catch {
        // ignore
      }
    }
    return null;
  };

  const fetchTextWithTimeout = async (url, timeoutMs = 8000) => {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        ...(controller ? { signal: controller.signal } : {})
      });
      if (!res || !res.ok) {
        return { ok: false, status: res ? res.status : 'ERR', text: '' };
      }
      return { ok: true, status: res.status, text: await res.text() };
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  };

  /**
   * 跨作用域两阶段定位宿主脚本：
   * 1) 若已知 scriptId，先在全部 3 个作用域做精确 ID 匹配；一旦定位到所属作用域，仅锁定该作用域，绝不触碰其他作用域的副本；
   * 2) 仅当 scriptId 为空或 3 个作用域均未找到该 ID 时，才回退按特征匹配（且自动跳过显式禁用的副本）。
   */
  async function scanHostScopes(nextUrl, { fullSource = null, onlyIfOlderThan = null, detectOnly = true } = {}) {
    if (typeof env.getScriptTrees !== 'function') {
      return { supported: false, mode: 'none', scriptId: null, entries: [], anyChanged: false, modes: [] };
    }
    const scriptId = resolveCurrentScriptId();
    const loaded = [];
    for (const scope of ['global', 'character', 'preset']) {
      if (destroyed) break;
      try {
        const curTrees = await Promise.resolve(env.getScriptTrees({ type: scope }));
        if (Array.isArray(curTrees) && curTrees.length > 0) {
          loaded.push({ scope, trees: curTrees });
        }
      } catch {
        // 某些作用域（如未选中角色卡时的 character）不可用，跳过
      }
    }

    const collect = (mode, opts) => {
      const entries = [];
      const modes = [];
      let anyChanged = false;
      let totalMatched = 0;
      for (const item of loaded) {
        const preview = rewriteAntiArchaicInScriptTrees(item.trees, nextUrl, opts);
        totalMatched += preview.matchedNodes || 0;
        if (preview.matchedNodes > 0) {
          entries.push({ scope: item.scope, preview });
          if (preview.changed) anyChanged = true;
          for (const m of preview.modes || []) {
            if (!modes.includes(m)) modes.push(m);
          }
        }
      }
      return { supported: true, mode, scriptId, entries, anyChanged, modes, totalMatched };
    };

    if (scriptId) {
      const exact = collect('exact', {
        scriptId,
        allowFallback: false,
        fullSource,
        onlyIfOlderThan,
        detectOnly
      });
      if (exact.totalMatched > 0) return exact;
    }

    return collect('fallback', {
      scriptId: null,
      allowFallback: true,
      fullSource,
      onlyIfOlderThan,
      detectOnly
    });
  }

  /**
   * 将新版导入 URL（或内嵌源码）写回酒馆助手的持久化脚本库（global/character/preset），确保刷新页面后保持新版不回退。
   */
  async function persistScriptUpdate(nextUrl, { fullSource = null, onlyIfOlderThan = null } = {}) {
    if (destroyed) return { supported: false, updated: false, scopes: [], reason: 'destroyed' };
    const canRead = typeof env.getScriptTrees === 'function';
    const canUpdateWith = typeof env.updateScriptTreesWith === 'function';
    const canReplace = typeof env.replaceScriptTrees === 'function';
    if (!canRead || (!canUpdateWith && !canReplace)) {
      return { supported: false, updated: false, scopes: [], reason: 'no-script-api' };
    }

    const withTimeout = (promise, ms = 3500) => {
      let timer = null;
      return Promise.race([
        Promise.resolve(promise),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), ms);
        })
      ]).finally(() => {
        if (timer !== null) clearTimeout(timer);
      });
    };

    const scan = await scanHostScopes(nextUrl, { fullSource, onlyIfOlderThan, detectOnly: false });
    if (destroyed) {
      return { supported: true, updated: false, scopes: [], scriptId: scan.scriptId, reason: 'destroyed' };
    }
    const rewriteOpts =
      scan.mode === 'exact'
        ? { scriptId: scan.scriptId, allowFallback: false, fullSource, onlyIfOlderThan }
        : { scriptId: null, allowFallback: true, fullSource, onlyIfOlderThan };

    const updatedScopes = [];
    for (const entry of scan.entries) {
      if (destroyed) break;
      if (!entry.preview.changed) continue;
      const scope = entry.scope;
      try {
        if (canUpdateWith) {
          let didChange = false;
          await withTimeout(
            env.updateScriptTreesWith(
              latestTrees => {
                const rw = rewriteAntiArchaicInScriptTrees(latestTrees, nextUrl, rewriteOpts);
                if (rw.changed) didChange = true;
                return rw.trees;
              },
              { type: scope }
            )
          );
          if (didChange) updatedScopes.push(scope);
        } else {
          await withTimeout(env.replaceScriptTrees(entry.preview.trees, { type: scope }));
          updatedScopes.push(scope);
        }
      } catch {
        // 某些作用域写入不可用或超时，跳过继续尝试其余匹配作用域
      }
    }

    return {
      supported: true,
      updated: updatedScopes.length > 0,
      scopes: updatedScopes,
      scriptId: scan.scriptId
    };
  }

  /**
   * 仅只读检测宿主脚本是否仍停留在旧版本（绝不在初始化时主动触发脚本重装）。
   */
  async function detectOlderHostScript() {
    const selfSemver = parseSemver(SCRIPT_VERSION);
    if (!selfSemver || selfSemver.prerelease || selfSemver.build) return false;
    if (typeof env.getScriptTrees !== 'function') return false;
    const canonicalSelfUrl = `https://gcore.jsdelivr.net/gh/${VERSION_REPO}@${selfSemver.normalized}/dist/anti-archaic.js`;
    const scan = await scanHostScopes(canonicalSelfUrl, {
      onlyIfOlderThan: selfSemver.normalized,
      detectOnly: true
    });
    return Boolean(scan.anyChanged);
  }

  let panelCleanup = null;

  function closePanel() {
    if (panelCleanup) {
      try {
        panelCleanup();
      } catch {
        // ignore
      }
      panelCleanup = null;
    }
    const doc = getUiDocument();
    if (!doc) return;
    const old = doc.getElementById(PANEL_ID);
    if (old) old.remove();
  }

  const startQuarantineReview = async ({ settingsOverride = null } = {}) => {
    if (destroyed) return { ok: false, reason: 'destroyed' };
    if (quarantineReviewState.running) return { ok: false, reason: 'already-running' };

    const initialPool = loadPatrolPool(configStore);
    const targetItems = initialPool.filter(it => !it.unchecked);
    if (targetItems.length === 0) {
      setQuarantineStatus('当前没有已勾选的隔离区词条可供 AI 挑选', 'warn');
      notifyPanelQuarantineSync();
      return { ok: false, reason: 'empty' };
    }

    const settings = settingsOverride || loadScannerSettings(configStore);
    const myGen = ++quarantineReviewState.gen;
    if (quarantineReviewState.abortCtrl) {
      try {
        quarantineReviewState.abortCtrl.abort();
      } catch {
        // ignore
      }
    }
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    quarantineReviewState.abortCtrl = controller;
    quarantineReviewState.running = true;
    quarantineReviewState.targetCount = targetItems.length;

    const initialPoolIds = new Set(initialPool.map(it => it.id));
    const snapshotMap = new Map(
      targetItems.map(it => [it.id, { sourceWord: it.sourceWord, sourceReplace: it.sourceReplace }])
    );

    const effortHint =
      settings.reasoningEffort === 'low'
        ? ' · 低思考'
        : settings.reasoningEffort === 'medium'
          ? ' · 中思考'
          : settings.reasoningEffort === 'high'
            ? ' · 高思考'
            : '';
    const viaHint =
      settings.mode === 'tavern'
        ? '酒馆当前 API'
        : `外部接口（${settings.model || '未填模型'}${effortHint}）`;

    setQuarantineStatus(
      `正在调用 ${viaHint} 一次性复审 ${targetItems.length} 条已勾选词条（可关闭窗口，后台自动完成）…`,
      'info'
    );
    notifyPanelQuarantineSync();

    const reviewTimeoutMs = AI_SCAN_TIMEOUT_MS;
    let timedOut = false;
    let timeoutHandle = null;

    try {
      const reqPromise = requestPatrolPoolAiReview({
        env,
        settings,
        items: targetItems,
        fetchImpl: customEnv && typeof customEnv.fetch === 'function' ? customEnv.fetch : null,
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
      if (myGen !== quarantineReviewState.gen || destroyed) return { ok: false, reason: 'stale' };

      quarantineReviewState.running = false;
      quarantineReviewState.abortCtrl = null;
      quarantineReviewState.targetCount = 0;

      if (!res.ok || !res.parsed) {
        const failMsg = res.error || 'AI 挑选返回异常，隔离区词条保持原状';
        setQuarantineStatus(failMsg, 'err');
        notifyPanelQuarantineSync();
        notify('warning', failMsg);
        return { ok: false, reason: 'parse-error', error: failMsg };
      }

      syncConfigFromStorage();
      const latestPool = loadPatrolPool(configStore);
      const newArrivedCount = latestPool.filter(it => !initialPoolIds.has(it.id)).length;
      const applied = applyPatrolReviewDecisions(latestPool, res.parsed.decisions, {
        snapshotMap,
        userConfig: config
      });

      let saveRes = { items: applied.items, saved: true, trimmed: false, error: null };
      if (applied.poolChanged) {
        saveRes = savePatrolPool(applied.items, configStore);
        if (!saveRes.saved) {
          const errMsg = `AI 挑选已完成，但写入本地存储失败（${saveRes.error || '存储空间不足'}），隔离区保持原状`;
          setQuarantineStatus(errMsg, 'err');
          notifyPanelQuarantineSync();
          notify('error', errMsg);
          return { ok: false, reason: 'save-error', error: errMsg };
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
      if (st.skippedChangedCount > 0) details.push(`并发变动跳过 ${st.skippedChangedCount} 条`);
      if (res.parsed.missingCount > 0) details.push(`未返回 ${res.parsed.missingCount} 条已保持原状`);
      if (res.parsed.salvaged) details.push('输出末尾截断已抢救前半段');
      if (saveRes.trimmed) details.push('存储空间紧张已自动裁剪部分较旧暂存词');
      if (newArrivedCount > 0) details.push(`期间后台新入队 ${newArrivedCount} 条未审`);
      const summaryMsg = `${parts[0]}：${details.join('，') || '无变更'}`;

      const onlySkippedOrEmpty = st.appliedCount === 0 && (st.skippedChangedCount > 0 || latestPool.length === 0);
      setQuarantineStatus(summaryMsg, onlySkippedOrEmpty ? 'warn' : 'ok');
      notifyPanelQuarantineSync({ flash: applied.poolChanged || st.droppedCount > 0 });
      notify(onlySkippedOrEmpty ? 'warning' : 'success', summaryMsg);
      return { ok: true, summaryMsg, stats: st };
    } catch (e) {
      if (myGen !== quarantineReviewState.gen || destroyed) return { ok: false, reason: 'stale' };
      quarantineReviewState.running = false;
      quarantineReviewState.abortCtrl = null;
      quarantineReviewState.targetCount = 0;
      if (timedOut || (e && e.name === 'TimeoutError')) {
        const timeoutMsg = e && e.message ? e.message : 'AI 挑选超时，隔离区保持原状';
        setQuarantineStatus(timeoutMsg, 'err');
        notifyPanelQuarantineSync();
        notify('warning', timeoutMsg);
        return { ok: false, reason: 'timeout', error: timeoutMsg };
      }
      if (e && e.name === 'AbortError') {
        setQuarantineStatus('已取消 AI 挑选，隔离区词条保持原状', 'warn');
        notifyPanelQuarantineSync();
        return { ok: false, reason: 'aborted' };
      }
      const errMsg = `AI 挑选失败：${e && e.message ? e.message : String(e)}`;
      setQuarantineStatus(errMsg, 'err');
      notifyPanelQuarantineSync();
      notify('error', errMsg);
      return { ok: false, reason: 'error', error: errMsg };
    } finally {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
        timeoutHandle = null;
      }
      if (quarantineReviewState.abortCtrl === controller) {
        quarantineReviewState.abortCtrl = null;
      }
    }
  };

  const panelRuntimeBridge = {
    customEnv,
    env,
    g,
    hostGlobal,
    configStore,
    bgPatrolState,
    quarantineReviewState,
    historyList,
    get api() { return apiRef; },
    get config() { return config; },
    get configLoadCorrupted() { return configLoadCorrupted; },
    get destroyed() { return destroyed; },
    get lastUpdateInfo() { return lastUpdateInfo; },
    set lastUpdateInfo(v) { lastUpdateInfo = v; },
    get activePanelSyncUi() { return activePanelSyncUi; },
    set activePanelSyncUi(v) { activePanelSyncUi = v; },
    get activePanelSyncScanner() { return activePanelSyncScanner; },
    set activePanelSyncScanner(v) { activePanelSyncScanner = v; },
    get activePanelSyncPatrol() { return activePanelSyncPatrol; },
    set activePanelSyncPatrol(v) { activePanelSyncPatrol = v; },
    get activeScanInvalidateOnSwipe() { return activeScanInvalidateOnSwipe; },
    set activeScanInvalidateOnSwipe(v) { activeScanInvalidateOnSwipe = v; },
    get dismissedScannerPromptRev() { return dismissedScannerPromptRev; },
    set dismissedScannerPromptRev(v) { dismissedScannerPromptRev = v; },
    get panelCleanup() { return panelCleanup; },
    set panelCleanup(v) { panelCleanup = v; },
    clearBgPatrol,
    setQuarantineStatus,
    startQuarantineReview,
    cancelQuarantineReview,
    persistSessionState,
    notify,
    syncConfigFromStorage,
    mutateConfig,
    sanitizeVariablesNow,
    processMessage,
    findLatestAssistantMessage,
    processLatestAssistant,
    revertLast,
    fetchTextWithTimeout,
    scanHostScopes,
    persistScriptUpdate,
    detectOlderHostScript,
    closePanel,
    openPanel
  };

  function openPanel(initialTab = 'general') {
    return openTavernPanel(panelRuntimeBridge, initialTab);
  }

  try {
    if (typeof env.appendInexistentScriptButtons === 'function') {
      env.appendInexistentScriptButtons([{ name: BUTTON_NAME, visible: true }]);
    }
    if (typeof env.getButtonEvent === 'function') {
      registerListener(env.getButtonEvent(BUTTON_NAME), () => openPanel('general'));
    } else if (typeof env.eventOnButton === 'function') {
      const ret = env.eventOnButton(BUTTON_NAME, () => openPanel('general'));
      cleanups.push(() => {
        try {
          if (ret && typeof ret.stop === 'function') ret.stop();
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // ignore
  }

  const api = {
    version: SCRIPT_VERSION,
    ruleCount: RULE_COUNT,
    applyAntiArchaic: (text, overrideCfg) => {
      if (!overrideCfg) syncConfigFromStorage();
      return applyAntiArchaic(text, overrideCfg || config);
    },
    getConfig: () => {
      syncConfigFromStorage();
      return normalizeConfig(config);
    },
    setConfig: next => {
      mutateConfig(latest => ({ ...latest, ...next }));
      return normalizeConfig(config);
    },
    exportConfig: () => {
      syncConfigFromStorage();
      return exportConfigData(config);
    },
    previewImportConfig: (raw, opts) => {
      syncConfigFromStorage();
      return previewImportConfigData(raw, config, opts);
    },
    importConfig: (raw, opts) => {
      let res = null;
      mutateConfig(latest => {
        res = importConfigData(raw, latest, opts);
        return res.config;
      });
      return res;
    },
    checkForUpdates: opts => {
      syncConfigFromStorage();
      return checkForUpdates({ userConfig: config, ...opts });
    },
    getHistory: () =>
      historyList.map(h => ({
        ...h,
        hits: Array.isArray(h.hits) ? h.hits.map(x => ({ ...x })) : [],
        details: [...(h.details || [])],
        varBackups: Array.isArray(h.varBackups) ? clonePlainData(h.varBackups) : []
      })),
    processMessage,
    processLatestAssistant,
    sanitizeVariablesNow,
    persistScriptUpdate,
    detectOlderHostScript,
    revertLast,
    openPanel,
    closePanel,
    getBgPatrolState: () => ({
      inFlight: bgPatrolState.inFlight,
      poolCount: loadPatrolPool(configStore).length
    }),
    getQuarantineReviewState: () => ({
      running: quarantineReviewState.running,
      targetCount: quarantineReviewState.targetCount,
      statusMsg: quarantineReviewState.statusMsg,
      statusTone: quarantineReviewState.statusTone
    }),
    destroy() {
      if (destroyed) return;
      persistSessionState();
      destroyed = true;
      bgPatrolState.chatEpoch++;
      clearBgPatrol({ abortOnly: true });
      cancelQuarantineReview({ silent: true });
      closePanel();
      while (cleanups.length > 0) {
        const fn = cleanups.pop();
        try {
          fn();
        } catch {
          // ignore
        }
      }
      if (!customEnv && g[GLOBAL_KEY] === api) {
        try {
          delete g[GLOBAL_KEY];
        } catch {
          // ignore
        }
      }
      if (!customEnv && hostGlobal && hostGlobal[GLOBAL_KEY] === api) {
        try {
          delete hostGlobal[GLOBAL_KEY];
        } catch {
          // ignore
        }
      }
    }
  };
  apiRef = api;

  if (!customEnv && typeof window !== 'undefined') {
    const storageWins = Array.from(new Set([window, hostGlobal].filter(w => w && typeof w.addEventListener === 'function')));
    if (storageWins.length > 0) {
      const onStorage = ev => {
        if (destroyed) return;
        if (!ev || ev.key === null || ev.key === STORAGE_KEY) {
          syncConfigFromStorage();
        }
        if (
          !ev ||
          ev.key === null ||
          ev.key === SCANNER_SECRET_KEY ||
          ev.key === SCANNER_PROMPTS_KEY ||
          ev.key === SCANNER_PROMPT_REV_KEY
        ) {
          if (typeof activePanelSyncScanner === 'function') activePanelSyncScanner();
        }
        if (!ev || ev.key === null || ev.key === PATROL_POOL_KEY) {
          if (quarantineReviewState.running && loadPatrolPool(configStore).length === 0) {
            cancelQuarantineReview({
              statusMsg: '检测到隔离区已被其他页面清空，已自动中止 AI 挑选',
              statusTone: 'warn'
            });
            notify('warning', '检测到隔离区已被其他页面清空，已自动中止 AI 挑选');
          } else if (typeof activePanelSyncPatrol === 'function') {
            activePanelSyncPatrol();
          }
        }
      };
      for (const w of storageWins) {
        try {
          w.addEventListener('storage', onStorage);
          cleanups.push(() => {
            try {
              w.removeEventListener('storage', onStorage);
            } catch {
              // ignore
            }
          });
        } catch {
          // ignore
        }
      }
    }
    if (typeof window.addEventListener === 'function') {
      const onFrameUnload = () => {
        try {
          api.destroy();
        } catch {
          // ignore
        }
      };
      window.addEventListener('pagehide', onFrameUnload);
      window.addEventListener('beforeunload', onFrameUnload);
      cleanups.push(() => {
        try {
          window.removeEventListener('pagehide', onFrameUnload);
          window.removeEventListener('beforeunload', onFrameUnload);
        } catch {
          // ignore
        }
      });
    }
    // 沿脚本 iframe 祖先链逐级仅监听直接子节点（不开 subtree），零流式输出开销且全生命周期捕获卸载
    try {
      const frameEl = window.frameElement || null;
      const frameDoc = frameEl ? frameEl.ownerDocument : null;
      const frameWin = frameDoc ? frameDoc.defaultView : null;
      const ObsCtor = (frameWin && frameWin.MutationObserver) || (typeof MutationObserver === 'function' ? MutationObserver : null);
      if (frameEl && frameEl.parentNode && ObsCtor) {
        const ancestorObserver = new ObsCtor(() => {
          if (!frameEl.isConnected) {
            api.destroy();
          }
        });
        for (let p = frameEl.parentNode; p && p !== frameDoc; p = p.parentNode) {
          ancestorObserver.observe(p, { childList: true });
        }
        if (frameDoc) ancestorObserver.observe(frameDoc, { childList: true });
        cleanups.push(() => {
          try {
            ancestorObserver.disconnect();
          } catch {
            // ignore
          }
        });
      }
    } catch {
      // ignore
    }
  }

  if (!customEnv) {
    g[GLOBAL_KEY] = api;
    if (hostGlobal && hostGlobal !== g) {
      try {
        hostGlobal[GLOBAL_KEY] = api;
      } catch {
        // ignore
      }
    }
  }
  return api;
}

