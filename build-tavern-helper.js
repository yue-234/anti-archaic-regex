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
const { execFileSync } = require('child_process');
const { loadRuleFiles, validateRules } = require('./rules-common');

const DEFAULT_REPO = 'yue-234/anti-archaic-regex';

function detectCurrentVersion(repoDir) {
  try {
    const out = execFileSync('git', ['describe', '--tags', '--abbrev=0'], {
      cwd: repoDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    if (/^v?\d+\.\d+\.\d+(?:[-+].+)?$/.test(out)) {
      return out.startsWith('v') ? out : `v${out}`;
    }
  } catch {
    // 仓库尚未打正式 Tag 时回退到开发版本号
  }
  return 'v0.0.0-dev';
}

function buildRuntimeSource(packedRules, { version = 'v0.0.0-dev', repo = DEFAULT_REPO } = {}) {
  const rulesJson = JSON.stringify(packedRules);
  const ruleCount = packedRules.length;
  const scriptVersion = version.startsWith('v') ? version : `v${version}`;

  return `/**
 * 古法杀古风 · 酒馆助手（Tavern Helper / JS-Slash-Runner）单文件脚本
 * 仓库：https://github.com/${repo}
 * 版本：${scriptVersion}（三段式版本规范：v大版本.小版本.维护号）
 * 内置规则：${ruleCount} 条（由 build-tavern-helper.js 自动编译，请勿手动编辑此产物）
 *
 * 用法（酒馆助手新建 1 条脚本，仅写这一行）：
 *   import 'https://gcore.jsdelivr.net/gh/${repo}@main/dist/anti-archaic.js'
 */

export const SCRIPT_VERSION = ${JSON.stringify(scriptVersion)};
export const VERSION_REPO = ${JSON.stringify(repo)};
export const RULE_COUNT = ${ruleCount};
export const CONFIG_SCHEMA = 'anti-archaic-helper-config-v1';
export const RAW_RULES = ${rulesJson};

export const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  protectCodeAndTags: true,
  skipThinkBlock: false,
  handleSwipe: true,
  showToast: true,
  whitelist: [],
  disabledRules: [],
  ruleOverrides: {},
  customRules: []
});

const STORAGE_KEY = 'anti_archaic_helper_config_v1';
const UPDATE_CACHE_KEY = 'anti_archaic_helper_update_cache_v1';
const UPDATE_CACHE_TTL_MS = 5 * 60 * 1000;
const BUTTON_NAME = '古法杀古风';
const PANEL_ID = 'anti-archaic-helper-modal';
const GLOBAL_KEY = '__ANTI_ARCHAIC_HELPER__';

const COMPILED_RULES = RAW_RULES.map(([name, source, flags, replaceString]) => ({
  name,
  source,
  flags,
  findRegex: \`/\${source}/\${flags}\`,
  replaceString,
  re: new RegExp(source, flags)
}));

const BUILTIN_MAP = new Map(COMPILED_RULES.map(r => [r.name, r]));
const REGEX_CACHE = new Map();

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

function makeRuleId(seed = '') {
  const rnd = Math.random().toString(36).slice(2, 8);
  return \`cr_\${Date.now().toString(36)}_\${rnd}\${seed ? '_' + String(seed).slice(0, 6) : ''}\`;
}

/**
 * 解析并校验正则输入（支持 /pattern/flags 或纯表达式/字面量）。
 * 返回 { ok, re, normalizedRegex, error }。
 */
export function parseRulePattern(rawFind, isRegex = true) {
  const raw = String(rawFind ?? '').trim();
  if (!raw) return { ok: false, error: '匹配表达式不能为空' };

  let source = '';
  let flags = 'g';
  const looksLikeLiteral = raw.startsWith('/') && raw.lastIndexOf('/') > 0;

  if (isRegex || looksLikeLiteral) {
    if (looksLikeLiteral) {
      const lastSlash = raw.lastIndexOf('/');
      source = raw.slice(1, lastSlash);
      const rawFlags = raw.slice(lastSlash + 1);
      if (rawFlags && !/^[gimsuydv]+$/.test(rawFlags)) {
        return { ok: false, error: \`非法正则标志: \${rawFlags}\` };
      }
      flags = rawFlags.includes('g') ? rawFlags : rawFlags + 'g';
    } else {
      source = raw;
      flags = 'g';
    }
  } else {
    source = escapeRegExp(raw);
    flags = 'g';
  }

  if (!source) return { ok: false, error: '正则内容不能为空' };

  const cacheKey = \`\${source}\\0\${flags}\`;
  let re = REGEX_CACHE.get(cacheKey);
  if (!re) {
    try {
      re = new RegExp(source, flags);
    } catch (e) {
      return { ok: false, error: \`正则语法错误: \${e.message}\` };
    }
    if (re.test('')) {
      return { ok: false, error: '正则不能匹配空字符串' };
    }
    if (REGEX_CACHE.size > 500) REGEX_CACHE.clear();
    REGEX_CACHE.set(cacheKey, re);
  }

  return {
    ok: true,
    re,
    source,
    flags,
    normalizedRegex: \`/\${source}/\${flags}\`
  };
}

function normalizeCustomRule(raw, fallbackIdx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const find = String(raw.find ?? raw.findRegex ?? '').trim();
  if (!find) return null;
  const replace = typeof raw.replace === 'string'
    ? raw.replace
    : typeof raw.replaceString === 'string'
      ? raw.replaceString
      : '';
  const looksLikeLiteral = find.startsWith('/') && find.lastIndexOf('/') > 0;
  const isRegex = raw.isRegex !== undefined ? Boolean(raw.isRegex) : looksLikeLiteral;
  const parsed = parseRulePattern(find, isRegex);
  if (!parsed.ok) return null;
  const rawName = String(raw.name ?? raw.scriptName ?? '').trim();
  const autoName = \`\${find.slice(0, 18)}→\${replace === '' ? '空' : replace.slice(0, 12)}\`;
  return {
    id: String(raw.id || makeRuleId(fallbackIdx)),
    name: rawName || autoName,
    find,
    replace,
    isRegex,
    enabled: raw.enabled !== false && raw.disabled !== true
  };
}

function normalizeRuleOverrides(rawOverrides) {
  const out = {};
  if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) return out;
  for (const [name, ov] of Object.entries(rawOverrides)) {
    if (!BUILTIN_MAP.has(name)) continue;
    if (!ov || typeof ov !== 'object' || Array.isArray(ov)) continue;
    const base = BUILTIN_MAP.get(name);
    const findRegex = typeof ov.findRegex === 'string' && ov.findRegex.trim() ? ov.findRegex.trim() : base.findRegex;
    const replaceString = typeof ov.replaceString === 'string' ? ov.replaceString : base.replaceString;
    const parsed = parseRulePattern(findRegex, true);
    if (!parsed.ok) continue;
    if (parsed.normalizedRegex === base.findRegex && replaceString === base.replaceString) continue;
    out[name] = {
      findRegex: parsed.normalizedRegex,
      replaceString
    };
  }
  return out;
}

export function normalizeConfig(input) {
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const toStrArray = val =>
    Array.isArray(val)
      ? Array.from(new Set(val.map(s => String(s ?? '').trim()).filter(Boolean)))
      : [];

  const disabledRules = toStrArray(src.disabledRules).filter(name => BUILTIN_MAP.has(name));
  const ruleOverrides = normalizeRuleOverrides(src.ruleOverrides);
  const seenCustomIds = new Set();
  const customRules = [];
  if (Array.isArray(src.customRules)) {
    src.customRules.forEach((item, idx) => {
      const norm = normalizeCustomRule(item, idx);
      if (!norm) return;
      while (seenCustomIds.has(norm.id)) norm.id = makeRuleId(idx);
      seenCustomIds.add(norm.id);
      customRules.push(norm);
    });
  }

  return {
    enabled: src.enabled !== false,
    protectCodeAndTags: src.protectCodeAndTags !== false,
    skipThinkBlock: Boolean(src.skipThinkBlock),
    handleSwipe: src.handleSwipe !== false,
    showToast: src.showToast !== false,
    whitelist: toStrArray(src.whitelist),
    disabledRules,
    ruleOverrides,
    customRules
  };
}

/**
 * 导出当前配置为可分享 JSON 对象。
 */
export function exportConfigData(userConfig) {
  const cfg = normalizeConfig(userConfig);
  return {
    schema: CONFIG_SCHEMA,
    exportedAt: new Date().toISOString(),
    ruleCount: RULE_COUNT,
    config: cfg
  };
}

/**
 * 解析并导入配置 JSON（支持本脚本 schema、纯 config 对象、以及工作台 anti-archaic-patch-v1 补丁包）。
 * @param {string|object} rawInput JSON 字符串或对象
 * @param {object} [currentConfig] 当前配置
 * @param {{ mode?: 'merge'|'replace' }} [options]
 */
export function importConfigData(rawInput, currentConfig = DEFAULT_CONFIG, options = {}) {
  const mode = options.mode === 'replace' ? 'replace' : 'merge';
  let parsedObj;
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.replace(/^\\uFEFF/, '').trim();
    if (!trimmed) throw new Error('导入内容为空');
    try {
      parsedObj = JSON.parse(trimmed);
    } catch (e) {
      throw new Error(\`JSON 解析失败: \${e.message}\`);
    }
  } else {
    parsedObj = rawInput;
  }

  if (!parsedObj || typeof parsedObj !== 'object' || Array.isArray(parsedObj)) {
    throw new Error('导入内容必须是 JSON 对象');
  }

  let incomingPartial = null;
  let sourceKind = 'helper-config';

  if (parsedObj.schema === CONFIG_SCHEMA && parsedObj.config && typeof parsedObj.config === 'object') {
    incomingPartial = parsedObj.config;
  } else if (parsedObj.schema === 'anti-archaic-patch-v1') {
    // 兼容从本地工作台 card-studio.js 导出的分享补丁包
    sourceKind = 'studio-patch';
    const disabledRules = [];
    const ruleOverrides = {};
    const customRules = [];

    const ovMap = parsedObj.overrides && typeof parsedObj.overrides === 'object' ? parsedObj.overrides : {};
    for (const [file, ov] of Object.entries(ovMap)) {
      if (!ov || typeof ov !== 'object') continue;
      const name = String(ov.scriptName || file.replace(/^regex-/, '').replace(/\\.json$/, ''));
      if (!BUILTIN_MAP.has(name)) continue;
      if (ov.disabledLocally) disabledRules.push(name);
      if (ov.current && typeof ov.current === 'object') {
        ruleOverrides[name] = {
          findRegex: ov.current.findRegex,
          replaceString: ov.current.replaceString
        };
      }
    }

    const crMap = parsedObj.customRules && typeof parsedObj.customRules === 'object' ? parsedObj.customRules : {};
    for (const [file, cr] of Object.entries(crMap)) {
      if (!cr || typeof cr !== 'object') continue;
      const norm = normalizeCustomRule({
        id: cr.id || makeRuleId(file),
        name: cr.scriptName || file.replace(/^regex-/, '').replace(/\\.json$/, ''),
        find: cr.findRegex,
        replace: cr.replaceString,
        isRegex: true,
        enabled: !cr.disabled
      });
      if (norm) customRules.push(norm);
    }

    incomingPartial = { disabledRules, ruleOverrides, customRules };
  } else if (
    'whitelist' in parsedObj ||
    'disabledRules' in parsedObj ||
    'ruleOverrides' in parsedObj ||
    'customRules' in parsedObj ||
    'enabled' in parsedObj
  ) {
    incomingPartial = parsedObj;
  } else {
    throw new Error('无法识别的配置文件格式（需要古法杀古风配置 JSON 或工作台分享补丁）');
  }

  const cur = normalizeConfig(currentConfig);
  const incoming = normalizeConfig(
    sourceKind === 'studio-patch'
      ? {
          ...cur,
          disabledRules: incomingPartial.disabledRules,
          ruleOverrides: incomingPartial.ruleOverrides,
          customRules: incomingPartial.customRules
        }
      : incomingPartial
  );

  let merged;
  if (mode === 'replace') {
    merged = incoming;
  } else {
    const customBySig = new Map();
    const keyOf = r => \`\${r.isRegex ? 'R' : 'T'}\\0\${r.find}\\0\${r.replace}\`;
    for (const r of cur.customRules) customBySig.set(keyOf(r), r);
    for (const r of incoming.customRules) {
      const k = keyOf(r);
      if (customBySig.has(k)) {
        const prev = customBySig.get(k);
        customBySig.set(k, { ...prev, name: r.name, enabled: r.enabled });
      } else {
        customBySig.set(k, r);
      }
    }

    merged = normalizeConfig({
      enabled: sourceKind === 'studio-patch' ? cur.enabled : incoming.enabled,
      protectCodeAndTags: sourceKind === 'studio-patch' ? cur.protectCodeAndTags : incoming.protectCodeAndTags,
      skipThinkBlock: sourceKind === 'studio-patch' ? cur.skipThinkBlock : incoming.skipThinkBlock,
      handleSwipe: sourceKind === 'studio-patch' ? cur.handleSwipe : incoming.handleSwipe,
      showToast: sourceKind === 'studio-patch' ? cur.showToast : incoming.showToast,
      whitelist: [...cur.whitelist, ...incoming.whitelist],
      disabledRules: [...cur.disabledRules, ...incoming.disabledRules],
      ruleOverrides: { ...cur.ruleOverrides, ...incoming.ruleOverrides },
      customRules: [...customBySig.values()]
    });
  }

  return {
    sourceKind,
    mode,
    config: merged,
    summary: {
      whitelistCount: merged.whitelist.length,
      disabledCount: merged.disabledRules.length,
      overrideCount: Object.keys(merged.ruleOverrides).length,
      customRuleCount: merged.customRules.length
    }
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
 * 纯函数替换引擎：执行全部启用内置规则（含单条覆写）+ 安全区保护 + 白名单 + 用户自定义规则。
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

  const runCompiled = (name, re, replaceString) => {
    re.lastIndex = 0;
    const matches = cur.match(re);
    if (!matches || matches.length === 0) return;
    re.lastIndex = 0;
    const next = cur.replace(re, replaceString);
    if (next !== cur) {
      cur = next;
      hits.push({ name, count: matches.length });
      hitCount += matches.length;
    }
  };

  for (const rule of COMPILED_RULES) {
    if (disabledSet.has(rule.name)) continue;
    const ov = config.ruleOverrides[rule.name];
    if (ov) {
      const parsed = parseRulePattern(ov.findRegex, true);
      if (parsed.ok) {
        runCompiled(rule.name, parsed.re, ov.replaceString);
      }
    } else {
      runCompiled(rule.name, rule.re, rule.replaceString);
    }
  }

  for (const item of config.customRules) {
    if (!item.enabled) continue;
    const parsed = parseRulePattern(item.find, item.isRegex);
    if (parsed.ok) {
      runCompiled(\`自定义:\${item.name}\`, parsed.re, item.replace);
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

/**
 * 解析三段式版本号（v大版本.小版本.维护号，兼容 -dev 预发布后缀）。
 */
export function parseSemver(raw) {
  const s = String(raw || '').trim();
  const m = /^v?(\\d+)\\.(\\d+)\\.(\\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(s);
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] || '',
    normalized: \`v\${Number(m[1])}.\${Number(m[2])}.\${Number(m[3])}\${m[4] ? '-' + m[4] : ''}\`
  };
}

/**
 * 比较两个三段式版本号（返回 1 / 0 / -1）。正式版高于同号预发布版。
 */
export function compareSemver(a, b) {
  const pa = typeof a === 'string' ? parseSemver(a) : a;
  const pb = typeof b === 'string' ? parseSemver(b) : b;
  if (!pa && !pb) return 0;
  if (!pa) return -1;
  if (!pb) return 1;
  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;
  if (pa.prerelease === pb.prerelease) return 0;
  if (!pa.prerelease) return 1;
  if (!pb.prerelease) return -1;
  return pa.prerelease.localeCompare(pb.prerelease) > 0 ? 1 : -1;
}

/**
 * 从远端 Tag 列表中选出最高正式三段式版本号（忽略非标准或预发布 Tag）。
 */
export function selectLatestTag(tags) {
  let best = null;
  for (const t of Array.isArray(tags) ? tags : []) {
    const p = parseSemver(t);
    if (!p || p.prerelease) continue;
    if (!best || compareSemver(p, best) > 0) best = p;
  }
  return best ? best.normalized : null;
}

/**
 * 根据当前版本与远端 Tag 列表计算更新状态。
 */
export function evaluateUpdateState(currentVersion, tags, channel = 'github-tags') {
  const cur = parseSemver(currentVersion);
  const latestVersion = selectLatestTag(tags);
  const repo = VERSION_REPO;

  if (!latestVersion) {
    return {
      ok: true,
      channel,
      currentVersion: cur ? cur.normalized : String(currentVersion || 'unknown'),
      latestVersion: null,
      hasUpdate: false,
      status: 'no-tags',
      message: '远端尚未发布正式版本 Tag',
      moduleUrl: \`https://gcore.jsdelivr.net/gh/\${repo}@main/dist/anti-archaic.js\`,
      importSnippet: \`import 'https://gcore.jsdelivr.net/gh/\${repo}@main/dist/anti-archaic.js'\`
    };
  }

  const cmp = compareSemver(latestVersion, cur);
  const hasUpdate = cmp > 0;
  const moduleUrl = \`https://gcore.jsdelivr.net/gh/\${repo}@\${latestVersion}/dist/anti-archaic.js\`;
  const importSnippet = \`import '\${moduleUrl}'\`;

  let status = 'latest';
  let message = '当前已是最新版本';
  if (hasUpdate) {
    status = 'update-available';
    message = \`发现新版本 \${latestVersion}（当前 \${cur ? cur.normalized : currentVersion}）\`;
  } else if (cmp < 0) {
    status = 'ahead';
    message = \`当前版本领先于远端最新正式版 \${latestVersion}\`;
  }

  return {
    ok: true,
    channel,
    currentVersion: cur ? cur.normalized : String(currentVersion || 'unknown'),
    latestVersion,
    hasUpdate,
    status,
    message,
    moduleUrl,
    importSnippet
  };
}

/**
 * 后台静默检查远端版本更新：
 * 优先 GitHub Tags API，失败自动回退 jsDelivr 版本接口，带 5 分钟本地缓存冷却。
 */
export async function checkForUpdates({
  force = false,
  currentVersion = SCRIPT_VERSION,
  repo = VERSION_REPO,
  fetchImpl = null,
  storage = null,
  now = Date.now()
} = {}) {
  const store = storage || getStorage();
  if (!force && store) {
    try {
      const rawCache = store.getItem(UPDATE_CACHE_KEY);
      if (rawCache) {
        const cached = JSON.parse(rawCache);
        if (
          cached &&
          typeof cached.checkedAt === 'number' &&
          now - cached.checkedAt < UPDATE_CACHE_TTL_MS &&
          cached.result &&
          cached.result.currentVersion === (parseSemver(currentVersion)?.normalized || currentVersion)
        ) {
          return { ...cached.result, fromCache: true, checkedAt: cached.checkedAt };
        }
      }
    } catch {
      // 缓存损坏时忽略并重新拉取
    }
  }

  const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  if (!doFetch) {
    return {
      ok: false,
      channel: 'none',
      currentVersion,
      latestVersion: null,
      hasUpdate: false,
      status: 'error',
      message: '当前运行环境不支持网络请求',
      fromCache: false,
      checkedAt: now
    };
  }

  const fetchJson = async url => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;
    try {
      const res = await doFetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller ? controller.signal : undefined
      });
      if (!res || !res.ok) throw new Error(\`HTTP \${res ? res.status : 'ERR'}\`);
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  let tags = null;
  let channel = '';
  let lastError = '';

  try {
    const ghData = await fetchJson(\`https://api.github.com/repos/\${repo}/tags?per_page=30\`);
    if (Array.isArray(ghData)) {
      tags = ghData.map(x => x && x.name).filter(Boolean);
      channel = 'github-tags';
    }
  } catch (e) {
    lastError = e && e.message ? e.message : String(e);
  }

  if (!tags) {
    try {
      const jsdData = await fetchJson(\`https://data.jsdelivr.com/v1/package/gh/\${repo}\`);
      if (jsdData && Array.isArray(jsdData.versions)) {
        tags = jsdData.versions.map(v => (typeof v === 'string' ? v : v && v.version)).filter(Boolean);
        channel = 'jsdelivr';
      }
    } catch (e) {
      lastError = \`\${lastError ? lastError + ' ; ' : ''}\${e && e.message ? e.message : String(e)}\`;
    }
  }

  if (!tags) {
    return {
      ok: false,
      channel: 'failed',
      currentVersion,
      latestVersion: null,
      hasUpdate: false,
      status: 'error',
      message: \`检查更新失败：\${lastError || '网络不可达'}\`,
      fromCache: false,
      checkedAt: now
    };
  }

  const result = { ...evaluateUpdateState(currentVersion, tags, channel), fromCache: false, checkedAt: now };
  if (store) {
    try {
      store.setItem(UPDATE_CACHE_KEY, JSON.stringify({ checkedAt: now, result }));
    } catch {
      // ignore
    }
  }
  return result;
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

function triggerDownloadJson(doc, obj, filename) {
  const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
  const URLApi = win?.URL || (typeof URL !== 'undefined' ? URL : null);
  const BlobCtor = win?.Blob || (typeof Blob !== 'undefined' ? Blob : null);
  if (!URLApi || !BlobCtor) return false;
  const blob = new BlobCtor([JSON.stringify(obj, null, 2) + '\\n'], { type: 'application/json' });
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
  const rawOriginMap = new Map();
  const revertedSignatures = new Map();
  const cleanups = [];
  let destroyed = false;
  let lastUpdateInfo = null;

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

  const trackRawOrigin = (messageId, rawText, lastWrittenText) => {
    if (rawOriginMap.has(messageId)) {
      const prev = rawOriginMap.get(messageId);
      rawOriginMap.delete(messageId);
      rawOriginMap.set(messageId, { rawText: prev.rawText, lastWrittenText });
    } else {
      rawOriginMap.set(messageId, { rawText, lastWrittenText });
      if (rawOriginMap.size > 30) {
        const oldestKey = rawOriginMap.keys().next().value;
        rawOriginMap.delete(oldestKey);
      }
    }
  };

  const removeHistory = messageId => {
    const idx = historyList.findIndex(x => x.messageId === messageId);
    if (idx >= 0) historyList.splice(idx, 1);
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

  async function processMessage(messageId, { force = false, reprocessFromRaw = false } = {}) {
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

      // 手动重配时：若本楼由本脚本改过且用户未手动改写正文，先自动回溯到原始文本再按最新配置重新匹配
      const origin = rawOriginMap.get(messageId);
      const canReprocessFromRaw = Boolean(reprocessFromRaw && origin && msg.message === origin.lastWrittenText);
      const baseText = canReprocessFromRaw ? origin.rawText : msg.message;

      const res = applyAntiArchaic(baseText, { ...config, enabled: true });

      if (canReprocessFromRaw) {
        if (res.text === msg.message) {
          return { changed: false, fromRaw: true, hitCount: res.hitCount, hits: res.hits, messageId };
        }
        await Promise.resolve(
          env.setChatMessages([{ message_id: messageId, message: res.text }], { refresh: 'affected' })
        );
        trackRawOrigin(messageId, baseText, res.text);
        if (!res.changed) {
          removeHistory(messageId);
          revertedSignatures.set(messageId, baseText);
          notify('success', \`已自动撤回并重配第 \${messageId} 楼：当前配置下已恢复原文\`);
          return { changed: true, restoredToRaw: true, fromRaw: true, hitCount: 0, hits: [], messageId };
        }
        revertedSignatures.delete(messageId);
        recordHistory({
          messageId,
          rawText: baseText,
          newText: res.text,
          hitCount: res.hitCount,
          hits: res.hits,
          timestamp: Date.now()
        });
        const topNames = res.hits.slice(0, 3).map(h => h.name).join('、');
        const suffix = res.hits.length > 3 ? \` 等 \${res.hits.length} 条规则\` : '';
        notify('success', \`已自动撤回并重配第 \${messageId} 楼：当前命中 \${res.hitCount} 处（\${topNames}\${suffix}）\`);
        return { changed: true, fromRaw: true, hitCount: res.hitCount, hits: res.hits, messageId };
      }

      if (!res.changed) return { changed: false, hitCount: 0, hits: [] };

      await Promise.resolve(
        env.setChatMessages([{ message_id: messageId, message: res.text }], { refresh: 'affected' })
      );
      revertedSignatures.delete(messageId);
      trackRawOrigin(messageId, msg.message, res.text);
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
        const res = await processMessage(id, { force: true, reprocessFromRaw: true });
        if (!res.changed) {
          notify('info', res.fromRaw ? \`第 \${id} 楼按最新配置重配后结果无变化\` : \`第 \${id} 楼未命中任何古风词\`);
        }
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
      trackRawOrigin(last.messageId, last.rawText, last.rawText);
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

  function openPanel(initialTab = 'general') {
    const doc = getUiDocument();
    if (!doc) return;
    closePanel();

    let activeTab = initialTab;
    let builtinSearch = '';
    let builtinFilter = 'all';
    let editingBuiltinName = null;
    let editingCustomId = null;
    let armedReset = false;

    const overlay = doc.createElement('div');
    overlay.id = PANEL_ID;
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;color:#e6edf3;';

    overlay.innerHTML = \`
      <style>
        #\${PANEL_ID} * { box-sizing: border-box; }
        #\${PANEL_ID} .aa-box { width:min(760px,100%); max-height:90vh; display:flex; flex-direction:column; background:#161d24; border:1px solid #2a3644; border-radius:12px; box-shadow:0 18px 46px rgba(0,0,0,0.5); overflow:hidden; }
        #\${PANEL_ID} .aa-head { padding:13px 16px; border-bottom:1px solid #2a3644; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; background:#121820; }
        #\${PANEL_ID} .aa-tabs { display:flex; gap:6px; padding:10px 16px; border-bottom:1px solid #2a3644; flex-wrap:wrap; background:#141b22; }
        #\${PANEL_ID} .aa-tab { position:relative; background:#1d2630; color:#c9d1d9; border:1px solid #2a3644; border-radius:8px; padding:6px 12px; font-size:13px; cursor:pointer; }
        #\${PANEL_ID} .aa-tab.active { background:#58a6ff; color:#081018; border-color:#58a6ff; font-weight:600; }
        #\${PANEL_ID} .aa-red-dot { position:absolute; top:-3px; right:-3px; width:9px; height:9px; border-radius:999px; background:#f85149; box-shadow:0 0 0 2px #141b22; display:none; }
        #\${PANEL_ID} .aa-body { padding:14px 16px; overflow:auto; flex:1; }
        #\${PANEL_ID} .aa-sec { display:none; }
        #\${PANEL_ID} .aa-sec.active { display:block; }
        #\${PANEL_ID} .aa-btn { background:#1d2630; color:#e6edf3; border:1px solid #2a3644; border-radius:7px; padding:6px 12px; font-size:12px; cursor:pointer; }
        #\${PANEL_ID} .aa-btn.primary { background:#58a6ff; color:#081018; border-color:#58a6ff; font-weight:600; }
        #\${PANEL_ID} .aa-btn.danger { background:#3d1f23; color:#ffb4b0; border-color:#6e2d34; }
        #\${PANEL_ID} .aa-btn.sm { padding:3px 8px; font-size:11px; }
        #\${PANEL_ID} .aa-input, #\${PANEL_ID} .aa-textarea, #\${PANEL_ID} .aa-select { width:100%; background:#0b1015; color:#e6edf3; border:1px solid #2a3644; border-radius:7px; padding:7px 9px; font-size:12px; font-family:Consolas,"Microsoft YaHei",monospace; }
        #\${PANEL_ID} .aa-row { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
        #\${PANEL_ID} .aa-muted { color:#8b949e; font-size:12px; }
        #\${PANEL_ID} .aa-badge { display:inline-block; padding:1px 7px; border-radius:999px; font-size:11px; background:#1f2a37; color:#9ecbff; border:1px solid #2f4156; }
        #\${PANEL_ID} .aa-badge.warn { background:#3a2b14; color:#f2cc60; border-color:#6c511d; }
        #\${PANEL_ID} .aa-badge.off { background:#331c20; color:#ffa198; border-color:#632a30; }
        #\${PANEL_ID} .aa-item { background:#10171f; border:1px solid #263240; border-radius:8px; padding:9px 11px; margin-bottom:8px; }
        #\${PANEL_ID} .aa-item code { font-family:Consolas,monospace; font-size:11px; color:#a5d6ff; word-break:break-all; }
      </style>
      <div class="aa-box">
        <div class="aa-head">
          <div>
            <span style="font-size:15px;font-weight:600;">古法杀古风 · 酒馆助手版</span>
            <span id="aa-summary-badge" class="aa-badge" style="margin-left:8px;"></span>
          </div>
          <button type="button" class="aa-btn sm" data-aa-action="close">✕ 关闭</button>
        </div>

        <div class="aa-tabs">
          <button type="button" class="aa-tab" data-aa-tab="general">常规 &amp; 试跑</button>
          <button type="button" class="aa-tab" data-aa-tab="builtin">内置规则 (<span id="aa-tab-builtin-cnt">\${RULE_COUNT}</span>)</button>
          <button type="button" class="aa-tab" data-aa-tab="custom">自定义规则 (<span id="aa-tab-custom-cnt">0</span>)</button>
          <button type="button" class="aa-tab" data-aa-tab="io">导入 / 导出 / 更新<span id="aa-update-dot" class="aa-red-dot" title="发现新版本"></span></button>
        </div>

        <div class="aa-body">
          <div class="aa-sec" data-aa-sec="general">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-bottom:12px;font-size:13px;">
              <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-enabled" /> 启用自动杀古风</label>
              <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-protect" /> 保护代码块与 HTML 标签</label>
              <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-swipe" /> 切换 Swipe 自动处理</label>
              <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-think" /> 跳过 &lt;think&gt; 思维链</label>
              <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="aa-toast" /> 替换后弹出轻提示</label>
            </div>

            <div style="margin-bottom:12px;">
              <div class="aa-muted" style="margin-bottom:4px;">白名单（每行一个词，命中的角色名或专有名词原样保护不被误杀）：</div>
              <textarea id="aa-whitelist" class="aa-textarea" rows="3" placeholder="例如：&#10;药膏&#10;百夫长"></textarea>
            </div>

            <div class="aa-row" style="margin-bottom:14px;">
              <button type="button" class="aa-btn primary" data-aa-action="save-general">保存常规设置</button>
              <button type="button" class="aa-btn" data-aa-action="run-latest">立即重配最新 AI 楼层（自动撤回重跑）</button>
              <button type="button" class="aa-btn danger" data-aa-action="revert">撤回上次替换</button>
            </div>

            <div style="border-top:1px solid #2a3644;padding-top:10px;margin-bottom:12px;">
              <div class="aa-muted" style="margin-bottom:4px;">实时试跑（立即按当前配置测试任意一句，定位命中了哪条规则）：</div>
              <div class="aa-row">
                <input id="aa-test-input" class="aa-input" style="flex:1;" type="text" placeholder="贴入一句正文测试替换效果..." />
                <button type="button" class="aa-btn" data-aa-action="test">试跑</button>
              </div>
              <div id="aa-test-output" class="aa-muted" style="margin-top:6px;word-break:break-all;"></div>
            </div>

            <div style="border-top:1px solid #2a3644;padding-top:10px;">
              <div class="aa-muted" style="margin-bottom:4px;">最近替换记录：</div>
              <div id="aa-history"></div>
            </div>
          </div>

          <div class="aa-sec" data-aa-sec="builtin">
            <div class="aa-row" style="margin-bottom:10px;">
              <input id="aa-builtin-search" class="aa-input" style="flex:1;min-width:180px;" type="text" placeholder="搜索规则名、正则或替换词..." />
              <select id="aa-builtin-filter" class="aa-select" style="width:auto;">
                <option value="all">全部内置规则</option>
                <option value="enabled">仅看已启用</option>
                <option value="disabled">仅看已禁用</option>
                <option value="modified">仅看已修改</option>
              </select>
            </div>
            <div id="aa-builtin-stats" class="aa-muted" style="margin-bottom:8px;"></div>
            <div id="aa-builtin-list"></div>
          </div>

          <div class="aa-sec" data-aa-sec="custom">
            <div class="aa-item" style="background:#131b24;margin-bottom:12px;">
              <div style="font-size:13px;font-weight:600;margin-bottom:8px;" id="aa-custom-form-title">新增自定义规则</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
                <div>
                  <div class="aa-muted" style="margin-bottom:3px;">匹配词或正则（如 <code>九转金丹</code> 或 <code>/炼丹炉|丹炉/g</code>）</div>
                  <input id="aa-cf-find" class="aa-input" type="text" placeholder="必填" />
                </div>
                <div>
                  <div class="aa-muted" style="margin-bottom:3px;">替换词（留空表示删除）</div>
                  <input id="aa-cf-replace" class="aa-input" type="text" placeholder="例：高阶魔药" />
                </div>
              </div>
              <div class="aa-row" style="margin-bottom:8px;">
                <input id="aa-cf-name" class="aa-input" style="flex:1;min-width:160px;" type="text" placeholder="规则名称（可选，留空自动生成）" />
                <label style="display:flex;gap:5px;align-items:center;font-size:12px;cursor:pointer;">
                  <input type="checkbox" id="aa-cf-regex" /> 正则模式
                </label>
              </div>
              <div class="aa-row">
                <button type="button" class="aa-btn primary" data-aa-action="custom-submit" id="aa-cf-submit-btn">添加自定义规则</button>
                <button type="button" class="aa-btn" data-aa-action="custom-cancel" id="aa-cf-cancel-btn" style="display:none;">取消编辑</button>
                <span id="aa-cf-msg" class="aa-muted"></span>
              </div>
            </div>
            <div id="aa-custom-list"></div>
          </div>

          <div class="aa-sec" data-aa-sec="io">
            <div class="aa-item">
              <div style="font-size:13px;font-weight:600;margin-bottom:6px;">版本与静默更新检查（三段式版本号规范 · 5 分钟缓存冷却）</div>
              <div id="aa-update-summary" class="aa-muted" style="margin-bottom:8px;">当前脚本：\${escHtml(SCRIPT_VERSION)} ｜ 正在后台静默检查远端版本...</div>
              <div class="aa-row">
                <button type="button" class="aa-btn" data-aa-action="check-update">强制检查更新</button>
                <button type="button" class="aa-btn primary" data-aa-action="copy-update-import" id="aa-btn-copy-import" style="display:none;">复制新版 import 代码</button>
                <button type="button" class="aa-btn" data-aa-action="hot-reload-update" id="aa-btn-hot-reload" style="display:none;">立即热加载新版（本次生效）</button>
              </div>
              <div id="aa-update-hint" class="aa-muted" style="margin-top:6px;"></div>
            </div>

            <div class="aa-item">
              <div style="font-size:13px;font-weight:600;margin-bottom:6px;">导出配置</div>
              <div class="aa-muted" style="margin-bottom:8px;">包含：开关设置、白名单、内置规则禁用与修改项、全部自定义规则。</div>
              <div class="aa-row">
                <button type="button" class="aa-btn primary" data-aa-action="export-file">导出为 .json 文件</button>
                <button type="button" class="aa-btn" data-aa-action="export-copy">复制配置 JSON 到剪贴板</button>
              </div>
            </div>

            <div class="aa-item">
              <div style="font-size:13px;font-weight:600;margin-bottom:6px;">导入配置（同时兼容工作台分享补丁）</div>
              <div class="aa-row" style="margin-bottom:8px;">
                <input type="file" id="aa-import-file" accept=".json" style="display:none;" />
                <button type="button" class="aa-btn" data-aa-action="pick-import-file">选择 .json 文件加载到下方</button>
                <select id="aa-import-mode" class="aa-select" style="width:auto;">
                  <option value="merge">合并导入（保留现有白名单与自定义规则）</option>
                  <option value="replace">覆盖导入（完全替换为导入配置）</option>
                </select>
              </div>
              <textarea id="aa-import-text" class="aa-textarea" rows="6" placeholder="粘贴配置 JSON，或点上方按钮选择 .json 文件..."></textarea>
              <div class="aa-row" style="margin-top:8px;">
                <button type="button" class="aa-btn primary" data-aa-action="import-apply">确认导入</button>
                <span id="aa-import-msg" class="aa-muted"></span>
              </div>
            </div>

            <div class="aa-item" style="border-color:#53282e;">
              <div style="font-size:13px;font-weight:600;margin-bottom:6px;color:#ffb4b0;">重置</div>
              <div class="aa-row">
                <button type="button" class="aa-btn danger" data-aa-action="reset-all" id="aa-reset-btn">恢复出厂默认设置</button>
                <span class="aa-muted">将清空本地白名单、自定义规则与内置规则修改，内置 293 条恢复默认全开。</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    \`;

    const syncGeneralInputs = () => {
      overlay.querySelector('#aa-enabled').checked = config.enabled;
      overlay.querySelector('#aa-protect').checked = config.protectCodeAndTags;
      overlay.querySelector('#aa-swipe').checked = config.handleSwipe;
      overlay.querySelector('#aa-think').checked = config.skipThinkBlock;
      overlay.querySelector('#aa-toast').checked = config.showToast;
      overlay.querySelector('#aa-whitelist').value = config.whitelist.join('\\n');
    };

    const readGeneralDraft = () => ({
      ...config,
      enabled: Boolean(overlay.querySelector('#aa-enabled')?.checked),
      protectCodeAndTags: Boolean(overlay.querySelector('#aa-protect')?.checked),
      handleSwipe: Boolean(overlay.querySelector('#aa-swipe')?.checked),
      skipThinkBlock: Boolean(overlay.querySelector('#aa-think')?.checked),
      showToast: Boolean(overlay.querySelector('#aa-toast')?.checked),
      whitelist: String(overlay.querySelector('#aa-whitelist')?.value || '')
        .split(/\\r?\\n/)
        .map(s => s.trim())
        .filter(Boolean)
    });

    const renderHeaderAndTabs = () => {
      const disabledCount = config.disabledRules.length;
      const overrideCount = Object.keys(config.ruleOverrides).length;
      const enabledBuiltin = RULE_COUNT - disabledCount;
      const enabledCustom = config.customRules.filter(r => r.enabled).length;
      const badge = overlay.querySelector('#aa-summary-badge');
      badge.textContent = \`生效 \${enabledBuiltin + enabledCustom} 条（内置 \${enabledBuiltin}/\${RULE_COUNT} ｜ 自定义 \${enabledCustom} ｜ 改写 \${overrideCount}）\`;
      overlay.querySelector('#aa-tab-builtin-cnt').textContent = String(RULE_COUNT);
      overlay.querySelector('#aa-tab-custom-cnt').textContent = String(config.customRules.length);

      overlay.querySelectorAll('.aa-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-aa-tab') === activeTab);
      });
      overlay.querySelectorAll('.aa-sec').forEach(sec => {
        sec.classList.toggle('active', sec.getAttribute('data-aa-sec') === activeTab);
      });
    };

    const renderHistory = () => {
      const box = overlay.querySelector('#aa-history');
      if (!box) return;
      if (historyList.length === 0) {
        box.innerHTML = '<div class="aa-muted">本次会话尚无替换记录</div>';
        return;
      }
      box.innerHTML = historyList
        .slice(0, 6)
        .map(h => {
          const summary = h.hits
            .slice(0, 5)
            .map(x => \`\${x.name}×\${x.count}\`)
            .join('、');
          const more = h.hits.length > 5 ? \` 等\${h.hits.length}项\` : '';
          return \`<div style="font-size:12px;padding:4px 0;border-bottom:1px solid #263240;"><b>#\${h.messageId}楼</b>（\${h.hitCount}处）：\${escHtml(summary + more)}</div>\`;
        })
        .join('');
    };

    const renderBuiltinList = () => {
      const listBox = overlay.querySelector('#aa-builtin-list');
      const statsBox = overlay.querySelector('#aa-builtin-stats');
      if (!listBox || !statsBox) return;

      const disabledSet = new Set(config.disabledRules);
      const kw = builtinSearch.trim().toLowerCase();

      const matched = COMPILED_RULES.filter(r => {
        const isDisabled = disabledSet.has(r.name);
        const ov = config.ruleOverrides[r.name];
        const curRegex = ov ? ov.findRegex : r.findRegex;
        const curRep = ov ? ov.replaceString : r.replaceString;

        if (builtinFilter === 'enabled' && isDisabled) return false;
        if (builtinFilter === 'disabled' && !isDisabled) return false;
        if (builtinFilter === 'modified' && !ov) return false;
        if (!kw) return true;
        return (
          r.name.toLowerCase().includes(kw) ||
          curRegex.toLowerCase().includes(kw) ||
          curRep.toLowerCase().includes(kw)
        );
      });

      const limit = kw || builtinFilter !== 'all' ? matched.length : Math.min(matched.length, 100);
      statsBox.textContent =
        limit < matched.length
          ? \`共匹配 \${matched.length} 条（当前展示前 \${limit} 条，输入关键词可即时检索全部 \${RULE_COUNT} 条）\`
          : \`共匹配 \${matched.length} 条\`;

      if (matched.length === 0) {
        listBox.innerHTML = '<div class="aa-muted">没有匹配的内置规则。</div>';
        return;
      }

      listBox.innerHTML = matched
        .slice(0, limit)
        .map(r => {
          const isDisabled = disabledSet.has(r.name);
          const ov = config.ruleOverrides[r.name];
          const curRegex = ov ? ov.findRegex : r.findRegex;
          const curRep = ov ? ov.replaceString : r.replaceString;
          const isEditing = editingBuiltinName === r.name;

          const statusBadge = isDisabled
            ? '<span class="aa-badge off">已禁用</span>'
            : ov
              ? '<span class="aa-badge warn">已修改</span>'
              : '<span class="aa-badge">默认启用</span>';

          const editBlock = isEditing
            ? \`
              <div style="margin-top:8px;padding-top:8px;border-top:1px solid #263240;">
                <div class="aa-muted" style="margin-bottom:3px;">正则（如 <code>/原词/g</code>）：</div>
                <input class="aa-input aa-bi-regex" type="text" value="\${escHtml(curRegex)}" style="margin-bottom:6px;" />
                <div class="aa-muted" style="margin-bottom:3px;">替换词（留空表示删除）：</div>
                <input class="aa-input aa-bi-replace" type="text" value="\${escHtml(curRep)}" style="margin-bottom:6px;" />
                <div class="aa-row">
                  <button type="button" class="aa-btn primary sm" data-aa-action="builtin-save-edit" data-aa-name="\${escHtml(r.name)}">保存修改</button>
                  <button type="button" class="aa-btn sm" data-aa-action="builtin-cancel-edit">取消</button>
                  <span class="aa-muted aa-bi-err" style="color:#ff8b84;"></span>
                </div>
              </div>\`
            : '';

          return \`
            <div class="aa-item" data-aa-rule="\${escHtml(r.name)}">
              <div class="aa-row" style="justify-content:space-between;">
                <div class="aa-row">
                  <b>\${escHtml(r.name)}</b>
                  \${statusBadge}
                </div>
                <div class="aa-row">
                  <button type="button" class="aa-btn sm" data-aa-action="builtin-toggle" data-aa-name="\${escHtml(r.name)}">\${isDisabled ? '启用' : '禁用'}</button>
                  <button type="button" class="aa-btn sm" data-aa-action="builtin-edit" data-aa-name="\${escHtml(r.name)}">编辑</button>
                  \${ov ? \`<button type="button" class="aa-btn sm danger" data-aa-action="builtin-restore" data-aa-name="\${escHtml(r.name)}">还原</button>\` : ''}
                </div>
              </div>
              <div style="margin-top:5px;"><code>\${escHtml(curRegex)}</code> → <b>\${escHtml(curRep === '' ? '(空)' : curRep)}</b></div>
              \${editBlock}
            </div>
          \`;
        })
        .join('');
    };

    const resetCustomForm = () => {
      editingCustomId = null;
      overlay.querySelector('#aa-custom-form-title').textContent = '新增自定义规则';
      overlay.querySelector('#aa-cf-submit-btn').textContent = '添加自定义规则';
      overlay.querySelector('#aa-cf-cancel-btn').style.display = 'none';
      overlay.querySelector('#aa-cf-find').value = '';
      overlay.querySelector('#aa-cf-replace').value = '';
      overlay.querySelector('#aa-cf-name').value = '';
      overlay.querySelector('#aa-cf-regex').checked = false;
      overlay.querySelector('#aa-cf-msg').textContent = '';
    };

    const renderCustomList = () => {
      const box = overlay.querySelector('#aa-custom-list');
      if (!box) return;
      if (config.customRules.length === 0) {
        box.innerHTML = '<div class="aa-muted">尚未添加自定义规则。可在上方直接新增词条，或在「导入 / 导出」导入他人分享的配置。</div>';
        return;
      }
      box.innerHTML = config.customRules
        .map(r => \`
          <div class="aa-item">
            <div class="aa-row" style="justify-content:space-between;">
              <div class="aa-row">
                <b>\${escHtml(r.name)}</b>
                <span class="aa-badge">\${r.isRegex ? '正则' : '字面量'}</span>
                <span class="aa-badge \${r.enabled ? '' : 'off'}">\${r.enabled ? '已启用' : '已禁用'}</span>
              </div>
              <div class="aa-row">
                <button type="button" class="aa-btn sm" data-aa-action="custom-toggle" data-aa-id="\${escHtml(r.id)}">\${r.enabled ? '禁用' : '启用'}</button>
                <button type="button" class="aa-btn sm" data-aa-action="custom-edit" data-aa-id="\${escHtml(r.id)}">编辑</button>
                <button type="button" class="aa-btn sm danger" data-aa-action="custom-delete" data-aa-id="\${escHtml(r.id)}">删除</button>
              </div>
            </div>
            <div style="margin-top:5px;"><code>\${escHtml(r.find)}</code> → <b>\${escHtml(r.replace === '' ? '(空)' : r.replace)}</b></div>
          </div>
        \`)
        .join('');
    };

    const renderUpdateStatus = info => {
      const dot = overlay.querySelector('#aa-update-dot');
      const box = overlay.querySelector('#aa-update-summary');
      const hint = overlay.querySelector('#aa-update-hint');
      const copyBtn = overlay.querySelector('#aa-btn-copy-import');
      const reloadBtn = overlay.querySelector('#aa-btn-hot-reload');
      if (!box) return;

      if (!info) {
        box.innerHTML = \`当前脚本：<b>\${escHtml(SCRIPT_VERSION)}</b> ｜ 正在后台静默检查远端版本...\`;
        if (dot) dot.style.display = 'none';
        return;
      }

      if (dot) dot.style.display = info.hasUpdate ? 'inline-block' : 'none';
      const latestLabel = info.latestVersion ? escHtml(info.latestVersion) : '暂无正式 Tag';
      const badgeHtml = info.hasUpdate
        ? '<span class="aa-badge warn">有新版本可更新</span>'
        : info.status === 'error'
          ? '<span class="aa-badge off">检查失败</span>'
          : '<span class="aa-badge">✓ 已是最新</span>';
      const chHtml = info.channel && info.channel !== 'none' ? \` <span class="aa-muted">通道：\${escHtml(info.channel)}\${info.fromCache ? '（缓存）' : ''}</span>\` : '';
      box.innerHTML = \`当前脚本：<b>\${escHtml(info.currentVersion)}</b> ｜ 远端最新：<b>\${latestLabel}</b> \${badgeHtml}\${chHtml}\`;

      if (copyBtn) copyBtn.style.display = info.hasUpdate ? '' : 'none';
      if (reloadBtn) reloadBtn.style.display = info.hasUpdate ? '' : 'none';
      if (hint) {
        hint.innerHTML = info.hasUpdate
          ? \`建议将酒馆助手脚本里的 import 替换为：<code>\${escHtml(info.importSnippet)}</code>\`
          : escHtml(info.message || '');
      }
    };

    const runUpdateCheck = async (force = false) => {
      if (force) {
        const box = overlay.querySelector('#aa-update-summary');
        if (box) box.textContent = \`当前脚本：\${SCRIPT_VERSION} ｜ 正在强制检查远端版本...\`;
      }
      const info = await checkForUpdates({ force });
      lastUpdateInfo = info;
      if (overlay.isConnected) renderUpdateStatus(info);
    };

    const renderAll = () => {
      renderHeaderAndTabs();
      renderHistory();
      renderBuiltinList();
      renderCustomList();
      renderUpdateStatus(lastUpdateInfo);
    };

    syncGeneralInputs();
    renderAll();
    runUpdateCheck(false);

    overlay.querySelector('#aa-builtin-search').addEventListener('input', ev => {
      builtinSearch = ev.target.value || '';
      renderBuiltinList();
    });
    overlay.querySelector('#aa-builtin-filter').addEventListener('change', ev => {
      builtinFilter = ev.target.value || 'all';
      renderBuiltinList();
    });
    overlay.querySelector('#aa-import-file').addEventListener('change', ev => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        overlay.querySelector('#aa-import-text').value = String(reader.result || '');
        overlay.querySelector('#aa-import-msg').textContent = \`已加载文件：\${file.name}，点击“确认导入”生效\`;
      };
      reader.readAsText(file, 'utf-8');
      ev.target.value = '';
    });

    overlay.addEventListener('click', async ev => {
      if (ev.target === overlay) {
        closePanel();
        return;
      }

      const tabBtn = ev.target && ev.target.closest ? ev.target.closest('[data-aa-tab]') : null;
      if (tabBtn) {
        activeTab = tabBtn.getAttribute('data-aa-tab');
        renderHeaderAndTabs();
        if (activeTab === 'builtin') renderBuiltinList();
        if (activeTab === 'custom') renderCustomList();
        return;
      }

      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-aa-action]') : null;
      if (!btn) return;
      const action = btn.getAttribute('data-aa-action');

      if (action === 'close') {
        closePanel();
        return;
      }

      if (action === 'save-general') {
        config = saveConfig(readGeneralDraft());
        renderHeaderAndTabs();
        notify('success', '常规设置与白名单已保存');
        return;
      }

      if (action === 'run-latest') {
        config = saveConfig(readGeneralDraft());
        await processLatestAssistant();
        renderHistory();
        return;
      }

      if (action === 'revert') {
        await revertLast();
        renderHistory();
        return;
      }

      if (action === 'test') {
        const sample = String(overlay.querySelector('#aa-test-input')?.value || '');
        const outBox = overlay.querySelector('#aa-test-output');
        if (!outBox) return;
        const draft = normalizeConfig(readGeneralDraft());
        const res = applyAntiArchaic(sample, { ...draft, enabled: true });
        if (!res.changed) {
          outBox.innerHTML = '<span>未命中任何规则（原样保留）</span>';
        } else {
          const hitText = res.hits.map(h => \`\${h.name}×\${h.count}\`).join('、');
          outBox.innerHTML = \`<div style="color:#3fb950;">结果：\${escHtml(res.text)}</div><div style="margin-top:2px;">命中：\${escHtml(hitText)}</div>\`;
        }
        return;
      }

      if (action === 'builtin-toggle') {
        const name = btn.getAttribute('data-aa-name');
        const set = new Set(config.disabledRules);
        if (set.has(name)) set.delete(name);
        else set.add(name);
        config = saveConfig({ ...config, disabledRules: [...set] });
        renderHeaderAndTabs();
        renderBuiltinList();
        return;
      }

      if (action === 'builtin-edit') {
        const name = btn.getAttribute('data-aa-name');
        editingBuiltinName = editingBuiltinName === name ? null : name;
        renderBuiltinList();
        return;
      }

      if (action === 'builtin-cancel-edit') {
        editingBuiltinName = null;
        renderBuiltinList();
        return;
      }

      if (action === 'builtin-save-edit') {
        const name = btn.getAttribute('data-aa-name');
        const row = btn.closest('.aa-item');
        const nextRegex = String(row.querySelector('.aa-bi-regex')?.value || '').trim();
        const nextRep = String(row.querySelector('.aa-bi-replace')?.value ?? '');
        const errBox = row.querySelector('.aa-bi-err');
        const parsed = parseRulePattern(nextRegex, true);
        if (!parsed.ok) {
          if (errBox) errBox.textContent = parsed.error;
          return;
        }
        const nextOverrides = { ...config.ruleOverrides };
        nextOverrides[name] = { findRegex: parsed.normalizedRegex, replaceString: nextRep };
        config = saveConfig({ ...config, ruleOverrides: nextOverrides });
        editingBuiltinName = null;
        renderHeaderAndTabs();
        renderBuiltinList();
        notify('success', \`已保存内置规则修改：\${name}\`);
        return;
      }

      if (action === 'builtin-restore') {
        const name = btn.getAttribute('data-aa-name');
        const nextOverrides = { ...config.ruleOverrides };
        delete nextOverrides[name];
        config = saveConfig({ ...config, ruleOverrides: nextOverrides });
        editingBuiltinName = null;
        renderHeaderAndTabs();
        renderBuiltinList();
        notify('success', \`已还原默认规则：\${name}\`);
        return;
      }

      if (action === 'custom-submit') {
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

        const nextList = [...config.customRules];
        if (editingCustomId) {
          const idx = nextList.findIndex(x => x.id === editingCustomId);
          if (idx >= 0) {
            nextList[idx] = {
              ...nextList[idx],
              name: name || \`\${find.slice(0, 18)}→\${replace === '' ? '空' : replace.slice(0, 12)}\`,
              find,
              replace,
              isRegex
            };
          }
        } else {
          nextList.unshift({
            id: makeRuleId(nextList.length),
            name: name || \`\${find.slice(0, 18)}→\${replace === '' ? '空' : replace.slice(0, 12)}\`,
            find,
            replace,
            isRegex,
            enabled: true
          });
        }
        config = saveConfig({ ...config, customRules: nextList });
        resetCustomForm();
        renderHeaderAndTabs();
        renderCustomList();
        notify('success', '自定义规则已保存');
        return;
      }

      if (action === 'custom-cancel') {
        resetCustomForm();
        return;
      }

      if (action === 'custom-toggle') {
        const id = btn.getAttribute('data-aa-id');
        const nextList = config.customRules.map(r => (r.id === id ? { ...r, enabled: !r.enabled } : r));
        config = saveConfig({ ...config, customRules: nextList });
        renderHeaderAndTabs();
        renderCustomList();
        return;
      }

      if (action === 'custom-edit') {
        const id = btn.getAttribute('data-aa-id');
        const target = config.customRules.find(r => r.id === id);
        if (!target) return;
        editingCustomId = target.id;
        overlay.querySelector('#aa-custom-form-title').textContent = \`编辑自定义规则：\${target.name}\`;
        overlay.querySelector('#aa-cf-submit-btn').textContent = '保存修改';
        overlay.querySelector('#aa-cf-cancel-btn').style.display = '';
        overlay.querySelector('#aa-cf-find').value = target.find;
        overlay.querySelector('#aa-cf-replace').value = target.replace;
        overlay.querySelector('#aa-cf-name').value = target.name;
        overlay.querySelector('#aa-cf-regex').checked = Boolean(target.isRegex);
        overlay.querySelector('#aa-cf-msg').textContent = '';
        return;
      }

      if (action === 'custom-delete') {
        const id = btn.getAttribute('data-aa-id');
        const nextList = config.customRules.filter(r => r.id !== id);
        if (editingCustomId === id) resetCustomForm();
        config = saveConfig({ ...config, customRules: nextList });
        renderHeaderAndTabs();
        renderCustomList();
        notify('info', '已删除自定义规则');
        return;
      }

      if (action === 'check-update') {
        await runUpdateCheck(true);
        return;
      }

      if (action === 'copy-update-import') {
        if (!lastUpdateInfo || !lastUpdateInfo.importSnippet) return;
        const snippet = lastUpdateInfo.importSnippet;
        try {
          const clip = doc.defaultView?.navigator?.clipboard || (typeof navigator !== 'undefined' ? navigator.clipboard : null);
          if (clip && typeof clip.writeText === 'function') {
            await clip.writeText(snippet);
            notify('success', \`已复制 \${lastUpdateInfo.latestVersion} 的 import 代码\`);
          } else {
            overlay.querySelector('#aa-import-text').value = snippet;
            notify('info', '已将新版 import 代码填入下方文本框，可手动复制');
          }
        } catch {
          overlay.querySelector('#aa-import-text').value = snippet;
          notify('info', '剪贴板不可用，已将新版 import 代码填入下方文本框');
        }
        return;
      }

      if (action === 'hot-reload-update') {
        if (!lastUpdateInfo || !lastUpdateInfo.moduleUrl) return;
        try {
          const bustUrl = \`\${lastUpdateInfo.moduleUrl}?t=\${Date.now()}\`;
          await import(bustUrl);
          notify('success', \`已热加载 \${lastUpdateInfo.latestVersion}（刷新后永久生效请更新脚本 import 行）\`);
        } catch (e) {
          notify('warning', \`热加载失败：\${e && e.message ? e.message : String(e)}\`);
        }
        return;
      }

      if (action === 'export-file') {
        const payload = exportConfigData(readGeneralDraft());
        const ok = triggerDownloadJson(doc, payload, 'anti-archaic-helper-config.json');
        notify(ok ? 'success' : 'warning', ok ? '已导出配置文件 (.json)' : '当前环境不支持直接下载，请使用复制功能');
        return;
      }

      if (action === 'export-copy') {
        const payload = exportConfigData(readGeneralDraft());
        const text = JSON.stringify(payload, null, 2);
        try {
          const clip = doc.defaultView?.navigator?.clipboard || (typeof navigator !== 'undefined' ? navigator.clipboard : null);
          if (clip && typeof clip.writeText === 'function') {
            await clip.writeText(text);
            notify('success', '已复制配置 JSON 到剪贴板');
          } else {
            overlay.querySelector('#aa-import-text').value = text;
            notify('info', '已将导出 JSON 填入下方文本框，可手动复制');
          }
        } catch {
          overlay.querySelector('#aa-import-text').value = text;
          notify('info', '剪贴板不可用，已将导出 JSON 填入下方文本框');
        }
        return;
      }

      if (action === 'pick-import-file') {
        overlay.querySelector('#aa-import-file').click();
        return;
      }

      if (action === 'import-apply') {
        const rawText = String(overlay.querySelector('#aa-import-text')?.value || '');
        const mode = overlay.querySelector('#aa-import-mode')?.value === 'replace' ? 'replace' : 'merge';
        const msgBox = overlay.querySelector('#aa-import-msg');
        try {
          const res = importConfigData(rawText, readGeneralDraft(), { mode });
          config = saveConfig(res.config);
          syncGeneralInputs();
          resetCustomForm();
          editingBuiltinName = null;
          renderAll();
          msgBox.style.color = '#3fb950';
          msgBox.textContent = \`导入成功（白名单 \${res.summary.whitelistCount} ｜ 禁用 \${res.summary.disabledCount} ｜ 改写 \${res.summary.overrideCount} ｜ 自定义 \${res.summary.customRuleCount}）\`;
          notify('success', '配置导入成功');
        } catch (e) {
          msgBox.style.color = '#ff8b84';
          msgBox.textContent = e.message;
        }
        return;
      }

      if (action === 'reset-all') {
        const resetBtn = overlay.querySelector('#aa-reset-btn');
        if (!armedReset) {
          armedReset = true;
          resetBtn.textContent = '再次点击确认重置';
          setTimeout(() => {
            armedReset = false;
            if (resetBtn && resetBtn.isConnected) resetBtn.textContent = '恢复出厂默认设置';
          }, 3500);
          return;
        }
        armedReset = false;
        config = saveConfig(DEFAULT_CONFIG);
        syncGeneralInputs();
        resetCustomForm();
        editingBuiltinName = null;
        renderAll();
        resetBtn.textContent = '恢复出厂默认设置';
        notify('success', '已恢复出厂默认设置');
      }
    });

    doc.body.appendChild(overlay);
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
    // 某些精简运行环境下可能无脚本按钮 API，不影响自动替换主功能
  }

  const api = {
    version: SCRIPT_VERSION,
    ruleCount: RULE_COUNT,
    applyAntiArchaic: (text, overrideCfg) => applyAntiArchaic(text, overrideCfg || config),
    getConfig: () => normalizeConfig(config),
    setConfig: next => {
      config = saveConfig({ ...config, ...next });
      return normalizeConfig(config);
    },
    exportConfig: () => exportConfigData(config),
    importConfig: (raw, opts) => {
      const res = importConfigData(raw, config, opts);
      config = saveConfig(res.config);
      return res;
    },
    checkForUpdates: opts => checkForUpdates(opts),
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

function buildTavernHelper(
  repoDir = __dirname,
  outPath = path.join(repoDir, 'dist', 'anti-archaic.js'),
  options = {}
) {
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

  const version = options.version || detectCurrentVersion(repoDir);
  const code = buildRuntimeSource(packedRules, { version });
  const resolvedOut = path.resolve(outPath);
  fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
  fs.writeFileSync(resolvedOut, code, 'utf8');

  return {
    outPath: resolvedOut,
    version,
    ruleCount: packedRules.length,
    bytes: Buffer.byteLength(code, 'utf8')
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('用法: node build-tavern-helper.js [--out dist/anti-archaic.js] [--version v1.0.0]');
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
  const verIdx = args.indexOf('--version');
  let version;
  if (verIdx >= 0) {
    const rawVer = args[verIdx + 1];
    if (!rawVer || rawVer.startsWith('--')) {
      console.error('[ERROR] 参数 --version 缺少版本号（如 v1.0.0）');
      process.exit(1);
    }
    version = rawVer;
  }

  try {
    const res = buildTavernHelper(__dirname, outPath, { version });
    console.log(
      `[BUILD] 已生成酒馆助手单文件脚本: ${res.outPath}（版本 ${res.version}，${res.ruleCount} 条规则，${(res.bytes / 1024).toFixed(1)} KB）`
    );
  } catch (e) {
    console.error(`[ERROR] ${e.message}`);
    process.exit(1);
  }
}

module.exports = { buildTavernHelper, buildRuntimeSource, detectCurrentVersion };
