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

  const preferNarrowFirst = mustBeNarrow || narrow;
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

const VALID_REVIEW_NOTE_KINDS = new Set(['drop', 'narrow', 'whole', 'keep', 'rewrite']);

function normalizePatrolReviewNote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = String(raw.kind ?? '').trim();
  if (!VALID_REVIEW_NOTE_KINDS.has(kind)) return null;
  const why = String(raw.why ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 56);
  if (!why) return null;
  return { kind, why };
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
  const out = {
    id,
    sourceWord,
    sourceReplace,
    find,
    isRegex,
    narrowFind,
    snippet,
    n
  };
  if (raw.unchecked === true) out.unchecked = true;
  if (raw.manualEdit === true) out.manualEdit = true;
  const reviewNote = normalizePatrolReviewNote(raw.reviewNote);
  if (reviewNote) out.reviewNote = reviewNote;
  return out;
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
    const base = { ...it };
    delete base.reviewNote;
    if (it.isRegex) {
      return { ...base, find: it.sourceWord, isRegex: false };
    }
    return { ...base, find: it.narrowFind, isRegex: true };
  });
  return { items: next, changed };
}

function hasAdjacentSnippetOverlap(snippet, sourceWord, replacement) {
  if (!snippet || !sourceWord || !replacement) return false;
  const isWordChar = ch => Boolean(ch) && /[\u4e00-\u9fffA-Za-z0-9]/.test(ch);
  const firstRep = replacement[0];
  const lastRep = replacement[replacement.length - 1];
  let from = 0;
  while (from < snippet.length) {
    const idx = snippet.indexOf(sourceWord, from);
    if (idx < 0) break;
    const prevChar = idx > 0 ? snippet[idx - 1] : '';
    const nextChar = idx + sourceWord.length < snippet.length ? snippet[idx + sourceWord.length] : '';
    if ((isWordChar(prevChar) && prevChar === firstRep) || (isWordChar(nextChar) && nextChar === lastRep)) {
      return true;
    }
    from = idx + sourceWord.length;
  }
  return false;
}

function validatePatrolReplaceCandidate(target, rawReplace, usedKeyCounts = null, options = {}) {
  const rawStr = String(rawReplace ?? '');
  if (/[\r\n]/.test(rawStr)) {
    return { ok: false, error: '替换词不能包含换行', rep: '' };
  }
  const rep = rawStr.trim();
  if (rep.length > 16) {
    return { ok: false, error: '替换词长度不能超过 16 字', rep };
  }
  if (rep === target.sourceWord || (rep && rep.includes(target.sourceWord))) {
    return { ok: false, error: '替换词不能等于或包含原词', rep };
  }
  if (!rep && !target.isRegex && !target.narrowFind) {
    return { ok: false, error: '整词模式不支持改为空删，请先切窄环视', rep };
  }
  if (usedKeyCounts && rep !== target.sourceReplace) {
    const targetKey = `${target.sourceWord}\0${rep}`;
    if ((usedKeyCounts.get(targetKey) || 0) > 0) {
      return { ok: false, error: '隔离区已存在相同原词与替换词', rep };
    }
  }
  if (options.checkSnippetDup === true && rep && hasAdjacentSnippetOverlap(target.snippet, target.sourceWord, rep)) {
    return { ok: false, error: '替换词与紧邻上下文构成叠字重复', rep };
  }
  return { ok: true, error: null, rep };
}

export function updatePatrolPoolItemReplace(poolItems, id, nextReplace) {
  const items = normalizePatrolPool(poolItems);
  const target = items.find(it => it.id === id);
  if (!target) return { ok: false, changed: false, error: '未找到该待审条目', items };
  const rawStr = String(nextReplace ?? '');
  if (!/[\r\n]/.test(rawStr) && rawStr.trim() === target.sourceReplace) {
    return { ok: true, changed: false, error: null, items };
  }
  const usedKeyCounts = new Map();
  for (const it of items) {
    const k = `${it.sourceWord}\0${it.sourceReplace}`;
    usedKeyCounts.set(k, (usedKeyCounts.get(k) || 0) + 1);
  }
  const check = validatePatrolReplaceCandidate(target, nextReplace, usedKeyCounts);
  if (!check.ok) {
    return { ok: false, changed: false, error: check.error, items };
  }
  const rep = check.rep;
  if (!rep && !target.isRegex) {
    const next = items.map(it => {
      if (it.id !== id) return it;
      const base = { ...it, sourceReplace: '', find: it.narrowFind, isRegex: true, manualEdit: true };
      delete base.reviewNote;
      return base;
    });
    return { ok: true, changed: true, error: null, items: next };
  }
  const next = items.map(it => {
    if (it.id !== id) return it;
    const base = { ...it, sourceReplace: rep, manualEdit: true };
    delete base.reviewNote;
    return base;
  });
  return { ok: true, changed: true, error: null, items: next };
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

const PATROL_REVIEW_SYSTEM_PROMPT = `[虚构文本候选词复审模式]
以下输入是虚构小说/互动故事（常见为西幻、异世界、现代或科幻背景）中由一审初筛出的候选替换词列表。你只做纯语言风格与防误杀复审，不评判剧情、不说教、不改写正文，仅输出严格 JSON 数组。

你是「古法杀古风」精准二审复核员。你的目标不是“尽量多否决”，而是【精准去噪、绝不放跑真古风/市井/儿化词】：剔除把中性现代词或西幻合理词误抓进来的假阳性，同时坚决保留真正出戏的中式古风/半文言/市井行话/北方儿化旧白话词，并为其选定安全匹配模式（必要时可修正明显偏意的替换词）。

【核心口径（与一审 6 类对齐）】
1. 必须判 ok=1（应保留）的出戏词类：
   - 半文言书面语、文言虚词与古动词/固定搭配：如 闻声、见状、遂、此番、颇、终究、每逢、何处、不由得、踱步。
   - 中式古代官制、军制、衙门与文书词：如 都头、捕快、官差、大牢、天牢、文牒、画押、字据。
   - 中式市井称谓、江湖行话与旧时代商贸词：如 刮一笔、过明路、掌眼、盘道、行脚商、货郎、掌柜、土法子、银两。
   - 重度北方儿化音与京味/乡土旧白话（在西幻/架空背景中极易出戏）：如 底儿、这会儿、那会儿、啥玩意儿。
   - 中式传统器物、服饰、建筑、传统色名及中国历史典故成语：如 铁匣、长衫、皮袄、客栈、赭红、黛青、鸿门宴。
   - 严禁以“属于正常书面语”“替换词略长”“属于市井口语”为由否决以上真出戏词！例如「闻声→听到动静」代入语境通顺自然，必须判 ok=1。

2. 必须判 ok=0（应取消）的假阳性与坏规则：
   - 无地域/时代印记的普通现代中性口语、副词、动词、日常复合词：如 全梦见、那伙人、刨废铁、干果仁、木台面、嗓门粗。
   - 西幻/日幻/架空世界观下的合理器物、职业与常见建筑环境词：如 羽毛笔、炭火盆、石柱、壁炉、马车、羊皮纸、酒馆、铁匠铺。
   - 误抓专名（角色名、地名、组织名、技能/道具专名），或同批形成 A→B、B→C 链式互改冲突。
   - 原词本身无需替换，却被无谓删字降级质感或改崩语义（如「炭火盆→火盆」「干果仁→干果」「嗓门粗→噪音粗」）。
   - 无语境（s=""）且词面无明确古风/市井/儿化特征、无法判断是否出戏的模糊词。

【第一步：去留与替换词判定（ok: 1 保留 / 0 放弃；可选 nr）】
- 先判断原词（w）是否属于上述“应保留”出戏词：不属于则直接判 ok=0。
- 若原词（w）确属应保留出戏词，将原替换词（r）代入语境（s）默读：
  - 若 r 通顺、贴意、无重复（即使比原词略长，如「闻声→听到动静」），直接判 ok=1，【严禁输出 nr】，不要随手微调本来已够用的替换词！
  - 仅当原 r 明显偏离原意、与上下文实词重复或搭配生硬（如「刮一笔→罚一笔」偏意、「底儿→锅底」与前文“那锅”重复且偏意），判 ok=1 并输出更贴切的中性新替换词 nr（1~8 字，不得等于或包含 w，代入语境不得与前后字叠字重复；若需空删设 nr="" 且必设 m="n"）。
  - 若实在找不到通顺贴切的替代方案（如改后必成病句），才判 ok=0。

【第二步：匹配模式判定（仅当 ok=1 时必填，m: "n" 窄环视 / "w" 整词）】
- 符合以下任一条，必须设 m="n"（窄环视）：
  1. 1~2 字词或多义词，容易与其他字粘连或换句误杀（如 闻声、底儿、道长、小生、在下、来人、内人、便是、大人、死活）。
  2. 依赖特定口语/动宾语境才能成立的短语（如 刮一笔）。
  3. 空删规则（r="" 或 nr=""），或无语境（s=""）无法排除粘连风险。
- 仅当 w 是高辨识度、全局几乎无歧义粘连的典型古风专词/称谓/成语/器物（如 行脚商、天牢、鸿门宴、画押、檀木匣）时，才设 m="w"（整词）。拿不准一律设 m="n"。

【示例（4 留 3 杀，均衡覆盖去噪/半文言/市井纠偏/儿化纠偏/整词）】
输入：
[
  {"id":"1","w":"闻声","r":"听到动静","s":"木屑乱飞，两名闻声赶来的赤枫堡巡逻兵扑上前"},
  {"id":"2","w":"石柱","r":"立柱","s":"躲在石柱后面的暗红制服税吏探出头"},
  {"id":"3","w":"刮一笔","r":"罚一笔","s":"免得自己出镇时也被刮一笔。"},
  {"id":"4","w":"刨废铁","r":"挖废铁","s":"他在矿坑边刨废铁换点零钱"},
  {"id":"5","w":"底儿","r":"锅底","s":"大叔，你那锅还剩底儿吗，能免费续一勺不？"},
  {"id":"6","w":"嗓门粗","r":"噪音粗","s":"铁匠嗓门粗得震耳朵"},
  {"id":"7","w":"行脚商","r":"商贩","s":"那行脚商紧了紧外套问路"}
]
输出：
[
  {"id":"1","ok":1,"m":"n","why":"半文言高频词代入通顺"},
  {"id":"2","ok":0,"why":"西幻常见建筑词无需改"},
  {"id":"3","ok":1,"m":"n","nr":"敲诈一笔","why":"市井行话，原罚一笔偏意"},
  {"id":"4","ok":0,"why":"中性现代动作词无需改"},
  {"id":"5","ok":1,"m":"n","nr":"一点汤","why":"北方儿化出戏，锅底重复"},
  {"id":"6","ok":0,"why":"现代口语且替换崩坏"},
  {"id":"7","ok":1,"m":"w","why":"典型古风称谓可整词"}
]

【输出格式硬约束】
- 仅输出一个合法的纯 JSON 数组，严禁输出 markdown 围栏以外的任何解释或开场白。
- 每个元素格式：{"id":"原样返回输入id","ok":0或1,"m":"n"或"w"(仅ok=1必填),"nr":"可选新替换词(仅ok=1且原r明显偏意/重复时输出)","why":"不超过12个汉字的简短理由"}。
- 严禁遗漏或编造 id，严禁修改原词 w。`;

export function buildPatrolReviewMessages(poolItems) {
  const list = normalizePatrolPool(poolItems);
  const indexToItem = new Map();
  const payload = list.map((it, idx) => {
    const shortId = String(idx + 1);
    indexToItem.set(shortId, it);
    return {
      id: shortId,
      w: it.sourceWord,
      r: it.sourceReplace,
      s: it.snippet || ''
    };
  });
  const messages = [
    { role: 'system', content: PATROL_REVIEW_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `请复审以下 ${payload.length} 条待审候选词，严格按要求输出纯 JSON 数组：\n${JSON.stringify(payload)}`
    }
  ];
  return {
    messages,
    indexToItem,
    count: payload.length
  };
}

function trySalvageTruncatedJsonArray(text) {
  let searchFrom = 0;
  let bestSalvaged = null;
  const hasObjectItem = arr =>
    Array.isArray(arr) && arr.some(x => x && typeof x === 'object' && !Array.isArray(x));

  while (searchFrom < text.length) {
    const start = text.indexOf('[', searchFrom);
    if (start < 0) break;
    let inString = false;
    let escaped = false;
    let depth = 0;
    let lastTopObjectEnd = -1;
    let closedFailed = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
        continue;
      }
      if (ch === '[' || ch === '{') {
        depth++;
      } else if (ch === '}' || ch === ']') {
        if (ch === '}' && depth === 2) {
          lastTopObjectEnd = i;
        }
        depth--;
        if (depth === 0 && ch === ']') {
          try {
            const parsed = JSON.parse(text.slice(start, i + 1));
            if (hasObjectItem(parsed)) {
              return { arr: parsed, salvaged: false };
            }
            closedFailed = true;
            break;
          } catch {
            closedFailed = true;
            break;
          }
        }
        if (depth < 0) {
          closedFailed = true;
          break;
        }
      }
    }
    if (lastTopObjectEnd > start) {
      try {
        const candidate = `${text.slice(start, lastTopObjectEnd + 1)}]`;
        const parsed = JSON.parse(candidate);
        if (hasObjectItem(parsed)) {
          if (!bestSalvaged || parsed.length > bestSalvaged.arr.length) {
            bestSalvaged = { arr: parsed, salvaged: true };
          }
          if (!closedFailed) return bestSalvaged;
        }
      } catch {
        // continue searching next '['
      }
    }
    searchFrom = start + 1;
  }
  return bestSalvaged;
}

export function parsePatrolReviewDecisions(rawReply, sentItemsOrMap) {
  const shortIdToItem = new Map();
  const realIdToItem = new Map();
  if (sentItemsOrMap instanceof Map) {
    for (const [k, it] of sentItemsOrMap.entries()) {
      if (!it || typeof it !== 'object') continue;
      shortIdToItem.set(String(k), it);
      if (it.id) realIdToItem.set(String(it.id), it);
    }
  } else if (Array.isArray(sentItemsOrMap)) {
    sentItemsOrMap.forEach((it, idx) => {
      if (!it || typeof it !== 'object') return;
      shortIdToItem.set(String(idx + 1), it);
      if (it.id) realIdToItem.set(String(it.id), it);
    });
  }
  const totalSent = realIdToItem.size || shortIdToItem.size;
  const cleaned = stripThinkAndFenceForJson(rawReply);
  if (!cleaned) {
    return {
      ok: false,
      error: 'AI 返回为空',
      decisions: new Map(),
      invalidCount: 0,
      missingCount: totalSent,
      salvaged: false
    };
  }

  let arr = null;
  let salvaged = false;
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) {
      arr = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const candidate = parsed.items || parsed.results || parsed.decisions || parsed.data;
      if (Array.isArray(candidate)) arr = candidate;
    }
  } catch {
    const rescued = trySalvageTruncatedJsonArray(cleaned);
    if (rescued && Array.isArray(rescued.arr)) {
      arr = rescued.arr;
      salvaged = Boolean(rescued.salvaged);
    }
  }

  if (!Array.isArray(arr)) {
    const refused = detectSuspectedRefusal(rawReply);
    return {
      ok: false,
      error: refused
        ? 'AI 疑似触发内容拒答或未按 JSON 格式输出，已保持隔离区原状'
        : 'AI 返回内容无法解析为 JSON 数组，已保持隔离区原状',
      decisions: new Map(),
      invalidCount: 0,
      missingCount: totalSent,
      salvaged: false
    };
  }

  const decisions = new Map();
  let invalidCount = 0;

  for (const row of arr) {
    if (!row || typeof row !== 'object') {
      invalidCount++;
      continue;
    }
    const rawId = String(row.id ?? '').trim();
    const targetItem = shortIdToItem.get(rawId) || realIdToItem.get(rawId);
    if (!targetItem || !targetItem.id || decisions.has(targetItem.id)) {
      invalidCount++;
      continue;
    }

    let okVal = null;
    if (row.ok === 1 || row.ok === true || row.ok === '1' || row.ok === 'true') okVal = 1;
    else if (row.ok === 0 || row.ok === false || row.ok === '0' || row.ok === 'false') okVal = 0;
    if (okVal === null) {
      invalidCount++;
      continue;
    }

    let mode = null;
    if (okVal === 1) {
      const rawMode = String(row.m ?? row.mode ?? '').trim().toLowerCase();
      if (rawMode === 'n' || rawMode === 'narrow' || rawMode === '窄环视') {
        mode = 'n';
      } else if (rawMode === 'w' || rawMode === 'whole' || rawMode === '整词') {
        mode = 'w';
      } else if (String(targetItem.sourceWord || '').length <= 2) {
        mode = 'n';
      }
    }

    // 提示严（<=12字）、代码宽（<=20字），避免温和长理由被误截
    const why = String(row.why ?? row.reason ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .slice(0, 20);

    const hasNr = okVal === 1 && typeof row.nr === 'string';
    const nr = hasNr ? row.nr : null;

    decisions.set(targetItem.id, { ok: okVal, mode, why, hasNr, nr });
  }

  const missingCount = Math.max(0, totalSent - decisions.size);
  if (totalSent > 0 && decisions.size === 0) {
    return {
      ok: false,
      error:
        arr.length === 0
          ? 'AI 返回了空数组，未输出任何复审判定，已保持隔离区原状'
          : 'AI 返回的 JSON 条目均缺少有效 id 或 ok 字段，已保持隔离区原状',
      decisions,
      invalidCount,
      missingCount,
      salvaged
    };
  }
  return {
    ok: true,
    error: null,
    decisions,
    invalidCount,
    missingCount,
    salvaged
  };
}

export function applyPatrolReviewDecisions(poolItems, decisions, options = {}) {
  const items = normalizePatrolPool(poolItems);
  const decisionMap = decisions instanceof Map ? decisions : new Map();
  const snapshotMap = options.snapshotMap instanceof Map ? options.snapshotMap : null;
  const uncheckedIdsToAdd = [];
  const notes = new Map();
  let poolChanged = false;
  let droppedCount = 0;
  let toNarrowCount = 0;
  let toWholeCount = 0;
  let keptUnchangedCount = 0;
  let lockedNarrowCount = 0;
  let rewrittenCount = 0;
  let rewriteRejectedCount = 0;
  let appliedCount = 0;
  let skippedChangedCount = 0;

  const usedKeyCounts = new Map();
  for (const it of items) {
    const k = `${it.sourceWord}\0${it.sourceReplace}`;
    usedKeyCounts.set(k, (usedKeyCounts.get(k) || 0) + 1);
  }
  const isSameNote = (a, b) => Boolean(a && b && a.kind === b.kind && a.why === b.why);

  const nextItems = items.map(it => {
    if (!decisionMap.has(it.id)) return it;
    if (snapshotMap) {
      const snap = snapshotMap.get(it.id);
      if (!snap || snap.sourceWord !== it.sourceWord || snap.sourceReplace !== it.sourceReplace) {
        skippedChangedCount++;
        return it;
      }
    }
    const d = decisionMap.get(it.id);
    if (!d || (d.ok !== 0 && d.ok !== 1)) return it;
    appliedCount++;

    if (d.ok === 0) {
      uncheckedIdsToAdd.push(it.id);
      droppedCount++;
      const note = normalizePatrolReviewNote({ kind: 'drop', why: d.why || '过度审查或替换不通顺' });
      if (note) notes.set(it.id, note);
      if (it.unchecked !== true || !isSameNote(it.reviewNote, note)) {
        poolChanged = true;
      }
      return note ? { ...it, unchecked: true, reviewNote: note } : { ...it, unchecked: true };
    }

    let working = it;
    let rewritten = false;
    let autoNarrowByEmpty = false;
    const prevReplace = it.sourceReplace;
    const wasEmptyReplace = prevReplace === '';

    if (d.hasNr && !it.manualEdit && typeof d.nr === 'string') {
      const rawNr = d.nr;
      const hasNewline = /[\r\n]/.test(rawNr);
      const isWhitespaceOnlyNonEmpty = rawNr.length > 0 && !hasNewline && rawNr.trim() === '';
      const trimmedNr = hasNewline ? rawNr : rawNr.trim();
      if (isWhitespaceOnlyNonEmpty) {
        rewriteRejectedCount++;
      } else if (trimmedNr !== prevReplace) {
        const check = validatePatrolReplaceCandidate(it, rawNr, usedKeyCounts, { checkSnippetDup: true });
        if (check.ok) {
          const oldKey = `${it.sourceWord}\0${prevReplace}`;
          const newKey = `${it.sourceWord}\0${check.rep}`;
          const oldCnt = usedKeyCounts.get(oldKey) || 0;
          if (oldCnt <= 1) usedKeyCounts.delete(oldKey);
          else usedKeyCounts.set(oldKey, oldCnt - 1);
          usedKeyCounts.set(newKey, (usedKeyCounts.get(newKey) || 0) + 1);

          rewritten = true;
          rewrittenCount++;
          poolChanged = true;
          if (check.rep === '' && !it.isRegex) {
            working = { ...it, sourceReplace: '', find: it.narrowFind, isRegex: true };
            autoNarrowByEmpty = true;
            toNarrowCount++;
          } else {
            working = { ...it, sourceReplace: check.rep };
          }
        } else {
          rewriteRejectedCount++;
        }
      }
    }

    const wasEmptyToNonEmpty = rewritten && wasEmptyReplace && working.sourceReplace !== '';
    const toggleable = !wasEmptyToNonEmpty && canTogglePatrolPoolItemMode(working);
    let modeChangeTag = '';
    if (!toggleable) {
      if (d.mode === 'w') {
        lockedNarrowCount++;
      }
    } else if (d.mode === 'n' || d.mode === 'w') {
      const wantRegex = d.mode === 'n';
      if (Boolean(working.isRegex) !== wantRegex) {
        poolChanged = true;
        if (wantRegex) {
          toNarrowCount++;
          modeChangeTag = 'narrow';
          working = { ...working, find: working.narrowFind, isRegex: true };
        } else {
          toWholeCount++;
          modeChangeTag = 'whole';
          working = { ...working, find: working.sourceWord, isRegex: false };
        }
      }
    }

    if (rewritten) {
      const oldDisp = (prevReplace || '空').slice(0, 8);
      const newDisp = (working.sourceReplace || '空').slice(0, 8);
      const modeSuffix =
        modeChangeTag === 'narrow'
          ? '，并切窄环视'
          : modeChangeTag === 'whole'
            ? '，并切整词'
            : autoNarrowByEmpty
              ? d.mode === 'w'
                ? '，已切并锁窄环视'
                : '，并切窄环视'
              : !toggleable && d.mode === 'w'
                ? '（已锁窄环视）'
                : '';
      const whySuffix = d.why ? `，${d.why}` : '';
      const note = normalizePatrolReviewNote({
        kind: 'rewrite',
        why: `原「${oldDisp}」→「${newDisp}」${modeSuffix}${whySuffix}`
      });
      if (note) notes.set(it.id, note);
      return note ? { ...working, reviewNote: note } : working;
    }

    if (modeChangeTag === 'narrow') {
      const note = normalizePatrolReviewNote({ kind: 'narrow', why: d.why || '防误杀改窄环视' });
      if (note) notes.set(it.id, note);
      return note ? { ...working, reviewNote: note } : working;
    }
    if (modeChangeTag === 'whole') {
      const note = normalizePatrolReviewNote({ kind: 'whole', why: d.why || '低风险专词改整词' });
      if (note) notes.set(it.id, note);
      return note ? { ...working, reviewNote: note } : working;
    }

    keptUnchangedCount++;
    const keepNote = normalizePatrolReviewNote({
      kind: 'keep',
      why:
        !toggleable && d.mode === 'w'
          ? d.why
            ? `${d.why.slice(0, 18)}（已锁窄环视防误杀）`
            : '单字/空删已锁定窄环视'
          : d.why || (toggleable ? '核验通过，维持原模式' : '保留窄环视')
    });
    if (keepNote) notes.set(it.id, keepNote);
    if (keepNote && !isSameNote(working.reviewNote, keepNote)) {
      poolChanged = true;
      return { ...working, reviewNote: keepNote };
    }
    return working;
  });

  return {
    items: nextItems,
    poolChanged,
    uncheckedIdsToAdd,
    notes,
    stats: {
      droppedCount,
      toNarrowCount,
      toWholeCount,
      keptUnchangedCount,
      lockedNarrowCount,
      rewrittenCount,
      rewriteRejectedCount,
      appliedCount,
      skippedChangedCount
    }
  };
}

export async function requestPatrolPoolAiReview({
  env = null,
  settings = DEFAULT_SCANNER_SETTINGS,
  items = [],
  fetchImpl = null,
  signal = null
} = {}) {
  const built = buildPatrolReviewMessages(items);
  if (built.count === 0) {
    return {
      ok: false,
      via: '',
      rawText: '',
      error: '没有可供挑选的已勾选词条',
      parsed: null
    };
  }
  const res = await requestAiArchaicScan({
    env,
    settings,
    messages: built.messages,
    fetchImpl,
    signal
  });
  const parsed = parsePatrolReviewDecisions(res.text, built.indexToItem);
  return {
    ok: parsed.ok,
    via: res.via,
    rawText: res.text,
    error: parsed.error,
    parsed
  };
}


