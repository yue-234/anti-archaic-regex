/**
 * 将根目录全部 regex-*.json 编译打包为单个酒馆助手（Tavern Helper / JS-Slash-Runner）脚本：
 *   dist/anti-archaic.js
 *
 * 玩家在酒馆助手中仅需新建 1 条脚本并写入一行即可使用：
 *   import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js'
 *
 * 用法：
 *   node build-tavern-helper.js [--out dist/anti-archaic.js]
 */

const fs = require('fs');
const path = require('path');
const { loadRuleFiles, validateRules } = require('./rules-common');

function buildRuntimeSource(packedRules) {
  const rulesJson = JSON.stringify(packedRules);
  const ruleCount = packedRules.length;

  return `/**
 * 古法杀古风 · 酒馆助手（Tavern Helper / JS-Slash-Runner）单文件脚本
 * 仓库：https://github.com/yue-234/anti-archaic-regex
 * 内置规则：${ruleCount} 条（由 build-tavern-helper.js 自动编译，请勿手动编辑此产物）
 *
 * 用法（酒馆助手新建 1 条脚本，仅写这一行）：
 *   import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js'
 */

export const RULE_COUNT = ${ruleCount};
export const RAW_RULES = ${rulesJson};

export const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  protectCodeAndTags: true,
  skipThinkBlock: false,
  handleSwipe: true,
  showToast: true,
  whitelist: [],
  disabledRules: [],
  customRules: []
});

const STORAGE_KEY = 'anti_archaic_helper_config_v1';
const BUTTON_NAME = '古法杀古风';
const PANEL_ID = 'anti-archaic-helper-modal';
const GLOBAL_KEY = '__ANTI_ARCHAIC_HELPER__';

const COMPILED_RULES = RAW_RULES.map(([name, source, flags, replaceString]) => ({
  name,
  source,
  flags,
  replaceString,
  re: new RegExp(source, flags)
}));

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^$()|[\\]\\\\{}]/g, '\\\\$&');
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeConfig(input) {
  const src = input && typeof input === 'object' ? input : {};
  const toStrArray = val =>
    Array.isArray(val)
      ? Array.from(new Set(val.map(s => String(s ?? '').trim()).filter(Boolean)))
      : [];
  const customRules = Array.isArray(src.customRules)
    ? src.customRules
        .filter(r => r && typeof r.find === 'string' && r.find.trim())
        .map(r => ({
          find: r.find.trim(),
          replace: typeof r.replace === 'string' ? r.replace : '',
          isRegex: Boolean(r.isRegex)
        }))
    : [];

  return {
    enabled: src.enabled !== false,
    protectCodeAndTags: src.protectCodeAndTags !== false,
    skipThinkBlock: Boolean(src.skipThinkBlock),
    handleSwipe: src.handleSwipe !== false,
    showToast: src.showToast !== false,
    whitelist: toStrArray(src.whitelist),
    disabledRules: toStrArray(src.disabledRules),
    customRules
  };
}

function parseCustomRule(item) {
  const raw = String(item.find || '').trim();
  if (!raw) return null;
  let re;
  if (item.isRegex || (raw.startsWith('/') && raw.lastIndexOf('/') > 0)) {
    const lastSlash = raw.lastIndexOf('/');
    if (raw.startsWith('/') && lastSlash > 0) {
      const pattern = raw.slice(1, lastSlash);
      const flags = raw.slice(lastSlash + 1) || 'g';
      const safeFlags = flags.includes('g') ? flags : flags + 'g';
      re = new RegExp(pattern, safeFlags);
    } else {
      re = new RegExp(raw, 'g');
    }
  } else {
    re = new RegExp(escapeRegExp(raw), 'g');
  }
  if (re.test('')) return null;
  return {
    name: \`自定义:\${raw.slice(0, 24)}\`,
    re,
    replaceString: typeof item.replace === 'string' ? item.replace : ''
  };
}

function makeSentinelPrefix(text) {
  let salt = 0;
  let prefix = '\\uE000AA0_';
  while (text.includes(prefix)) {
    salt++;
    prefix = \`\\uE000AA\${salt}_\`;
  }
  return prefix;
}

function protectSegments(text, config) {
  const tokens = [];
  const prefix = makeSentinelPrefix(text);
  let cur = text;

  const maskPattern = re => {
    cur = cur.replace(re, match => {
      const id = tokens.length;
      const placeholder = \`\${prefix}\${id}\\uE001\`;
      tokens.push([placeholder, match]);
      return placeholder;
    });
  };

  if (config.skipThinkBlock) {
    maskPattern(/<(?:think|thinking)\\b[^>]*>[\\s\\S]*?<\\/(?:think|thinking)>/gi);
  }

  if (config.protectCodeAndTags) {
    maskPattern(/\`\`\`[\\s\\S]*?\`\`\`/g);
    maskPattern(/<style\\b[^>]*>[\\s\\S]*?<\\/style>/gi);
    maskPattern(/<script\\b[^>]*>[\\s\\S]*?<\\/script>/gi);
    maskPattern(/\`[^\`\\n]+\`/g);
    maskPattern(/<!--[\\s\\S]*?-->/g);
    maskPattern(/<\\/?[a-zA-Z][a-zA-Z0-9:-]*(?:\\s+[a-zA-Z_:][-a-zA-Z0-9_:.]*(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s"'=<>\`]+))?)*\\s*\\/?>/g);
  }

  if (config.whitelist.length > 0) {
    const sorted = [...config.whitelist].sort((a, b) => b.length - a.length);
    for (const word of sorted) {
      maskPattern(new RegExp(escapeRegExp(word), 'g'));
    }
  }

  return { masked: cur, tokens };
}

function restoreSegments(text, tokens) {
  let cur = text;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const [placeholder, original] = tokens[i];
    cur = cur.split(placeholder).join(original);
  }
  return cur;
}

/**
 * 纯函数替换引擎：执行全部启用规则 + 安全区保护 + 白名单 + 用户自定义规则。
 * @param {string} text 原始文本
 * @param {object} [userConfig] 可选配置（默认使用 DEFAULT_CONFIG）
 * @returns {{ text: string, changed: boolean, hitCount: number, hits: Array<{ name: string, count: number }> }}
 */
export function applyAntiArchaic(text, userConfig = DEFAULT_CONFIG) {
  if (typeof text !== 'string' || !text) {
    return { text: text ?? '', changed: false, hitCount: 0, hits: [] };
  }
  const config = normalizeConfig(userConfig);
  if (!config.enabled) {
    return { text, changed: false, hitCount: 0, hits: [] };
  }

  const disabledSet = new Set(config.disabledRules);
  const { masked, tokens } = protectSegments(text, config);
  let cur = masked;
  const hits = [];
  let hitCount = 0;

  const runRule = rule => {
    rule.re.lastIndex = 0;
    const matches = cur.match(rule.re);
    if (!matches || matches.length === 0) return;
    rule.re.lastIndex = 0;
    const next = cur.replace(rule.re, rule.replaceString);
    if (next !== cur) {
      cur = next;
      hits.push({ name: rule.name, count: matches.length });
      hitCount += matches.length;
    }
  };

  for (const rule of COMPILED_RULES) {
    if (disabledSet.has(rule.name)) continue;
    runRule(rule);
  }

  for (const item of config.customRules) {
    try {
      const parsed = parseCustomRule(item);
      if (parsed) runRule(parsed);
    } catch {
      // 忽略用户填写的非法自定义正则，避免中断整轮替换
    }
  }

  const restored = restoreSegments(cur, tokens);
  return {
    text: restored,
    changed: restored !== text,
    hitCount,
    hits
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.parent && window.parent.localStorage) {
      return window.parent.localStorage;
    }
  } catch {
    // 跨域沙箱回退到当前窗口 localStorage
  }
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    return null;
  }
  return null;
}

function loadConfig() {
  const storage = getStorage();
  if (!storage) return normalizeConfig(DEFAULT_CONFIG);
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return normalizeConfig(DEFAULT_CONFIG);
    return normalizeConfig(JSON.parse(raw));
  } catch {
    return normalizeConfig(DEFAULT_CONFIG);
  }
}

function saveConfig(cfg) {
  const normalized = normalizeConfig(cfg);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // 存储空间不足或被禁用时忽略持久化失败
    }
  }
  return normalized;
}

function getUiDocument() {
  try {
    if (typeof window !== 'undefined' && window.parent && window.parent.document && window.parent.document.body) {
      return window.parent.document;
    }
  } catch {
    // 跨域回退
  }
  if (typeof document !== 'undefined' && document.body) return document;
  return null;
}

function resolveTavernEnv(customEnv = null) {
  if (customEnv) return customEnv;
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  let parentG = null;
  try {
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      parentG = window.parent;
    }
  } catch {
    parentG = null;
  }

  const pick = key => {
    if (g.TavernHelper && g.TavernHelper[key] !== undefined) return g.TavernHelper[key];
    if (g[key] !== undefined) return g[key];
    if (parentG && parentG.TavernHelper && parentG.TavernHelper[key] !== undefined) return parentG.TavernHelper[key];
    if (parentG && parentG[key] !== undefined) return parentG[key];
    return undefined;
  };

  const eventOn = pick('eventOn');
  const eventRemoveListener = pick('eventRemoveListener');
  const tavern_events = pick('tavern_events');
  const getChatMessages = pick('getChatMessages');
  const setChatMessages = pick('setChatMessages');
  const getLastMessageId = pick('getLastMessageId');
  const appendInexistentScriptButtons = pick('appendInexistentScriptButtons');
  const getButtonEvent = pick('getButtonEvent');
  const eventOnButton = pick('eventOnButton');
  const toastr = pick('toastr');

  return {
    hasTavernHelper: Boolean(eventOn && tavern_events && getChatMessages && setChatMessages),
    eventOn,
    eventRemoveListener,
    tavern_events,
    getChatMessages,
    setChatMessages,
    getLastMessageId,
    appendInexistentScriptButtons,
    getButtonEvent,
    eventOnButton,
    toastr
  };
}

function parseCustomRuleLines(text) {
  const lines = String(text || '').split(/\\r?\\n/);
  const list = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const find = line.slice(0, eqIdx).trim();
    const replace = line.slice(eqIdx + 1);
    if (!find) continue;
    const isRegex = find.startsWith('/') && find.lastIndexOf('/') > 0;
    list.push({ find, replace, isRegex });
  }
  return list;
}

function formatCustomRuleLines(list) {
  return (list || []).map(r => \`\${r.find}=\${r.replace ?? ''}\`).join('\\n');
}

/**
 * 初始化并挂载酒馆助手运行时（支持在测试中传入 mockEnv）。
 */
export function initTavernHelper(customEnv = null) {
  const env = resolveTavernEnv(customEnv);
  if (!env.hasTavernHelper) return null;

  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  if (!customEnv && g[GLOBAL_KEY] && typeof g[GLOBAL_KEY].destroy === 'function') {
    try {
      g[GLOBAL_KEY].destroy();
    } catch {
      // 忽略旧实例清理错误
    }
  }

  let config = loadConfig();
  const processingIds = new Set();
  const historyList = [];
  const revertedSignatures = new Map();
  const cleanups = [];
  let destroyed = false;

  const notify = (level, msg) => {
    if (!config.showToast && level === 'info') return;
    try {
      if (env.toastr && typeof env.toastr[level] === 'function') {
        env.toastr[level](msg, '古法杀古风');
      }
    } catch {
      // 忽略通知失败
    }
  };

  const recordHistory = entry => {
    const existingIdx = historyList.findIndex(x => x.messageId === entry.messageId);
    if (existingIdx >= 0) {
      const prev = historyList[existingIdx];
      historyList.splice(existingIdx, 1);
      historyList.unshift({
        ...entry,
        rawText: prev.rawText
      });
    } else {
      historyList.unshift(entry);
    }
    if (historyList.length > 30) historyList.length = 30;
  };

  async function processMessage(messageId, { force = false } = {}) {
    if (destroyed) return { changed: false, reason: 'destroyed' };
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

      if (!force && revertedSignatures.get(messageId) === msg.message) {
        return { changed: false, reason: 'reverted-by-user' };
      }

      const res = applyAntiArchaic(msg.message, { ...config, enabled: true });
      if (!res.changed) return { changed: false, hitCount: 0, hits: [] };

      await Promise.resolve(
        env.setChatMessages([{ message_id: messageId, message: res.text }], { refresh: 'affected' })
      );
      revertedSignatures.delete(messageId);
      recordHistory({
        messageId,
        rawText: msg.message,
        newText: res.text,
        hitCount: res.hitCount,
        hits: res.hits,
        timestamp: Date.now()
      });

      const topNames = res.hits.slice(0, 3).map(h => h.name).join('、');
      const suffix = res.hits.length > 3 ? \` 等 \${res.hits.length} 条规则\` : '';
      notify('info', \`第 \${messageId} 楼已替换 \${res.hitCount} 处（\${topNames}\${suffix}）\`);
      return { changed: true, hitCount: res.hitCount, hits: res.hits, messageId };
    } finally {
      processingIds.delete(messageId);
    }
  }

  async function processLatestAssistant() {
    let lastId = -1;
    if (typeof env.getLastMessageId === 'function') {
      lastId = await Promise.resolve(env.getLastMessageId());
    } else {
      const tail = await Promise.resolve(env.getChatMessages(-1));
      if (Array.isArray(tail) && tail[0] && typeof tail[0].message_id === 'number') {
        lastId = tail[0].message_id;
      }
    }
    if (typeof lastId !== 'number' || lastId < 0) {
      notify('warning', '当前没有可处理的楼层');
      return { changed: false, reason: 'no-messages' };
    }
    for (let id = lastId; id >= Math.max(0, lastId - 5); id--) {
      const list = await Promise.resolve(env.getChatMessages(id));
      if (Array.isArray(list) && list[0] && list[0].role === 'assistant') {
        const res = await processMessage(id, { force: true });
        if (!res.changed) notify('info', \`第 \${id} 楼未命中任何古风词\`);
        return res;
      }
    }
    notify('warning', '最近楼层中未找到 AI 回复');
    return { changed: false, reason: 'no-assistant' };
  }

  async function revertLast() {
    if (historyList.length === 0) {
      notify('warning', '当前会话暂无可撤回的替换记录');
      return { reverted: false };
    }
    const last = historyList.shift();
    processingIds.add(last.messageId);
    try {
      revertedSignatures.set(last.messageId, last.rawText);
      await Promise.resolve(
        env.setChatMessages([{ message_id: last.messageId, message: last.rawText }], { refresh: 'affected' })
      );
      notify('success', \`已撤回第 \${last.messageId} 楼的杀古风替换\`);
      return { reverted: true, messageId: last.messageId };
    } finally {
      processingIds.delete(last.messageId);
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
        // 忽略卸载异常
      }
    });
  }

  const onMessageReceived = async messageId => {
    if (typeof messageId === 'number') {
      await processMessage(messageId);
    }
  };

  const onMessageSwiped = async messageId => {
    if (!config.handleSwipe) return;
    if (typeof messageId === 'number') {
      await processMessage(messageId);
    }
  };

  registerListener(env.tavern_events.MESSAGE_RECEIVED, onMessageReceived);
  if (env.tavern_events.MESSAGE_SWIPED) {
    registerListener(env.tavern_events.MESSAGE_SWIPED, onMessageSwiped);
  }

  function closePanel() {
    const doc = getUiDocument();
    if (!doc) return;
    const old = doc.getElementById(PANEL_ID);
    if (old) old.remove();
  }

  function openPanel() {
    const doc = getUiDocument();
    if (!doc) return;
    closePanel();

    const overlay = doc.createElement('div');
    overlay.id = PANEL_ID;
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.62);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;';

    const historyHtml =
      historyList.length === 0
        ? '<div style="color:#8b949e;font-size:12px;">本次会话尚无替换记录</div>'
        : historyList
            .slice(0, 6)
            .map(h => {
              const summary = h.hits
                .slice(0, 5)
                .map(x => \`\${x.name}×\${x.count}\`)
                .join('、');
              const more = h.hits.length > 5 ? \` 等\${h.hits.length}项\` : '';
              return \`<div style="font-size:12px;padding:4px 0;border-bottom:1px solid #2a3644;"><b>#\${h.messageId}楼</b>（\${h.hitCount}处）：\${escHtml(summary + more)}</div>\`;
            })
            .join('');

    overlay.innerHTML = \`
      <div style="width:min(560px,100%);max-height:88vh;overflow:auto;background:#161d24;color:#e6edf3;border:1px solid #2a3644;border-radius:12px;padding:18px;box-shadow:0 16px 40px rgba(0,0,0,0.45);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div style="font-size:16px;font-weight:600;">古法杀古风 · 酒馆助手版 <span style="font-size:12px;font-weight:400;color:#58a6ff;">(\${RULE_COUNT}条规则)</span></div>
          <button type="button" data-aa-action="close" style="background:transparent;border:1px solid #2a3644;color:#e6edf3;border-radius:6px;padding:3px 9px;cursor:pointer;">✕</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;font-size:13px;">
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-enabled" \${config.enabled ? 'checked' : ''} /> 启用自动杀古风</label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-protect" \${config.protectCodeAndTags ? 'checked' : ''} /> 保护代码块与HTML标签</label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-swipe" \${config.handleSwipe ? 'checked' : ''} /> 切换 Swipe 时自动处理</label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-think" \${config.skipThinkBlock ? 'checked' : ''} /> 跳过 &lt;think&gt; 思维链</label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-toast" \${config.showToast ? 'checked' : ''} /> 替换后弹出轻提示</label>
        </div>

        <div style="margin-bottom:10px;">
          <div style="font-size:12px;color:#8b949e;margin-bottom:4px;">白名单（每行一个词，命中的专有名词/角色名将原样保护不被误杀）：</div>
          <textarea id="aa-whitelist" rows="3" placeholder="例如：&#10;药膏&#10;百夫长" style="width:100%;box-sizing:border-box;background:#0b1015;color:#e6edf3;border:1px solid #2a3644;border-radius:8px;padding:8px;font-size:12px;">\${escHtml(config.whitelist.join('\\n'))}</textarea>
        </div>

        <div style="margin-bottom:12px;">
          <div style="font-size:12px;color:#8b949e;margin-bottom:4px;">自定义追加替换（每行一条 <code>原词=替换词</code>，也支持 <code>/正则/g=替换词</code>）：</div>
          <textarea id="aa-custom" rows="3" placeholder="例如：&#10;九转金丹=高阶魔药&#10;/炼丹炉|丹炉/g=炼金炉" style="width:100%;box-sizing:border-box;background:#0b1015;color:#e6edf3;border:1px solid #2a3644;border-radius:8px;padding:8px;font-size:12px;">\${escHtml(formatCustomRuleLines(config.customRules))}</textarea>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <button type="button" data-aa-action="save" style="background:#58a6ff;color:#081018;border:none;border-radius:8px;padding:7px 14px;font-weight:600;cursor:pointer;font-size:13px;">保存设置</button>
          <button type="button" data-aa-action="run-latest" style="background:#1d2630;color:#e6edf3;border:1px solid #2a3644;border-radius:8px;padding:7px 12px;cursor:pointer;font-size:13px;">立即处理最新 AI 楼层</button>
          <button type="button" data-aa-action="revert" style="background:#3d1f23;color:#ffb4b0;border:1px solid #6e2d34;border-radius:8px;padding:7px 12px;cursor:pointer;font-size:13px;">撤回上次替换</button>
        </div>

        <div style="border-top:1px solid #2a3644;padding-top:10px;margin-bottom:10px;">
          <div style="font-size:12px;color:#8b949e;margin-bottom:4px;">实时试跑（排查误杀用）：</div>
          <div style="display:flex;gap:8px;">
            <input id="aa-test-input" type="text" placeholder="贴一句正文测试替换效果..." style="flex:1;background:#0b1015;color:#e6edf3;border:1px solid #2a3644;border-radius:8px;padding:6px 9px;font-size:12px;" />
            <button type="button" data-aa-action="test" style="background:#1d2630;color:#e6edf3;border:1px solid #2a3644;border-radius:8px;padding:6px 12px;cursor:pointer;font-size:12px;">试跑</button>
          </div>
          <div id="aa-test-output" style="margin-top:6px;font-size:12px;color:#8b949e;word-break:break-all;"></div>
        </div>

        <div style="border-top:1px solid #2a3644;padding-top:10px;">
          <div style="font-size:12px;color:#8b949e;margin-bottom:4px;">最近替换记录：</div>
          <div id="aa-history">\${historyHtml}</div>
        </div>
      </div>
    \`;

    const readDraftConfig = () => ({
      ...config,
      enabled: Boolean(overlay.querySelector('#aa-enabled')?.checked),
      protectCodeAndTags: Boolean(overlay.querySelector('#aa-protect')?.checked),
      handleSwipe: Boolean(overlay.querySelector('#aa-swipe')?.checked),
      skipThinkBlock: Boolean(overlay.querySelector('#aa-think')?.checked),
      showToast: Boolean(overlay.querySelector('#aa-toast')?.checked),
      whitelist: String(overlay.querySelector('#aa-whitelist')?.value || '')
        .split(/\\r?\\n/)
        .map(s => s.trim())
        .filter(Boolean),
      customRules: parseCustomRuleLines(overlay.querySelector('#aa-custom')?.value || '')
    });

    overlay.addEventListener('click', async ev => {
      if (ev.target === overlay) {
        closePanel();
        return;
      }
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-aa-action]') : null;
      if (!btn) return;
      const action = btn.getAttribute('data-aa-action');
      if (action === 'close') {
        closePanel();
      } else if (action === 'save') {
        config = saveConfig(readDraftConfig());
        notify('success', '设置已保存');
        closePanel();
      } else if (action === 'run-latest') {
        config = saveConfig(readDraftConfig());
        await processLatestAssistant();
        closePanel();
      } else if (action === 'revert') {
        await revertLast();
        closePanel();
      } else if (action === 'test') {
        const sample = String(overlay.querySelector('#aa-test-input')?.value || '');
        const outBox = overlay.querySelector('#aa-test-output');
        if (!outBox) return;
        const draft = normalizeConfig(readDraftConfig());
        const res = applyAntiArchaic(sample, { ...draft, enabled: true });
        if (!res.changed) {
          outBox.innerHTML = '<span>未命中任何规则（原样保留）</span>';
        } else {
          const hitText = res.hits.map(h => \`\${h.name}×\${h.count}\`).join('、');
          outBox.innerHTML = \`<div style="color:#3fb950;">结果：\${escHtml(res.text)}</div><div style="color:#8b949e;margin-top:2px;">命中：\${escHtml(hitText)}</div>\`;
        }
      }
    });

    doc.body.appendChild(overlay);
  }

  try {
    if (typeof env.appendInexistentScriptButtons === 'function') {
      env.appendInexistentScriptButtons([{ name: BUTTON_NAME, visible: true }]);
    }
    if (typeof env.getButtonEvent === 'function') {
      registerListener(env.getButtonEvent(BUTTON_NAME), openPanel);
    } else if (typeof env.eventOnButton === 'function') {
      const ret = env.eventOnButton(BUTTON_NAME, openPanel);
      cleanups.push(() => {
        try {
          if (ret && typeof ret.stop === 'function') ret.stop();
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // 某些精简运行环境下可能无脚本按钮 API，不影响自动替换主功能
  }

  const api = {
    ruleCount: RULE_COUNT,
    applyAntiArchaic: (text, overrideCfg) => applyAntiArchaic(text, overrideCfg || config),
    getConfig: () => ({ ...config }),
    setConfig: next => {
      config = saveConfig({ ...config, ...next });
      return { ...config };
    },
    getHistory: () => historyList.map(h => ({ ...h })),
    processMessage,
    processLatestAssistant,
    revertLast,
    openPanel,
    closePanel,
    destroy() {
      destroyed = true;
      closePanel();
      while (cleanups.length > 0) {
        const fn = cleanups.pop();
        try {
          fn();
        } catch {
          // ignore
        }
      }
    }
  };

  if (!customEnv) {
    g[GLOBAL_KEY] = api;
  }
  return api;
}

// 浏览器 / 酒馆助手加载时自动初始化；Node 环境下无酒馆助手全局对象则静默跳过，仅导出纯函数
initTavernHelper();
`;
}

function buildTavernHelper(repoDir = __dirname, outPath = path.join(repoDir, 'dist', 'anti-archaic.js')) {
  const { parsed, jsonErrors } = loadRuleFiles(repoDir);
  if (jsonErrors.length > 0) {
    throw new Error(`存在无效规则 JSON: ${jsonErrors.map(e => e.file).join(', ')}`);
  }

  const { errorsByFile, compiled } = validateRules(parsed);
  if (errorsByFile.size > 0) {
    const detail = [...errorsByFile.entries()].map(([f, errs]) => `${f}: ${errs.join('; ')}`).join('\n');
    throw new Error(`规则静态校验未通过，拒绝构建酒馆助手脚本:\n${detail}`);
  }

  const packedRules = compiled
    .filter(r => !r.obj.disabled)
    .map(r => [r.obj.scriptName, r.re.source, r.re.flags, r.obj.replaceString]);

  const code = buildRuntimeSource(packedRules);
  const resolvedOut = path.resolve(outPath);
  fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
  fs.writeFileSync(resolvedOut, code, 'utf8');

  return {
    outPath: resolvedOut,
    ruleCount: packedRules.length,
    bytes: Buffer.byteLength(code, 'utf8')
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('用法: node build-tavern-helper.js [--out dist/anti-archaic.js]');
    process.exit(0);
  }
  const outIdx = args.indexOf('--out');
  let outPath = path.join(__dirname, 'dist', 'anti-archaic.js');
  if (outIdx >= 0) {
    const rawOut = args[outIdx + 1];
    if (!rawOut || rawOut.startsWith('--')) {
      console.error('[ERROR] 参数 --out 缺少输出路径');
      process.exit(1);
    }
    outPath = path.resolve(rawOut);
  }

  try {
    const res = buildTavernHelper(__dirname, outPath);
    console.log(
      `[BUILD] 已生成酒馆助手单文件脚本: ${res.outPath}（${res.ruleCount} 条规则，${(res.bytes / 1024).toFixed(1)} KB）`
    );
  } catch (e) {
    console.error(`[ERROR] ${e.message}`);
    process.exit(1);
  }
}

module.exports = { buildTavernHelper, buildRuntimeSource };
