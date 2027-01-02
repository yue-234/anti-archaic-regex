// 配置归一化、自定义多方案 CRUD、规则历史栈与配置持久化

import {
  DEFAULT_CONFIG,
  STORAGE_KEY,
  STORAGE_CORRUPT_BACKUP_KEY,
  MAX_RULE_HISTORY,
  BUILTIN_MAP,
  REGEX_CACHE,
  escapeRegExp,
  isSlashRegexSyntax,
  makeRuleId,
  makeSchemeId,
  normalizeSchemeName,
  normalizeSchemeNameKey,
  getStorage
} from './constants.js';

/**
 * 解析并校验正则输入（支持 /pattern/flags 或纯表达式/字面量）。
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
      if (rawFlags && rawFlags.includes('y')) {
        return { ok: false, error: '不支持 y（粘连）正则标志，请改用 g 或 i 等标志' };
      }
      if (rawFlags && !/^[gimsudv]+$/.test(rawFlags)) {
        return { ok: false, error: `非法正则标志: ${rawFlags}` };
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

  const cacheKey = `${source}\0${flags}`;
  let re = REGEX_CACHE.get(cacheKey);
  if (!re) {
    try {
      re = new RegExp(source, flags);
    } catch (e) {
      return { ok: false, error: `正则语法错误: ${e.message}` };
    }
    if (re.test('')) {
      return { ok: false, error: '正则不能匹配空字符串' };
    }
    if (REGEX_CACHE.size >= 2000) {
      const oldestKey = REGEX_CACHE.keys().next().value;
      if (oldestKey !== undefined) REGEX_CACHE.delete(oldestKey);
    }
    REGEX_CACHE.set(cacheKey, re);
  }

  return {
    ok: true,
    re,
    source,
    flags,
    normalizedRegex: `/${source}/${flags}`
  };
}

export function normalizeCustomRule(raw, fallbackIdx = 0) {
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
  const autoName = `${find.slice(0, 18)}→${replace === '' ? '空' : replace.slice(0, 12)}`;
  return {
    id: String(raw.id || makeRuleId(fallbackIdx)),
    name: rawName || autoName,
    find,
    replace,
    isRegex,
    enabled: raw.enabled !== false && raw.disabled !== true
  };
}

/**
 * 按关键词与状态筛选自定义规则列表（匹配规则名、匹配词/正则或替换词）。
 */
export function filterCustomRules(customRules, searchQuery = '', filterMode = 'all') {
  const list = Array.isArray(customRules) ? customRules : [];
  const kw = String(searchQuery ?? '').trim().toLowerCase();
  const mode = typeof filterMode === 'string' ? filterMode : 'all';
  return list.filter(r => {
    if (!r || typeof r !== 'object') return false;
    const isEnabled = r.enabled !== false && r.disabled !== true;
    const isRegex = Boolean(r.isRegex);
    if (mode === 'enabled' && !isEnabled) return false;
    if (mode === 'disabled' && isEnabled) return false;
    if (mode === 'regex' && !isRegex) return false;
    if (mode === 'literal' && isRegex) return false;
    if (!kw) return true;
    const name = String(r.name ?? '').toLowerCase();
    const find = String(r.find ?? r.findRegex ?? '').toLowerCase();
    const replace = String(r.replace ?? r.replaceString ?? '').toLowerCase();
    return name.includes(kw) || find.includes(kw) || replace.includes(kw);
  });
}

/**
 * 通用两步防误触控制器（用于高危/不可逆删除与覆盖操作）。
 * 同一按钮在超时窗口内二次点击才执行确认；若 DOM 重绘更换了按钮节点或调用 disarm，会自动撤防避免误确认。
 */
export function createTwoStepController({ delayMs = 3500, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  const armedMap = new Map();

  const disarm = key => {
    const entry = armedMap.get(key);
    if (!entry) return false;
    clearTimer(entry.timer);
    armedMap.delete(key);
    if (typeof entry.restore === 'function') {
      entry.restore();
    } else if (entry.btn && entry.btn.isConnected) {
      entry.btn.classList.remove('arming');
    }
    return true;
  };

  const arm = (key, btn, defaultText, armedText, onConfirm, opts = {}) => {
    const existing = armedMap.get(key);
    if (existing && existing.btn === btn && btn.isConnected) {
      clearTimer(existing.timer);
      armedMap.delete(key);
      if (typeof existing.restore === 'function') {
        existing.restore();
      } else {
        btn.classList.remove('arming');
      }
      onConfirm();
      return 'confirmed';
    }
    if (existing) {
      clearTimer(existing.timer);
      armedMap.delete(key);
      if (typeof existing.restore === 'function') existing.restore();
    }
    const parentEl = opts.armParentSelector ? btn.closest?.(opts.armParentSelector) : null;
    const restore = () => {
      if (btn && btn.isConnected) {
        btn.textContent = defaultText;
        btn.classList.remove('arming');
        if (typeof opts.defaultTitle === 'string') btn.setAttribute('title', opts.defaultTitle);
      }
      if (parentEl && parentEl.isConnected) {
        parentEl.classList.remove('arming');
      }
    };
    btn.textContent = armedText;
    btn.classList.add('arming');
    if (typeof opts.armedTitle === 'string') btn.setAttribute('title', opts.armedTitle);
    if (parentEl) parentEl.classList.add('arming');
    const timer = setTimer(() => {
      armedMap.delete(key);
      restore();
    }, delayMs);
    armedMap.set(key, { timer, btn, restore });
    return 'armed';
  };

  const clearAll = () => {
    const entries = [...armedMap.values()];
    armedMap.clear();
    for (const entry of entries) {
      clearTimer(entry.timer);
      if (typeof entry.restore === 'function') {
        entry.restore();
      } else if (entry.btn && entry.btn.isConnected) {
        entry.btn.classList.remove('arming');
      }
    }
  };

  const isArmed = key => armedMap.has(key);

  return { arm, disarm, clearAll, isArmed };
}

function normalizeRuleOverrides(rawOverrides) {
  const out = {};
  if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) return out;
  for (const [name, ov] of Object.entries(rawOverrides)) {
    if (!ov || typeof ov !== 'object' || Array.isArray(ov)) continue;
    const base = BUILTIN_MAP.get(name);
    if (base) {
      const findRegex = typeof ov.findRegex === 'string' && ov.findRegex.trim() ? ov.findRegex.trim() : base.findRegex;
      const replaceString = typeof ov.replaceString === 'string' ? ov.replaceString : base.replaceString;
      const parsed = parseRulePattern(findRegex, true);
      if (!parsed.ok) continue;
      if (parsed.normalizedRegex === base.findRegex && replaceString === base.replaceString) continue;
      out[name] = {
        findRegex: parsed.normalizedRegex,
        replaceString
      };
    } else {
      // 跨版本透传未知内置规则改写，避免旧版脚本运行或保存时洗掉新版规则记录
      if (typeof ov.findRegex !== 'string' || !ov.findRegex.trim() || typeof ov.replaceString !== 'string') continue;
      const parsed = parseRulePattern(ov.findRegex.trim(), true);
      if (!parsed.ok) continue;
      out[name] = {
        findRegex: parsed.normalizedRegex,
        replaceString: ov.replaceString
      };
    }
  }
  return out;
}

function normalizeRuleHistory(rawHistory) {
  const out = {};
  if (!rawHistory || typeof rawHistory !== 'object' || Array.isArray(rawHistory)) return out;
  for (const [name, list] of Object.entries(rawHistory)) {
    if (!Array.isArray(list)) continue;
    const clean = [];
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      if (typeof entry.findRegex !== 'string' || typeof entry.replaceString !== 'string') continue;
      const parsed = parseRulePattern(entry.findRegex, true);
      if (!parsed.ok) continue;
      clean.push({
        findRegex: parsed.normalizedRegex,
        replaceString: entry.replaceString,
        savedAt: typeof entry.savedAt === 'string' ? entry.savedAt : new Date().toISOString(),
        note: typeof entry.note === 'string' ? entry.note : ''
      });
      if (clean.length >= MAX_RULE_HISTORY) break;
    }
    if (clean.length > 0) out[name] = clean;
  }
  return out;
}

export function normalizeExcludeBlockEntry(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (s.startsWith('/') && s.lastIndexOf('/') > 0) {
    const parsed = parseRulePattern(s, true);
    return parsed.ok ? parsed.normalizedRegex : null;
  }
  // 兼容用户直接输入 <tag> / </tag> / <tag>...</tag>，统一提取干净标签名
  const tagWrap = /^<\/?\s*([^\s<>\/"'=]+)(?:\s[^>]*)?\/?>/.exec(s);
  const tagName = (tagWrap ? tagWrap[1] : s).trim();
  if (!tagName || /[\s<>\/"'=]/.test(tagName)) return null;
  return tagName;
}

export function normalizeConfig(input) {
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const toStrArray = val =>
    Array.isArray(val)
      ? Array.from(new Set(val.map(s => String(s ?? '').trim()).filter(Boolean)))
      : [];
  const excludeBlocks = Array.isArray(src.excludeBlocks)
    ? Array.from(new Set(src.excludeBlocks.map(normalizeExcludeBlockEntry).filter(Boolean)))
    : [];
  const excludeVarKeys = toStrArray(src.excludeVarKeys);

  const disabledRules = toStrArray(src.disabledRules);
  const ruleOverrides = normalizeRuleOverrides(src.ruleOverrides);
  const ruleHistory = normalizeRuleHistory(src.ruleHistory);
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

  const customSchemes = [];
  const seenSchemeIds = new Set(['', 'default', 'custom']);
  const schemeByNameKey = new Map();
  const ruleSigKey = r => `${r.isRegex ? 'R' : 'T'}\0${r.find}\0${r.replace}`;
  if (Array.isArray(src.customSchemes)) {
    const usedNameKeys = new Set();
    for (const raw of src.customSchemes) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
      const nm = normalizeSchemeName(raw.name);
      if (nm && normalizeSchemeNameKey(nm) !== '通用') {
        usedNameKeys.add(normalizeSchemeNameKey(nm));
      }
    }
    src.customSchemes.forEach((rawScheme, sIdx) => {
      if (!rawScheme || typeof rawScheme !== 'object' || Array.isArray(rawScheme)) return;
      let name = normalizeSchemeName(rawScheme.name);
      if (!name || normalizeSchemeNameKey(name) === '通用') {
        let n = customSchemes.length + 1;
        while (usedNameKeys.has(normalizeSchemeNameKey(`方案 ${n}`))) n++;
        name = `方案 ${n}`;
        usedNameKeys.add(normalizeSchemeNameKey(name));
      }
      const nameKey = normalizeSchemeNameKey(name);
      const parsedRules = [];
      if (Array.isArray(rawScheme.rules)) {
        rawScheme.rules.forEach((rItem, rIdx) => {
          const norm = normalizeCustomRule(rItem, rIdx);
          if (!norm) return;
          while (seenCustomIds.has(norm.id)) norm.id = makeRuleId(`${sIdx}_${rIdx}`);
          seenCustomIds.add(norm.id);
          parsedRules.push(norm);
        });
      }
      const existing = schemeByNameKey.get(nameKey);
      if (existing) {
        const bySig = new Map(existing.rules.map(r => [ruleSigKey(r), r]));
        for (const r of parsedRules) {
          const k = ruleSigKey(r);
          if (bySig.has(k)) {
            const prev = bySig.get(k);
            bySig.set(k, { ...prev, name: r.name, enabled: r.enabled });
          } else {
            bySig.set(k, r);
          }
        }
        existing.rules = [...bySig.values()];
        if (typeof rawScheme.enabled === 'boolean') existing.enabled = rawScheme.enabled;
        return;
      }
      let id = String(rawScheme.id || '').trim() || makeSchemeId(sIdx);
      while (seenSchemeIds.has(id)) id = makeSchemeId(sIdx);
      seenSchemeIds.add(id);
      const schemeObj = {
        id,
        name,
        enabled: rawScheme.enabled !== false,
        rules: parsedRules
      };
      schemeByNameKey.set(nameKey, schemeObj);
      customSchemes.push(schemeObj);
    });
  }

  return {
    enabled: src.enabled !== false,
    builtinEnabled: src.builtinEnabled !== false,
    customEnabled: src.customEnabled !== false,
    defaultSchemeEnabled: src.defaultSchemeEnabled !== false,
    protectCodeAndTags: src.protectCodeAndTags !== false,
    skipThinkBlock: Boolean(src.skipThinkBlock),
    handleSwipe: src.handleSwipe !== false,
    showToast: src.showToast !== false,
    showCapsule: src.showCapsule !== false,
    sanitizeVariables: Boolean(src.sanitizeVariables),
    sanitizeChatVariables: Boolean(src.sanitizeChatVariables),
    whitelist: toStrArray(src.whitelist),
    excludeBlocks,
    excludeVarKeys,
    disabledRules,
    ruleOverrides,
    ruleHistory,
    customRules,
    customSchemes
  };
}

export function getCustomScheme(configInput, schemeId = '') {
  const cfg = normalizeConfig(configInput);
  const sid = String(schemeId ?? '').trim();
  if (!sid || sid === 'default' || sid === 'custom') {
    return {
      id: '',
      name: '通用',
      enabled: cfg.defaultSchemeEnabled,
      rules: cfg.customRules,
      isDefault: true
    };
  }
  const found = cfg.customSchemes.find(s => s.id === sid);
  return found ? { ...found, isDefault: false } : null;
}

export function iterCustomRules(configInput, { enabledOnly = false, schemeId = null } = {}) {
  const cfg = normalizeConfig(configInput);
  if (enabledOnly && !cfg.customEnabled) return [];
  const out = [];
  const pushScheme = (sid, sName, sEnabled, rules) => {
    if (enabledOnly && !sEnabled) return;
    for (const rule of rules || []) {
      if (enabledOnly && !rule.enabled) continue;
      out.push({ schemeId: sid, schemeName: sName, schemeEnabled: Boolean(sEnabled), rule });
    }
  };
  if (schemeId !== null && schemeId !== undefined) {
    const target = getCustomScheme(cfg, schemeId);
    if (!target) return [];
    pushScheme(target.id, target.name, target.enabled, target.rules);
    return out;
  }
  pushScheme('', '通用', cfg.defaultSchemeEnabled, cfg.customRules);
  for (const s of cfg.customSchemes) {
    pushScheme(s.id, s.name, s.enabled, s.rules);
  }
  return out;
}

export function mutateCustomRuleById(configInput, ruleId, updater) {
  const cfg = normalizeConfig(configInput);
  const targetId = String(ruleId ?? '').trim();
  if (!targetId) return { config: cfg, found: false, schemeId: null };

  const applyToList = (list, meta) => {
    const idx = list.findIndex(r => r.id === targetId);
    if (idx < 0) return null;
    const nextList = [...list];
    const updated = typeof updater === 'function' ? updater(nextList[idx], meta) : updater;
    if (updated === null || updated === undefined) {
      nextList.splice(idx, 1);
    } else {
      nextList[idx] = { ...nextList[idx], ...updated, id: nextList[idx].id };
    }
    return nextList;
  };

  const defNext = applyToList(cfg.customRules, { schemeId: '', schemeName: '通用', isDefault: true });
  if (defNext !== null) {
    return { config: normalizeConfig({ ...cfg, customRules: defNext }), found: true, schemeId: '' };
  }

  for (let i = 0; i < cfg.customSchemes.length; i++) {
    const s = cfg.customSchemes[i];
    const subNext = applyToList(s.rules, { schemeId: s.id, schemeName: s.name, isDefault: false });
    if (subNext !== null) {
      const nextSchemes = cfg.customSchemes.map((item, idx) => (idx === i ? { ...item, rules: subNext } : item));
      return { config: normalizeConfig({ ...cfg, customSchemes: nextSchemes }), found: true, schemeId: s.id };
    }
  }
  return { config: cfg, found: false, schemeId: null };
}

function scanPositiveLookaroundEnd(src, contentStart) {
  let i = contentStart;
  let inClass = false;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      if (i + 1 >= src.length) return -1;
      i += 2;
      continue;
    }
    if (inClass) {
      if (ch === ']') inClass = false;
      i++;
      continue;
    }
    if (ch === '[') {
      inClass = true;
      i++;
      continue;
    }
    if (ch === '(') return -1;
    if (ch === ')') {
      return i > contentStart ? i : -1;
    }
    i++;
  }
  return -1;
}

/**
 * 识别形如 /(?<=左)核心词(?=右)/g、/(?<=左)核心词/g 或 /核心词(?=右)/g 的正向窄环视正则，
 * 提取出安全可转为字面量整词的核心词（至少 2 字、非空删、纯 g 标志、不含非字面正则元字符）。
 */
export function extractNarrowLookaroundWord(rule) {
  if (!rule || typeof rule !== 'object' || !rule.isRegex) return null;
  const replace = String(rule.replace ?? '');
  if (replace.trim() === '') return null;
  const parsed = parseRulePattern(rule.find, true);
  if (!parsed.ok || parsed.flags !== 'g') return null;

  const src = parsed.source;
  let idx = 0;
  let hasLookbehind = false;
  let hasLookahead = false;

  if (src.startsWith('(?<=')) {
    const endIdx = scanPositiveLookaroundEnd(src, 4);
    if (endIdx < 0) return null;
    idx = endIdx + 1;
    hasLookbehind = true;
  }

  let core = '';
  while (idx < src.length) {
    if (src.slice(idx, idx + 3) === '(?=') break;
    const ch = src[idx];
    if (ch === '\\') {
      if (idx + 1 >= src.length) return null;
      const next = src[idx + 1];
      if (!/[.*+?^${}()|[\]\\/-]/.test(next)) return null;
      core += next;
      idx += 2;
      continue;
    }
    if (/[.*+?^${}()|[\]]/.test(ch)) return null;
    core += ch;
    idx++;
  }

  if (idx < src.length) {
    if (!src.startsWith('(?=', idx)) return null;
    const endIdx = scanPositiveLookaroundEnd(src, idx + 3);
    if (endIdx < 0 || endIdx !== src.length - 1) return null;
    hasLookahead = true;
  }

  if (!hasLookbehind && !hasLookahead) return null;
  if (core.length < 2 || core.trim() !== core || /[\r\n]/.test(core)) return null;
  if (isSlashRegexSyntax(core)) return null;
  if (core === replace) return null;
  return core;
}

/**
 * 将已入库的单条窄环视自定义规则单向转换为字面量整词规则。
 * 同方案已有相同整词规则时自动合并去重；已有同词不同替换的整词规则时拒绝转换防冲突。
 */
export function convertNarrowCustomRuleToWhole(configInput, ruleId) {
  const cfg = normalizeConfig(configInput);
  const targetId = String(ruleId ?? '').trim();
  if (!targetId) return { ok: false, reason: 'not-found', config: cfg };

  const foundEntry = iterCustomRules(cfg, { enabledOnly: false }).find(e => e.rule.id === targetId);
  if (!foundEntry) return { ok: false, reason: 'not-found', config: cfg };

  const target = foundEntry.rule;
  const word = extractNarrowLookaroundWord(target);
  if (!word) return { ok: false, reason: 'not-narrow', config: cfg };

  const scheme = getCustomScheme(cfg, foundEntry.schemeId);
  const siblings = (scheme ? scheme.rules : []).filter(r => r.id !== target.id);
  const sameWhole = siblings.find(r => !r.isRegex && r.find === word);
  if (sameWhole) {
    if (sameWhole.replace === target.replace) {
      const removed = mutateCustomRuleById(cfg, target.id, () => null);
      return {
        ok: true,
        mergedDuplicate: true,
        existingEnabled: Boolean(sameWhole.enabled),
        word,
        replace: target.replace,
        schemeId: foundEntry.schemeId,
        config: removed.config
      };
    }
    return {
      ok: false,
      reason: 'conflict',
      word,
      conflictReplace: sameWhole.replace,
      schemeId: foundEntry.schemeId,
      config: cfg
    };
  }

  const rawName = String(target.name ?? '').trim();
  const simplifiedName = rawName.replace(/^(\[AI\]\s*)?(?:「[^」]+」局部修正：|仅「[^」]+」[前后]：)(.+)$/, '$1$2');
  const nextName = simplifiedName || `${word}→${target.replace}`;
  let updatedRule = null;
  const mutated = mutateCustomRuleById(cfg, target.id, prev => {
    updatedRule = {
      ...prev,
      name: nextName,
      find: word,
      isRegex: false
    };
    return updatedRule;
  });
  return {
    ok: true,
    mergedDuplicate: false,
    word,
    replace: target.replace,
    rule: updatedRule,
    schemeId: foundEntry.schemeId,
    config: mutated.config
  };
}

export function appendCustomRuleToScheme(configInput, schemeId, rawRule, { prepend = true } = {}) {
  const cfg = normalizeConfig(configInput);
  const target = getCustomScheme(cfg, schemeId) || getCustomScheme(cfg, '');
  const norm = normalizeCustomRule(rawRule, target.rules.length);
  if (!norm) {
    return { config: cfg, added: false, duplicate: false, rule: null, schemeId: target.id, schemeName: target.name };
  }
  const dup = target.rules.some(
    r => r.find === norm.find && r.replace === norm.replace && Boolean(r.isRegex) === Boolean(norm.isRegex)
  );
  if (dup) {
    return { config: cfg, added: false, duplicate: true, rule: null, schemeId: target.id, schemeName: target.name };
  }
  const nextRules = prepend ? [norm, ...target.rules] : [...target.rules, norm];
  const nextCfg = target.isDefault
    ? normalizeConfig({ ...cfg, customRules: nextRules })
    : normalizeConfig({
        ...cfg,
        customSchemes: cfg.customSchemes.map(s => (s.id === target.id ? { ...s, rules: nextRules } : s))
      });
  const savedRule = (getCustomScheme(nextCfg, target.id)?.rules || []).find(
    r => r.find === norm.find && r.replace === norm.replace && Boolean(r.isRegex) === Boolean(norm.isRegex)
  );
  return { config: nextCfg, added: true, duplicate: false, rule: savedRule || norm, schemeId: target.id, schemeName: target.name };
}

export function addCustomScheme(configInput, rawName = '') {
  const cfg = normalizeConfig(configInput);
  let name = normalizeSchemeName(rawName);
  const existingKeys = new Set(['通用', ...cfg.customSchemes.map(s => normalizeSchemeNameKey(s.name))]);
  if (!name) {
    let idx = cfg.customSchemes.length + 1;
    while (existingKeys.has(normalizeSchemeNameKey(`方案 ${idx}`))) idx++;
    name = `方案 ${idx}`;
  }
  const key = normalizeSchemeNameKey(name);
  if (key === '通用') throw new Error('「通用」为保留名称，请换一个方案名');
  if (existingKeys.has(key)) throw new Error(`已存在同名方案「${name}」`);
  let id = makeSchemeId(cfg.customSchemes.length);
  const idSet = new Set(['', 'default', 'custom', ...cfg.customSchemes.map(s => s.id)]);
  while (idSet.has(id)) id = makeSchemeId(cfg.customSchemes.length);
  const nextScheme = { id, name, enabled: true, rules: [] };
  return {
    config: normalizeConfig({ ...cfg, customSchemes: [...cfg.customSchemes, nextScheme] }),
    schemeId: id,
    scheme: nextScheme
  };
}

export function renameCustomScheme(configInput, schemeId, rawName) {
  const cfg = normalizeConfig(configInput);
  const target = cfg.customSchemes.find(s => s.id === schemeId);
  if (!target) throw new Error('「通用」方案不支持重命名或该方案已不存在');
  const name = normalizeSchemeName(rawName);
  if (!name) throw new Error('方案名称不能为空');
  const key = normalizeSchemeNameKey(name);
  if (key === '通用') throw new Error('「通用」为保留名称，请换一个方案名');
  if (cfg.customSchemes.some(s => s.id !== schemeId && normalizeSchemeNameKey(s.name) === key)) {
    throw new Error(`已存在同名方案「${name}」`);
  }
  return normalizeConfig({
    ...cfg,
    customSchemes: cfg.customSchemes.map(s => (s.id === schemeId ? { ...s, name } : s))
  });
}

export function removeCustomScheme(configInput, schemeId) {
  const cfg = normalizeConfig(configInput);
  if (!schemeId) return cfg;
  return normalizeConfig({
    ...cfg,
    customSchemes: cfg.customSchemes.filter(s => s.id !== schemeId)
  });
}

export function setCustomSchemeEnabled(configInput, schemeId, enabled) {
  const cfg = normalizeConfig(configInput);
  const sid = String(schemeId ?? '').trim();
  if (!sid || sid === 'default' || sid === 'custom') {
    return normalizeConfig({ ...cfg, defaultSchemeEnabled: Boolean(enabled) });
  }
  if (!cfg.customSchemes.some(s => s.id === sid)) return cfg;
  return normalizeConfig({
    ...cfg,
    customSchemes: cfg.customSchemes.map(s => (s.id === sid ? { ...s, enabled: Boolean(enabled) } : s))
  });
}

export function useOnlyCustomScheme(configInput, schemeId = '') {
  const cfg = normalizeConfig(configInput);
  const target = getCustomScheme(cfg, schemeId);
  if (!target) return cfg;
  return normalizeConfig({
    ...cfg,
    defaultSchemeEnabled: target.isDefault,
    customSchemes: cfg.customSchemes.map(s => ({ ...s, enabled: !target.isDefault && s.id === target.id }))
  });
}

export function exportSchemeData(configInput, schemeId = '') {
  const cfg = normalizeConfig(configInput);
  const target = getCustomScheme(cfg, schemeId) || getCustomScheme(cfg, '');
  const exportName = target.isDefault ? '自定义规则分享包' : target.name;
  return {
    customSchemes: [
      {
        id: target.isDefault ? makeSchemeId('share') : target.id,
        name: exportName,
        enabled: true,
        rules: target.rules.map(r => ({
          id: r.id,
          name: r.name,
          find: r.find,
          replace: r.replace,
          isRegex: Boolean(r.isRegex),
          enabled: Boolean(r.enabled)
        }))
      }
    ]
  };
}

export function moveCustomRulesToScheme(configInput, ruleIds, targetSchemeId = '') {
  const cfg = normalizeConfig(configInput);
  const target = getCustomScheme(cfg, targetSchemeId);
  if (!target) {
    return {
      config: cfg,
      changed: false,
      movedCount: 0,
      duplicateCount: 0,
      skippedCount: 0,
      targetSchemeName: '',
      error: '目标方案不存在'
    };
  }
  const idSet = new Set(
    (Array.isArray(ruleIds) ? ruleIds : ruleIds instanceof Set ? Array.from(ruleIds) : [])
      .map(id => String(id || '').trim())
      .filter(Boolean)
  );
  if (idSet.size === 0) {
    return {
      config: cfg,
      changed: false,
      movedCount: 0,
      duplicateCount: 0,
      skippedCount: 0,
      targetSchemeName: target.name,
      error: ''
    };
  }

  const movedRules = [];
  let skippedCount = 0;

  let nextDefaultRules;
  if (target.isDefault) {
    nextDefaultRules = cfg.customRules.slice();
    for (const r of nextDefaultRules) {
      if (idSet.has(r.id)) skippedCount++;
    }
  } else {
    nextDefaultRules = [];
    for (const r of cfg.customRules) {
      if (idSet.has(r.id)) movedRules.push(r);
      else nextDefaultRules.push(r);
    }
  }

  const nextSchemes = cfg.customSchemes.map(s => {
    if (!target.isDefault && s.id === target.id) {
      for (const r of s.rules) {
        if (idSet.has(r.id)) skippedCount++;
      }
      return { ...s, rules: s.rules.slice() };
    }
    const kept = [];
    for (const r of s.rules) {
      if (idSet.has(r.id)) movedRules.push(r);
      else kept.push(r);
    }
    return { ...s, rules: kept };
  });

  if (movedRules.length === 0) {
    return {
      config: cfg,
      changed: false,
      movedCount: 0,
      duplicateCount: 0,
      skippedCount,
      targetSchemeName: target.name,
      error: ''
    };
  }

  const ruleSigKey = r => `${r.isRegex ? 'R' : 'T'}\0${r.find}\0${r.replace}`;
  const existingTargetSigs = new Set(target.rules.map(ruleSigKey));
  const uniqueMoved = [];
  let duplicateCount = 0;
  for (const r of movedRules) {
    const sig = ruleSigKey(r);
    if (existingTargetSigs.has(sig)) {
      duplicateCount++;
    } else {
      existingTargetSigs.add(sig);
      uniqueMoved.push(r);
    }
  }

  if (target.isDefault) {
    nextDefaultRules = nextDefaultRules.concat(uniqueMoved);
  } else {
    for (const s of nextSchemes) {
      if (s.id === target.id) {
        s.rules = s.rules.concat(uniqueMoved);
        break;
      }
    }
  }

  const nextCfg = normalizeConfig({
    ...cfg,
    customRules: nextDefaultRules,
    customSchemes: nextSchemes
  });
  return {
    config: nextCfg,
    changed: true,
    movedCount: movedRules.length,
    duplicateCount,
    skippedCount,
    targetSchemeName: target.name,
    error: ''
  };
}

/**
 * 修改内置规则并自动把旧版本压入单条规则历史栈。
 */
export function applyBuiltinOverrideWithHistory(currentConfig, ruleName, nextFindRegex, nextReplaceString, note = '手动修改') {
  const cfg = normalizeConfig(currentConfig);
  const base = BUILTIN_MAP.get(ruleName);
  if (!base) throw new Error(`未找到内置规则: ${ruleName}`);
  const parsed = parseRulePattern(nextFindRegex, true);
  if (!parsed.ok) throw new Error(parsed.error);

  const prevOv = cfg.ruleOverrides[ruleName];
  const prevState = prevOv
    ? { findRegex: prevOv.findRegex, replaceString: prevOv.replaceString }
    : { findRegex: base.findRegex, replaceString: base.replaceString };

  const nextState = {
    findRegex: parsed.normalizedRegex,
    replaceString: typeof nextReplaceString === 'string' ? nextReplaceString : base.replaceString
  };

  if (prevState.findRegex === nextState.findRegex && prevState.replaceString === nextState.replaceString) {
    return cfg;
  }

  const nextHistory = { ...cfg.ruleHistory };
  const list = [...(nextHistory[ruleName] || [])];
  list.unshift({
    findRegex: prevState.findRegex,
    replaceString: prevState.replaceString,
    savedAt: new Date().toISOString(),
    note
  });
  if (list.length > MAX_RULE_HISTORY) list.length = MAX_RULE_HISTORY;
  nextHistory[ruleName] = list;

  const nextOverrides = { ...cfg.ruleOverrides };
  if (nextState.findRegex === base.findRegex && nextState.replaceString === base.replaceString) {
    delete nextOverrides[ruleName];
  } else {
    nextOverrides[ruleName] = nextState;
  }

  return normalizeConfig({
    ...cfg,
    ruleOverrides: nextOverrides,
    ruleHistory: nextHistory
  });
}

/**
 * 将某条内置规则还原为默认出厂版本（当前修改先压入历史栈防后悔）。
 */
export function restoreBuiltinWithHistory(currentConfig, ruleName) {
  const cfg = normalizeConfig(currentConfig);
  const base = BUILTIN_MAP.get(ruleName);
  if (!base) throw new Error(`未找到内置规则: ${ruleName}`);
  return applyBuiltinOverrideWithHistory(cfg, ruleName, base.findRegex, base.replaceString, '还原默认前备份');
}

/**
 * 将某条内置规则回退到指定索引的历史版本（当前版本先压入历史栈防后悔）。
 */
export function revertBuiltinToHistory(currentConfig, ruleName, historyIndex) {
  const cfg = normalizeConfig(currentConfig);
  const list = cfg.ruleHistory[ruleName] || [];
  const target = list[historyIndex];
  if (!target) throw new Error('无效的历史记录索引');
  return applyBuiltinOverrideWithHistory(
    cfg,
    ruleName,
    target.findRegex,
    target.replaceString,
    `回退历史前备份`
  );
}

export function loadConfigDetailed(storage = null) {
  const store = storage || getStorage();
  if (!store) {
    return { config: normalizeConfig(DEFAULT_CONFIG), raw: null, ok: false, reason: 'no-storage' };
  }
  let raw = null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch (e) {
    return {
      config: normalizeConfig(DEFAULT_CONFIG),
      raw: null,
      ok: false,
      reason: 'read-error',
      error: e && e.message ? e.message : String(e)
    };
  }
  if (!raw) {
    return { config: normalizeConfig(DEFAULT_CONFIG), raw: null, ok: true, reason: 'empty' };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('config payload is not an object');
    }
    return { config: normalizeConfig(parsed), raw, ok: true, reason: 'loaded' };
  } catch (e) {
    // 仅在读到非空内容但解析或结构校验失败时备份损坏原串，避免瞬时读错误覆盖
    try {
      store.setItem(STORAGE_CORRUPT_BACKUP_KEY, raw);
    } catch {
      // ignore
    }
    return {
      config: normalizeConfig(DEFAULT_CONFIG),
      raw: null,
      ok: false,
      reason: 'parse-error',
      error: e && e.message ? e.message : String(e)
    };
  }
}

export function saveConfigDetailed(cfg, storage = null) {
  const normalized = normalizeConfig(cfg);
  const store = storage || getStorage();
  if (!store) {
    return { config: normalized, raw: null, saved: false, reason: 'no-storage', error: '当前环境无可用 localStorage' };
  }
  const serialized = JSON.stringify(normalized);
  try {
    store.setItem(STORAGE_KEY, serialized);
    return { config: normalized, raw: serialized, saved: true, reason: 'ok', error: null };
  } catch (e) {
    return {
      config: normalized,
      raw: null,
      saved: false,
      reason: 'write-error',
      error: e && e.message ? e.message : String(e)
    };
  }
}

