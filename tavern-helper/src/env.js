// 宿主 DOM/iframe 环境解析、文件下载与替换明细摘要格式化

import {
  resolveTopSameOriginWindow
} from './constants.js';

export function getUiDocument() {
  try {
    const topWin = resolveTopSameOriginWindow();
    if (topWin && topWin.document && (topWin.document.documentElement || topWin.document.body)) {
      return topWin.document;
    }
  } catch {
    // 跨域回退
  }
  if (typeof document !== 'undefined' && (document.documentElement || document.body)) return document;
  return null;
}

export function triggerDownloadJson(doc, obj, filename) {
  const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
  const URLApi = win?.URL || (typeof URL !== 'undefined' ? URL : null);
  const BlobCtor = win?.Blob || (typeof Blob !== 'undefined' ? Blob : null);
  if (!URLApi || !BlobCtor) return false;
  const blob = new BlobCtor([JSON.stringify(obj, null, 2) + '\n'], { type: 'application/json' });
  const a = doc.createElement('a');
  a.href = URLApi.createObjectURL(blob);
  a.download = filename;
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => {
    try {
      URLApi.revokeObjectURL(a.href);
    } catch {
      // ignore
    }
  }, 1500);
  return true;
}

export function resolveTavernEnv(customEnv = null) {
  if (customEnv) return customEnv;
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  const topWin = resolveTopSameOriginWindow();
  const ancestorWins = [];
  if (typeof window !== 'undefined') {
    let cur = window;
    for (let i = 0; i < 16; i++) {
      try {
        const next = cur.parent;
        if (!next || next === cur) break;
        if (!next.document) break;
        ancestorWins.push(next);
        cur = next;
      } catch {
        break;
      }
    }
  }
  if (topWin && topWin !== window && !ancestorWins.includes(topWin)) {
    ancestorWins.push(topWin);
  }

  const pick = key => {
    if (g.TavernHelper && g.TavernHelper[key] !== undefined) return g.TavernHelper[key];
    if (g[key] !== undefined) return g[key];
    for (const w of ancestorWins) {
      try {
        if (w && w.TavernHelper && w.TavernHelper[key] !== undefined) return w.TavernHelper[key];
        if (w && w[key] !== undefined) return w[key];
      } catch {
        // ignore cross-origin
      }
    }
    return undefined;
  };
  const pickMethod = key => {
    if (g.TavernHelper && typeof g.TavernHelper[key] === 'function') return g.TavernHelper[key].bind(g.TavernHelper);
    if (typeof g[key] === 'function') return g[key].bind(g);
    for (const w of ancestorWins) {
      try {
        if (w && w.TavernHelper && typeof w.TavernHelper[key] === 'function') return w.TavernHelper[key].bind(w.TavernHelper);
        if (w && typeof w[key] === 'function') return w[key].bind(w);
      } catch {
        // ignore cross-origin
      }
    }
    return undefined;
  };
  const pickLocal = key => {
    if (g.TavernHelper && g.TavernHelper[key] !== undefined) return g.TavernHelper[key];
    if (g[key] !== undefined) return g[key];
    return undefined;
  };

  const eventOn = pick('eventOn');
  const eventRemoveListener = pick('eventRemoveListener');
  const tavern_events = pick('tavern_events');
  const getChatMessages = pick('getChatMessages');
  const setChatMessages = pick('setChatMessages');
  const getLastMessageId = pick('getLastMessageId');
  const getCurrentChatId = pickMethod('getCurrentChatId');
  const generateRaw = pick('generateRaw');
  const getModelList = pickMethod('getModelList');
  const stopGenerationById = pick('stopGenerationById');
  const getVariables = pick('getVariables');
  const replaceVariables = pick('replaceVariables');
  const updateVariablesWith = pick('updateVariablesWith');
  const Mvu = pick('Mvu');
  const waitGlobalInitialized = pick('waitGlobalInitialized');
  const getScriptId = pickLocal('getScriptId');
  const getIframeName = pickLocal('getIframeName');
  const getScriptTrees = pick('getScriptTrees');
  const replaceScriptTrees = pick('replaceScriptTrees');
  const updateScriptTreesWith = pick('updateScriptTreesWith');
  const appendInexistentScriptButtons = pick('appendInexistentScriptButtons');
  const getButtonEvent = pick('getButtonEvent');
  const eventOnButton = pick('eventOnButton');
  const toastr = pick('toastr');
  const SillyTavern = pick('SillyTavern');
  const getRequestHeaders =
    pick('getRequestHeaders') ||
    (SillyTavern && typeof SillyTavern.getContext === 'function'
      ? () => {
          try {
            const fn = SillyTavern.getContext()?.getRequestHeaders;
            return typeof fn === 'function' ? fn() : {};
          } catch {
            return {};
          }
        }
      : undefined);

  return {
    hasTavernHelper: Boolean(eventOn && tavern_events && getChatMessages && setChatMessages),
    eventOn,
    eventRemoveListener,
    tavern_events,
    getChatMessages,
    setChatMessages,
    getLastMessageId,
    getCurrentChatId,
    generateRaw,
    getModelList,
    stopGenerationById,
    getVariables,
    replaceVariables,
    updateVariablesWith,
    Mvu,
    waitGlobalInitialized,
    getScriptId,
    getIframeName,
    getScriptTrees,
    replaceScriptTrees,
    updateScriptTreesWith,
    appendInexistentScriptButtons,
    getButtonEvent,
    eventOnButton,
    toastr,
    SillyTavern,
    getRequestHeaders
  };
}

export function formatPairsPreview(details, maxItems = 4) {
  const uniq = [];
  const seen = new Set();
  for (const d of details || []) {
    const pair = `${d.from}→${d.to === '' ? '空' : d.to}`;
    if (!seen.has(pair)) {
      seen.add(pair);
      uniq.push(pair);
    }
  }
  const shown = uniq.slice(0, maxItems).join('、');
  return uniq.length > maxItems ? `${shown} 等${uniq.length}种` : shown;
}

