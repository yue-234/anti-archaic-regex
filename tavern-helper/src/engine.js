// 正文安全区保护、规则替换引擎与变量树 / MVU / JSONPatch 净化

import {
  DEFAULT_CONFIG,
  BUILTIN_THINK_TAGS,
  COMPILED_RULES,
  escapeRegExp
} from './constants.js';
import {
  parseRulePattern,
  normalizeConfig,
  iterCustomRules
} from './config.js';

function makeSentinelPrefix(text) {
  let salt = 0;
  let prefix = '\uE000AA0_';
  while (text.includes(prefix)) {
    salt++;
    prefix = `\uE000AA${salt}_`;
  }
  return prefix;
}

function protectSegments(text, config) {
  const tokens = [];
  const jsonPatchTokenIndices = [];
  const prefix = makeSentinelPrefix(text);
  let cur = text;

  const maskPattern = (re, kind = 'mask') => {
    cur = cur.replace(re, match => {
      const id = tokens.length;
      const placeholder = `${prefix}${id}\uE001`;
      tokens.push([placeholder, match]);
      if (kind === 'jsonpatch') jsonPatchTokenIndices.push(id);
      return placeholder;
    });
  };

  const blockParts = [];
  const customRegexBlocks = [];
  const excludeTagNames = [];
  if (config.skipThinkBlock) {
    excludeTagNames.push(...BUILTIN_THINK_TAGS);
  }
  if (Array.isArray(config.excludeBlocks) && config.excludeBlocks.length > 0) {
    for (const item of config.excludeBlocks) {
      if (typeof item !== 'string' || !item) continue;
      if (item.startsWith('/') && item.lastIndexOf('/') > 0) {
        const parsed = parseRulePattern(item, true);
        if (parsed.ok) customRegexBlocks.push(parsed.re);
      } else {
        excludeTagNames.push(item);
      }
    }
  }
  if (excludeTagNames.length > 0) {
    const uniqTags = Array.from(new Set(excludeTagNames)).sort((a, b) => b.length - a.length);
    const tagAlternation = uniqTags.map(escapeRegExp).join('|');
    blockParts.push(`<(?<aaExTag>${tagAlternation})(?:\\s[^>]*)?>[\\s\\S]*?<\\/\\k<aaExTag>>`);
  }
  if (config.protectCodeAndTags) {
    blockParts.push(
      '```[\\s\\S]*?```',
      '<style\\b[^>]*>[\\s\\S]*?<\\/style>',
      '<script\\b[^>]*>[\\s\\S]*?<\\/script>',
      '<!--[\\s\\S]*?-->',
      '<%[\\s\\S]*?%>',
      '\\{\\{(?:(?!\\{\\{|\\}\\})[\\s\\S])*?\\}\\}'
    );
  }
  if (config.protectCodeAndTags || config.sanitizeVariables) {
    blockParts.push('<(?<aaJpTag>JSONPatch|UpdateVariable)\\b[^>]*>[\\s\\S]*?<\\/\\k<aaJpTag>>');
  }

  // 用户自定义排除正则优先于代码块/注释/<JSONPatch> 掩码执行，避免被前置占位符破坏或被 <JSONPatch> 击穿
  for (const re of customRegexBlocks) {
    try {
      re.lastIndex = 0;
      maskPattern(re);
    } catch {
      // ignore
    }
  }

  if (blockParts.length > 0) {
    const combinedBlockRe = new RegExp(blockParts.join('|'), 'gi');
    cur = cur.replace(combinedBlockRe, (...args) => {
      const match = args[0];
      const groups = args[args.length - 1];
      const id = tokens.length;
      const placeholder = `${prefix}${id}\uE001`;
      tokens.push([placeholder, match]);
      // 仅当真正命中 aaJpTag 分支（而非用户显式加入 excludeBlocks 的 aaExTag）时才进入 JSONPatch 净化队列
      if (groups && typeof groups === 'object' && groups.aaJpTag) {
        jsonPatchTokenIndices.push(id);
      }
      return placeholder;
    });
  }

  if (config.protectCodeAndTags) {
    maskPattern(/`[^`\n]+`/g);
    maskPattern(/<\/?[a-zA-Z][a-zA-Z0-9:-]*(?:\s+[a-zA-Z_:][-a-zA-Z0-9_:.]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?>/g);
  }

  if (config.whitelist.length > 0) {
    const sorted = [...config.whitelist].sort((a, b) => b.length - a.length);
    for (const word of sorted) {
      maskPattern(new RegExp(escapeRegExp(word), 'g'));
    }
  }

  return { masked: cur, tokens, jsonPatchTokenIndices };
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
 * 按 ECMAScript String.prototype.replace 语义展开替换模板中的 $ 特殊序列（$&、$`、$'、$1..$99、$<name>、$$）。
 */
function expandReplacementTemplate(template, match, captures, offset, fullStr, groups) {
  if (!template.includes('$')) return template;
  return template.replace(/\$([$&`']|\d{1,2}|<([^>]+)>)/g, (seq, token, groupName) => {
    if (token === '$') return '$';
    if (token === '&') return match;
    if (token === '`') return fullStr.slice(0, offset);
    if (token === "'") return fullStr.slice(offset + match.length);
    if (groupName !== undefined) {
      return groups && groups[groupName] !== undefined ? groups[groupName] : '';
    }
    const idx = Number(token);
    if (idx >= 1 && idx <= captures.length) {
      return captures[idx - 1] === undefined ? '' : captures[idx - 1];
    }
    return seq;
  });
}

/**
 * 纯函数替换引擎：执行全部启用内置规则（含单条覆写）+ 安全区保护 + 白名单 + 用户自定义规则，
 * 并精准记录每一处实际替换的 `from -> to`、所属规则与前后上下文。
 */
export function applyAntiArchaic(text, userConfig = DEFAULT_CONFIG) {
  if (typeof text !== 'string' || !text) {
    return { text: text ?? '', changed: false, hitCount: 0, hits: [], details: [] };
  }
  const config = normalizeConfig(userConfig);
  if (!config.enabled) {
    return { text, changed: false, hitCount: 0, hits: [], details: [] };
  }

  const disabledSet = new Set(config.disabledRules);
  const { masked, tokens, jsonPatchTokenIndices } = protectSegments(text, config);
  let cur = masked;
  const hits = [];
  const details = [];
  let hitCount = 0;

  const cleanContext = str => restoreSegments(str, tokens).replace(/\s+/g, ' ');

  const runCompiled = (ruleName, re, replaceString, isCustom = false, schemeMeta = null) => {
    re.lastIndex = 0;
    if (!re.test(cur)) return;
    re.lastIndex = 0;
    let ruleHits = 0;
    const next = cur.replace(re, (...args) => {
      const match = args[0];
      const lastArg = args[args.length - 1];
      const hasGroups = lastArg && typeof lastArg === 'object';
      const groups = hasGroups ? lastArg : undefined;
      const fullStr = hasGroups ? args[args.length - 2] : args[args.length - 1];
      const offset = hasGroups ? args[args.length - 3] : args[args.length - 2];
      const captures = args.slice(1, hasGroups ? args.length - 3 : args.length - 2);
      const replaced = expandReplacementTemplate(replaceString, match, captures, offset, fullStr, groups);
      if (replaced !== match) {
        ruleHits++;
        const ctxBeforeRaw = fullStr.slice(Math.max(0, offset - 10), offset);
        const ctxAfterRaw = fullStr.slice(offset + match.length, Math.min(fullStr.length, offset + match.length + 10));
        const det = {
          from: restoreSegments(match, tokens),
          to: restoreSegments(replaced, tokens),
          rule: ruleName,
          isCustom,
          contextBefore: cleanContext(ctxBeforeRaw),
          contextAfter: cleanContext(ctxAfterRaw)
        };
        if (schemeMeta) {
          det.schemeId = schemeMeta.schemeId;
          det.schemeName = schemeMeta.schemeName;
        }
        details.push(det);
      }
      return replaced;
    });
    if (ruleHits > 0) {
      cur = next;
      hits.push({ name: ruleName, count: ruleHits });
      hitCount += ruleHits;
    }
  };

  if (config.builtinEnabled) {
    for (const rule of COMPILED_RULES) {
      if (disabledSet.has(rule.name)) continue;
      const ov = config.ruleOverrides[rule.name];
      if (ov) {
        const parsed = parseRulePattern(ov.findRegex, true);
        if (parsed.ok) {
          runCompiled(rule.name, parsed.re, ov.replaceString, false);
        }
      } else {
        runCompiled(rule.name, rule.re, rule.replaceString, false);
      }
    }
  }

  if (config.customEnabled) {
    for (const entry of iterCustomRules(config, { enabledOnly: true })) {
      const item = entry.rule;
      const parsed = parseRulePattern(item.find, item.isRegex);
      if (parsed.ok) {
        runCompiled(item.name, parsed.re, item.replace, true, {
          schemeId: entry.schemeId,
          schemeName: entry.schemeName
        });
      }
    }
  }

  if (config.sanitizeVariables && jsonPatchTokenIndices.length > 0) {
    const patchCfg = { ...config, enabled: true, sanitizeVariables: false };
    const hitMap = new Map(hits.map(h => [h.name, h.count]));
    let anyPatchChanged = false;
    for (const idx of jsonPatchTokenIndices) {
      const pair = tokens[idx];
      if (!pair) continue;
      const patchRes = sanitizeJsonPatchBlocksInMessage(pair[1], patchCfg);
      if (patchRes.changed) {
        anyPatchChanged = true;
        pair[1] = patchRes.text;
        mergeRuleHitMap(hitMap, patchRes.hits);
        hitCount += patchRes.hitCount;
        details.push(...patchRes.details);
      }
    }
    if (anyPatchChanged) {
      hits.length = 0;
      for (const [name, count] of hitMap.entries()) {
        hits.push({ name, count });
      }
    }
  }

  const restored = restoreSegments(cur, tokens);
  return {
    text: restored,
    changed: restored !== text,
    hitCount,
    hits,
    details
  };
}

const DEFAULT_PROTECTED_VAR_KEYS = new Set([
  'initialized_lorebooks',
  'schema',
  '$schema',
  '$meta',
  '__meta',
  '$internal'
]);

export const MVU_SKIP_VAR_KEYS = new Set([
  ...DEFAULT_PROTECTED_VAR_KEYS,
  'stat_data',
  'display_data',
  'delta_data'
]);

function shouldSkipVariableString(str) {
  if (!str || !str.trim()) return true;
  const trimmed = str.trim();
  if (/^(?:https?|mailto|data|blob|file|javascript):/i.test(trimmed)) return true;
  if (/^\.{0,2}\/[^\s，。！？、；：“”"'（）()]+$/.test(trimmed)) return true;
  if (/^[^\s，。！？、；：“”"'（）()]+\.(?:png|jpe?g|webp|gif|svg|ico|mp3|wav|ogg|mp4|webm|css|js|mjs|json|html?|ya?ml|woff2?)$/i.test(trimmed)) {
    return true;
  }
  return false;
}

export function isPlainObjectOrArray(val) {
  if (!val || typeof val !== 'object') return false;
  if (Array.isArray(val)) return true;
  if (Object.prototype.toString.call(val) !== '[object Object]') return false;
  const proto = Object.getPrototypeOf(val);
  return proto === null || Object.getPrototypeOf(proto) === null;
}

export function mergeRuleHitMap(targetMap, hits) {
  for (const h of hits || []) {
    targetMap.set(h.name, (targetMap.get(h.name) || 0) + h.count);
  }
}

export function hitMapToArray(hitMap) {
  return [...hitMap.entries()].map(([name, count]) => ({ name, count }));
}

const VAR_SCOPE_ROOTS = new Set(['mvu', 'msg', 'chat', 'patch']);
const VAR_META_SEGMENTS = new Set(['mvu', 'msg', 'chat', 'patch', 'stat_data', 'display_data', 'delta_data']);

function decodeJsonPointerSegment(seg) {
  return String(seg || '').replace(/~1/g, '/').replace(/~0/g, '~');
}

function parseJsonPointerSegments(pointer) {
  if (typeof pointer !== 'string' || !pointer) return [];
  const raw = pointer.startsWith('/') ? pointer.slice(1) : pointer;
  if (!raw) return [];
  return raw.split('/').map(decodeJsonPointerSegment).filter(s => s.length > 0);
}

function splitVarPathSegments(rawPath) {
  let s = String(rawPath || '').trim();
  if (!s) return [];
  const out = [];
  const isPatch = /^patch:/i.test(s);
  if (isPatch) {
    out.push('patch');
    s = s.slice(6);
  }
  s = s.replace(/\(json\)/gi, '');
  s = s.replace(/\[([^\]]+)\]/g, '.$1');
  const parts = s.split(/[./]+/);
  for (let i = 0; i < parts.length; i++) {
    let seg = parts[i].trim();
    if (!seg) continue;
    if (isPatch) seg = decodeJsonPointerSegment(seg);
    if (out.length === 0) {
      seg = seg.replace(/^(mvu|msg|chat)#\d+$/i, '$1');
    }
    out.push(seg);
  }
  return out;
}

/**
 * 从展示用的变量路径（如 `mvu.stat_data.事件.群像助手.活跃.星野光.地点`、`patch:/事件/地点`、`mvu.stat_data.列表[0]`）
 * 提取最有意义的末级业务键名，用于快捷排除按钮。
 */
export function extractVarLeafKey(varPath) {
  const segs = splitVarPathSegments(varPath);
  for (let i = segs.length - 1; i >= 0; i--) {
    const seg = segs[i];
    if (!seg) continue;
    if (/^\d+$/.test(seg) || seg === '-') continue;
    if (VAR_META_SEGMENTS.has(seg.toLowerCase())) continue;
    return seg;
  }
  return '';
}

function matchGlobSegment(pattern, text) {
  if (pattern === '*') return true;
  if (!pattern.includes('*')) return pattern === text;
  let pi = 0;
  let ti = 0;
  let starIdx = -1;
  let matchIdx = 0;
  while (ti < text.length) {
    if (pi < pattern.length && pattern[pi] === text[ti]) {
      pi++;
      ti++;
    } else if (pi < pattern.length && pattern[pi] === '*') {
      starIdx = pi;
      matchIdx = ti;
      pi++;
    } else if (starIdx !== -1) {
      pi = starIdx + 1;
      matchIdx++;
      ti = matchIdx;
    } else {
      return false;
    }
  }
  while (pi < pattern.length && pattern[pi] === '*') pi++;
  return pi === pattern.length;
}

// 线性状态集推进：检查 ruleSegs 能否从 targetSegs[startIdx..] 完整消费并停在某个段边界（单段 '*' 匹配 >=1 个连续段）
function matchRuleFrom(ruleSegs, targetSegs, startIdx) {
  let positions = new Set([startIdx]);
  for (let r = 0; r < ruleSegs.length; r++) {
    const pat = ruleSegs[r];
    const nextPos = new Set();
    if (pat === '*') {
      let minStart = Infinity;
      for (const p of positions) {
        if (p < minStart) minStart = p;
      }
      if (minStart === Infinity) return false;
      for (let k = minStart + 1; k <= targetSegs.length; k++) {
        nextPos.add(k);
      }
    } else {
      for (const p of positions) {
        if (p < targetSegs.length && matchGlobSegment(pat, targetSegs[p])) {
          nextPos.add(p + 1);
        }
      }
    }
    if (nextPos.size === 0) return false;
    positions = nextPos;
  }
  return positions.size > 0;
}

function createVarSkipMatcher(protectedKeys, excludeVarKeys) {
  const userExcludeVarExact = new Set();
  const userExcludeVarGlobs = [];
  const userExcludePathRules = [];

  for (const rawKey of excludeVarKeys || []) {
    const trimmed = String(rawKey || '').trim();
    if (!trimmed) continue;
    const isPathRule = /[./]/.test(trimmed) || /^patch:/i.test(trimmed);
    if (!isPathRule) {
      const lower = trimmed.toLowerCase();
      if (/^\*+$/.test(lower)) continue;
      if (lower.includes('*')) {
        userExcludeVarGlobs.push(lower.replace(/\*+/g, '*'));
      } else {
        userExcludeVarExact.add(lower);
      }
      continue;
    }

    const segs = splitVarPathSegments(trimmed).map(s => s.toLowerCase().replace(/\*+/g, '*'));
    if (segs.length === 0 || segs.every(s => s === '*')) continue;

    const anchored = VAR_SCOPE_ROOTS.has(segs[0]);
    // 兼容字面含 '.' 或 '/' 的单段键名（如 Dr.Smith、地点/坐标），同时保留路径规则能力
    if (!anchored && !trimmed.includes('*')) {
      userExcludeVarExact.add(trimmed.toLowerCase());
    }
    const altSegsList = [];
    let unanchoredFallback = null;
    if (anchored) {
      if ((segs[0] === 'mvu' || segs[0] === 'msg') && segs[1] === 'stat_data' && segs.length > 2) {
        const peerScope = segs[0] === 'mvu' ? 'msg' : 'mvu';
        altSegsList.push([peerScope, 'stat_data', ...segs.slice(2)]);
        altSegsList.push(['patch', ...segs.slice(2)]);
      } else if (segs[0] === 'patch' && segs.length > 1) {
        altSegsList.push(['mvu', 'stat_data', ...segs.slice(1)]);
        altSegsList.push(['msg', 'stat_data', ...segs.slice(1)]);
      }
      if (segs[0] !== 'chat' && segs.length > 1) {
        unanchoredFallback = segs.slice(1);
      }
    }
    userExcludePathRules.push({ segs, anchored, altSegsList, unanchoredFallback });
  }

  const isSkippedKey = key => {
    const k = String(key ?? '');
    if (!k) return false;
    if (protectedKeys.has(k) || k.startsWith('__')) return true;
    // 默认保护常见预设宏隐藏变量槽位（如 chat.VOID / VOID1 / VOID2），避免洗坏预设提示词
    if (/^VOID\d*$/i.test(k)) return true;
    const lower = k.toLowerCase();
    if (userExcludeVarExact.has(lower)) return true;
    for (const pat of userExcludeVarGlobs) {
      if (matchGlobSegment(pat, lower)) return true;
    }
    return false;
  };

  const isSkippedPath = segs => {
    if (userExcludePathRules.length === 0 || !Array.isArray(segs) || segs.length === 0) return false;
    const targetLower = segs.map(s => String(s ?? '').toLowerCase());
    const hasScope = VAR_SCOPE_ROOTS.has(targetLower[0]);
    const logicalStart = hasScope ? 1 : 0;

    for (const rule of userExcludePathRules) {
      if (rule.anchored) {
        if (hasScope) {
          if (matchRuleFrom(rule.segs, targetLower, 0)) return true;
          for (const alt of rule.altSegsList) {
            if (matchRuleFrom(alt, targetLower, 0)) return true;
          }
        } else if (rule.unanchoredFallback && matchRuleFrom(rule.unanchoredFallback, targetLower, 0)) {
          return true;
        }
      } else {
        for (let start = logicalStart; start < targetLower.length; start++) {
          if (matchRuleFrom(rule.segs, targetLower, start)) return true;
        }
      }
    }
    return false;
  };

  const shouldSkipEntry = (key, nextSegs) => isSkippedKey(key) || isSkippedPath(nextSegs);

  const shouldSkipFullPath = (fullSegs, checkSegmentKeysFrom = 0) => {
    if (!Array.isArray(fullSegs) || fullSegs.length === 0) return false;
    for (let i = checkSegmentKeysFrom; i < fullSegs.length; i++) {
      if (isSkippedKey(fullSegs[i])) return true;
    }
    return isSkippedPath(fullSegs);
  };

  return {
    isSkippedKey,
    isSkippedPath,
    shouldSkipEntry,
    shouldSkipFullPath
  };
}

function runVariableTreeSanitizer(input, userConfig = DEFAULT_CONFIG, { inPlace = false, pathPrefix = '', skipKeys, baseSegments } = {}) {
  const config = normalizeConfig(userConfig);
  if (!config.enabled || input === null || input === undefined) {
    return { data: input, changed: false, hitCount: 0, hits: [], details: [] };
  }

  const protectedKeys = skipKeys instanceof Set ? skipKeys : DEFAULT_PROTECTED_VAR_KEYS;
  const skipMatcher = createVarSkipMatcher(protectedKeys, config.excludeVarKeys);
  const rootSegs = Array.isArray(baseSegments)
    ? [...baseSegments]
    : splitVarPathSegments(pathPrefix);
  const textConfig = { ...config, enabled: true, sanitizeVariables: false };
  const hitMap = new Map();
  const details = [];
  let hitCount = 0;
  let changed = false;
  const visiting = new WeakSet();
  const visitedInPlace = new WeakSet();
  const clonedMap = new WeakMap();

  const walk = (node, curPath, curSegs, depth, localInPlace) => {
    if (depth > 32) return node;
    if (typeof node === 'string') {
      if (shouldSkipVariableString(node)) return node;
      const trimmed = node.trim();
      if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
        try {
          const parsedJson = JSON.parse(node);
          if (isPlainObjectOrArray(parsedJson)) {
            const beforeHits = hitCount;
            const jsonPath = curPath ? `${curPath}(json)` : '(json)';
            const nextParsed = walk(parsedJson, jsonPath, curSegs, depth + 1, false);
            if (hitCount > beforeHits) {
              const lead = /^\s*/.exec(node)[0];
              const trail = /\s*$/.exec(node)[0];
              const serialized = /\n/.test(node)
                ? JSON.stringify(nextParsed, null, 2)
                : JSON.stringify(nextParsed);
              return `${lead}${serialized}${trail}`;
            }
            return node;
          }
        } catch {
          // 非合法 JSON，按普通自然语言字符串继续清洗
        }
      }
      const res = applyAntiArchaic(node, textConfig);
      if (!res.changed) return node;
      changed = true;
      hitCount += res.hitCount;
      mergeRuleHitMap(hitMap, res.hits);
      for (const d of res.details) {
        details.push(curPath ? { ...d, varPath: curPath } : d);
      }
      return res.text;
    }

    if (!isPlainObjectOrArray(node)) return node;
    if (visiting.has(node)) return node;
    if (localInPlace) {
      if (visitedInPlace.has(node)) return node;
      visitedInPlace.add(node);
    } else if (clonedMap.has(node)) {
      return clonedMap.get(node);
    }

    visiting.add(node);
    try {
      if (Array.isArray(node)) {
        if (localInPlace) {
          for (let i = 0; i < node.length; i++) {
            const nextSegs = [...curSegs, String(i)];
            if (skipMatcher.isSkippedPath(nextSegs)) continue;
            const nextVal = walk(node[i], curPath ? `${curPath}[${i}]` : `[${i}]`, nextSegs, depth + 1, localInPlace);
            if (nextVal !== node[i]) node[i] = nextVal;
          }
          return node;
        }
        const outArr = [];
        clonedMap.set(node, outArr);
        for (let i = 0; i < node.length; i++) {
          const nextSegs = [...curSegs, String(i)];
          if (skipMatcher.isSkippedPath(nextSegs)) {
            outArr.push(node[i]);
            continue;
          }
          outArr.push(walk(node[i], curPath ? `${curPath}[${i}]` : `[${i}]`, nextSegs, depth + 1, localInPlace));
        }
        return outArr;
      }

      const keys = Object.keys(node);
      const out = localInPlace ? node : {};
      if (!localInPlace) clonedMap.set(node, out);
      for (const k of keys) {
        const nextSegs = [...curSegs, k];
        if (skipMatcher.shouldSkipEntry(k, nextSegs)) {
          if (!localInPlace) out[k] = node[k];
          continue;
        }
        const nextPath = curPath ? `${curPath}.${k}` : k;
        const prevVal = node[k];
        const nextVal = walk(prevVal, nextPath, nextSegs, depth + 1, localInPlace);
        if (localInPlace) {
          if (nextVal !== prevVal) out[k] = nextVal;
        } else {
          out[k] = nextVal;
        }
      }
      return out;
    } finally {
      visiting.delete(node);
    }
  };

  const data = walk(input, pathPrefix, rootSegs, 0, inPlace);
  return {
    data,
    changed,
    hitCount,
    hits: hitMapToArray(hitMap),
    details
  };
}

/**
 * 纯函数变量树净化器（不可变拷贝）：递归清洗对象/数组中的自然语言字符串值，严格保留所有键名、路径、数字、布尔值与系统元数据。
 */
export function sanitizeVariableTree(input, userConfig = DEFAULT_CONFIG, options = {}) {
  return runVariableTreeSanitizer(input, userConfig, { ...options, inPlace: false });
}

/**
 * 原地变量树净化器（供 MVU 事件等要求直接修改传入对象的场景使用），同样严格只改值、不动键名与结构。
 */
export function sanitizeVariableTreeInPlace(target, userConfig = DEFAULT_CONFIG, options = {}) {
  return runVariableTreeSanitizer(target, userConfig, { ...options, inPlace: true });
}

/**
 * 仅对消息文本中 <JSONPatch> 块内各操作项的 value 字段执行去古风，严格保留 op/path/from 与 JSON 结构；解析失败时原样跳过。
 */
export function sanitizeJsonPatchBlocksInMessage(text, userConfig = DEFAULT_CONFIG) {
  if (typeof text !== 'string' || !text || !/<JSONPatch\b/i.test(text)) {
    return { text: text ?? '', changed: false, hitCount: 0, hits: [], details: [] };
  }
  const config = normalizeConfig(userConfig);
  if (!config.enabled) {
    return { text, changed: false, hitCount: 0, hits: [], details: [] };
  }

  const skipMatcher = createVarSkipMatcher(DEFAULT_PROTECTED_VAR_KEYS, config.excludeVarKeys);
  const hitMap = new Map();
  const details = [];
  let hitCount = 0;
  let blockChanged = false;

  const nextText = text.replace(/<JSONPatch\b([^>]*)>([\s\S]*?)<\/JSONPatch>/gi, (full, attrs, inner) => {
    const leadMatch = /^(\s*)/.exec(inner);
    const trailMatch = /(\s*)$/.exec(inner);
    const lead = leadMatch ? leadMatch[1] : '';
    const trail = trailMatch ? trailMatch[1] : '';
    const trimmed = inner.trim();
    if (!trimmed) return full;

    let fenceHead = '';
    let fenceTail = '';
    let jsonRaw = trimmed;
    const fenceMatch = /^(```(?:json)?\s*\r?\n?)([\s\S]*?)(\r?\n?```)$/i.exec(trimmed);
    if (fenceMatch) {
      fenceHead = fenceMatch[1];
      jsonRaw = fenceMatch[2].trim();
      fenceTail = fenceMatch[3];
    }

    let parsed;
    try {
      parsed = JSON.parse(jsonRaw);
    } catch {
      return full;
    }
    if (!Array.isArray(parsed)) return full;

    let arrayChanged = false;
    const nextArr = parsed.map((opItem, idx) => {
      if (!opItem || typeof opItem !== 'object' || Array.isArray(opItem)) return opItem;
      if (String(opItem.op || '').toLowerCase() === 'test') return opItem;
      if (!Object.prototype.hasOwnProperty.call(opItem, 'value')) return opItem;
      const patchSegs = typeof opItem.path === 'string' && opItem.path
        ? parseJsonPointerSegments(opItem.path)
        : [];
      const fullPatchSegs = ['patch', ...patchSegs];
      if (patchSegs.length > 0 && skipMatcher.shouldSkipFullPath(fullPatchSegs, 1)) {
        return opItem;
      }
      const pathLabel = typeof opItem.path === 'string' && opItem.path ? `patch:${opItem.path}` : `patch[${idx}]`;
      const valRes = sanitizeVariableTree(
        opItem.value,
        { ...config, enabled: true },
        { pathPrefix: pathLabel, baseSegments: fullPatchSegs }
      );
      if (!valRes.changed) return opItem;
      arrayChanged = true;
      hitCount += valRes.hitCount;
      mergeRuleHitMap(hitMap, valRes.hits);
      details.push(...valRes.details);
      return { ...opItem, value: valRes.data };
    });

    if (!arrayChanged) return full;
    blockChanged = true;
    const multiline = /\n/.test(jsonRaw);
    const serialized = multiline ? JSON.stringify(nextArr, null, 2) : JSON.stringify(nextArr);
    return `<JSONPatch${attrs}>${lead}${fenceHead}${serialized}${fenceTail}${trail}</JSONPatch>`;
  });

  return {
    text: nextText,
    changed: blockChanged,
    hitCount,
    hits: hitMapToArray(hitMap),
    details
  };
}

