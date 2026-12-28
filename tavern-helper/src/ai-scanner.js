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

function isEmptyScanReply(text) {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) return false;
  const strippedEmpty = trimmed.replace(/^[\s`"'「」『』()（）[\]【】.。!！]+|[\s`"'「」『』()（）[\]【】.。!！]+$/g, '');
  return /^(?:NONE|无|无出戏词|无需修改|没有出戏词|空)$/i.test(strippedEmpty);
}

function dedupeParsedScanItems(items) {
  const byPair = new Map();
  const order = [];
  for (const it of items) {
    const key = `${it.word}\0${it.replace}`;
    if (!byPair.has(key)) {
      byPair.set(key, it);
      order.push(key);
    } else {
      const prev = byPair.get(key);
      if ((prev._exactMatchIndex ?? -1) < 0 && (it._exactMatchIndex ?? -1) >= 0) {
        byPair.set(key, it);
      }
    }
  }
  return order.map(k => byPair.get(k));
}

function findContextExactIndex(sourceText, context, word) {
  if (!sourceText || !context || !word) return -1;
  const tryMatch = ctx => {
    if (!ctx) return -1;
    const ctxIdx = sourceText.indexOf(ctx);
    if (ctxIdx < 0) return -1;
    const wordOffset = ctx.indexOf(word);
    return wordOffset >= 0 ? ctxIdx + wordOffset : -1;
  };
  let idx = tryMatch(context);
  if (idx >= 0) return idx;
  const trimmedCtx = context.replace(/^[….\s「『“"'`]+|[….\s」』”"'`]+$/g, '');
  if (trimmedCtx && trimmedCtx !== context) {
    idx = tryMatch(trimmedCtx);
  }
  return idx;
}

function parsePipeLineScanReply(cleanedReply, sourceText) {
  const trimmed = String(cleanedReply ?? '').trim();
  if (!trimmed) return { matched: false, items: [] };
  if (isEmptyScanReply(trimmed)) return { matched: true, items: [] };

  const lines = trimmed.split(/\r?\n/);
  const items = [];
  let pipeHitCount = 0;
  let plainHitCount = 0;

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;
    line = line.replace(/^(?:[-*•·]|\d+[.、)）])\s+/, '').trim();
    if (!line) continue;

    const pipeIdx = line.search(/[|｜]/);
    const hasPipe = pipeIdx >= 0;
    let left = hasPipe ? line.slice(0, pipeIdx).trim() : line;
    const context = hasPipe ? line.slice(pipeIdx + 1).trim() : '';

    // 兼容 {原词=>新词} | 原文片段，但不抢占纯 {原词=>新词} 挑句行内标注
    if (!hasPipe && /[{}]/.test(left)) continue;
    if (hasPipe) {
      left = left.replace(/^\{|\}$/g, '').trim();
    }

    const m = left.match(/^([^=>→|｜\r\n]+?)\s*(?:=>|->|→)\s*([^|｜\r\n]*)$/);
    if (!m) continue;
    const word = String(m[1] ?? '').trim();
    const replace = String(m[2] ?? '').trim();
    if (!word) continue;
    // 无竖线行严防自然语言说明被误识别为单行协议
    if (!hasPipe && (word.length > 6 || /[，。！？；：,.!?;:]/.test(word) || replace.length > 12)) {
      continue;
    }

    if (hasPipe) pipeHitCount++;
    else plainHitCount++;

    const exactMatchIndex = findContextExactIndex(sourceText, context, word);
    items.push({
      word,
      replace,
      context,
      narrow: word.length <= 2 || !replace,
      reason: '单行管道校对',
      _exactMatchIndex: exactMatchIndex
    });
  }

  if (pipeHitCount === 0 && (plainHitCount === 0 || detectSuspectedRefusal(trimmed))) {
    return { matched: false, items: [] };
  }
  return { matched: true, items: dedupeParsedScanItems(items) };
}

function parseInlineAnnotatedScanReply(cleanedReply, sourceText) {
  const trimmed = String(cleanedReply ?? '').trim();
  if (!trimmed) return { matched: false, items: [] };
  if (isEmptyScanReply(trimmed)) {
    return { matched: true, items: [] };
  }

  const tagRe = /\{([^{}\r\n=>→]+?)\s*(?:=>|->|→)\s*([^{}\r\n]*?)\}/g;
  const lines = trimmed.split(/\r?\n/);
  const items = [];
  let foundAnyTag = false;

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;
    line = line.replace(/^(?:[-*•·]|\d+[.、)）])\s+/, '').trim();
    tagRe.lastIndex = 0;
    if (!tagRe.test(line)) continue;
    foundAnyTag = true;
    tagRe.lastIndex = 0;

    let reconstructed = '';
    let lastIdx = 0;
    const spans = [];
    let m;
    while ((m = tagRe.exec(line)) !== null) {
      reconstructed += line.slice(lastIdx, m.index);
      const word = String(m[1] ?? '').trim();
      const replace = String(m[2] ?? '').trim();
      const offset = reconstructed.length;
      reconstructed += word;
      spans.push({ word, replace, offset });
      lastIdx = tagRe.lastIndex;
    }
    reconstructed += line.slice(lastIdx);

    // 优先用整行还原句在原文中精确定位；若首尾有包裹引号或标点差异，再退回单处局部上下文锚定
    let lineMatchIdx = reconstructed ? sourceText.indexOf(reconstructed) : -1;
    let effectiveReconstructed = reconstructed;
    let offsetDelta = 0;
    if (lineMatchIdx < 0 && reconstructed.length >= 4) {
      const inner = reconstructed.replace(/^[「『“"'`]+|[」』”"'`]+$/g, '');
      if (inner && inner !== reconstructed) {
        const innerIdx = sourceText.indexOf(inner);
        if (innerIdx >= 0) {
          lineMatchIdx = innerIdx;
          offsetDelta = reconstructed.indexOf(inner);
          effectiveReconstructed = inner;
        }
      }
    }

    for (const sp of spans) {
      const { word, replace } = sp;
      const localOffset = sp.offset - offsetDelta;
      const ctxStart = Math.max(0, localOffset - 3);
      const ctxEnd = Math.min(effectiveReconstructed.length, localOffset + word.length + 3);
      const context = effectiveReconstructed.slice(ctxStart, ctxEnd);
      const exactMatchIndex =
        lineMatchIdx >= 0 && localOffset >= 0 && localOffset + word.length <= effectiveReconstructed.length
          ? lineMatchIdx + localOffset
          : -1;
      items.push({
        word,
        replace,
        context,
        narrow: word.length <= 2 || !replace,
        reason: '行内标注校对',
        _exactMatchIndex: exactMatchIndex
      });
    }
  }

  return { matched: foundAnyTag, items: dedupeParsedScanItems(items) };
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

  const sourceText = String(rawSourceText ?? '');
  let parsed = null;
  let jsonParseErr = null;
  let rawList = null;

  const looksLikeJson = cleanedReply.startsWith('[') || cleanedReply.startsWith('{');
  if (looksLikeJson) {
    try {
      parsed = JSON.parse(cleanedReply);
    } catch (e1) {
      jsonParseErr = e1;
    }
  }
  if (parsed === null) {
    const firstArr = cleanedReply.indexOf('[');
    const lastArr = cleanedReply.lastIndexOf(']');
    if (firstArr >= 0 && lastArr > firstArr) {
      try {
        parsed = JSON.parse(cleanedReply.slice(firstArr, lastArr + 1));
        jsonParseErr = null;
      } catch (e2) {
        if (!jsonParseErr) jsonParseErr = e2;
      }
    }
  }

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
    const pipeParsed = parsePipeLineScanReply(cleanedReply, sourceText);
    const inlineParsed = pipeParsed.matched ? null : parseInlineAnnotatedScanReply(cleanedReply, sourceText);
    if (pipeParsed.matched) {
      rawList = pipeParsed.items;
    } else if (inlineParsed && inlineParsed.matched) {
      rawList = inlineParsed.items;
    } else if (parsed !== null) {
      return { ok: false, error: '返回 JSON 根节点不是数组', candidates: [], skipped: [] };
    } else {
      const refusal = detectSuspectedRefusal(cleanedReply);
      const errDetail = jsonParseErr
        ? `解析失败：${jsonParseErr.message}`
        : '未在返回内容中找到合法的「原词=>新词 | 原文片段」、{原词=>新词} 标注或 JSON 数组';
      return {
        ok: false,
        suspectedRefusal: refusal,
        error: refusal
          ? '疑似触发模型审查拒答，未返回有效校对结果（可在右上角 🔧 设置页调整「内置轻量破甲」条目）'
          : `${errDetail}（若正文含敏感内容，可检查「内置轻量破甲」是否开启）`,
        candidates: [],
        skipped: []
      };
    }
  }

  const cfg = normalizeConfig(userConfig);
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
    const word = String(item.word ?? item.w ?? item.find ?? item.original ?? item.source ?? '').trim();
    const replace = String(item.replace ?? item.r ?? item.replacement ?? item.target ?? '').trim();
    const context = String(item.context ?? item.c ?? item.quote ?? '').trim();
    const reason = String(item.reason ?? item.note ?? '').trim().slice(0, 40);
    const narrow = item.narrow !== undefined ? Boolean(item.narrow) : word.length <= 2 || !replace;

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
    if (replace) {
      const revCheck = inspectReverseArchaicReplace(word, replace, cfg);
      if (revCheck.blocked) {
        skipped.push({
          find: word,
          reason:
            revCheck.kind === 'reverse'
              ? `替换词「${replace}」属反向古风化（会被内置规则${revCheck.ruleName ? `「${revCheck.ruleName}」` : ''}改回原词）`
              : `替换词「${replace}」会触发已有规则${revCheck.ruleName ? `「${revCheck.ruleName}」` : ''}二次改写`
        });
        continue;
      }
    }
    if (cfg.whitelist.some(w => w && (word.includes(w) || w.includes(word)))) {
      skipped.push({ find: word, reason: '命中保护白名单' });
      continue;
    }

    // 精确定位 word 在正文中的位置（行内标注精确索引优先，其次 context 片段锚定）
    let matchIndex =
      typeof item._exactMatchIndex === 'number' &&
      item._exactMatchIndex >= 0 &&
      sourceText.slice(item._exactMatchIndex, item._exactMatchIndex + word.length) === word
        ? item._exactMatchIndex
        : -1;
    if (matchIndex < 0 && context && context.includes(word)) {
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

    // 拦截替换后在同分句内造出重复实词或紧邻边界重叠复读（如「少拿我」+「拿我打趣」→「少拿我拿我打趣」）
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
      let edgeOverlap = '';
      const maxBeforeOverlap = Math.min(clauseBefore.length, replace.length);
      for (let k = maxBeforeOverlap; k >= 2; k--) {
        const sub = replace.slice(0, k);
        if (clauseBefore.endsWith(sub) && /[\u4e00-\u9fffA-Za-z0-9]{2}/.test(sub)) {
          edgeOverlap = sub;
          break;
        }
      }
      if (!edgeOverlap) {
        const maxAfterOverlap = Math.min(clauseAfter.length, replace.length);
        for (let k = maxAfterOverlap; k >= 2; k--) {
          const sub = replace.slice(replace.length - k);
          if (clauseAfter.startsWith(sub) && /[\u4e00-\u9fffA-Za-z0-9]{2}/.test(sub)) {
            edgeOverlap = sub;
            break;
          }
        }
      }
      if (edgeOverlap) {
        skipped.push({ find: word, reason: `替换词「${replace}」与紧邻原文「${edgeOverlap}」重叠，防造复读病句` });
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
        n: 1,
        ...(c.checked === false ? { unchecked: true } : {})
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

function inspectReverseArchaicReplace(sourceWord, candidateRep, userConfig = null) {
  const rep = String(candidateRep ?? '').trim();
  if (!rep) return { blocked: false, kind: '', ruleName: '' };
  const baseCfg = userConfig ? normalizeConfig(userConfig) : DEFAULT_CONFIG;
  // 1. 无条件反向古风化基线检查：使用纯净内置规则，不受 whitelist / disabledRules / ruleOverrides 绕过
  const rawBuiltinCfg = {
    ...DEFAULT_CONFIG,
    enabled: true,
    builtinEnabled: true,
    customEnabled: false,
    sanitizeVariables: false
  };
  const rawRes = applyAntiArchaic(rep, rawBuiltinCfg);
  if (rawRes.changed && rawRes.text === sourceWord) {
    return { blocked: true, kind: 'reverse', ruleName: rawRes.hits?.[0]?.name || '' };
  }
  // 2. 开启内置或自定义规则时，按用户当前全部生效规则检查是否会触发二次改写打架
  const hasEnabledCustom = baseCfg.customEnabled !== false && iterCustomRules(baseCfg, { enabledOnly: true }).length > 0;
  if (baseCfg.builtinEnabled !== false || hasEnabledCustom) {
    const effectiveCfg = {
      ...baseCfg,
      enabled: true,
      sanitizeVariables: false
    };
    const effRes = applyAntiArchaic(rep, effectiveCfg);
    if (effRes.changed) {
      return { blocked: true, kind: 'conflict', ruleName: effRes.hits?.[0]?.name || '' };
    }
  }
  return { blocked: false, kind: '', ruleName: '' };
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
  if (options.checkReverseArchaic === true && rep) {
    const revCheck = inspectReverseArchaicReplace(target.sourceWord, rep, options.userConfig);
    if (revCheck.blocked) {
      return {
        ok: false,
        error:
          revCheck.kind === 'reverse'
            ? `替换词属反向古风化（会被内置规则${revCheck.ruleName ? `「${revCheck.ruleName}」` : ''}改回原词）`
            : `替换词会触发已有规则${revCheck.ruleName ? `「${revCheck.ruleName}」` : ''}二次改写`,
        rep
      };
    }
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
    manualEdit: Boolean(it.manualEdit),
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
  const existingWholeMap = new Map();
  const addWholeEntry = (wordKey, repVal) => {
    if (!wordKey) return;
    let set = existingWholeMap.get(wordKey);
    if (!set) {
      set = new Set();
      existingWholeMap.set(wordKey, set);
    }
    set.add(String(repVal ?? ''));
  };
  for (const r of nextList) {
    if (r && !r.isRegex && r.enabled !== false && r.find) addWholeEntry(r.find, r.replace);
  }
  if (!targetScheme.isDefault && cfg.defaultSchemeEnabled !== false) {
    for (const r of cfg.customRules || []) {
      if (r && !r.isRegex && r.enabled !== false && r.find) addWholeEntry(r.find, r.replace);
    }
  }
  const validBatch = [];
  const skipped = [];
  const batchSeen = new Set();
  const batchWords = new Set();
  const batchReplaces = new Set();

  // 字面整词先过校验，通过后再写入 existingWholeMap，避免未过校验的整词误杀同批窄环视
  const rawList = Array.isArray(selectedItems) ? selectedItems.filter(it => it && typeof it === 'object') : [];
  const orderedItems = [
    ...rawList.filter(it => !it.isRegex),
    ...rawList.filter(it => Boolean(it.isRegex))
  ];

  for (const rawItem of orderedItems) {
    const find = String(rawItem.find ?? '').trim();
    const replace = String(rawItem.replace ?? '').trim();
    const sourceWord = String(rawItem.sourceWord ?? '').trim();
    const ruleName = String(rawItem.ruleName ?? rawItem.name ?? '').trim();
    const isRegex = Boolean(rawItem.isRegex);
    const isManualEdit = Boolean(rawItem.manualEdit);
    const effWord = sourceWord || (!isRegex ? find : '');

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
    if (!isManualEdit && isRegex && effWord && existingWholeMap.has(effWord)) {
      const wholeReps = existingWholeMap.get(effWord);
      skipped.push({
        find,
        reason: wholeReps.has(replace) ? '与已有规则重复' : '已被已有整词覆盖'
      });
      continue;
    }
    if (!isManualEdit && ((effWord && batchReplaces.has(effWord)) || (replace && batchWords.has(replace)))) {
      skipped.push({ find, reason: '与本批另一条规则链式冲突' });
      continue;
    }
    const parsed = parseRulePattern(find, isRegex);
    if (!parsed.ok) {
      skipped.push({ find, reason: parsed.error || '规则无效' });
      continue;
    }
    batchSeen.add(dedupKey);
    if (!isRegex) addWholeEntry(find, replace);
    if (effWord) batchWords.add(effWord);
    if (replace) batchReplaces.add(replace);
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

  const fnFetch = fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!fnFetch) {
    throw new Error('当前运行环境缺少 fetch 接口，无法直连自定义 API');
  }
  const getHeadersFn =
    (env && typeof env.getRequestHeaders === 'function' && env.getRequestHeaders) ||
    (env && env.SillyTavern && typeof env.SillyTavern.getContext === 'function' && env.SillyTavern.getContext()?.getRequestHeaders) ||
    null;
  const baseHeaders = { 'Content-Type': 'application/json' };
  if (cfg.apiKey) {
    baseHeaders.Authorization = `Bearer ${cfg.apiKey}`;
  }
  const buildDirectReqBody = includeEffort => {
    const body = {
      model: cfg.model,
      messages,
      temperature: 0.2,
      stream: false
    };
    if (includeEffort && cfg.reasoningEffort) {
      body.reasoning_effort = cfg.reasoningEffort;
    }
    return body;
  };
  let via = 'direct-fetch';
  let activeUrl = urlRes.completionsUrl;
  let activeHeaders = baseHeaders;
  const sendDirectFetch = async (includeEffort, allowProxyFallback) => {
    const bodyStr = JSON.stringify(buildDirectReqBody(includeEffort));
    try {
      return await fnFetch(activeUrl, {
        method: 'POST',
        headers: activeHeaders,
        body: bodyStr,
        signal: signal || undefined
      });
    } catch (e) {
      if (e && e.name === 'AbortError') {
        throw e;
      }
      if (allowProxyFallback && via === 'direct-fetch' && typeof getHeadersFn === 'function') {
        try {
          const rawStHeaders = getHeadersFn() || {};
          const stHeaders = Object.fromEntries(
            Object.entries(rawStHeaders).filter(([k]) => {
              const lk = String(k).toLowerCase();
              return lk !== 'authorization' && lk !== 'content-type';
            })
          );
          const proxyHeaders = { ...stHeaders, ...baseHeaders };
          const proxyUrl = `/proxy/${urlRes.completionsUrl}`;
          const proxyRes = await fnFetch(proxyUrl, {
            method: 'POST',
            headers: proxyHeaders,
            body: bodyStr,
            signal: signal || undefined
          });
          if (proxyRes && (proxyRes.ok || proxyRes.status !== 404)) {
            via = 'tavern-proxy';
            activeUrl = proxyUrl;
            activeHeaders = proxyHeaders;
            return proxyRes;
          }
        } catch (proxyErr) {
          if (proxyErr && proxyErr.name === 'AbortError') {
            throw proxyErr;
          }
        }
      }
      const hint = hasGenerateRaw
        ? '请检查接口地址，或询问你的 AI 该 API 是否开启跨域（CORS）；也可切换上方「酒馆当前 API」使用。'
        : '请检查接口地址，或询问你的 AI 该 API 是否开启跨域（CORS）；也可使用下方「手动复制/粘贴」兜底。';
      const safeMsg = sanitizeHttpErrorBody(e && e.message ? e.message : String(e), cfg.apiKey);
      throw new Error(`请求自定义 API 失败（${safeMsg}）。${hint}`);
    }
  };

  let sentReasoningEffort = Boolean(cfg.reasoningEffort);
  let res = await sendDirectFetch(sentReasoningEffort, true);

  if (res && !res.ok && sentReasoningEffort && res.status === 400) {
    let rawFirstErr = '';
    try {
      rawFirstErr = await res.text();
    } catch (readErr) {
      if ((readErr && readErr.name === 'AbortError') || (signal && signal.aborted)) {
        throw readErr;
      }
    }
    const firstErrBody = sanitizeHttpErrorBody(rawFirstErr, cfg.apiKey);
    const isUnsupportedEffort =
      /reasoning_effort|reasoning\b.*(unsupported|not\s+supported|invalid|unknown)|(?:unsupported|unknown|unrecognized|invalid)\s+parameter.*reasoning/i.test(
        rawFirstErr
      );
    if (isUnsupportedEffort) {
      sentReasoningEffort = false;
      res = await sendDirectFetch(false, false);
    } else {
      throw new Error(`API 返回错误 HTTP 400${firstErrBody ? `：${firstErrBody}` : ''}`);
    }
  }

  if (!res || !res.ok) {
    let errBody = '';
    try {
      errBody = sanitizeHttpErrorBody(await res.text(), cfg.apiKey);
    } catch (readErr) {
      if ((readErr && readErr.name === 'AbortError') || (signal && signal.aborted)) {
        throw readErr;
      }
    }
    const status = res ? res.status : 'unknown';
    const effortTip =
      sentReasoningEffort &&
      status === 400 &&
      /reasoning_effort|reasoning|unsupported|unknown\s+parameter|invalid\s+parameter/i.test(errBody)
        ? '（当前模型可能不支持「思考强度」参数，请将其切回「不传（由接口默认决定）」后重试）'
        : '';
    throw new Error(`API 返回错误 HTTP ${status}${errBody ? `：${errBody}` : ''}${effortTip}`);
  }

  let data;
  try {
    data = await res.json();
  } catch (e) {
    if ((e && e.name === 'AbortError') || (signal && signal.aborted)) {
      throw e;
    }
    throw new Error(`API 响应不是合法 JSON：${e && e.message ? e.message : String(e)}`);
  }
  const text = extractOpenAiContent(data);
  if (!text.trim()) {
    throw new Error('自定义 API 响应中未找到有效文本内容');
  }
  return { text, via };
}

const PATROL_REVIEW_SYSTEM_PROMPT = `[虚构文本候选词复审模式]
以下输入是虚构小说/互动故事（常见为西幻、异世界、现代或科幻背景）中由一审初筛出的候选替换词列表。你只做纯语言风格与防误杀复审，不评判剧情、不说教、不改写正文，仅输出严格五列管道结果。

你是「古法杀古风」二审终审主编，负责在待审隔离区里筛选去古风替换词条。你靠语感把关，不靠词表套用，用试读法逐条定夺。

每条输入格式为：id | 原词=>替换词 | 原文语境（右侧可能为空）。
对每条输入，把原词与替换词分别代回原文语境默读两遍，依次凭语感回答三个问题：

一、原词放在这段西幻、现代或科幻文本里出不出戏，或会不会把续写悄悄滑坡回古装语料池？
若带古风、文言、官衙江湖称谓、古公文凭证变种、中式器物与滑坡意象（东亚花树、铜瓷漆玉锦、宅院构件、传统色名、熏香酒名、玉加身体描写）、传统时辰历法与半古风计时/材质词、中式典故或北方京味东北口语（含无儿化北方口语动词形容词），应保留（ok=1），绝不以正常书面语、雅致或常见口语为由误放；若属合理题材词、专名、现代中性日常词或无中式典故通用成语，则取消（ok=0）。严守单向去古风铁律：凡把现代或题材词往中式古风市井改的反向古风化，以及专名拆词、切残半词、同批链式互撞的下游项、或无语境且词面模糊的词条，一律取消。

二、替换词代回原句顺不顺口、干净不干净？
通顺贴切就留空（严禁回填原词或原替换词），绝不画蛇添足乱改。只有原替换词明显偏意、词性错位、仍带半古/市井/玉铜味，或与前后字叠字撞车时，才亲手给出更自然的一到八字现代中性新词；若是句中或句末多余的文言虚词，删掉比硬换更自然，就直接标为空删且范围必须给窄环视；无法安全改写则取消（ok=0）。

三、扩成全局整词替换会误伤吗？
想象它被无差别应用到全书其他句子里：只有高辨识、几乎不可能与其他常见词碰撞的二到四字纯中式专词/器物/凭证/时辰/典故/土话才给整词，凡单字、空删、无语境、多义短词或拿不准可能误伤他词的，一律给窄环视。

输出协议：每行严格对应一个输入，五列用竖线分隔，形如 id|ok|m|nr|why 。禁止标题、序号、代码块、空行或额外解释，严禁漏掉任何输入编号。
- ok：保留填 1，取消填 0。
- ok=0 时 m 与 nr 留空，形如 5|0|||理由。
- ok=1 时 m 必填 n（窄环视）或 w（整词）。
- nr：原替换词已通顺则留空，需纠偏填新词，需空删填 __DEL__（此时 m=n）。
- why：十二汉字以内，不含竖线或换行。

试读样例：
输入：
1 | 道=>说 | 他低声道别急
2 | 捕快=>卫兵 | 旅店门口走来两个捕快
3 | 甚是=>很是 | 这杯咖啡甚是苦涩
4 | 矣=>了 | 晚宴至此结束矣
5 | 壁炉=>火炉 | 客厅里的壁炉烧得正旺
输出：
1|1|n||替换顺口但单字易撞
2|1|w||中式专词全局安全
3|1|n|非常|原替换半古改顺口
4|1|n|__DEL__|文言助词删去更顺
5|0|||西幻合理器物不误杀`;

export function buildPatrolReviewMessages(poolItems) {
  const list = normalizePatrolPool(poolItems);
  const indexToItem = new Map();
  const lines = list.map((it, idx) => {
    const shortId = String(idx + 1);
    indexToItem.set(shortId, it);
    const safeSnippet = String(it.snippet || '').replace(/[\r\n|｜]+/g, ' ').trim();
    return `${shortId} | ${it.sourceWord}=>${it.sourceReplace} | ${safeSnippet}`;
  });
  const messages = [
    { role: 'system', content: PATROL_REVIEW_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `请逐条试读以下 ${lines.length} 条待审词条，仅按 id|ok|m|nr|why 管道格式逐行输出结果：\n${lines.join('\n')}`
    }
  ];
  return {
    messages,
    indexToItem,
    count: lines.length
  };
}

function parsePatrolReviewPipeLines(cleaned) {
  const rawLines = String(cleaned || '').split(/\r?\n/);
  const rows = [];
  let truncatedCount = 0;

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) continue;
    const normalizedLine = line.replace(/｜/g, '|');
    if (!normalizedLine.includes('|')) {
      if (rows.length > 0 && /^\d+\s*$/.test(normalizedLine)) {
        truncatedCount++;
      }
      continue;
    }
    const isTableRow = /^\|/.test(normalizedLine);
    const strippedLine = isTableRow ? normalizedLine.replace(/^\|\s*/, '') : normalizedLine;
    const cols = strippedLine.split('|');
    if (isTableRow && cols.length > 5 && !String(cols[cols.length - 1] ?? '').trim()) {
      cols.pop();
    }
    const rawId = String(cols[0] ?? '')
      .trim()
      .replace(/^(?:[-*•·]|#)\s*/, '')
      .replace(/[.、)）]+$/, '')
      .trim();
    const okToken = String(cols[1] ?? '').trim().toLowerCase();
    // 跳过表头行（如 id|ok|m|nr|why）或分隔线（---|---|---）
    if (!rawId || /^id$/i.test(rawId) || /^-+$/.test(rawId)) continue;
    if (okToken !== '1' && okToken !== '0' && okToken !== 'true' && okToken !== 'false') {
      if (rows.length > 0 && /^\d+$/.test(rawId)) {
        truncatedCount++;
      }
      continue;
    }
    const okVal = okToken === '1' || okToken === 'true' ? 1 : 0;
    const minCols = okVal === 1 ? 5 : 4;
    if (cols.length < minCols) {
      truncatedCount++;
      continue;
    }
    const mToken = String(cols[2] ?? '').trim();
    const nrRaw = String(cols[3] ?? '').trim();
    const why = cols.length >= 5 ? cols.slice(4).join('').trim() : '';

    const row = { id: rawId, ok: okVal, m: mToken, why };
    if (okVal === 1 && nrRaw !== '') {
      row.nr = nrRaw === '__DEL__' ? '' : nrRaw;
    }
    rows.push(row);
  }

  return rows.length > 0 ? { arr: rows, salvaged: truncatedCount > 0 } : null;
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
  const looksLikeJson = cleaned.startsWith('[') || cleaned.startsWith('{');
  if (looksLikeJson) {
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
  }

  if (!Array.isArray(arr)) {
    const pipeRes = parsePatrolReviewPipeLines(cleaned);
    if (pipeRes && Array.isArray(pipeRes.arr)) {
      arr = pipeRes.arr;
      salvaged = Boolean(pipeRes.salvaged);
    }
  }

  if (!Array.isArray(arr) && !looksLikeJson) {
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
        ? 'AI 疑似触发内容拒答或未按协议格式输出，已保持隔离区原状'
        : 'AI 返回内容无法解析为复审结果（管道行或 JSON 数组），已保持隔离区原状',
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
        const check = validatePatrolReplaceCandidate(it, rawNr, usedKeyCounts, {
          checkSnippetDup: true,
          checkReverseArchaic: true,
          userConfig: options.userConfig || null
        });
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


