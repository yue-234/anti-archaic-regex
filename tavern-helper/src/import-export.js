// 配置导出、人类可读规则解释、导入差异预览与合并导入

import {
  SCRIPT_VERSION,
  RULE_COUNT,
  CONFIG_SCHEMA,
  DEFAULT_CONFIG,
  MAX_RULE_HISTORY,
  BUILTIN_MAP,
  BUILTIN_BY_FILE,
  makeRuleId,
  normalizeSchemeName,
  normalizeSchemeNameKey
} from './constants.js';
import {
  normalizeCustomRule,
  normalizeConfig
} from './config.js';

/**
 * 导出当前配置为可分享 JSON 对象。
 */
export function exportConfigData(userConfig) {
  const cfg = normalizeConfig(userConfig);
  return {
    schema: CONFIG_SCHEMA,
    exportedAt: new Date().toISOString(),
    scriptVersion: SCRIPT_VERSION,
    ruleCount: RULE_COUNT,
    config: cfg
  };
}

function parseIncomingPayload(rawInput) {
  let parsedObj;
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.replace(/^\uFEFF/, '').trim();
    if (!trimmed) throw new Error('导入内容为空');
    try {
      parsedObj = JSON.parse(trimmed);
    } catch (e) {
      throw new Error(`JSON 解析失败: ${e.message}`);
    }
  } else {
    parsedObj = rawInput;
  }

  if (!parsedObj || typeof parsedObj !== 'object' || Array.isArray(parsedObj)) {
    throw new Error('导入内容必须是 JSON 对象');
  }

  if (parsedObj.schema === CONFIG_SCHEMA && parsedObj.config && typeof parsedObj.config === 'object') {
    return { sourceKind: 'helper-config', incomingPartial: parsedObj.config };
  }

  if (parsedObj.schema === 'anti-archaic-patch-v1') {
    const disabledRules = [];
    const ruleOverrides = {};
    const customRules = [];

    const ovMap = parsedObj.overrides && typeof parsedObj.overrides === 'object' ? parsedObj.overrides : {};
    for (const [file, ov] of Object.entries(ovMap)) {
      if (!ov || typeof ov !== 'object') continue;
      const byFile = BUILTIN_BY_FILE.get(file);
      const name = byFile ? byFile.name : String(ov.scriptName || file.replace(/^regex-/, '').replace(/\.json$/, ''));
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
        name: cr.scriptName || file.replace(/^regex-/, '').replace(/\.json$/, ''),
        find: cr.findRegex,
        replace: cr.replaceString,
        isRegex: true,
        enabled: !cr.disabled
      });
      if (norm) customRules.push(norm);
    }

    return { sourceKind: 'studio-patch', incomingPartial: { disabledRules, ruleOverrides, customRules } };
  }

  const otherConfigKeys = [
    'whitelist',
    'excludeBlocks',
    'excludeVarKeys',
    'disabledRules',
    'ruleOverrides',
    'ruleHistory',
    'customRules',
    'defaultSchemeEnabled',
    'enabled',
    'builtinEnabled',
    'customEnabled',
    'protectCodeAndTags',
    'skipThinkBlock',
    'handleSwipe',
    'showToast',
    'showCapsule',
    'sanitizeVariables',
    'sanitizeChatVariables'
  ];
  const hasOtherConfigKey = otherConfigKeys.some(k => k in parsedObj);
  if (hasOtherConfigKey || 'customSchemes' in parsedObj) {
    const isSingleSchemePack = !hasOtherConfigKey && Array.isArray(parsedObj.customSchemes);
    return { sourceKind: isSingleSchemePack ? 'scheme-pack' : 'helper-config', incomingPartial: parsedObj };
  }

  throw new Error('无法识别的配置文件格式（需要古法杀古风配置 JSON 或工作台分享补丁）');
}

/**
 * 导入前差异预览：列出新增/覆盖/冲突项，不修改当前配置。
 */
function splitTopLevelPipe(expr) {
  const parts = [];
  let cur = '';
  let depth = 0;
  let inClass = false;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '\\' && i + 1 < expr.length) {
      cur += ch + expr[i + 1];
      i++;
      continue;
    }
    if (ch === '[' && !inClass) {
      inClass = true;
      cur += ch;
      continue;
    }
    if (ch === ']' && inClass) {
      inClass = false;
      cur += ch;
      continue;
    }
    if (!inClass) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === '|' && depth === 0) {
        parts.push(cur);
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  parts.push(cur);
  return parts;
}

function expandSimpleExpr(raw, maxItems = 12) {
  const s = String(raw || '');
  if (!s) return { items: [], complex: false };
  const branches = splitTopLevelPipe(s);
  const out = [];
  let complex = false;

  const expandSeq = str => {
    let acc = [''];
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      let units = null;
      if (ch === '\\' && i + 1 < str.length) {
        const nxt = str[i + 1];
        if (/[dDsSwWbBpPk0-9]/.test(nxt)) {
          complex = true;
          return [];
        }
        units = [nxt];
        i++;
      } else if (ch === '[') {
        let j = i + 1;
        let cls = '';
        while (j < str.length && str[j] !== ']') {
          if (str[j] === '\\' && j + 1 < str.length) {
            cls += str[j + 1];
            j += 2;
          } else {
            cls += str[j];
            j++;
          }
        }
        if (j >= str.length || cls.startsWith('^') || cls.includes('-') || !cls) {
          complex = true;
          return [];
        }
        units = [...cls];
        i = j;
      } else if (ch === '(') {
        let depth = 1;
        let j = i + 1;
        let inCls = false;
        while (j < str.length && depth > 0) {
          if (str[j] === '\\') {
            j += 2;
            continue;
          }
          if (str[j] === '[' && !inCls) inCls = true;
          else if (str[j] === ']' && inCls) inCls = false;
          else if (!inCls) {
            if (str[j] === '(') depth++;
            else if (str[j] === ')') depth--;
          }
          j++;
        }
        if (depth !== 0) {
          complex = true;
          return [];
        }
        let inner = str.slice(i + 1, j - 1);
        if (inner.startsWith('?:')) inner = inner.slice(2);
        else if (inner.startsWith('?')) {
          complex = true;
          return [];
        }
        const sub = expandSimpleExpr(inner, maxItems);
        if (sub.complex || sub.items.length === 0) {
          complex = true;
          return [];
        }
        units = sub.items;
        i = j - 1;
      } else if (/[*+{}.^$]/.test(ch)) {
        complex = true;
        return [];
      } else {
        units = [ch];
      }

      const optional = i + 1 < str.length && str[i + 1] === '?';
      if (optional) i++;

      const nextAcc = [];
      for (const prefix of acc) {
        if (optional) nextAcc.push(prefix);
        for (const u of units) {
          nextAcc.push(prefix + u);
          if (nextAcc.length > maxItems) {
            complex = true;
            return [];
          }
        }
      }
      acc = nextAcc;
    }
    return acc;
  };

  for (const br of branches) {
    const expanded = expandSeq(br);
    if (complex) return { items: [], complex: true };
    for (const item of expanded) {
      if (item && !out.includes(item)) out.push(item);
      if (out.length > maxItems) return { items: out.slice(0, maxItems), complex: true };
    }
  }
  return { items: out, complex };
}

function parseHumanRuleInfo(findRaw, replaceRaw = '', isRegex = true) {
  const replaceStr = typeof replaceRaw === 'string' ? replaceRaw : '';
  if (!isRegex) {
    const literal = String(findRaw || '');
    return {
      cores: literal ? [literal] : [],
      exemptions: [],
      negBehind: [],
      negAhead: [],
      replaceString: replaceStr,
      complex: false
    };
  }

  let source = String(findRaw || '').trim();
  if (source.startsWith('/') && source.lastIndexOf('/') > 0) {
    source = source.slice(1, source.lastIndexOf('/'));
  }

  const branches = splitTopLevelPipe(source);
  const allCores = [];
  const allExemptions = [];
  const allNegBehind = [];
  const allNegAhead = [];
  let hasComplex = false;

  const pushUnique = (arr, vals) => {
    for (const v of vals) {
      if (v && !arr.includes(v)) arr.push(v);
    }
  };

  for (const br of branches) {
    const negBehind = [];
    const negAhead = [];
    const posBehind = [];
    const posAhead = [];
    let coreBuf = '';
    let i = 0;

    while (i < br.length) {
      if (br[i] === '\\' && i + 1 < br.length) {
        coreBuf += br[i] + br[i + 1];
        i += 2;
        continue;
      }
      if (br[i] === '(' && br[i + 1] === '?') {
        const tag = br.slice(i, i + 4);
        const tag3 = br.slice(i, i + 3);
        let kind = '';
        let offset = 0;
        if (tag === '(?<!') {
          kind = 'negBehind';
          offset = 4;
        } else if (tag === '(?<=') {
          kind = 'posBehind';
          offset = 4;
        } else if (tag3 === '(?!') {
          kind = 'negAhead';
          offset = 3;
        } else if (tag3 === '(?=') {
          kind = 'posAhead';
          offset = 3;
        }
        if (kind) {
          let depth = 1;
          let j = i + offset;
          let inCls = false;
          while (j < br.length && depth > 0) {
            if (br[j] === '\\') {
              j += 2;
              continue;
            }
            if (br[j] === '[' && !inCls) inCls = true;
            else if (br[j] === ']' && inCls) inCls = false;
            else if (!inCls) {
              if (br[j] === '(') depth++;
              else if (br[j] === ')') depth--;
            }
            j++;
          }
          if (depth === 0) {
            const inner = br.slice(i + offset, j - 1);
            const exp = expandSimpleExpr(inner, 10);
            if (exp.complex || exp.items.length === 0) {
              hasComplex = true;
            } else {
              if (kind === 'negBehind') pushUnique(negBehind, exp.items);
              else if (kind === 'negAhead') pushUnique(negAhead, exp.items);
              else if (kind === 'posBehind') pushUnique(posBehind, exp.items);
              else if (kind === 'posAhead') pushUnique(posAhead, exp.items);
            }
            i = j;
            continue;
          }
        }
      }
      coreBuf += br[i];
      i++;
    }

    const coreExp = expandSimpleExpr(coreBuf, 10);
    if (coreExp.complex) hasComplex = true;

    const effectiveCores = [];
    if (coreExp.items.length > 0) {
      if (posBehind.length > 0 || posAhead.length > 0) {
        const preList = posBehind.length > 0 ? posBehind : [''];
        const sufList = posAhead.length > 0 ? posAhead : [''];
        for (const p of preList) {
          for (const c of coreExp.items) {
            for (const s of sufList) {
              pushUnique(effectiveCores, [p + c + s]);
            }
          }
        }
      } else {
        pushUnique(effectiveCores, coreExp.items);
      }
    }

    pushUnique(allCores, effectiveCores);
    pushUnique(allNegBehind, negBehind);
    pushUnique(allNegAhead, negAhead);

    // 组合生成普通人一眼看懂的完整放行词示例（如 (?<!即)便是 -> 即便是，(?<!午后)茶(?=会) -> 午后茶会）
    if (effectiveCores.length > 0 && effectiveCores.length <= 4) {
      for (const nb of negBehind) {
        for (const c of effectiveCores) pushUnique(allExemptions, [nb + c]);
      }
      for (const na of negAhead) {
        for (const c of effectiveCores) pushUnique(allExemptions, [c + na]);
      }
    }
  }

  return {
    cores: allCores,
    exemptions: allExemptions,
    negBehind: allNegBehind,
    negAhead: allNegAhead,
    replaceString: replaceStr,
    complex: hasComplex
  };
}

function formatQuotedList(items, maxShow = 6) {
  if (!Array.isArray(items) || items.length === 0) return '';
  const shown = items.slice(0, maxShow).map(x => `「${x}」`).join('、');
  return items.length > maxShow ? `${shown} 等 ${items.length} 项` : shown;
}

/**
 * 将单条规则（内置或自定义）翻译为普通玩家一眼能看懂的自然语言摘要。
 */
export function describeRuleHuman(rule) {
  if (!rule || typeof rule !== 'object') return { headline: '自定义规则', notes: [] };
  const findRaw = rule.findRegex ?? rule.find ?? '';
  const replaceRaw = rule.replaceString ?? rule.replace ?? '';
  const isRegex = rule.isRegex !== undefined ? Boolean(rule.isRegex) : String(findRaw).startsWith('/');
  const info = parseHumanRuleInfo(findRaw, replaceRaw, isRegex);

  let headline = '';
  if (info.cores.length > 0 && info.cores.length <= 6 && !info.complex) {
    const targetText = formatQuotedList(info.cores, 4);
    headline = info.replaceString === '' ? `自动删去 ${targetText}` : `把 ${targetText} 替换为「${info.replaceString}」`;
  } else {
    headline =
      info.replaceString === ''
        ? '按匹配条件自动删去命中的片段'
        : `按匹配条件将命中片段替换为「${info.replaceString}」`;
  }

  const notes = [];
  if (info.exemptions.length > 0) {
    notes.push(`自动放行 ${formatQuotedList(info.exemptions, 6)}（命中时原样保留，不误杀）`);
  } else {
    if (info.negBehind.length > 0) notes.push(`前面紧邻 ${formatQuotedList(info.negBehind, 6)} 时不替换`);
    if (info.negAhead.length > 0) notes.push(`后面紧邻 ${formatQuotedList(info.negAhead, 6)} 时不替换`);
  }

  return { headline, notes };
}

/**
 * 将「旧规则 → 新规则」的技术正则差异翻译成大白话变更清单（如：新增放行「即便是」、替换结果改为「老板」）。
 */
export function describeRuleDiffHuman(oldRule, newRule) {
  const newInfo = parseHumanRuleInfo(
    newRule?.findRegex ?? newRule?.find ?? '',
    newRule?.replaceString ?? newRule?.replace ?? '',
    true
  );
  if (!oldRule) {
    const desc = describeRuleHuman(newRule);
    return [desc.headline, ...desc.notes];
  }
  const oldInfo = parseHumanRuleInfo(
    oldRule?.findRegex ?? oldRule?.find ?? '',
    oldRule?.replaceString ?? oldRule?.replace ?? '',
    true
  );

  const changes = [];

  // 1. 放行词（环视排除）增减 —— 误杀修复最常见场景
  const addedEx = newInfo.exemptions.filter(x => !oldInfo.exemptions.includes(x));
  const removedEx = oldInfo.exemptions.filter(x => !newInfo.exemptions.includes(x));
  if (addedEx.length > 0) {
    changes.push(`新增放行 ${formatQuotedList(addedEx, 6)}（遇到这些词原样保留，不再误杀）`);
  }
  if (removedEx.length > 0) {
    changes.push(`取消放行 ${formatQuotedList(removedEx, 6)}（之后会重新参与替换）`);
  }

  if (addedEx.length === 0 && removedEx.length === 0) {
    const addedNB = newInfo.negBehind.filter(x => !oldInfo.negBehind.includes(x));
    const removedNB = oldInfo.negBehind.filter(x => !newInfo.negBehind.includes(x));
    const addedNA = newInfo.negAhead.filter(x => !oldInfo.negAhead.includes(x));
    const removedNA = oldInfo.negAhead.filter(x => !newInfo.negAhead.includes(x));
    if (addedNB.length > 0) changes.push(`新增前置保护：前面带 ${formatQuotedList(addedNB, 6)} 时不再误杀`);
    if (removedNB.length > 0) changes.push(`移除前置保护：${formatQuotedList(removedNB, 6)}`);
    if (addedNA.length > 0) changes.push(`新增后置保护：后面跟 ${formatQuotedList(addedNA, 6)} 时不再误杀`);
    if (removedNA.length > 0) changes.push(`移除后置保护：${formatQuotedList(removedNA, 6)}`);
  }

  // 2. 替换目标词变更
  if (oldInfo.replaceString !== newInfo.replaceString) {
    const fromLabel = oldInfo.replaceString === '' ? '直接删除' : `「${oldInfo.replaceString}」`;
    const toLabel = newInfo.replaceString === '' ? '直接删除' : `「${newInfo.replaceString}」`;
    changes.push(`替换结果改为：${fromLabel} → ${toLabel}`);
  }

  // 3. 拦截核心词增减
  if (!oldInfo.complex && !newInfo.complex) {
    const addedCores = newInfo.cores.filter(x => !oldInfo.cores.includes(x));
    const removedCores = oldInfo.cores.filter(x => !newInfo.cores.includes(x));
    if (addedCores.length > 0) changes.push(`新增拦截词：${formatQuotedList(addedCores, 6)}`);
    if (removedCores.length > 0) changes.push(`不再拦截：${formatQuotedList(removedCores, 6)}`);
  }

  if (changes.length === 0) {
    changes.push('调整了规则的匹配条件（点击下方「查看正则细节」可核对具体表达式）');
  }
  return changes;
}

export function previewImportConfigData(rawInput, currentConfig = DEFAULT_CONFIG, options = {}) {
  const mode = options.mode === 'replace' ? 'replace' : 'merge';
  const { sourceKind, incomingPartial } = parseIncomingPayload(rawInput);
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

  const curWl = new Set(cur.whitelist);
  const addedWhitelist = incoming.whitelist.filter(w => !curWl.has(w));
  const removedWhitelist = mode === 'replace' ? cur.whitelist.filter(w => !incoming.whitelist.includes(w)) : [];

  const curExBlocks = new Set(cur.excludeBlocks);
  const addedExcludeBlocks = incoming.excludeBlocks.filter(x => !curExBlocks.has(x));
  const removedExcludeBlocks =
    mode === 'replace' ? cur.excludeBlocks.filter(x => !incoming.excludeBlocks.includes(x)) : [];

  const curExVars = new Set(cur.excludeVarKeys);
  const addedExcludeVarKeys = incoming.excludeVarKeys.filter(x => !curExVars.has(x));
  const removedExcludeVarKeys =
    mode === 'replace' ? cur.excludeVarKeys.filter(x => !incoming.excludeVarKeys.includes(x)) : [];

  const curDis = new Set(cur.disabledRules);
  const incDis = new Set(incoming.disabledRules);
  const addedDisabled = incoming.disabledRules.filter(d => !curDis.has(d));
  const removedDisabled = mode === 'replace' ? cur.disabledRules.filter(d => !incDis.has(d)) : [];

  const overrideChanges = [];
  const conflicts = [];
  for (const [name, incOv] of Object.entries(incoming.ruleOverrides)) {
    const localOv = cur.ruleOverrides[name];
    const base = BUILTIN_MAP.get(name);
    if (!localOv) {
      overrideChanges.push({
        kind: 'add',
        name,
        base: base ? { findRegex: base.findRegex, replaceString: base.replaceString } : null,
        incoming: incOv
      });
    } else if (localOv.findRegex !== incOv.findRegex || localOv.replaceString !== incOv.replaceString) {
      conflicts.push({ kind: 'override-conflict', name, local: localOv, incoming: incOv });
      overrideChanges.push({ kind: 'overwrite', name, local: localOv, incoming: incOv });
    }
  }
  const removedOverrides =
    mode === 'replace'
      ? Object.entries(cur.ruleOverrides)
          .filter(([name]) => !Object.prototype.hasOwnProperty.call(incoming.ruleOverrides, name))
          .map(([name, ov]) => ({ name, local: ov }))
      : [];

  const keyOf = r => `${r.isRegex ? 'R' : 'T'}\0${r.find}\0${r.replace}`;
  const diffRuleLists = (curList, incList) => {
    const curMap = new Map(curList.map(r => [keyOf(r), r]));
    const incKeys = new Set(incList.map(r => keyOf(r)));
    const added = [];
    const updated = [];
    for (const r of incList) {
      const k = keyOf(r);
      if (!curMap.has(k)) {
        added.push(r);
      } else {
        const prev = curMap.get(k);
        if (prev.name !== r.name || prev.enabled !== r.enabled) {
          updated.push({ local: prev, incoming: r });
        }
      }
    }
    const removed = mode === 'replace' ? curList.filter(r => !incKeys.has(keyOf(r))) : [];
    return { added, updated, removed };
  };

  const defDiff = diffRuleLists(cur.customRules, incoming.customRules);
  const addedCustom = defDiff.added;
  const updatedCustom = defDiff.updated;
  const removedCustom = defDiff.removed;

  const result = importConfigData(rawInput, cur, { mode });
  const nextSchemesByKey = new Map(result.config.customSchemes.map(s => [normalizeSchemeNameKey(s.name), s]));
  const curSchemesByKey = new Map(cur.customSchemes.map(s => [normalizeSchemeNameKey(s.name), s]));
  const incSchemeKeys = new Set(incoming.customSchemes.map(s => normalizeSchemeNameKey(s.name)));
  const addedSchemes = [];
  const updatedSchemes = [];
  for (const incScheme of incoming.customSchemes) {
    const sk = normalizeSchemeNameKey(incScheme.name);
    const prevScheme = curSchemesByKey.get(sk);
    const nextScheme = nextSchemesByKey.get(sk);
    if (!prevScheme) {
      addedSchemes.push({ scheme: nextScheme || incScheme, rules: (nextScheme || incScheme).rules });
      continue;
    }
    const nextEnabled = nextScheme ? Boolean(nextScheme.enabled) : Boolean(incScheme.enabled);
    const rDiff = diffRuleLists(prevScheme.rules, incScheme.rules);
    const changed =
      prevScheme.name !== incScheme.name ||
      prevScheme.enabled !== nextEnabled ||
      rDiff.added.length > 0 ||
      rDiff.updated.length > 0 ||
      rDiff.removed.length > 0;
    if (changed) {
      updatedSchemes.push({
        id: prevScheme.id,
        localName: prevScheme.name,
        incomingName: incScheme.name,
        enabledFrom: prevScheme.enabled,
        enabledTo: nextEnabled,
        added: rDiff.added,
        updated: rDiff.updated,
        removed: rDiff.removed
      });
    }
  }
  const removedSchemes =
    mode === 'replace' ? cur.customSchemes.filter(s => !incSchemeKeys.has(normalizeSchemeNameKey(s.name))) : [];

  const flagLabels = [
    ['enabled', '启用自动杀古风'],
    ['builtinEnabled', '启用内置规则'],
    ['customEnabled', '启用自定义规则'],
    ['defaultSchemeEnabled', '启用「通用」方案'],
    ['protectCodeAndTags', '保护代码块与 HTML 标签'],
    ['handleSwipe', '切换 Swipe 自动处理'],
    ['skipThinkBlock', '跳过思考链（含常见思维链标签）'],
    ['showToast', '替换后弹出轻提示'],
    ['showCapsule', '后台运行状态悬浮胶囊'],
    ['sanitizeVariables', '同步净化楼层变量文本'],
    ['sanitizeChatVariables', '变量净化包含聊天级变量']
  ];
  const flagChanges = flagLabels
    .filter(([k]) => Boolean(cur[k]) !== Boolean(result.config[k]))
    .map(([key, label]) => ({ key, label, from: Boolean(cur[key]), to: Boolean(result.config[key]) }));

  return {
    sourceKind,
    mode,
    flagChanges,
    addedWhitelist,
    removedWhitelist,
    addedExcludeBlocks,
    removedExcludeBlocks,
    addedExcludeVarKeys,
    removedExcludeVarKeys,
    addedDisabled,
    removedDisabled,
    overrideChanges,
    removedOverrides,
    addedCustom,
    updatedCustom,
    removedCustom,
    addedSchemes,
    updatedSchemes,
    removedSchemes,
    conflicts,
    nextConfig: result.config,
    summary: result.summary
  };
}

/**
 * 解析并导入配置 JSON（支持本脚本 schema、纯 config 对象、单方案局部包以及工作台 anti-archaic-patch-v1 补丁包）。
 */
export function importConfigData(rawInput, currentConfig = DEFAULT_CONFIG, options = {}) {
  const mode = options.mode === 'replace' ? 'replace' : 'merge';
  const { sourceKind, incomingPartial } = parseIncomingPayload(rawInput);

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
    const keyOf = r => `${r.isRegex ? 'R' : 'T'}\0${r.find}\0${r.replace}`;
    const mergeRuleList = (localList, incList) => {
      const bySig = new Map();
      for (const r of localList) bySig.set(keyOf(r), r);
      for (const r of incList) {
        const k = keyOf(r);
        if (bySig.has(k)) {
          const prev = bySig.get(k);
          bySig.set(k, { ...prev, name: r.name, enabled: r.enabled });
        } else {
          bySig.set(k, r);
        }
      }
      return [...bySig.values()];
    };
    const mergedCustomRules = mergeRuleList(cur.customRules, incoming.customRules);

    const explicitSchemeEnabledByKey = new Map();
    if (Array.isArray(incomingPartial && incomingPartial.customSchemes)) {
      for (const raw of incomingPartial.customSchemes) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
        const nm = normalizeSchemeName(raw.name);
        if (nm && typeof raw.enabled === 'boolean') {
          explicitSchemeEnabledByKey.set(normalizeSchemeNameKey(nm), raw.enabled);
        }
      }
    }
    const mergedSchemes = cur.customSchemes.map(s => ({ ...s, rules: [...s.rules] }));
    const schemeIdxByKey = new Map(mergedSchemes.map((s, i) => [normalizeSchemeNameKey(s.name), i]));
    for (const incScheme of incoming.customSchemes) {
      const sk = normalizeSchemeNameKey(incScheme.name);
      if (schemeIdxByKey.has(sk)) {
        const idx = schemeIdxByKey.get(sk);
        const prev = mergedSchemes[idx];
        const nextEnabled =
          sourceKind === 'scheme-pack'
            ? prev.enabled
            : explicitSchemeEnabledByKey.has(sk)
              ? explicitSchemeEnabledByKey.get(sk)
              : prev.enabled;
        mergedSchemes[idx] = {
          ...prev,
          name: incScheme.name,
          enabled: nextEnabled,
          rules: mergeRuleList(prev.rules, incScheme.rules)
        };
      } else {
        schemeIdxByKey.set(sk, mergedSchemes.length);
        mergedSchemes.push({ ...incScheme, rules: [...incScheme.rules] });
      }
    }

    const mergedHistory = { ...cur.ruleHistory };
    for (const [name, list] of Object.entries(incoming.ruleHistory || {})) {
      const existing = mergedHistory[name] || [];
      mergedHistory[name] = [...existing, ...list].slice(0, MAX_RULE_HISTORY);
    }
    // 合并覆盖前将本地旧覆写压入历史栈，避免丢失
    for (const [name, incOv] of Object.entries(incoming.ruleOverrides)) {
      const localOv = cur.ruleOverrides[name];
      if (localOv && (localOv.findRegex !== incOv.findRegex || localOv.replaceString !== incOv.replaceString)) {
        const list = [...(mergedHistory[name] || [])];
        list.unshift({
          findRegex: localOv.findRegex,
          replaceString: localOv.replaceString,
          savedAt: new Date().toISOString(),
          note: '导入覆盖前备份'
        });
        mergedHistory[name] = list.slice(0, MAX_RULE_HISTORY);
      }
    }

    const pickBool = key =>
      sourceKind !== 'studio-patch' &&
      Object.prototype.hasOwnProperty.call(incomingPartial, key) &&
      typeof incomingPartial[key] === 'boolean'
        ? incoming[key]
        : cur[key];

    merged = normalizeConfig({
      enabled: pickBool('enabled'),
      builtinEnabled: pickBool('builtinEnabled'),
      customEnabled: pickBool('customEnabled'),
      defaultSchemeEnabled: pickBool('defaultSchemeEnabled'),
      protectCodeAndTags: pickBool('protectCodeAndTags'),
      skipThinkBlock: pickBool('skipThinkBlock'),
      handleSwipe: pickBool('handleSwipe'),
      showToast: pickBool('showToast'),
      showCapsule: pickBool('showCapsule'),
      sanitizeVariables: pickBool('sanitizeVariables'),
      sanitizeChatVariables: pickBool('sanitizeChatVariables'),
      whitelist: [...cur.whitelist, ...incoming.whitelist],
      excludeBlocks: [...cur.excludeBlocks, ...incoming.excludeBlocks],
      excludeVarKeys: [...cur.excludeVarKeys, ...incoming.excludeVarKeys],
      disabledRules: [...cur.disabledRules, ...incoming.disabledRules],
      ruleOverrides: { ...cur.ruleOverrides, ...incoming.ruleOverrides },
      ruleHistory: mergedHistory,
      customRules: mergedCustomRules,
      customSchemes: mergedSchemes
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
      customRuleCount: merged.customRules.length,
      schemeCount: merged.customSchemes.length
    }
  };
}

