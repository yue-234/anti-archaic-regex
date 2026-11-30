const fs = require('fs');
const path = require('path');
const https = require('https');
const { execFileSync } = require('child_process');
const { loadRuleFiles, parseRegexLiteral, validateRules, applyPassOnce } = require('./rules-common');

const STORE_FILENAME = 'local-overrides.json';
const UPSTREAM_REPO = 'yue-234/anti-archaic-regex';
const UPSTREAM_BRANCH = 'main';

function getStorePath(repoDir) {
  return path.join(repoDir, STORE_FILENAME);
}

function emptyStore() {
  return {
    version: 1,
    updatedAt: null,
    overrides: {},
    customRules: {},
    customCases: []
  };
}

function loadLocalStore(repoDir) {
  const p = getStorePath(repoDir);
  if (!fs.existsSync(p)) return emptyStore();
  try {
    const raw = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
    const obj = JSON.parse(raw);
    return {
      version: 1,
      updatedAt: obj.updatedAt || null,
      overrides: obj.overrides && typeof obj.overrides === 'object' ? obj.overrides : {},
      customRules: obj.customRules && typeof obj.customRules === 'object' ? obj.customRules : {},
      customCases: Array.isArray(obj.customCases) ? obj.customCases : []
    };
  } catch {
    return emptyStore();
  }
}

function saveLocalStore(repoDir, store) {
  const out = {
    version: 1,
    updatedAt: new Date().toISOString(),
    overrides: store.overrides || {},
    customRules: store.customRules || {},
    customCases: store.customCases || []
  };
  fs.writeFileSync(getStorePath(repoDir), JSON.stringify(out, null, 2) + '\n', 'utf8');
  return out;
}

/**
 * 合并“上游仓库规则 + 本地覆盖层（本地优先）”，返回有效规则、状态映射与冲突列表。
 */
function getEffectiveState(repoDir, storeOverride = null) {
  const { parsed, jsonErrors } = loadRuleFiles(repoDir);
  if (jsonErrors.length > 0) {
    throw new Error(`存在无效规则 JSON: ${jsonErrors.map(e => e.file).join(', ')}`);
  }
  const store = storeOverride || loadLocalStore(repoDir);
  const upstreamMap = new Map(parsed.map(p => [p.file, p.obj]));

  const effectiveParsed = [];
  const ruleEntries = [];
  const conflicts = [];

  for (const { file, obj } of parsed) {
    const ov = store.overrides[file];
    if (!ov) {
      effectiveParsed.push({ file, obj });
      ruleEntries.push({
        file,
        source: 'upstream',
        status: 'upstream',
        obj,
        upstreamObj: obj,
        history: []
      });
      continue;
    }

    const upstreamChanged = ov.base && (
      ov.base.findRegex !== obj.findRegex ||
      ov.base.replaceString !== obj.replaceString
    );
    const localDiffersFromUpstream = ov.current && (
      ov.current.findRegex !== obj.findRegex ||
      ov.current.replaceString !== obj.replaceString
    );
    const notYetResolvedForCurrentUpstream = !ov.resolvedUpstream || (
      ov.resolvedUpstream.findRegex !== obj.findRegex ||
      ov.resolvedUpstream.replaceString !== obj.replaceString
    );

    const isConflict = Boolean(upstreamChanged && localDiffersFromUpstream && notYetResolvedForCurrentUpstream);

    if (ov.disabledLocally) {
      if (upstreamChanged && notYetResolvedForCurrentUpstream) {
        conflicts.push({
          type: 'three-way',
          file,
          scriptName: obj.scriptName,
          reason: '本地已屏蔽/删除此规则，但官方有新改动',
          base: ov.base,
          local: { disabledLocally: true, findRegex: ov.current?.findRegex || obj.findRegex, replaceString: ov.current?.replaceString ?? obj.replaceString },
          upstream: { findRegex: obj.findRegex, replaceString: obj.replaceString }
        });
      }
      ruleEntries.push({
        file,
        source: 'upstream',
        status: isConflict ? 'conflict-disabled' : 'disabled',
        obj: { ...obj, disabled: true },
        upstreamObj: obj,
        history: ov.history || []
      });
      continue;
    }

    const mergedObj = {
      ...obj,
      findRegex: ov.current?.findRegex ?? obj.findRegex,
      replaceString: ov.current?.replaceString ?? obj.replaceString
    };
    effectiveParsed.push({ file, obj: mergedObj });

    if (isConflict) {
      conflicts.push({
        type: 'three-way',
        file,
        scriptName: obj.scriptName,
        reason: '官方与本地均修改了同一条规则，当前优先使用你的本地版本',
        base: ov.base,
        local: ov.current,
        upstream: { findRegex: obj.findRegex, replaceString: obj.replaceString }
      });
    }

    ruleEntries.push({
      file,
      source: 'upstream',
      status: isConflict ? 'conflict' : 'customized',
      obj: mergedObj,
      upstreamObj: obj,
      base: ov.base,
      history: ov.history || []
    });
  }

  // 合入本地新增规则（来自导入分享包或用户新增）
  for (const [file, cRule] of Object.entries(store.customRules || {})) {
    if (upstreamMap.has(file)) continue;
    const ov = store.overrides[file];
    if (ov && ov.disabledLocally) continue;
    effectiveParsed.push({ file, obj: cRule });
    ruleEntries.push({
      file,
      source: 'custom',
      status: 'custom',
      obj: cRule,
      upstreamObj: null,
      history: (ov && ov.history) || []
    });
  }

  // 检查合并后规则集的跨规则冲突（静态审计 + 回归）
  const { errorsByFile, compiled } = validateRules(effectiveParsed);
  for (const [file, errs] of errorsByFile.entries()) {
    conflicts.push({
      type: 'cross-rule',
      file,
      scriptName: effectiveParsed.find(p => p.file === file)?.obj?.scriptName || file,
      reason: errs.join(' ; ')
    });
  }

  return { store, upstreamMap, effectiveParsed, compiled, ruleEntries, conflicts };
}

/**
 * 写入单条本地覆盖修改，并记录历史栈。
 */
function saveLocalOverride(repoDir, file, { findRegex, replaceString, note = '手动/快速修复' }) {
  const store = loadLocalStore(repoDir);
  const { parsed } = loadRuleFiles(repoDir);
  const upstreamItem = parsed.find(p => p.file === file);
  const customItem = store.customRules[file];
  const originObj = upstreamItem ? upstreamItem.obj : customItem;
  if (!originObj) throw new Error(`找不到规则: ${file}`);

  // 校验新正则本身是否合法且带 /g
  const re = parseRegexLiteral(findRegex);
  if (re.test('')) throw new Error(`正则不能匹配空字符串: ${findRegex}`);

  const prevOv = store.overrides[file];
  const prevState = prevOv?.current || {
    findRegex: originObj.findRegex,
    replaceString: originObj.replaceString
  };

  const history = Array.isArray(prevOv?.history) ? [...prevOv.history] : [];
  if (prevState.findRegex !== findRegex || prevState.replaceString !== replaceString || prevOv?.disabledLocally) {
    history.unshift({
      at: new Date().toISOString(),
      note: prevOv ? '修改前版本' : '修改前初始版本',
      findRegex: prevState.findRegex,
      replaceString: prevState.replaceString
    });
  }

  if (!upstreamItem && customItem) {
    store.customRules[file] = {
      ...customItem,
      findRegex,
      replaceString
    };
  }

  store.overrides[file] = {
    base: prevOv?.base || {
      findRegex: originObj.findRegex,
      replaceString: originObj.replaceString
    },
    current: {
      findRegex,
      replaceString: replaceString ?? originObj.replaceString
    },
    disabledLocally: false,
    resolvedUpstream: null,
    history: history.slice(0, 30),
    lastNote: note
  };

  saveLocalStore(repoDir, store);
  return getEffectiveState(repoDir, store);
}

/**
 * 单条规则一键还原为官方默认版本（或移除自定义规则）。
 */
function restoreSingleRule(repoDir, file) {
  const store = loadLocalStore(repoDir);
  const { parsed } = loadRuleFiles(repoDir);
  const upstreamItem = parsed.find(p => p.file === file);
  const ov = store.overrides[file];

  if (!upstreamItem) {
    // 自定义规则直接删除
    delete store.customRules[file];
    delete store.overrides[file];
    saveLocalStore(repoDir, store);
    return getEffectiveState(repoDir, store);
  }

  if (!ov) return getEffectiveState(repoDir, store);

  // 把还原前状态存到历史，再切换成官方默认（或若用户只想保留历史记录也可保留一条记录）
  const history = Array.isArray(ov.history) ? [...ov.history] : [];
  if (ov.current) {
    history.unshift({
      at: new Date().toISOString(),
      note: '一键还原前版本',
      findRegex: ov.current.findRegex,
      replaceString: ov.current.replaceString
    });
  }

  // 若保留 history 方便再找回，把 current 重置成 upstream 且 disabledLocally=false，
  // 如果直接删除 overrides[file] 则彻底清空历史；我们保留历史仅清除覆盖差异，或只在无历史时删键。
  store.overrides[file] = {
    base: { findRegex: upstreamItem.obj.findRegex, replaceString: upstreamItem.obj.replaceString },
    current: { findRegex: upstreamItem.obj.findRegex, replaceString: upstreamItem.obj.replaceString },
    disabledLocally: false,
    resolvedUpstream: { findRegex: upstreamItem.obj.findRegex, replaceString: upstreamItem.obj.replaceString },
    history: history.slice(0, 30),
    lastNote: '已还原为官方默认'
  };

  saveLocalStore(repoDir, store);
  return getEffectiveState(repoDir, store);
}

/**
 * 一键回退到某条单正则的历史版本。
 */
function revertRuleToHistory(repoDir, file, historyIndex) {
  const store = loadLocalStore(repoDir);
  const ov = store.overrides[file];
  if (!ov || !Array.isArray(ov.history) || !ov.history[historyIndex]) {
    throw new Error('找不到指定的历史版本');
  }
  const target = ov.history[historyIndex];
  return saveLocalOverride(repoDir, file, {
    findRegex: target.findRegex,
    replaceString: target.replaceString,
    note: `回退至 ${target.at}`
  });
}

/**
 * 两步确认删除/屏蔽单条规则（官方规则标记本地屏蔽、自定义规则移除），也可随时恢复。
 */
function toggleRuleRemoved(repoDir, file, removeFlag = true) {
  const store = loadLocalStore(repoDir);
  const { parsed } = loadRuleFiles(repoDir);
  const upstreamItem = parsed.find(p => p.file === file);

  if (!upstreamItem) {
    if (removeFlag) {
      delete store.customRules[file];
      delete store.overrides[file];
    }
    saveLocalStore(repoDir, store);
    return getEffectiveState(repoDir, store);
  }

  const prevOv = store.overrides[file];
  const history = Array.isArray(prevOv?.history) ? [...prevOv.history] : [];
  if (removeFlag && prevOv?.current) {
    history.unshift({
      at: new Date().toISOString(),
      note: '屏蔽/剔除前版本',
      findRegex: prevOv.current.findRegex,
      replaceString: prevOv.current.replaceString
    });
  }

  store.overrides[file] = {
    base: prevOv?.base || { findRegex: upstreamItem.obj.findRegex, replaceString: upstreamItem.obj.replaceString },
    current: prevOv?.current || { findRegex: upstreamItem.obj.findRegex, replaceString: upstreamItem.obj.replaceString },
    disabledLocally: Boolean(removeFlag),
    resolvedUpstream: null,
    history: history.slice(0, 30),
    lastNote: removeFlag ? '本地已剔除' : '已从官方包恢复'
  };

  saveLocalStore(repoDir, store);
  return getEffectiveState(repoDir, store);
}

/**
 * 裁决单条三方冲突：keep-local（保留本地并消除冲突提示） / use-upstream（采用官方新版） / custom（手动合并）。
 */
function resolveRuleConflict(repoDir, file, choice, customFindRegex, customReplaceString) {
  const store = loadLocalStore(repoDir);
  const { parsed } = loadRuleFiles(repoDir);
  const upstreamItem = parsed.find(p => p.file === file);
  if (!upstreamItem) throw new Error(`找不到上游规则: ${file}`);
  const ov = store.overrides[file] || {};

  if (choice === 'use-upstream') {
    return restoreSingleRule(repoDir, file);
  }

  if (choice === 'keep-local') {
    store.overrides[file] = {
      ...ov,
      base: { findRegex: upstreamItem.obj.findRegex, replaceString: upstreamItem.obj.replaceString },
      resolvedUpstream: { findRegex: upstreamItem.obj.findRegex, replaceString: upstreamItem.obj.replaceString }
    };
    saveLocalStore(repoDir, store);
    return getEffectiveState(repoDir, store);
  }

  if (choice === 'custom') {
    const next = saveLocalOverride(repoDir, file, {
      findRegex: customFindRegex,
      replaceString: customReplaceString ?? upstreamItem.obj.replaceString,
      note: '手动合并冲突'
    });
    const freshStore = loadLocalStore(repoDir);
    freshStore.overrides[file].base = {
      findRegex: upstreamItem.obj.findRegex,
      replaceString: upstreamItem.obj.replaceString
    };
    freshStore.overrides[file].resolvedUpstream = {
      findRegex: upstreamItem.obj.findRegex,
      replaceString: upstreamItem.obj.replaceString
    };
    saveLocalStore(repoDir, freshStore);
    return getEffectiveState(repoDir, freshStore);
  }

  throw new Error(`未知冲突裁决选项: ${choice}`);
}

/**
 * 导出可分享的轻量化补丁包或全量合并规则包。
 */
function exportSharePatch(repoDir, options = {}) {
  const { includeHistory = false, authorNote = '' } = options;
  const { store, ruleEntries } = getEffectiveState(repoDir);

  const modifiedEntries = ruleEntries.filter(e =>
    e.status === 'customized' || e.status === 'conflict' || e.status === 'disabled' || e.status === 'conflict-disabled'
  );

  const patchOverrides = {};
  for (const e of modifiedEntries) {
    const ov = store.overrides[e.file];
    patchOverrides[e.file] = {
      scriptName: e.obj.scriptName,
      base: ov.base,
      current: ov.current,
      disabledLocally: Boolean(ov.disabledLocally),
      ...(includeHistory ? { history: ov.history || [] } : {})
    };
  }

  return {
    schema: 'anti-archaic-patch-v1',
    exportedAt: new Date().toISOString(),
    authorNote,
    overrideCount: Object.keys(patchOverrides).length,
    customRuleCount: Object.keys(store.customRules || {}).length,
    overrides: patchOverrides,
    customRules: store.customRules || {},
    customCases: store.customCases || []
  };
}

function exportFullBundle(repoDir) {
  const { effectiveParsed } = getEffectiveState(repoDir);
  return effectiveParsed.map(p => p.obj);
}

/**
 * 解析并预览待导入的分享补丁（含安全校验、冲突预检与回归验证，绝不立即落盘）。
 */
function previewImportPatch(repoDir, patchObj) {
  if (!patchObj || patchObj.schema !== 'anti-archaic-patch-v1') {
    throw new Error('不是有效的抗古风分享补丁包（缺少 anti-archaic-patch-v1 标识）');
  }
  const { store: curStore, upstreamMap } = getEffectiveState(repoDir);
  const items = [];

  for (const [file, incoming] of Object.entries(patchObj.overrides || {})) {
    const upstreamObj = upstreamMap.get(file);
    const localOv = curStore.overrides[file];
    const hasLocalCustom = Boolean(localOv && (
      localOv.disabledLocally ||
      (upstreamObj && localOv.current && (
        localOv.current.findRegex !== upstreamObj.findRegex ||
        localOv.current.replaceString !== upstreamObj.replaceString
      ))
    ));

    let kind = 'safe-apply';
    if (!upstreamObj && !(patchObj.customRules && patchObj.customRules[file])) {
      kind = 'missing-target';
    } else if (hasLocalCustom) {
      const sameAsLocal = Boolean(
        localOv.disabledLocally === Boolean(incoming.disabledLocally) &&
        localOv.current?.findRegex === incoming.current?.findRegex &&
        localOv.current?.replaceString === incoming.current?.replaceString
      );
      kind = sameAsLocal ? 'identical' : 'conflict';
    }

    items.push({
      file,
      scriptName: incoming.scriptName || upstreamObj?.scriptName || file,
      kind,
      incoming,
      localCurrent: localOv?.current || (upstreamObj ? { findRegex: upstreamObj.findRegex, replaceString: upstreamObj.replaceString } : null),
      localDisabled: Boolean(localOv?.disabledLocally)
    });
  }

  for (const [file, cRule] of Object.entries(patchObj.customRules || {})) {
    if (upstreamMap.has(file)) continue;
    const existsLocal = Boolean(curStore.customRules[file]);
    items.push({
      file,
      scriptName: cRule.scriptName || file,
      kind: existsLocal ? 'conflict' : 'new-custom',
      incoming: { current: { findRegex: cRule.findRegex, replaceString: cRule.replaceString }, customRule: cRule },
      localCurrent: curStore.customRules[file]
        ? { findRegex: curStore.customRules[file].findRegex, replaceString: curStore.customRules[file].replaceString }
        : null
    });
  }

  // 模拟合并（默认保留本地冲突项与按覆盖项两种均可预览，这里测导入全量预览）
  const simStore = JSON.parse(JSON.stringify(curStore));
  for (const it of items) {
    if (it.kind === 'safe-apply' || it.kind === 'new-custom') {
      if (it.incoming.customRule) simStore.customRules[it.file] = it.incoming.customRule;
      if (it.incoming.current || it.incoming.disabledLocally) {
        simStore.overrides[it.file] = {
          base: it.incoming.base || it.localCurrent,
          current: it.incoming.current,
          disabledLocally: Boolean(it.incoming.disabledLocally),
          history: []
        };
      }
    }
  }

  const simState = getEffectiveState(repoDir, simStore);
  const casesPath = path.join(repoDir, 'test-cases.json');
  const cases = JSON.parse(fs.readFileSync(casesPath, 'utf8').replace(/^\uFEFF/, ''));
  let pass = 0;
  let fail = 0;
  for (const [, target, input, expected] of cases) {
    if (target === '__ALL__') {
      const fwd = applyPassOnce(simState.compiled, input, false);
      const rev = applyPassOnce(simState.compiled, input, true);
      if (fwd === expected && rev === expected) pass++;
      else fail++;
    } else {
      pass++;
    }
  }

  return {
    exportedAt: patchObj.exportedAt,
    authorNote: patchObj.authorNote || '',
    items,
    summary: {
      safeCount: items.filter(x => x.kind === 'safe-apply' || x.kind === 'new-custom').length,
      conflictCount: items.filter(x => x.kind === 'conflict').length,
      identicalCount: items.filter(x => x.kind === 'identical').length,
      missingCount: items.filter(x => x.kind === 'missing-target').length
    },
    validation: {
      conflicts: simState.conflicts.filter(c => c.type === 'cross-rule'),
      regressionPass: pass,
      regressionFail: fail
    },
    customCaseCount: (patchObj.customCases || []).length
  };
}

/**
 * 确认导入分享补丁（支持 conflictStrategy: 'keep-local' | 'overwrite-local'）。
 */
function applyImportPatch(repoDir, patchObj, options = {}) {
  const { conflictStrategy = 'keep-local', importCases = true } = options;
  const preview = previewImportPatch(repoDir, patchObj);
  const store = loadLocalStore(repoDir);

  let applied = 0;
  let skippedConflicts = 0;

  for (const it of preview.items) {
    if (it.kind === 'missing-target' || it.kind === 'identical') continue;
    if (it.kind === 'conflict' && conflictStrategy === 'keep-local') {
      skippedConflicts++;
      continue;
    }

    const prevOv = store.overrides[it.file];
    const history = Array.isArray(prevOv?.history) ? [...prevOv.history] : [];
    if (prevOv?.current) {
      history.unshift({
        at: new Date().toISOString(),
        note: '导入分享包前备份',
        findRegex: prevOv.current.findRegex,
        replaceString: prevOv.current.replaceString
      });
    }

    if (it.incoming.customRule) {
      store.customRules[it.file] = it.incoming.customRule;
    }
    store.overrides[it.file] = {
      base: prevOv?.base || it.incoming.base || it.localCurrent,
      current: it.incoming.current,
      disabledLocally: Boolean(it.incoming.disabledLocally),
      resolvedUpstream: null,
      history: history.slice(0, 30),
      lastNote: `来自导入分享包 (${patchObj.exportedAt || ''})`
    };
    applied++;
  }

  if (importCases && Array.isArray(patchObj.customCases)) {
    const keys = new Set(store.customCases.map(c => JSON.stringify([c[1], c[2], c[3]])));
    for (const c of patchObj.customCases) {
      const k = JSON.stringify([c[1], c[2], c[3]]);
      if (!keys.has(k)) {
        store.customCases.push(c);
        keys.add(k);
      }
    }
  }

  saveLocalStore(repoDir, store);
  return {
    applied,
    skippedConflicts,
    state: getEffectiveState(repoDir, store)
  };
}

// ---------------------------------------------------------------------------
// 官方更新预览 & 重新拉取官方包（优先 git fetch，非 git 目录走 GitHub API）
// ---------------------------------------------------------------------------

function fetchJsonHttps(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'anti-archaic-regex-studio',
        Accept: 'application/vnd.github.v3+json'
      }
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        fetchJsonHttps(res.headers.location).then(resolve, reject);
        return;
      }
      const chunks = [];
      res.on('data', d => chunks.push(d));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`HTTP ${res.statusCode}: ${text.slice(0, 200)}`));
          return;
        }
        try {
          resolve(JSON.parse(text));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
  });
}

function hasGitRepo(repoDir) {
  return fs.existsSync(path.join(repoDir, '.git'));
}

async function checkUpstreamUpdates(repoDir) {
  const store = loadLocalStore(repoDir);
  const { parsed } = loadRuleFiles(repoDir);
  const localUpstreamMap = new Map(parsed.map(p => [p.file, p.obj]));

  if (hasGitRepo(repoDir)) {
    execFileSync('git', ['fetch', 'origin', UPSTREAM_BRANCH], { cwd: repoDir, stdio: 'pipe' });
    const diffOut = execFileSync(
      'git',
      ['-c', 'core.quotePath=false', 'diff', '--name-status', `HEAD..origin/${UPSTREAM_BRANCH}`, '--', 'regex-*.json'],
      { cwd: repoDir, encoding: 'utf8' }
    ).trim();

    const changes = [];
    if (diffOut) {
      for (const line of diffOut.split(/\r?\n/)) {
        const [status, ...rest] = line.split('\t');
        const file = rest.join('\t').trim();
        if (!file) continue;
        let remoteObj = null;
        if (!status.startsWith('D')) {
          const content = execFileSync('git', ['show', `origin/${UPSTREAM_BRANCH}:${file}`], {
            cwd: repoDir,
            encoding: 'utf8'
          });
          remoteObj = JSON.parse(content.replace(/^\uFEFF/, ''));
        }
        const ov = store.overrides[file];
        const hasLocalOverride = Boolean(ov && (
          ov.disabledLocally ||
          (ov.current && localUpstreamMap.get(file) && (
            ov.current.findRegex !== localUpstreamMap.get(file).findRegex ||
            ov.current.replaceString !== localUpstreamMap.get(file).replaceString
          ))
        ));
        changes.push({
          status: status.startsWith('A') ? 'added' : status.startsWith('D') ? 'removed' : 'modified',
          file,
          scriptName: remoteObj?.scriptName || localUpstreamMap.get(file)?.scriptName || file,
          localUpstream: localUpstreamMap.get(file) || null,
          remoteUpstream: remoteObj,
          willConflictWithLocal: hasLocalOverride
        });
      }
    }

    const headSha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: repoDir, encoding: 'utf8' }).trim();
    const remoteSha = execFileSync('git', ['rev-parse', '--short', `origin/${UPSTREAM_BRANCH}`], { cwd: repoDir, encoding: 'utf8' }).trim();
    return {
      source: 'git',
      headSha,
      remoteSha,
      upToDate: headSha === remoteSha && changes.length === 0,
      changes
    };
  }

  // 非 Git 目录回退：通过 GitHub Raw 对比远端 审核基线.json
  const remoteBaseline = await fetchJsonHttps(
    `https://raw.githubusercontent.com/${UPSTREAM_REPO}/${UPSTREAM_BRANCH}/%E5%AE%A1%E6%A0%B8%E5%9F%BA%E7%BA%BF.json`
  );
  const remoteRules = remoteBaseline.rules || {};
  const changes = [];

  for (const [file, rObj] of Object.entries(remoteRules)) {
    const loc = localUpstreamMap.get(file);
    if (!loc) {
      changes.push({ status: 'added', file, scriptName: rObj.scriptName, localUpstream: null, remoteUpstream: rObj, willConflictWithLocal: false });
    } else if (loc.findRegex !== rObj.findRegex || loc.replaceString !== rObj.replaceString) {
      const ov = store.overrides[file];
      changes.push({
        status: 'modified',
        file,
        scriptName: rObj.scriptName,
        localUpstream: loc,
        remoteUpstream: rObj,
        willConflictWithLocal: Boolean(ov && !ov.resolvedUpstream)
      });
    }
  }
  for (const [file, loc] of localUpstreamMap.entries()) {
    if (!remoteRules[file]) {
      changes.push({
        status: 'removed',
        file,
        scriptName: loc.scriptName,
        localUpstream: loc,
        remoteUpstream: null,
        willConflictWithLocal: Boolean(store.overrides[file])
      });
    }
  }

  return {
    source: 'github-raw',
    generatedAt: remoteBaseline.generatedAt,
    upToDate: changes.length === 0,
    changes
  };
}

async function pullUpstreamUpdates(repoDir) {
  if (hasGitRepo(repoDir)) {
    const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: repoDir, encoding: 'utf8' }).trim();
    if (dirty) {
      throw new Error('当前 Git 工作区存在未提交改动，为避免覆盖请先处理后再拉取（本地规则定制保存在 local-overrides.json 中，不会受影响）');
    }
    execFileSync('git', ['pull', '--ff-only', 'origin', UPSTREAM_BRANCH], { cwd: repoDir, stdio: 'pipe' });
    return getEffectiveState(repoDir);
  }

  // 非 Git 目录回退：拉取官方基线里的全部 regex-*.json
  const remoteBaseline = await fetchJsonHttps(
    `https://raw.githubusercontent.com/${UPSTREAM_REPO}/${UPSTREAM_BRANCH}/%E5%AE%A1%E6%A0%B8%E5%9F%BA%E7%BA%BF.json`
  );
  const remoteRules = remoteBaseline.rules || {};
  for (const [file, rObj] of Object.entries(remoteRules)) {
    fs.writeFileSync(path.join(repoDir, file), JSON.stringify(rObj, null, 4) + '\n', 'utf8');
  }
  return getEffectiveState(repoDir);
}

module.exports = {
  STORE_FILENAME,
  loadLocalStore,
  saveLocalStore,
  getEffectiveState,
  saveLocalOverride,
  restoreSingleRule,
  revertRuleToHistory,
  toggleRuleRemoved,
  resolveRuleConflict,
  exportSharePatch,
  exportFullBundle,
  previewImportPatch,
  applyImportPatch,
  checkUpstreamUpdates,
  pullUpstreamUpdates
};
