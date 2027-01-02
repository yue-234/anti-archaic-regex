// 全局常量、编译后内置规则表与最底层纯工具函数

export const SCRIPT_VERSION = __SCRIPT_VERSION__;

export const VERSION_REPO = __VERSION_REPO__;

export const RULE_COUNT = __RULE_COUNT__;

export const CONFIG_SCHEMA = 'anti-archaic-helper-config-v1';

// 每项结构：[file, scriptName, source, flags, replaceString]
export const RAW_RULES = __RAW_RULES__;

export const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  builtinEnabled: true,
  customEnabled: true,
  defaultSchemeEnabled: true,
  protectCodeAndTags: true,
  skipThinkBlock: false,
  handleSwipe: true,
  showToast: true,
  showCapsule: true,
  sanitizeVariables: false,
  sanitizeChatVariables: false,
  whitelist: [],
  excludeBlocks: [],
  excludeVarKeys: [],
  disabledRules: [],
  ruleOverrides: {},
  ruleHistory: {},
  customRules: [],
  customSchemes: []
});

export const BUILTIN_THINK_TAGS = [
  'think',
  'thinking',
  'thought',
  'thoughts',
  'reasoning',
  'reflection',
  'cot',
  'scratchpad',
  '思考',
  '思维链'
];

export const STORAGE_KEY = 'anti_archaic_helper_config_v1';

export const STORAGE_CORRUPT_BACKUP_KEY = 'anti_archaic_helper_config_v1_corrupt_backup';

export const SCANNER_SECRET_KEY = 'anti_archaic_scanner_secret_v1';

export const SCANNER_PROMPTS_KEY = 'anti_archaic_prompt_items_v1';

export const SCANNER_PROMPT_REV_KEY = 'anti_archaic_prompt_rev_v1';

export const DEFAULT_SCANNER_PROMPT_REV = 6;

export const DEFAULT_SCANNER_PROMPT_UPDATE_NOTE =
  '升级一审为「语料池引力拔除流」（S8 冠军 / S9 0.2 分亚军 / 三模型超长文加赛稳王）：跨赛季与多模型实测零误杀、6,000 字超长文不超时不分裂，兼顾高召回与极高稳定性';

export const PATROL_POOL_KEY = 'anti_archaic_patrol_pool_v1';

export const PATROL_POOL_MAX_ITEMS = 60;

export const PROMPT_ITEMS_SCHEMA = 'anti-archaic-prompt-items-v1';

export const UPDATE_CACHE_KEY = 'anti_archaic_helper_update_cache_v4';

export const CDN_HOST_CACHE_KEY = 'anti_archaic_helper_cdn_host_v1';

export const SESSION_STATE_KEY = 'anti_archaic_helper_session_v1';

export const AI_SCAN_MAX_CHARS = 8000;

export const AI_SCAN_MAX_CANDIDATES = 50;

export const AI_SCAN_TIMEOUT_MS = 600000;

export const AI_MODELS_TIMEOUT_MS = 600000;

export const BG_PATROL_DEBOUNCE_MS = 2500;

export const BG_PATROL_MIN_CHARS = 120;

export const DEFAULT_SCANNER_SETTINGS = Object.freeze({
  mode: 'tavern',
  apiUrl: '',
  apiKey: '',
  model: '',
  reasoningEffort: 'low',
  extraNote: '',
  autoPatrolEnabled: false
});

export const JSDELIVR_CDN_HOSTS = [
  'gcore.jsdelivr.net',
  'testingcf.jsdelivr.net',
  'fastly.jsdelivr.net',
  'cdn.jsdelivr.net'
];

export const SESSION_HANDOFF_KEY = '__ANTI_ARCHAIC_HELPER_SESSION__';

export const UPDATE_CACHE_TTL_MS = 5 * 60 * 1000;

export const BUTTON_NAME = '古法杀古风';

export const PANEL_ID = 'anti-archaic-helper-modal';

export const CAPSULE_ID = 'anti-archaic-helper-capsule';

export const CAPSULE_POS_KEY = 'anti_archaic_capsule_pos_v1';

export const CAPSULE_DONE_DURATION_MS = 5000;

export const CAPSULE_ERROR_DURATION_MS = 5000;

export const GLOBAL_KEY = '__ANTI_ARCHAIC_HELPER__';

export const WRAPPER_SCRIPT_ID = '8b2f6c1e-4a7d-4e92-9f31-5a6c8e1d4b09';

export const MAX_RULE_HISTORY = 20;

export const MAX_HISTORY_RECORDS = 1;

export const MAX_FLOOR_CACHE = 6;

export const COMPILED_RULES = RAW_RULES.map(([file, name, source, flags, replaceString]) => ({
  file,
  name,
  source,
  flags,
  findRegex: `/${source}/${flags}`,
  replaceString,
  re: new RegExp(source, flags)
}));

export const BUILTIN_MAP = new Map(COMPILED_RULES.map(r => [r.name, r]));

export const BUILTIN_BY_FILE = new Map(COMPILED_RULES.map(r => [r.file, r]));

export const REGEX_CACHE = new Map();

export function escapeRegExp(str) {
  return String(str).replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
}

export function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function makeRuleId(seed = '') {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `cr_${Date.now().toString(36)}_${rnd}${seed ? '_' + String(seed).slice(0, 6) : ''}`;
}

export function makeSchemeId(seed = '') {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `cs_${Date.now().toString(36)}_${rnd}${seed ? '_' + String(seed).slice(0, 6) : ''}`;
}

export function normalizeSchemeName(raw) {
  return String(raw ?? '').trim().replace(/\s+/g, ' ');
}

export function normalizeSchemeNameKey(raw) {
  return normalizeSchemeName(raw).toLowerCase();
}

export function isSlashRegexSyntax(str) {
  const s = String(str ?? '').trim();
  return s.startsWith('/') && s.lastIndexOf('/') > 0;
}

export function resolveTopSameOriginWindow() {
  if (typeof window === 'undefined') return null;
  let cur = window;
  for (let i = 0; i < 16; i++) {
    try {
      const next = cur.parent;
      if (!next || next === cur) break;
      if (!next.document) break;
      cur = next;
    } catch {
      break;
    }
  }
  return cur;
}

export function getStorage(customEnv = null) {
  if (customEnv && customEnv.localStorage) return customEnv.localStorage;
  const topWin = resolveTopSameOriginWindow();
  const candidates = topWin && topWin !== window ? [topWin, window] : (typeof window !== 'undefined' ? [window] : []);
  for (const w of candidates) {
    try {
      if (w && w.localStorage) return w.localStorage;
    } catch {
      // 跨域或隐私模式回退
    }
  }
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    return null;
  }
  return null;
}

export function getSessionStorage() {
  const topWin = resolveTopSameOriginWindow();
  const candidates = topWin && topWin !== window ? [topWin, window] : (typeof window !== 'undefined' ? [window] : []);
  for (const w of candidates) {
    try {
      if (w && w.sessionStorage) return w.sessionStorage;
    } catch {
      // 跨域或隐私模式回退
    }
  }
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
  } catch {
    return null;
  }
  return null;
}

