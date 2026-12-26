// AI 漏网词扫描去噪、候选硬校验、微黄隔离池与双通道调用

import {
  DEFAULT_CONFIG,
  BUILTIN_THINK_TAGS,
  PATROL_POOL_KEY,
  PATROL_POOL_MAX_ITEMS,
  AI_SCAN_MAX_CHARS,
  AI_SCAN_MAX_CANDIDATES,
  DEFAULT_SCANNER_SETTINGS,
  COMPILED_RULES,
  escapeRegExp,
  makeRuleId,
  isSlashRegexSyntax,
  getStorage
} from './constants.js';
import {
  parseRulePattern,
  normalizeConfig,
  getCustomScheme,
  iterCustomRules
} from './config.js';
import {
  applyAntiArchaic
} from './engine.js';
import {
  buildContextualNewRuleSuggestions
} from './mistake-analyzer.js';
import {
  getDefaultScannerPromptItems,
  compileAiScanMessages,
  normalizeScannerSettings,
  normalizeOpenAiUrls,
  extractGenerateRawText,
  makeAbortError,
  sanitizeHttpErrorBody,
  extractOpenAiContent
} from './ai-config.js';

export function prepareTextForAiScan(rawText, userConfig = DEFAULT_CONFIG, maxChars = AI_SCAN_MAX_CHARS) {
  const original = String(rawText ?? '');
  if (!original.trim()) {
    return { text: '', truncated: false, originalLength: original.length, cleanedLength: 0 };
  }
  const cfg = normalizeConfig(userConfig);
  let cur = original;

  const excludeTagNames = ['JSONPatch', 'UpdateVariable'];
  if (cfg.skipThinkBlock) {
    excludeTagNames.push(...BUILTIN_THINK_TAGS);
  }
  const customRegexBlocks = [];
  if (Array.isArray(cfg.excludeBlocks)) {
    for (const item of cfg.excludeBlocks) {
      if (typeof item !== 'string' || !item) continue;
      if (item.startsWith('/') && item.lastIndexOf('/') > 0) {
        const parsed = parseRulePattern(item, true);
        if (parsed.ok) customRegexBlocks.push(parsed.re);
      } else {
        excludeTagNames.push(item);
      }
    }
  }

  for (const re of customRegexBlocks) {
    try {
      re.lastIndex = 0;
      cur = cur.replace(re, '\n');
    } catch {
      // ignore
    }
  }

  const blockParts = [];
  let tagAlternation = '';
  if (excludeTagNames.length > 0) {
    const uniqTags = Array.from(new Set(excludeTagNames)).sort((a, b) => b.length - a.length);
    tagAlternation = uniqTags.map(escapeRegExp).join('|');
    blockParts.push(`<(?<aaScanTag>${tagAlternation})(?:\\s[^>]*)?>[\\s\\S]*?<\\/\\k<aaScanTag>>`);
  }
  if (cfg.protectCodeAndTags) {
    blockParts.push(
      '```[\\s\\S]*?```',
      '<style\\b[^>]*>[\\s\\S]*?<\\/style>',
      '<script\\b[^>]*>[\\s\\S]*?<\\/script>',
      '<!--[\\s\\S]*?-->',
      '<%[\\s\\S]*?%>',
      '\\{\\{(?:(?!\\{\\{|\\}\\})[\\s\\S])*?\\}\\}'
    );
  }
  if (blockParts.length > 0) {
    cur = cur.replace(new RegExp(blockParts.join('|'), 'gi'), '\n');
  }
  // 兜底剥离被截断未闭合的思考链或变量补丁块，避免泄漏进待扫描正文
  if (tagAlternation) {
    cur = cur.replace(new RegExp(`<(?:${tagAlternation})(?:\\s[^>]*)?>[\\s\\S]*$`, 'gi'), '\n');
  }
  if (cfg.protectCodeAndTags) {
    cur = cur.replace(/`[^`\n]+`/g, '');
    cur = cur.replace(/<\/?[a-zA-Z][a-zA-Z0-9_:-]*(?:\s+[a-zA-Z_:][-a-zA-Z0-9_:.]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?>/g, '');
  }

  cur = cur.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const limit = Number.isFinite(Number(maxChars)) && Number(maxChars) > 100 ? Math.floor(Number(maxChars)) : AI_SCAN_MAX_CHARS;
  let truncated = false;
  if (cur.length > limit) {
    truncated = true;
    const slice = cur.slice(0, limit);
    const floorCut = Math.floor(limit * 0.8);
    let cutAt = Math.max(slice.lastIndexOf('\n'), slice.lastIndexOf('。'), slice.lastIndexOf('！'), slice.lastIndexOf('？'));
    if (cutAt < floorCut) {
      cutAt = limit;
      if (cutAt > 0) {
        const lastCode = cur.charCodeAt(cutAt - 1);
        if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
          cutAt -= 1;
        }
      }
    } else {
      cutAt += 1;
    }
    cur = slice.slice(0, cutAt).trim();
  }
  return {
    text: cur,
    truncated,
    originalLength: original.length,
    cleanedLength: cur.length
  };
}

export function prepareCleanedTextForAiScan(rawText, userConfig = DEFAULT_CONFIG, maxChars = AI_SCAN_MAX_CHARS) {
  const prepared = prepareTextForAiScan(rawText, userConfig, maxChars);
  if (!prepared.text) {
    return { ...prepared, preCleanedCount: 0 };
  }
  const cfg = normalizeConfig(userConfig);
  if (!cfg.builtinEnabled && !cfg.customEnabled) {
    return { ...prepared, preCleanedCount: 0 };
  }
  const res = applyAntiArchaic(prepared.text, { ...cfg, enabled: true, sanitizeVariables: false });
  return {
    ...prepared,
    text: res.text,
    cleanedLength: res.text.length,
    preCleanedCount: res.hitCount || 0
  };
}

export function buildAiScanMessages(cleanedText, extraNote = '', promptItems = null) {
  const compiled = compileAiScanMessages(promptItems || getDefaultScannerPromptItems(), {
    text: String(cleanedText ?? ''),
    extraNote: String(extraNote ?? '')
  });
  return compiled.messages;
}

export function formatManualScanPrompt(cleanedText, extraNote = '', promptItems = null) {
  const compiled = compileAiScanMessages(promptItems || getDefaultScannerPromptItems(), {
    text: String(cleanedText ?? ''),
    extraNote: String(extraNote ?? '')
  });
  if (!compiled.ok || compiled.messages.length === 0) return '';
  const roleLabel = { system: '系统提示', user: '用户输入', assistant: '助手预填' };
  return compiled.messages
    .map(m => `【${roleLabel[m.role] || m.role}】\n${m.content}`)
    .join('\n\n---\n\n');
}

function stripThinkAndFenceForJson(rawReply) {
  let s = String(rawReply ?? '').trim();
  if (!s) return '';
  const thinkAlt = BUILTIN_THINK_TAGS.map(escapeRegExp).join('|');
  s = s.replace(new RegExp(`<(?<t>${thinkAlt})(?:\\s[^>]*)?>[\\s\\S]*?<\\/\\k<t>>`, 'gi'), '').trim();
  s = s.replace(new RegExp(`<(?:${thinkAlt})(?:\\s[^>]*)?>[\\s\\S]*$`, 'gi'), '').trim();
  const jsonFenceMatch = s.match(/```json\s*([\s\S]*?)```/i);
  if (jsonFenceMatch && jsonFenceMatch[1]) {
    return jsonFenceMatch[1].trim();
  }
  const allFences = Array.from(s.matchAll(/```[a-zA-Z0-9_-]*\s*([\s\S]*?)```/g));
  for (const m of allFences) {
    const body = (m[1] || '').trim();
    if (body.startsWith('[') || body.startsWith('{')) {
      return body;
    }
  }
  if (allFences.length > 0 && allFences[0][1]) {
    return allFences[0][1].trim();
  }
  return s;
}

function buildContextSnippetAt(sourceText, word, matchIndex, radius = 12) {
  const idx = typeof matchIndex === 'number' && matchIndex >= 0 ? matchIndex : sourceText.indexOf(word);
  if (idx < 0) return { before: '', match: word, after: '' };
  const start = Math.max(0, idx - radius);
  const end = Math.min(sourceText.length, idx + word.length + radius);
  const before = (start > 0 ? '…' : '') + sourceText.slice(start, idx).replace(/\s+/g, ' ');
  const after = sourceText.slice(idx + word.length, end).replace(/\s+/g, ' ') + (end < sourceText.length ? '…' : '');
  return { before, match: word, after };
}

export function buildContextSnippet(sourceText, find, radius = 12) {
  return buildContextSnippetAt(sourceText, find, sourceText.indexOf(find), radius);
}

export function countRuleMatchesInText(sourceText, find, isRegex) {
  if (!sourceText || !find) return 0;
  const parsed = parseRulePattern(find, Boolean(isRegex));
  if (!parsed.ok) return 0;
  let count = 0;
  parsed.re.lastIndex = 0;
  let m;
  while ((m = parsed.re.exec(sourceText)) !== null) {
    count++;
    if (m[0].length === 0) break;
    if (count > 999) break;
  }
  return count;
}

function buildAiScanRuleOptions(word, replace, ctxBefore, ctxAfter, { narrow = true } = {}) {
  const shortBefore = String(ctxBefore || '').slice(-2);
  const shortAfter = String(ctxAfter || '').slice(0, 2);
  const rawOptions = buildContextualNewRuleSuggestions(word, replace, shortBefore, shortAfter, COMPILED_RULES);
  const mustBeNarrow = word.length <= 1 || replace === '';
  const filtered = mustBeNarrow ? rawOptions.filter(o => o.id !== 'direct-word') : rawOptions;

  const preferNarrowFirst = mustBeNarrow || word.length <= 2 || narrow;
  const priorityMap = preferNarrowFirst
    ? { 'both-lookaround': 0, lookahead: 1, lookbehind: 2, 'whole-after': 3, 'whole-before': 4, 'direct-word': 5 }
    : { 'direct-word': 0, 'both-lookaround': 1, lookahead: 2, lookbehind: 3, 'whole-after': 4, 'whole-before': 5 };

  return [...filtered].sort((a, b) => (priorityMap[a.id] ?? 9) - (priorityMap[b.id] ?? 9));
}

function detectSuspectedRefusal(text) {
  const s = String(text ?? '');
  if (!s.trim()) return false;
  return /(sorry|i cannot|i can't|unable to|as an ai|content policy|safety guidelines|抱歉|很抱歉|无法处理|无法协助|无法满足|不能提供|违反.*(?:政策|规范|准则)|内容审查)/i.test(
    s
  );
}

export function parseAndValidateAiScanCandidates(
  rawReply,
  rawSourceText,
  userConfig = DEFAULT_CONFIG,
  maxCandidates = AI_SCAN_MAX_CANDIDATES
) {
  const cleanedReply = stripThinkAndFenceForJson(rawReply);
  if (!cleanedReply) {
    return {
      ok: false,
      error: 'AI 返回内容为空（若正文含敏感或战斗描写，可在右上角 🔧 设置页确认已开启「内置轻量破甲」）',
      suspectedRefusal: true,
      candidates: [],
      skipped: []
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(cleanedReply);
  } catch {
    const firstArr = cleanedReply.indexOf('[');
    const lastArr = cleanedReply.lastIndexOf(']');
    if (firstArr >= 0 && lastArr > firstArr) {
      try {
        parsed = JSON.parse(cleanedReply.slice(firstArr, lastArr + 1));
      } catch (e2) {
        const refusal = detectSuspectedRefusal(cleanedReply);
        return {
          ok: false,
          suspectedRefusal: refusal,
          error: `JSON 解析失败：${e2.message}${refusal ? '（疑似触发模型审查拒答，可在右上角 🔧 设置页调整「内置轻量破甲」条目）' : ''}`,
          candidates: [],
          skipped: []
        };
      }
    } else {
      const refusal = detectSuspectedRefusal(cleanedReply);
      return {
        ok: false,
        suspectedRefusal: refusal,
        error: refusal
          ? '疑似触发模型审查拒答，未返回 JSON 数组（可在右上角 🔧 设置页调整「内置轻量破甲」条目）'
          : '未在返回内容中找到合法 JSON 数组（[...]）',
        candidates: [],
        skipped: []
      };
    }
  }

  let rawList = null;
  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (parsed && typeof parsed === 'object') {
    for (const k of ['items', 'rules', 'candidates', 'list', 'data']) {
      if (Array.isArray(parsed[k])) {
        rawList = parsed[k];
        break;
      }
    }
  }
  if (!Array.isArray(rawList)) {
    return { ok: false, error: '返回 JSON 根节点不是数组', candidates: [], skipped: [] };
  }

  const cfg = normalizeConfig(userConfig);
  const sourceText = String(rawSourceText ?? '');
  const allCustomEntries = iterCustomRules(cfg, { enabledOnly: false });
  const hasEnabledCustomRules = iterCustomRules(cfg, { enabledOnly: true }).length > 0;
  const existingCustomKeys = new Set(allCustomEntries.map(e => `${e.rule.isRegex ? 'R' : 'T'}\0${e.rule.find}`));
  const existingCustomFinds = new Set(allCustomEntries.map(e => e.rule.find));
  const builtinCheckCfg = { ...cfg, enabled: true, builtinEnabled: true, customEnabled: false, sanitizeVariables: false };
  const customCheckCfg = { ...cfg, enabled: true, builtinEnabled: false, customEnabled: true, sanitizeVariables: false };
  const seenRuleKey = new Set();
  const candidates = [];
  const skipped = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const word = String(item.word ?? item.find ?? item.original ?? item.source ?? '').trim();
    const replace = String(item.replace ?? item.replacement ?? item.target ?? '').trim();
    const context = String(item.context ?? item.quote ?? '').trim();
    const reason = String(item.reason ?? item.note ?? '').trim().slice(0, 40);
    const narrow = item.narrow !== undefined ? Boolean(item.narrow) : word.length <= 2;

    if (!word) {
      skipped.push({ find: word, reason: '词条为空' });
      continue;
    }
    if (word.length > 4 || /[，。！？；：、,.!?;:\r\n\s]/.test(word)) {
      skipped.push({ find: word, reason: '超过 4 字或含标点（仅提取精准古风词，不改整句）' });
      continue;
    }
    if (isSlashRegexSyntax(word)) {
      skipped.push({ find: word, reason: '拦截 AI 手写正则（正则由本地安全生成）' });
      continue;
    }
    if (replace === word || (replace && replace.includes(word))) {
      skipped.push({ find: word, reason: '替换词无效或包含原词' });
      continue;
    }
    if (cfg.whitelist.some(w => w && (word.includes(w) || w.includes(word)))) {
      skipped.push({ find: word, reason: '命中保护白名单' });
      continue;
    }

    // 精确定位 word 在正文中的位置（优先使用 context 片段锚定）
    let matchIndex = -1;
    if (context && context.includes(word)) {
      const ctxIdx = sourceText.indexOf(context);
      if (ctxIdx >= 0) {
        matchIndex = ctxIdx + context.indexOf(word);
      }
    }
    if (matchIndex < 0) {
      matchIndex = sourceText.indexOf(word);
    }
    if (matchIndex < 0) {
      skipped.push({ find: word, reason: '原文未出现（过滤幻觉词）' });
      continue;
    }

    // 拦截替换后在同分句内造出重复实词（抠除 word 自身，防止误杀 word.includes(replace) 的合法缩词）
    if (replace.length >= 2) {
      let clauseStart = matchIndex;
      while (clauseStart > 0 && !/[，。！？；：,.!?;:\r\n]/.test(sourceText[clauseStart - 1])) clauseStart--;
      let clauseEnd = matchIndex + word.length;
      while (clauseEnd < sourceText.length && !/[，。！？；：,.!?;:\r\n]/.test(sourceText[clauseEnd])) clauseEnd++;
      const clauseBefore = sourceText.slice(clauseStart, matchIndex);
      const clauseAfter = sourceText.slice(matchIndex + word.length, clauseEnd);
      if (clauseBefore.includes(replace) || clauseAfter.includes(replace)) {
        skipped.push({ find: word, reason: `替换词「${replace}」已在同分句出现，防造重复病句` });
        continue;
      }
    }

    const ctxBefore = sourceText.slice(Math.max(0, matchIndex - 6), matchIndex);
    const ctxAfter = sourceText.slice(matchIndex + word.length, Math.min(sourceText.length, matchIndex + word.length + 6));
    const options = buildAiScanRuleOptions(word, replace, ctxBefore, ctxAfter, { narrow });
    if (options.length === 0) {
      skipped.push({ find: word, reason: '缺少有效前后字锚点，为防误杀已拦截' });
      continue;
    }

    const chosen = options[0];
    const chosenKey = `${chosen.isRegex ? 'R' : 'T'}\0${chosen.find}`;
    if (existingCustomKeys.has(chosenKey) || (!chosen.isRegex && existingCustomFinds.has(chosen.find)) || existingCustomFinds.has(word)) {
      skipped.push({ find: chosen.find, reason: '已存在于自定义规则' });
      continue;
    }
    if (seenRuleKey.has(chosenKey)) {
      continue;
    }
    seenRuleKey.add(chosenKey);

    const snippet = buildContextSnippetAt(sourceText, word, matchIndex);
    const contextProbe = sourceText.slice(Math.max(0, matchIndex - 8), Math.min(sourceText.length, matchIndex + word.length + 8));
    const builtinProbeRes = applyAntiArchaic(contextProbe, builtinCheckCfg);
    const builtinOverlap = Boolean(
      builtinProbeRes.changed &&
      (builtinProbeRes.details || []).some(d => d && (d.from.includes(word) || word.includes(d.from)))
    );
    const builtinOverlapActive = builtinOverlap && cfg.builtinEnabled !== false;
    const builtinOverlapInactive = builtinOverlap && cfg.builtinEnabled === false;
    const customProbeRes = hasEnabledCustomRules ? applyAntiArchaic(contextProbe, customCheckCfg) : { changed: false, details: [] };
    const customOverlap = Boolean(
      customProbeRes.changed &&
      (customProbeRes.details || []).some(d => d && (d.from.includes(word) || word.includes(d.from)))
    );
    const customOverlapActive = customOverlap && cfg.customEnabled !== false;
    const occurrences = countRuleMatchesInText(sourceText, chosen.find, chosen.isRegex);

    candidates.push({
      sourceWord: word,
      sourceReplace: replace,
      matchIndex,
      find: chosen.find,
      replace: chosen.replace,
      isRegex: Boolean(chosen.isRegex),
      ruleName: chosen.name,
      selectedOptionId: chosen.id,
      options,
      reason,
      occurrences: occurrences || 1,
      snippet,
      builtinOverlap: builtinOverlapActive,
      builtinOverlapInactive,
      customOverlap: customOverlapActive,
      isShort: word.length <= 1,
      checked: !builtinOverlapActive && !customOverlapActive
    });
  }

  candidates.sort((a, b) => Number(Boolean(b.isRegex)) - Number(Boolean(a.isRegex)) || b.sourceWord.length - a.sourceWord.length || b.occurrences - a.occurrences);
  // 同批左手打右手（A->B 且同批又有 B->C）冲突检测：标出冲突并默认取消勾选，防止链式自打架
  const allBatchSourceWords = new Set(candidates.map(c => c.sourceWord).filter(Boolean));
  const allBatchReplaces = new Set(candidates.map(c => c.sourceReplace).filter(Boolean));
  for (const c of candidates) {
    if (c.sourceReplace && allBatchSourceWords.has(c.sourceReplace)) {
      c.batchConflict = `替换词「${c.sourceReplace}」与同批另一条冲突`;
      c.checked = false;
    } else if (c.sourceWord && allBatchReplaces.has(c.sourceWord)) {
      c.batchConflict = `原词「${c.sourceWord}」正是同批另一条的替换词`;
      c.checked = false;
    }
  }
  const limit = Number.isFinite(Number(maxCandidates)) && Number(maxCandidates) > 0
    ? Math.floor(Number(maxCandidates))
    : AI_SCAN_MAX_CANDIDATES;
  const trimmedCandidates = candidates.slice(0, limit);

  return {
    ok: true,
    error: null,
    candidates: trimmedCandidates,
    skipped,
    totalRaw: rawList.length
  };
}

function pickBestNarrowFindFromCandidate(candidate) {
  const opts = Array.isArray(candidate && candidate.options) ? candidate.options : [];
  const strictOrder = [
    'both-lookaround',
    'lookahead',
    'lookbehind',
    'whole-after',
    'whole-before',
    'whole-after-1',
    'whole-before-1'
  ];
  for (const id of strictOrder) {
    const picked = opts.find(o => o && o.id === id && o.find);
    if (picked) {
      return { find: String(picked.find), isRegex: Boolean(picked.isRegex) };
    }
  }
  if (candidate && candidate.isRegex && candidate.find) {
    return { find: String(candidate.find), isRegex: true };
  }
  return { find: '', isRegex: false };
}

function buildCompactPatrolSnippet(candidate, rawText = '') {
  const word = String((candidate && candidate.sourceWord) || '').trim();
  const s = candidate && candidate.snippet && typeof candidate.snippet === 'object' ? candidate.snippet : null;
  if (s && (s.before || s.match || s.after)) {
    const joined = `${String(s.before || '')}${String(s.match || word)}${String(s.after || '')}`
      .replace(/\s+/g, ' ')
      .trim();
    if (joined) return joined.slice(0, 44);
  }
  const ctx = String((candidate && candidate.context) || '').replace(/\s+/g, ' ').trim();
  if (ctx) return ctx.slice(0, 44);
  if (rawText && word) {
    const idx = rawText.indexOf(word);
    if (idx >= 0) {
      const start = Math.max(0, idx - 12);
      const end = Math.min(rawText.length, idx + word.length + 14);
      return rawText.slice(start, end).replace(/\s+/g, ' ').trim().slice(0, 44);
    }
  }
  return '';
}

function normalizePatrolPoolItem(raw, fallbackIdx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const sourceWord = String(raw.sourceWord ?? '').trim();
  const sourceReplace = String(raw.sourceReplace ?? '').trim();
  const find = String(raw.find ?? '').trim();
  if (!sourceWord || !find || /[\r\n]/.test(find)) return null;
  const isRegex = Boolean(raw.isRegex);
  const narrowFind = String(raw.narrowFind ?? (isRegex ? find : '')).trim();
  const snippet = String(raw.snippet ?? '').replace(/\s+/g, ' ').trim().slice(0, 44);
  const nRaw = Number(raw.n);
  const n = Number.isFinite(nRaw) && nRaw >= 1 ? Math.floor(nRaw) : 1;
  const id =
    String(raw.id ?? '').trim() ||
    `q_${Date.now().toString(36)}_${fallbackIdx}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    sourceWord,
    sourceReplace,
    find,
    isRegex,
    narrowFind,
    snippet,
    n
  };
}

export function normalizePatrolPool(raw) {
  const arr = Array.isArray(raw) ? raw : raw && Array.isArray(raw.items) ? raw.items : [];
  const out = [];
  const seenKeys = new Set();
  const seenIds = new Set();
  for (let i = 0; i < arr.length; i++) {
    const item = normalizePatrolPoolItem(arr[i], i);
    if (!item) continue;
    const key = `${item.sourceWord}\0${item.sourceReplace}`;
    if (seenKeys.has(key)) continue;
    let id = item.id;
    while (seenIds.has(id)) id = `${item.id}_${out.length + 1}`;
    item.id = id;
    seenKeys.add(key);
    seenIds.add(id);
    out.push(item);
    if (out.length >= PATROL_POOL_MAX_ITEMS) break;
  }
  return out;
}

export function loadPatrolPool(storage = null) {
  const store = storage || getStorage();
  if (!store) return [];
  try {
    const raw = store.getItem(PATROL_POOL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return normalizePatrolPool(parsed);
  } catch {
    return [];
  }
}

export function savePatrolPool(items, storage = null) {
  let normalized = normalizePatrolPool(items);
  const store = storage || getStorage();
  if (!store) {
    return { items: normalized, saved: false, error: '当前环境无可用 localStorage' };
  }
  try {
    store.setItem(PATROL_POOL_KEY, JSON.stringify({ version: 1, items: normalized }));
    return { items: normalized, saved: true, error: null };
  } catch (e) {
    // 溢出时自动折半淘汰末尾最旧条目重试一次
    if (normalized.length > 1) {
      const halved = normalized.slice(0, Math.max(1, Math.floor(normalized.length / 2)));
      try {
        store.setItem(PATROL_POOL_KEY, JSON.stringify({ version: 1, items: halved }));
        return { items: halved, saved: true, error: null, trimmed: true };
      } catch (e2) {
        return {
          items: halved,
          saved: false,
          error: e2 && e2.message ? e2.message : String(e2)
        };
      }
    }
    return {
      items: normalized,
      saved: false,
      error: e && e.message ? e.message : String(e)
    };
  }
}

export function clearPatrolPool(storage = null) {
  const store = storage || getStorage();
  if (!store) return { items: [], cleared: false };
  try {
    if (typeof store.removeItem === 'function') store.removeItem(PATROL_POOL_KEY);
    else store.setItem(PATROL_POOL_KEY, JSON.stringify({ version: 1, items: [] }));
    return { items: [], cleared: true };
  } catch {
    return { items: [], cleared: false };
  }
}

export function canTogglePatrolPoolItemMode(item) {
  if (!item || typeof item !== 'object') return false;
  return (
    String(item.sourceWord || '').length >= 2 &&
    String(item.sourceReplace || '') !== '' &&
    Boolean(String(item.narrowFind || '').trim()) &&
    !isSlashRegexSyntax(String(item.sourceWord || ''))
  );
}

export function mergeCandidatesIntoPatrolPool(poolItems, candidates, rawText = '', options = {}) {
  const existing = normalizePatrolPool(poolItems);
  const onlyChecked = options.onlyChecked !== false;
  const list = Array.isArray(candidates) ? candidates : [];
  const next = [...existing];
  let addedCount = 0;
  let updatedCount = 0;

  // 倒序遍历保证靠前的候选头部插入后仍排在最前
  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i];
    if (!c || typeof c !== 'object') continue;
    if (onlyChecked && c.checked === false) continue;
    const sourceWord = String(c.sourceWord ?? '').trim();
    const sourceReplace = String(c.replace ?? c.sourceReplace ?? '').trim();
    const find = String(c.find ?? '').trim();
    if (!sourceWord || !find || /[\r\n]/.test(find)) continue;
    const isRegex = Boolean(c.isRegex);
    const narrowPicked = pickBestNarrowFindFromCandidate(c);
    const narrowFind = narrowPicked.find || (isRegex ? find : '');
    const snippet = buildCompactPatrolSnippet(c, rawText);
    const key = `${sourceWord}\0${sourceReplace}`;
    const existIdx = next.findIndex(it => `${it.sourceWord}\0${it.sourceReplace}` === key);

    if (existIdx >= 0) {
      const prev = next[existIdx];
      const mergedItem = {
        ...prev,
        n: (prev.n || 1) + 1,
        snippet: snippet && snippet.length >= (prev.snippet || '').length ? snippet : prev.snippet,
        narrowFind: prev.narrowFind || narrowFind
      };
      next.splice(existIdx, 1);
      next.unshift(mergedItem);
      updatedCount++;
    } else {
      const id = `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}_${i}`;
      next.unshift({
        id,
        sourceWord,
        sourceReplace,
        find,
        isRegex,
        narrowFind,
        snippet,
        n: 1
      });
      addedCount++;
    }
  }

  const trimmed = next.slice(0, PATROL_POOL_MAX_ITEMS);
  return {
    items: trimmed,
    addedCount,
    updatedCount,
    droppedCount: Math.max(0, next.length - trimmed.length)
  };
}

export function togglePatrolPoolItemMode(poolItems, id) {
  const items = normalizePatrolPool(poolItems);
  let changed = false;
  const next = items.map(it => {
    if (it.id !== id || !canTogglePatrolPoolItemMode(it)) return it;
    changed = true;
    if (it.isRegex) {
      return { ...it, find: it.sourceWord, isRegex: false };
    }
    return { ...it, find: it.narrowFind, isRegex: true };
  });
  return { items: next, changed };
}

export function updatePatrolPoolItemReplace(poolItems, id, nextReplace) {
  const items = normalizePatrolPool(poolItems);
  const rep = String(nextReplace ?? '').trim();
  const target = items.find(it => it.id === id);
  if (!target) return { ok: false, error: '未找到该待审条目', items };
  if (rep === target.sourceWord || (rep && rep.includes(target.sourceWord))) {
    return { ok: false, error: '替换词不能等于或包含原词', items };
  }
  if (!rep && !target.isRegex) {
    if (!target.narrowFind) {
      return { ok: false, error: '整词模式不支持改为空删，请先切窄环视', items };
    }
    const next = items.map(it =>
      it.id === id ? { ...it, sourceReplace: '', find: it.narrowFind, isRegex: true } : it
    );
    return { ok: true, error: null, items: next };
  }
  const next = items.map(it => (it.id === id ? { ...it, sourceReplace: rep } : it));
  return { ok: true, error: null, items: next };
}

export function promotePatrolPoolItems(userConfig, poolItems, targetIds, targetSchemeId = '') {
  const items = normalizePatrolPool(poolItems);
  const idSet = new Set(Array.isArray(targetIds) ? targetIds : [targetIds]);
  const picked = items.filter(it => idSet.has(it.id));
  const targetScheme = getCustomScheme(userConfig, targetSchemeId) || getCustomScheme(userConfig, '');
  if (picked.length === 0) {
    return {
      config: normalizeConfig(userConfig),
      pool: items,
      added: [],
      skipped: [],
      schemeId: targetScheme.id,
      schemeName: targetScheme.name
    };
  }
  const payload = picked.map(it => ({
    uid: it.id,
    find: it.find,
    replace: it.sourceReplace,
    isRegex: Boolean(it.isRegex),
    sourceWord: it.sourceWord,
    ruleName: `[AI] ${it.sourceWord}→${it.sourceReplace === '' ? '空' : it.sourceReplace}`
  }));
  const applyRes = applyScannedCandidatesToConfig(userConfig, payload, targetScheme.id);
  const addedUidSet = new Set(Array.isArray(applyRes.addedUids) ? applyRes.addedUids : []);
  // 已成功加入的 + 与现有规则完全重复的，均从隔离池移除；白名单/非法等失败项留在池内提示
  const dupFindSet = new Set(
    (applyRes.skipped || []).filter(s => s && s.reason === '与已有规则重复').map(s => s.find)
  );
  const removeIds = new Set();
  for (const it of picked) {
    if (addedUidSet.has(it.id) || dupFindSet.has(it.find)) {
      removeIds.add(it.id);
    }
  }
  const nextPool = items.filter(it => !removeIds.has(it.id));
  return {
    config: applyRes.config,
    pool: nextPool,
    added: applyRes.added || [],
    skipped: applyRes.skipped || [],
    removedIds: Array.from(removeIds),
    schemeId: applyRes.schemeId,
    schemeName: applyRes.schemeName
  };
}

export function applyScannedCandidatesToConfig(userConfig, selectedItems, targetSchemeId = '') {
  const cfg = normalizeConfig(userConfig);
  const targetScheme = getCustomScheme(cfg, targetSchemeId) || getCustomScheme(cfg, '');
  const nextList = [...targetScheme.rules];
  const existingKeys = new Set(nextList.map(r => `${r.isRegex ? 'R' : 'T'}\0${r.find}`));
  const validBatch = [];
  const skipped = [];
  const batchSeen = new Set();

  for (const rawItem of Array.isArray(selectedItems) ? selectedItems : []) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const find = String(rawItem.find ?? '').trim();
    const replace = String(rawItem.replace ?? '').trim();
    const sourceWord = String(rawItem.sourceWord ?? '').trim();
    const ruleName = String(rawItem.ruleName ?? rawItem.name ?? '').trim();
    const isRegex = Boolean(rawItem.isRegex);

    if (!find) {
      skipped.push({ find, reason: '匹配规则不能为空' });
      continue;
    }
    if (/[\r\n]/.test(find)) {
      skipped.push({ find, reason: '词条不能包含换行' });
      continue;
    }
    if (!isRegex) {
      if (find.length < 2) {
        skipped.push({ find, reason: '字面词条少于 2 字（请使用环视正则模式）' });
        continue;
      }
      if (isSlashRegexSyntax(find)) {
        skipped.push({ find, reason: '字面模式下禁止 /.../ 正则语法' });
        continue;
      }
    }
    if (replace === find || (replace && !isRegex && replace.includes(find)) || (sourceWord && replace && replace.includes(sourceWord))) {
      skipped.push({ find, reason: '替换词无效或包含原词' });
      continue;
    }
    if (
      cfg.whitelist.some(
        w =>
          w &&
          (find.includes(w) || w.includes(find) || (sourceWord && (sourceWord.includes(w) || w.includes(sourceWord))))
      )
    ) {
      skipped.push({ find, reason: '命中保护白名单' });
      continue;
    }
    const dedupKey = `${isRegex ? 'R' : 'T'}\0${find}`;
    if (existingKeys.has(dedupKey) || batchSeen.has(dedupKey)) {
      skipped.push({ find, reason: '与已有规则重复' });
      continue;
    }
    const parsed = parseRulePattern(find, isRegex);
    if (!parsed.ok) {
      skipped.push({ find, reason: parsed.error || '规则无效' });
      continue;
    }
    batchSeen.add(dedupKey);
    validBatch.push({
      find: isRegex ? parsed.normalizedRegex : find,
      replace,
      isRegex,
      ruleName,
      uid: rawItem.uid ?? null
    });
  }

  // 先放字面短词，再放字面长词，最后放精准环视正则（逐条 unshift 后，最终顺序为：精准环视正则 -> 长字面词 -> 短字面词）
  validBatch.sort((a, b) => Number(a.isRegex) - Number(b.isRegex) || a.find.length - b.find.length);
  const added = [];
  const addedUids = [];
  for (let i = 0; i < validBatch.length; i++) {
    const { find, replace, isRegex, ruleName, uid } = validBatch[i];
    const baseLabel = ruleName || `${find.slice(0, 16)}→${replace === '' ? '空' : replace.slice(0, 10)}`;
    const item = {
      id: makeRuleId(nextList.length + i),
      name: baseLabel.startsWith('[AI]') ? baseLabel : `[AI] ${baseLabel}`,
      find,
      replace,
      isRegex,
      enabled: true
    };
    nextList.unshift(item);
    added.push(item);
    if (uid != null) addedUids.push(uid);
  }

  const nextCfg = targetScheme.isDefault
    ? normalizeConfig({ ...cfg, customRules: nextList })
    : normalizeConfig({
        ...cfg,
        customSchemes: cfg.customSchemes.map(s => (s.id === targetScheme.id ? { ...s, rules: nextList } : s))
      });

  return {
    config: nextCfg,
    added,
    addedUids,
    skipped,
    schemeId: targetScheme.id,
    schemeName: targetScheme.name
  };
}

export async function requestAiArchaicScan({ env = null, settings = DEFAULT_SCANNER_SETTINGS, messages, fetchImpl = null, signal = null } = {}) {
  const cfg = normalizeScannerSettings(settings);
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error('缺少待发送的扫描提示词');
  }
  if (signal && signal.aborted) {
    throw makeAbortError();
  }

  const hasGenerateRaw = Boolean(env && typeof env.generateRaw === 'function');

  const callGenerateRawWithAbort = async payload => {
    const generationId = `aa_scan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const onAbort = () => {
      if (env && typeof env.stopGenerationById === 'function') {
        try {
          Promise.resolve(env.stopGenerationById(generationId)).catch(() => {});
        } catch {
          // ignore
        }
      }
    };
    if (signal && typeof signal.addEventListener === 'function') {
      signal.addEventListener('abort', onAbort, { once: true });
    }
    try {
      const rawReply = await Promise.resolve(
        env.generateRaw({
          ...payload,
          generation_id: generationId
        })
      );
      if (signal && signal.aborted) {
        throw makeAbortError();
      }
      return rawReply;
    } finally {
      if (signal && typeof signal.removeEventListener === 'function') {
        signal.removeEventListener('abort', onAbort);
      }
    }
  };

  if (cfg.mode === 'tavern') {
    if (!hasGenerateRaw) {
      throw new Error('当前环境未检测到酒馆助手 generateRaw 接口，请切换为「独立自定义 API」或使用下方「手动复制/粘贴」兜底。');
    }
    const rawReply = await callGenerateRawWithAbort({
      should_stream: false,
      should_silence: true,
      max_chat_history: 0,
      ordered_prompts: messages
    });
    const text = extractGenerateRawText(rawReply);
    if (!text.trim()) {
      throw new Error('酒馆当前 API 返回了空内容，请检查当前连接与模型状态。');
    }
    return { text, via: 'tavern-generateRaw' };
  }

  const urlRes = normalizeOpenAiUrls(cfg.apiUrl);
  if (!urlRes.ok) {
    throw new Error(urlRes.error);
  }
  if (!cfg.model) {
    throw new Error('请填写模型名称（如 deepseek-chat / gemini-2.5-flash）');
  }

  if (cfg.useTavernProxy && hasGenerateRaw) {
    const rawReply = await callGenerateRawWithAbort({
      should_stream: false,
      should_silence: true,
      max_chat_history: 0,
      ordered_prompts: messages,
      custom_api: {
        source: 'openai',
        apiurl: urlRes.baseUrl,
        key: cfg.apiKey || '',
        model: cfg.model
      }
    });
    const text = extractGenerateRawText(rawReply);
    if (!text.trim()) {
      throw new Error('经由酒馆助手转发调用自定义 API 返回了空内容，请核对 Base URL、Key 与模型名。');
    }
    return { text, via: 'tavern-custom-api' };
  }

  const fnFetch = fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!fnFetch) {
    throw new Error('当前运行环境缺少 fetch 接口，无法直连自定义 API');
  }
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.apiKey) {
    headers.Authorization = `Bearer ${cfg.apiKey}`;
  }
  let res;
  try {
    res = await fnFetch(urlRes.completionsUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: cfg.model,
        messages,
        temperature: 0.2,
        stream: false
      }),
      signal: signal || undefined
    });
  } catch (e) {
    if (e && e.name === 'AbortError') {
      throw e;
    }
    const hint = hasGenerateRaw
      ? '可能是目标接口未开放跨域（CORS）或网络不通：建议勾选「经由酒馆助手转发」或切换「复用酒馆当前 API」。'
      : '可能是目标接口未开放跨域（CORS）或网络不通，可使用下方「手动复制/粘贴」兜底。';
    const safeMsg = sanitizeHttpErrorBody(e && e.message ? e.message : String(e), cfg.apiKey);
    throw new Error(`请求自定义 API 失败（${safeMsg}）。${hint}`);
  }

  if (!res || !res.ok) {
    let errBody = '';
    try {
      errBody = sanitizeHttpErrorBody(await res.text(), cfg.apiKey);
    } catch {
      // ignore
    }
    const status = res ? res.status : 'unknown';
    throw new Error(`API 返回错误 HTTP ${status}${errBody ? `：${errBody}` : ''}`);
  }

  let data;
  try {
    data = await res.json();
  } catch (e) {
    throw new Error(`API 响应不是合法 JSON：${e && e.message ? e.message : String(e)}`);
  }
  const text = extractOpenAiContent(data);
  if (!text.trim()) {
    throw new Error('自定义 API 响应中未找到有效文本内容');
  }
  return { text, via: 'direct-fetch' };
}

