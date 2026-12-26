// 误杀原句反推、正则分支拆解、排除补丁与自定义 [AI] 分组

import {
  DEFAULT_CONFIG,
  COMPILED_RULES,
  escapeRegExp
} from './constants.js';
import {
  parseRulePattern,
  normalizeConfig,
  iterCustomRules
} from './config.js';
import {
  buildInlineDiffSegments
} from './diff.js';

function splitTopLevelBranches(pattern) {
  const branches = [];
  let depth = 0;
  let inClass = false;
  let escaped = false;
  let start = 0;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '[' && !inClass) {
      inClass = true;
      continue;
    }
    if (ch === ']' && inClass) {
      inClass = false;
      continue;
    }
    if (!inClass) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === '|' && depth === 0) {
        branches.push(pattern.slice(start, i));
        start = i + 1;
      }
    }
  }
  branches.push(pattern.slice(start));
  return branches;
}

function stripBalancedOuterGroup(pattern) {
  let s = pattern;
  while (s.length >= 2 && s[0] === '(' && s[s.length - 1] === ')') {
    let depth = 0;
    let inClass = false;
    let escaped = false;
    let wrapsAll = true;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        escaped = true;
        continue;
      }
      if (ch === '[' && !inClass) {
        inClass = true;
        continue;
      }
      if (ch === ']' && inClass) {
        inClass = false;
        continue;
      }
      if (!inClass) {
        if (ch === '(') depth++;
        else if (ch === ')') {
          depth--;
          if (depth === 0 && i < s.length - 1) {
            wrapsAll = false;
            break;
          }
        }
      }
    }
    if (!wrapsAll || depth !== 0) break;
    if (s.startsWith('(?:')) s = s.slice(3, -1);
    else if (/^\(\?[=!<]/.test(s)) break;
    else s = s.slice(1, -1);
  }
  return s;
}

function stripLookarounds(pattern) {
  let out = '';
  let i = 0;
  while (i < pattern.length) {
    if (pattern[i] === '(' && pattern[i + 1] === '?' && /^(?:=|!|<=|<!)/.test(pattern.slice(i + 2))) {
      let depth = 1;
      let inClass = false;
      let escaped = false;
      i += 2;
      while (i < pattern.length && depth > 0) {
        const ch = pattern[i];
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '[' && !inClass) inClass = true;
        else if (ch === ']' && inClass) inClass = false;
        else if (!inClass) {
          if (ch === '(') depth++;
          else if (ch === ')') depth--;
        }
        i++;
      }
      continue;
    }
    out += pattern[i++];
  }
  return out;
}

function expandPatternToSamples(findRegex, limit = 24) {
  const parsed = parseRulePattern(findRegex, true);
  if (!parsed.ok) return [];
  const cleaned = stripBalancedOuterGroup(stripLookarounds(parsed.source));
  const branches = splitTopLevelBranches(cleaned);
  const results = [];
  const seen = new Set();

  for (const rawBr of branches) {
    if (results.length >= limit) break;
    const br = stripBalancedOuterGroup(rawBr.trim());
    if (!br) continue;
    // 处理简单的末尾可选组或字符类
    const optClean = br.replace(/\(\?:[^()]+\)\?/g, '').replace(/\\(.)/g, '$1');
    const clsMatch = /^([^[\]()|+*?]+)\[([^\]^]+)\]([^[\]()|+*?]*)$/.exec(optClean);
    if (clsMatch) {
      for (const ch of clsMatch[2]) {
        const word = `${clsMatch[1]}${ch}${clsMatch[3]}`;
        if (word && !seen.has(word)) {
          seen.add(word);
          results.push(word);
          if (results.length >= limit) break;
        }
      }
      continue;
    }
    if (!/[\\[\]()+*?^$|]/.test(optClean)) {
      if (optClean && !seen.has(optClean)) {
        seen.add(optClean);
        results.push(optClean);
      }
    }
  }
  return results;
}

function getEffectiveBuiltinList(userConfig) {
  const cfg = normalizeConfig(userConfig);
  if (!cfg.builtinEnabled) return [];
  const disabledSet = new Set(cfg.disabledRules);
  const list = [];
  for (const r of COMPILED_RULES) {
    if (disabledSet.has(r.name)) continue;
    const ov = cfg.ruleOverrides[r.name];
    if (ov) {
      const parsed = parseRulePattern(ov.findRegex, true);
      if (parsed.ok) {
        list.push({
          name: r.name,
          file: r.file,
          findRegex: parsed.normalizedRegex,
          replaceString: ov.replaceString,
          re: parsed.re
        });
      }
    } else {
      list.push(r);
    }
  }
  return list;
}

/**
 * 扫描正文中的可疑替换词，并正向验证反推“可能的原句”候选。
 */
export function scanSuspectsInText(text, userConfig = DEFAULT_CONFIG) {
  if (!text || typeof text !== 'string') return [];
  const rules = getEffectiveBuiltinList(userConfig);
  const byRep = new Map();
  for (const r of rules) {
    if (!r.replaceString) continue;
    if (!byRep.has(r.replaceString)) byRep.set(r.replaceString, []);
    byRep.get(r.replaceString).push(r);
  }

  const hits = [];
  for (const [rep, ruleList] of byRep.entries()) {
    let idx = text.indexOf(rep);
    while (idx >= 0) {
      const ctxBefore = text.slice(Math.max(0, idx - 8), idx);
      const ctxAfter = text.slice(idx + rep.length, Math.min(text.length, idx + rep.length + 8));
      const candidates = [];
      const seenWord = new Set();

      for (const r of ruleList) {
        const samples = expandPatternToSamples(r.findRegex, 16);
        for (const word of samples) {
          if (word === rep || seenWord.has(word)) continue;
          const testWindow = ctxBefore + word + ctxAfter;
          r.re.lastIndex = 0;
          if (r.re.test(testWindow)) {
            r.re.lastIndex = 0;
            const out = testWindow.replace(r.re, r.replaceString);
            if (out === ctxBefore + rep + ctxAfter) {
              seenWord.add(word);
              candidates.push({
                word,
                ruleName: r.name,
                preview: `${ctxBefore}【${word}】${ctxAfter}`
              });
              if (candidates.length >= 24) break;
            }
          }
        }
        if (candidates.length >= 24) break;
      }

      if (candidates.length > 0) {
        const highSuspicion =
          rep.length >= 2 ||
          /我[我面旁着这那]|个我|的我/.test(ctxBefore.slice(-2) + rep + ctxAfter.slice(0, 2));
        hits.push({
          start: idx,
          end: idx + rep.length,
          replaceString: rep,
          ctxBefore,
          ctxAfter,
          highSuspicion,
          candidates
        });
      }
      idx = text.indexOf(rep, idx + 1);
    }
  }

  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  // 保留不同位置，去除完全被更长替换词吞掉的同起点短词
  const dedup = [];
  for (const h of hits) {
    const prev = dedup[dedup.length - 1];
    if (prev && h.start >= prev.start && h.end <= prev.end) continue;
    dedup.push(h);
  }
  return dedup;
}

function canAppendCustomNegativeLookaround(rule) {
  if (!rule || typeof rule !== 'object') return false;
  if (!rule.isRegex) return Boolean(String(rule.find ?? '').trim());
  const parsed = parseRulePattern(rule.find, true);
  if (!parsed.ok) return false;
  const src = parsed.source;
  // 拦截已有环视、首尾锚点或反向引用，避免对 AI 窄环视/复杂手写正则套娃改炸
  if (/\(\?<[=!]|\(\?[=!]/.test(src)) return false;
  if (/(^|[^\\])[\^$]/.test(src)) return false;
  if (/\\[1-9]/.test(src)) return false;
  return true;
}

function buildExclusionPatchOptions(rule, matchedText, ctxBefore, ctxAfter) {
  const isCustomLiteral = Boolean(rule && rule.isCustom && !rule.isRegex);
  const rawPattern = isCustomLiteral
    ? `/${escapeRegExp(String(rule.find ?? ''))}/g`
    : String(rule.findRegex ?? rule.find ?? '');
  const replaceStr = String(rule.replaceString ?? rule.replace ?? '');
  if (rule && rule.isCustom && !canAppendCustomNegativeLookaround(rule)) {
    return [];
  }
  const parsed = parseRulePattern(rawPattern, true);
  if (!parsed.ok) return [];
  const inner = stripBalancedOuterGroup(parsed.source);
  const branches = splitTopLevelBranches(inner);
  const fullWindow = ctxBefore + matchedText + ctxAfter;
  const targetStart = ctxBefore.length;
  const targetEnd = targetStart + matchedText.length;

  let hitBranchIdx = -1;
  for (let i = 0; i < branches.length; i++) {
    try {
      const brRe = new RegExp(branches[i], parsed.flags);
      let m;
      while ((m = brRe.exec(fullWindow)) !== null) {
        if (m[0] === '') {
          brRe.lastIndex++;
          continue;
        }
        if (m.index === targetStart && m.index + m[0].length === targetEnd) {
          hitBranchIdx = i;
          break;
        }
      }
      if (hitBranchIdx >= 0) break;
    } catch {
      // ignore
    }
  }
  if (hitBranchIdx < 0) return [];

  const targetBr = branches[hitBranchIdx];
  const prev1 = ctxBefore.slice(-1);
  const prev2 = ctxBefore.slice(-2);
  const next1 = ctxAfter.slice(0, 1);
  const next2 = ctxAfter.slice(0, 2);

  const rebuild = nextBr => {
    const copy = [...branches];
    copy[hitBranchIdx] = nextBr;
    return `/${copy.join('|')}/${parsed.flags}`;
  };

  const options = [];
  const addOpt = (id, label, nextBr) => {
    const nextFindRegex = rebuild(nextBr);
    const check = parseRulePattern(nextFindRegex, true);
    if (!check.ok) return;
    check.re.lastIndex = 0;
    const out = fullWindow.replace(check.re, replaceStr);
    if (out === fullWindow && !options.some(o => o.nextFindRegex === nextFindRegex)) {
      options.push({
        id,
        label: isCustomLiteral ? `${label}（将自动转为正则模式）` : label,
        nextFindRegex,
        willConvertToRegex: isCustomLiteral
      });
    }
  };

  if (prev1 && !/\s/.test(prev1)) {
    addOpt('lb1', `排除前 1 字「${prev1}」（防“${prev1}${matchedText}”误杀）`, `(?<!${escapeRegExp(prev1)})${targetBr}`);
  }
  if (prev2 && prev2.length === 2 && !/\s/.test(prev2)) {
    addOpt('lb2', `排除前 2 字「${prev2}」（更窄范围）`, `(?<!${escapeRegExp(prev2)})${targetBr}`);
  }
  if (next1 && !/\s/.test(next1)) {
    addOpt('la1', `排除后 1 字「${next1}」（防“${matchedText}${next1}”误杀）`, `${targetBr}(?!${escapeRegExp(next1)})`);
  }
  if (next2 && next2.length === 2 && !/\s/.test(next2)) {
    addOpt('la2', `排除后 2 字「${next2}」（更窄范围）`, `${targetBr}(?!${escapeRegExp(next2)})`);
  }
  if (prev1 && next1 && !/\s/.test(prev1 + next1)) {
    addOpt('both', `同时限定前后字「${prev1}…${next1}」`, `(?<!${escapeRegExp(prev1)})${targetBr}(?!${escapeRegExp(next1)})`);
  }
  return options;
}

function insertPrefixIntoBranch(branch, prefixPattern) {
  // 若分支以负向/正向后顾开头，将可选前缀放在后顾断言之后，避免破坏语法
  const lb = /^((?:\(\?<[=!][^)]*\))+)/.exec(branch);
  if (lb) {
    return `${lb[1]}${prefixPattern}${branch.slice(lb[1].length)}`;
  }
  return `${prefixPattern}${branch}`;
}

function insertSuffixIntoBranch(branch, suffixPattern) {
  const la = /((?:\(\?[=!][^)]*\))+)$/.exec(branch);
  if (la) {
    return `${branch.slice(0, branch.length - la[1].length)}${suffixPattern}${la[1]}`;
  }
  return `${branch}${suffixPattern}`;
}

function buildAdjacentSourceSuggestions(oldPart, newPart, ctxBefore, ctxAfter, rules) {
  if (!oldPart || newPart !== '' || oldPart.length > 2 || !/^[\u4e00-\u9fa5A-Za-z0-9]+$/.test(oldPart)) {
    return [];
  }
  const esc = escapeRegExp(oldPart);
  const optPat = oldPart.length === 1 ? `${esc}?` : `(?:${esc})?`;
  const results = [];
  const seen = new Set();

  for (const r of rules) {
    if (!r.replaceString) continue;
    let side = null;
    if (ctxAfter.startsWith(r.replaceString)) side = 'before';
    else if (ctxBefore.endsWith(r.replaceString)) side = 'after';
    if (!side) continue;

    const parsed = parseRulePattern(r.findRegex, true);
    if (!parsed.ok) continue;
    const inner = stripBalancedOuterGroup(parsed.source);
    const branches = splitTopLevelBranches(inner);
    if (branches.length === 0 || branches.length > 20) continue;

    const nextBranches = branches.map(br => {
      const trimmed = br.trim();
      if (side === 'before') {
        if (trimmed.startsWith(optPat) || trimmed.startsWith(esc)) return trimmed;
        return insertPrefixIntoBranch(trimmed, optPat);
      }
      if (trimmed.endsWith(optPat) || trimmed.endsWith(esc)) return trimmed;
      return insertSuffixIntoBranch(trimmed, optPat);
    });

    const nextFindRegex = `/${nextBranches.join('|')}/${parsed.flags}`;
    if (nextFindRegex === r.findRegex || seen.has(`${r.name}\0${nextFindRegex}`)) continue;
    const check = parseRulePattern(nextFindRegex, true);
    if (!check.ok) continue;

    seen.add(`${r.name}\0${nextFindRegex}`);
    const combinedDisplay = side === 'before' ? `${oldPart}${r.replaceString}` : `${r.replaceString}${oldPart}`;
    results.push({
      ruleName: r.name,
      side,
      replaceString: r.replaceString,
      combinedDisplay,
      label:
        side === 'before'
          ? `源头治本：升级「${r.name}」吸收前缀「${oldPart}」（防拼出“${combinedDisplay}”）`
          : `源头治本：升级「${r.name}」吸收后缀「${oldPart}」（防拼出“${combinedDisplay}”）`,
      nextFindRegex
    });
  }
  return results;
}

/**
 * 针对未命中现有内置规则的差异，自动结合上下文生成带防误杀约束的自定义规则候选。
 * 铁律：当 oldPart 为单字或 newPart 为空（删字）时，绝不生成裸单字/裸删空规则。
 */
export function buildContextualNewRuleSuggestions(oldPart, newPart, ctxBefore, ctxAfter, rules = []) {
  if (!oldPart || oldPart === newPart) return [];

  const mistWindow = ctxBefore + oldPart + ctxAfter;
  const expWindow = ctxBefore + newPart + ctxAfter;
  const requiresContext = oldPart.length <= 1 || newPart === '';

  const nearPrev2 = (/[\u4e00-\u9fa5A-Za-z0-9]{1,2}$/.exec(ctxBefore) || [''])[0];
  const nearPrev1 = nearPrev2.slice(-1);
  let nearNext2 = (/^[\u4e00-\u9fa5A-Za-z0-9]{1,2}/.exec(ctxAfter) || [''])[0];
  const nearNext1 = nearNext2.slice(0, 1);

  // 若紧跟在后面的是某条内置规则的更长替换词，保留完整词作为后锚点
  for (const r of rules) {
    if (r.replaceString && r.replaceString.length > nearNext2.length && r.replaceString.length <= 4 && ctxAfter.startsWith(r.replaceString)) {
      nearNext2 = r.replaceString;
    }
  }

  const suggestions = [];
  const seen = new Set();

  const addCand = ({ id, label, name, find, replace, isRegex }) => {
    const key = `${isRegex ? 'R' : 'T'}\0${find}\0${replace}`;
    if (seen.has(key)) return;
    const parsed = parseRulePattern(find, isRegex);
    if (!parsed.ok) return;
    parsed.re.lastIndex = 0;
    const out = mistWindow.replace(parsed.re, replace);
    if (out !== expWindow) return;
    seen.add(key);
    suggestions.push({ id, label, name, find, replace, isRegex });
  };

  const escOld = escapeRegExp(oldPart);
  const weakParticles = new Set(['的', '了', '着', '在', '是', '也', '就', '都', '还', '很', '把', '被']);

  // 1. 优先后向整词绑定（如 老 + 老板 -> 老老板 → 老板，叠字/修饰词场景零误杀）
  if (nearNext2) {
    const wholeFind = `${oldPart}${nearNext2}`;
    const wholeRep = `${newPart}${nearNext2}`;
    addCand({
      id: 'whole-after',
      label: `推荐 · 整词定向替换（防误杀其他「${oldPart}」）：${wholeFind} → ${wholeRep || '空'}`,
      name: `${wholeFind}→${wholeRep || '空'}`,
      find: wholeFind,
      replace: wholeRep,
      isRegex: false
    });
    if (nearNext1 && nearNext1 !== nearNext2 && !weakParticles.has(nearNext1)) {
      const wholeFind1 = `${oldPart}${nearNext1}`;
      const wholeRep1 = `${newPart}${nearNext1}`;
      addCand({
        id: 'whole-after-1',
        label: `整词定向替换：${wholeFind1} → ${wholeRep1 || '空'}`,
        name: `${wholeFind1}→${wholeRep1 || '空'}`,
        find: wholeFind1,
        replace: wholeRep1,
        isRegex: false
      });
    }
    addCand({
      id: 'lookahead',
      label: `环视限定（仅当紧接「${nearNext2}」时生效）`,
      name: `仅「${nearNext2}」前：${oldPart}→${newPart || '空'}`,
      find: `/${escOld}(?=${escapeRegExp(nearNext2)})/g`,
      replace: newPart,
      isRegex: true
    });
  }

  // 2. 前向整词绑定与正向后顾（避开纯虚词结尾，或在无后向锚点时兜底）
  if (nearPrev2 && (!weakParticles.has(nearPrev1) || !nearNext2)) {
    if (nearPrev1 && nearPrev1 !== nearPrev2 && !weakParticles.has(nearPrev1)) {
      const wholeFind1 = `${nearPrev1}${oldPart}`;
      const wholeRep1 = `${nearPrev1}${newPart}`;
      addCand({
        id: 'whole-before-1',
        label: `前向整词绑定：${wholeFind1} → ${wholeRep1 || '空'}`,
        name: `${wholeFind1}→${wholeRep1 || '空'}`,
        find: wholeFind1,
        replace: wholeRep1,
        isRegex: false
      });
    }
    const wholeFind = `${nearPrev2}${oldPart}`;
    const wholeRep = `${nearPrev2}${newPart}`;
    addCand({
      id: 'whole-before',
      label: `前向整词绑定：${wholeFind} → ${wholeRep || '空'}`,
      name: `${wholeFind}→${wholeRep || '空'}`,
      find: wholeFind,
      replace: wholeRep,
      isRegex: false
    });
    addCand({
      id: 'lookbehind',
      label: `环视限定（仅当紧跟「${nearPrev2}」后生效）`,
      name: `仅「${nearPrev2}」后：${oldPart}→${newPart || '空'}`,
      find: `/(?<=${escapeRegExp(nearPrev2)})${escOld}/g`,
      replace: newPart,
      isRegex: true
    });
  }

  // 3. 双边最窄约束（前后各 1 字）
  if (nearPrev1 && nearNext1) {
    addCand({
      id: 'both-lookaround',
      label: `最窄双边环视（仅「${nearPrev1}…${nearNext1}」之间生效）`,
      name: `「${nearPrev1}${oldPart}${nearNext1}」局部修正：${oldPart}→${newPart || '空'}`,
      find: `/(?<=${escapeRegExp(nearPrev1)})${escOld}(?=${escapeRegExp(nearNext1)})/g`,
      replace: newPart,
      isRegex: true
    });
  }

  // 4. 仅当非单字且非删空时，才允许直接整词替换（例如新发现的双字古风词）
  if (!requiresContext) {
    addCand({
      id: 'direct-word',
      label: `全局替换整词：${oldPart} → ${newPart}`,
      name: `${oldPart}→${newPart}`,
      find: oldPart,
      replace: newPart,
      isRegex: false
    });
  }

  return suggestions;
}

/**
 * 对比“误杀后的正文”与“用户修正后的期望正文”，定位命中规则并产出排除环视补丁、
 * 源头拼接治本建议及带安全上下文约束的新规则建议。
 */
export function analyzeMistakeDiff(mistakenText, expectedText, userConfig = DEFAULT_CONFIG) {
  if (!mistakenText || !expectedText || mistakenText === expectedText) {
    return { hunks: [] };
  }

  const cfg = normalizeConfig(userConfig);
  const rules = getEffectiveBuiltinList(cfg);
  const segs = buildInlineDiffSegments(mistakenText, expectedText);
  const diffSegs = segs.filter(s => s && s.type !== 'same').slice(0, 20);
  if (diffSegs.length === 0) {
    return { hunks: [] };
  }

  const hunks = [];
  for (const seg of diffSegs) {
    let oldStart = seg.oldStart;
    let oldEnd = seg.oldEnd;
    let newStart = seg.newStart;
    let newEnd = seg.newEnd;
    let oldPart = mistakenText.slice(oldStart, oldEnd);
    const newPart = expectedText.slice(newStart, newEnd);

    // 若用户删除了叠字中的一个（如“老老板→老板”），向左对齐到叠字首位
    if (newPart === '' && oldPart.length > 0) {
      while (oldStart >= oldPart.length && mistakenText.slice(oldStart - oldPart.length, oldStart) === oldPart) {
        oldStart -= oldPart.length;
        oldEnd -= oldPart.length;
        newStart -= oldPart.length;
        newEnd -= oldPart.length;
      }
      oldPart = mistakenText.slice(oldStart, oldEnd);
    }

    const ctxBeforeExp = expectedText.slice(Math.max(0, newStart - 10), newStart);
    const ctxAfterExp = expectedText.slice(newEnd, Math.min(expectedText.length, newEnd + 10));
    const fullWindow = ctxBeforeExp + newPart + ctxAfterExp;
    const partStart = ctxBeforeExp.length;
    const partEnd = partStart + newPart.length;

    const ctxBeforeOld = mistakenText.slice(Math.max(0, oldStart - 10), oldStart);
    const ctxAfterOld = mistakenText.slice(oldEnd, Math.min(mistakenText.length, oldEnd + 10));

    const hitRules = [];
    if (newPart) {
      for (const r of rules) {
        r.re.lastIndex = 0;
        let m;
        while ((m = r.re.exec(fullWindow)) !== null) {
          if (m[0] === '') {
            r.re.lastIndex++;
            continue;
          }
          const mStart = m.index;
          const mEnd = m.index + m[0].length;
          if (mEnd > partStart && mStart < partEnd) {
            const beforeSlice = fullWindow.slice(0, mStart);
            const afterSlice = fullWindow.slice(mEnd);
            const suggestions = buildExclusionPatchOptions(r, m[0], beforeSlice, afterSlice);
            hitRules.push({
              source: 'builtin',
              ruleName: r.name,
              file: r.file,
              findRegex: r.findRegex,
              replaceString: r.replaceString,
              matchedText: m[0],
              whitelistCandidate: `${beforeSlice.slice(-1)}${m[0]}${afterSlice.slice(0, 1)}`.trim() || m[0],
              suggestions
            });
            break;
          }
        }
      }

      if (cfg.customEnabled !== false) {
        for (const entry of iterCustomRules(cfg, { enabledOnly: true })) {
          const cr = entry.rule;
          if (!cr || !cr.enabled) continue;
          const parsed = parseRulePattern(cr.find, Boolean(cr.isRegex));
          if (!parsed.ok) continue;
          parsed.re.lastIndex = 0;
          let m;
          while ((m = parsed.re.exec(fullWindow)) !== null) {
            if (m[0] === '') {
              parsed.re.lastIndex++;
              continue;
            }
            const mStart = m.index;
            const mEnd = m.index + m[0].length;
            if (mEnd > partStart && mStart < partEnd) {
              const beforeSlice = fullWindow.slice(0, mStart);
              const afterSlice = fullWindow.slice(mEnd);
              const canPatch = canAppendCustomNegativeLookaround(cr);
              const suggestions = canPatch
                ? buildExclusionPatchOptions({ ...cr, isCustom: true }, m[0], beforeSlice, afterSlice)
                : [];
              hitRules.push({
                source: 'custom',
                ruleId: cr.id,
                schemeId: entry.schemeId,
                schemeName: entry.schemeName,
                ruleName: cr.name,
                file: 'custom',
                findRegex: cr.find,
                replaceString: cr.replace,
                isRegex: Boolean(cr.isRegex),
                canPatchExclusion: canPatch,
                matchedText: m[0],
                whitelistCandidate: `${beforeSlice.slice(-1)}${m[0]}${afterSlice.slice(0, 1)}`.trim() || m[0],
                suggestions
              });
              break;
            }
          }
        }
      }
    }

    const adjacentSourceRules = buildAdjacentSourceSuggestions(oldPart, newPart, ctxBeforeOld, ctxAfterOld, rules);
    const newRuleSuggestions = buildContextualNewRuleSuggestions(oldPart, newPart, ctxBeforeOld, ctxAfterOld, rules);

    hunks.push({
      oldPart,
      newPart,
      ctxBefore: ctxBeforeOld,
      ctxAfter: ctxAfterOld,
      hitRules,
      adjacentSourceRules,
      newRuleSuggestions
    });
  }

  return { hunks };
}

export function extractAiRuleGroupMeta(rule) {
  if (!rule || typeof rule !== 'object') return null;
  const name = String(rule.name ?? '').trim();
  if (!name.startsWith('[AI]')) return null;
  const rep = String(rule.replace ?? '');
  const replaceLabel = rep === '' ? '（删空）' : rep;
  const tailMatch = /：([^：→\r\n]{1,12})→([^→\r\n]*)$/.exec(name);
  let coreWord = tailMatch ? tailMatch[1].trim() : '';
  if (!coreWord && !rule.isRegex) {
    coreWord = String(rule.find ?? '').trim();
  }
  if (!coreWord) {
    const rawTail = name.replace(/^\[AI\]\s*/, '');
    const arrowMatch = /^([^→\r\n]{1,12})→/.exec(rawTail);
    if (arrowMatch) coreWord = arrowMatch[1].trim();
  }
  if (!coreWord) return null;
  return {
    isAi: true,
    coreWord,
    replaceLabel,
    groupKey: `${encodeURIComponent(coreWord)}|${encodeURIComponent(rep)}`
  };
}

export function groupCustomRulesForDisplay(rules) {
  const list = Array.isArray(rules) ? rules : [];
  const groupMap = new Map();
  const tagged = list.map(item => {
    const meta = extractAiRuleGroupMeta(item);
    if (meta) {
      if (!groupMap.has(meta.groupKey)) {
        groupMap.set(meta.groupKey, { meta, items: [] });
      }
      groupMap.get(meta.groupKey).items.push(item);
    }
    return { item, meta };
  });

  const emittedGroups = new Set();
  const result = [];
  for (const entry of tagged) {
    if (entry.meta) {
      const grp = groupMap.get(entry.meta.groupKey);
      if (grp && grp.items.length >= 2) {
        if (!emittedGroups.has(entry.meta.groupKey)) {
          emittedGroups.add(entry.meta.groupKey);
          const enabledCount = grp.items.filter(x => x.enabled).length;
          result.push({
            type: 'group',
            groupKey: entry.meta.groupKey,
            coreWord: grp.meta.coreWord,
            replaceLabel: grp.meta.replaceLabel,
            items: grp.items,
            enabledCount,
            totalCount: grp.items.length
          });
        }
        continue;
      }
    }
    result.push({ type: 'single', item: entry.item });
  }
  return result;
}

