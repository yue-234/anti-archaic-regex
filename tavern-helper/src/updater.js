// jsDelivr 四节点优选、Semver 比对、远端基线检查与 ScriptTree 热更新

import {
  SCRIPT_VERSION,
  VERSION_REPO,
  DEFAULT_CONFIG,
  UPDATE_CACHE_KEY,
  CDN_HOST_CACHE_KEY,
  JSDELIVR_CDN_HOSTS,
  UPDATE_CACHE_TTL_MS,
  BUTTON_NAME,
  WRAPPER_SCRIPT_ID,
  COMPILED_RULES,
  BUILTIN_BY_FILE,
  escapeRegExp,
  getStorage
} from './constants.js';
import {
  normalizeConfig
} from './config.js';

export function extractJsDelivrHost(url) {
  if (typeof url !== 'string') return null;
  const m = /^(?:https?:)?\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.jsdelivr\.net)\/gh\//i.exec(url.trim());
  return m ? m[1].toLowerCase() : null;
}

export function loadPreferredCdnHost(storage = null) {
  const store = storage || getStorage();
  if (!store) return null;
  try {
    const host = String(store.getItem(CDN_HOST_CACHE_KEY) || '').trim().toLowerCase();
    return JSDELIVR_CDN_HOSTS.includes(host) ? host : null;
  } catch {
    return null;
  }
}

export function rememberPreferredCdnHost(url, storage = null) {
  const host = extractJsDelivrHost(url);
  if (!host || !JSDELIVR_CDN_HOSTS.includes(host)) return;
  const store = storage || getStorage();
  if (!store) return;
  try {
    store.setItem(CDN_HOST_CACHE_KEY, host);
  } catch {
    // ignore
  }
}

/**
 * 构建国内四节点 jsDelivr 轮询 + GitHub Raw 兜底候选列表：
 * - 优先使用上次实测成功的 jsDelivr 节点（记于 localStorage），不被默认硬编码 primaryUrl 抢位；
 * - 可变分支 @main 严格跳过 gcore.jsdelivr.net（规避陈年边缘缓存）。
 */
export function buildCdnCandidateUrls(
  relPath,
  ref = 'main',
  { repo = VERSION_REPO, preferredHost = null, primaryUrl = null } = {}
) {
  const safeRef = String(ref || 'main').trim() || 'main';
  const cleanRel = String(relPath || '').replace(/^\/+/, '');
  const isMain = safeRef === 'main';
  const baseHosts = isMain
    ? ['cdn.jsdelivr.net', 'testingcf.jsdelivr.net', 'fastly.jsdelivr.net']
    : [...JSDELIVR_CDN_HOSTS];

  const normPref = typeof preferredHost === 'string' ? preferredHost.trim().toLowerCase() : '';
  const hasValidPref = Boolean(normPref && baseHosts.includes(normPref));

  const normalizeOriginCase = raw =>
    String(raw || '')
      .trim()
      .replace(/[?#].*$/, '')
      .replace(/^\/\//, 'https://')
      .replace(/^(https?:\/\/[^/]+)/i, m => m.toLowerCase());

  const urls = [];
  const pushUnique = u => {
    if (u && !urls.includes(u)) urls.push(u);
  };

  // 1) 若存在合法的已记忆最快节点，始终排在第一位
  if (hasValidPref) {
    pushUnique(`https://${normPref}/gh/${repo}@${safeRef}/${cleanRel}`);
  }

  // 2) 再接 primaryUrl（校验 @main 不得走 gcore，且若为 jsDelivr 则仅在指向当前 repo@safeRef 时准入）
  if (typeof primaryUrl === 'string' && primaryUrl.trim()) {
    const pUrl = normalizeOriginCase(primaryUrl);
    const pHost = extractJsDelivrHost(pUrl);
    const matchesTargetRef = pUrl.includes(`/gh/${repo}@${safeRef}/`);
    if (pHost) {
      if ((!isMain || pHost !== 'gcore.jsdelivr.net') && matchesTargetRef) {
        pushUnique(pUrl);
      }
    } else if (!isMain || !/gcore\.jsdelivr\.net/i.test(pUrl)) {
      pushUnique(pUrl);
    }
  }

  // 3) 依次补齐其余 jsDelivr 节点与 GitHub Raw 兜底
  for (const h of baseHosts) {
    pushUnique(`https://${h}/gh/${repo}@${safeRef}/${cleanRel}`);
  }
  pushUnique(`https://raw.githubusercontent.com/${repo}/${safeRef}/${cleanRel}`);
  return urls;
}

export function parseSemver(raw) {
  const s = String(raw || '').trim();
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/.exec(s);
  if (!m) return null;
  const prerelease = m[4] || '';
  const build = m[5] || '';
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease,
    build,
    isPostDev: Boolean(!prerelease && build && /^dev(?:\.|$)/i.test(build)),
    normalized: `v${Number(m[1])}.${Number(m[2])}.${Number(m[3])}${prerelease ? '-' + prerelease : ''}${build ? '+' + build : ''}`
  };
}

export function compareSemver(a, b) {
  const pa = typeof a === 'string' ? parseSemver(a) : a;
  const pb = typeof b === 'string' ? parseSemver(b) : b;
  if (!pa && !pb) return 0;
  if (!pa) return -1;
  if (!pb) return 1;
  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;
  if (pa.prerelease !== pb.prerelease) {
    if (!pa.prerelease) return 1;
    if (!pb.prerelease) return -1;
    return pa.prerelease.localeCompare(pb.prerelease) > 0 ? 1 : -1;
  }
  if (!pa.prerelease && pa.isPostDev !== pb.isPostDev) {
    return pa.isPostDev ? 1 : -1;
  }
  return 0;
}

export function selectLatestTag(tags) {
  let best = null;
  for (const t of Array.isArray(tags) ? tags : []) {
    const p = parseSemver(t);
    if (!p || p.prerelease || p.build) continue;
    if (!best || compareSemver(p, best) > 0) best = p;
  }
  return best ? best.normalized : null;
}

function makeAntiArchaicUrlRegex(repo = VERSION_REPO) {
  const escapedRepo = escapeRegExp(repo);
  return new RegExp(
    `https:\\/\\/(?:(?:[a-z0-9-]+\\.)?jsdelivr\\.net\\/gh\\/${escapedRepo}@([^\\s'"\`;/?#]+)|raw\\.githubusercontent\\.com\\/${escapedRepo}\\/(?:refs\\/(?:tags|heads)\\/)?([^\\s'"\`;/?#]+))\\/dist\\/anti-archaic\\.js(?:\\?[^\\s'"\`;)\\]}#]*)?`,
    'gi'
  );
}

/**
 * 筛选可安全写入宿主脚本 ES Module import 的地址（绝不把 text/plain + nosniff 的 raw.githubusercontent.com 持久化进脚本）。
 */
export function pickPersistableModuleUrl(verifiedUrl, fallbackUrl, targetRef = 'main', repo = VERSION_REPO) {
  const isJsDelivr = u =>
    typeof u === 'string' && /^https:\/\/(?:[a-z0-9-]+\.)?jsdelivr\.net\/gh\//i.test(u.trim());
  const stripQuery = u => String(u || '').trim().replace(/[?#].*$/, '');
  if (isJsDelivr(verifiedUrl)) return stripQuery(verifiedUrl);
  if (isJsDelivr(fallbackUrl)) return stripQuery(fallbackUrl);
  const safeRef = String(targetRef || 'main').trim() || 'main';
  const cdnHost = safeRef === 'main' ? 'cdn.jsdelivr.net' : 'gcore.jsdelivr.net';
  return `https://${cdnHost}/gh/${repo}@${safeRef}/dist/anti-archaic.js`;
}

/**
 * 安全改写酒馆脚本正文中的远程加载 URL（或完整内嵌源码），仅替换本仓库地址并严格保留其余代码/注释。
 */
export function rewriteScriptImportContent(
  content,
  nextUrl,
  { fullSource = null, onlyIfOlderThan = null, detectOnly = false, repo = VERSION_REPO } = {}
) {
  if (typeof content !== 'string' || !content || typeof nextUrl !== 'string' || !nextUrl) {
    return { changed: false, content: String(content ?? ''), mode: 'none', previousRefs: [] };
  }

  const targetSemver = onlyIfOlderThan ? parseSemver(onlyIfOlderThan) : null;
  if (onlyIfOlderThan && !targetSemver) {
    return { changed: false, content, mode: 'none', previousRefs: [] };
  }

  const previousRefs = [];

  // 优先识别完整内嵌源码（含史前无 SCRIPT_VERSION 老构建），避免文件顶部说明注释里的 @main URL 劫持正则导致误判为 URL 模式
  const inlineVerMatch = /\bexport\s+const\s+SCRIPT_VERSION\s*=\s*['"]([^'"]+)['"]/.exec(content);
  const isLegacyInlineBundle = !inlineVerMatch && /\bexport\s+const\s+RAW_RULES\s*=/.test(content);
  const isInlineBundle = Boolean(content.includes('__ANTI_ARCHAIC_HELPER__') && (inlineVerMatch || isLegacyInlineBundle));
  if (isInlineBundle) {
    const curVerStr = inlineVerMatch ? inlineVerMatch[1] : '';
    if (curVerStr) previousRefs.push(curVerStr);
    if (targetSemver && !isLegacyInlineBundle) {
      const curVer = parseSemver(curVerStr);
      if (!curVer || compareSemver(curVer, targetSemver) >= 0) {
        return { changed: false, content, mode: 'none', previousRefs };
      }
    }
    if (detectOnly) {
      return { changed: true, content, mode: 'inline', previousRefs };
    }
    if (typeof fullSource === 'string' && fullSource && content !== fullSource) {
      return { changed: true, content: fullSource, mode: 'inline', previousRefs };
    }
    return { changed: false, content, mode: 'none', previousRefs };
  }

  const urlRe = makeAntiArchaicUrlRegex(repo);
  let matchedAnyUrl = false;
  let urlChanged = false;

  const replaced = content.replace(urlRe, (fullUrl, jsdRef, rawRef) => {
    matchedAnyUrl = true;
    const ref = jsdRef || rawRef || '';
    if (ref) previousRefs.push(ref);
    if (targetSemver) {
      const refVer = parseSemver(ref);
      if (!refVer || refVer.prerelease || refVer.build || compareSemver(refVer, targetSemver) >= 0) {
        return fullUrl;
      }
    }
    if (fullUrl === nextUrl) return fullUrl;
    urlChanged = true;
    return nextUrl;
  });

  if (matchedAnyUrl) {
    return {
      changed: urlChanged && replaced !== content,
      content: urlChanged ? replaced : content,
      mode: urlChanged ? 'url' : 'none',
      previousRefs
    };
  }

  return { changed: false, content, mode: 'none', previousRefs };
}

/**
 * 递归查找并改写酒馆助手 ScriptTree 列表中的本脚本正文（支持文件夹嵌套、环路保护与可控精确 ID / 兜底匹配）。
 */
export function rewriteAntiArchaicInScriptTrees(
  trees,
  nextUrl,
  {
    scriptId = null,
    fallbackId = WRAPPER_SCRIPT_ID,
    fallbackName = BUTTON_NAME,
    fullSource = null,
    onlyIfOlderThan = null,
    detectOnly = false,
    allowFallback = true,
    repo = VERSION_REPO
  } = {}
) {
  if (!Array.isArray(trees) || !nextUrl) {
    return {
      changed: false,
      trees: Array.isArray(trees) ? trees : [],
      updatedCount: 0,
      matchedIds: [],
      matchedNodes: 0,
      modes: []
    };
  }

  const urlCheckRe = makeAntiArchaicUrlRegex(repo);
  const hasOurUrl = txt => {
    urlCheckRe.lastIndex = 0;
    return urlCheckRe.test(txt);
  };
  const hasOurMarker = txt => hasOurUrl(txt) || txt.includes('__ANTI_ARCHAIC_HELPER__');

  const runPass = exactIdOnly => {
    let changed = false;
    let updatedCount = 0;
    let matchedNodes = 0;
    const matchedIds = [];
    const modes = [];
    const visited = new WeakSet();

    const walkWithMeta = list => {
      if (!Array.isArray(list) || visited.has(list)) return { changed: false, list };
      visited.add(list);
      let localChanged = false;
      const nextList = list.map(node => {
        if (!node || typeof node !== 'object') return node;
        if (Array.isArray(node.scripts)) {
          if (visited.has(node)) return node;
          visited.add(node);
          const sub = walkWithMeta(node.scripts);
          if (!sub.changed) return node;
          localChanged = true;
          return { ...node, scripts: sub.list };
        }
        if (typeof node.content !== 'string') return node;

        const isMatch = exactIdOnly
          ? node.id === scriptId
          : node.enabled !== false &&
            (node.id === fallbackId ||
              (hasOurMarker(node.content) && (!fallbackName || node.name === fallbackName || hasOurUrl(node.content))));
        if (!isMatch) return node;
        matchedNodes++;

        const rw = rewriteScriptImportContent(node.content, nextUrl, {
          fullSource,
          onlyIfOlderThan,
          detectOnly,
          repo
        });
        if (!rw.changed) return node;
        localChanged = true;
        changed = true;
        updatedCount++;
        if (node.id) matchedIds.push(node.id);
        if (rw.mode && rw.mode !== 'none' && !modes.includes(rw.mode)) modes.push(rw.mode);
        return detectOnly ? node : { ...node, content: rw.content };
      });
      return { changed: localChanged, list: localChanged && !detectOnly ? nextList : list };
    };

    const walked = walkWithMeta(trees);
    return {
      changed,
      trees: walked.changed && !detectOnly ? walked.list : trees,
      updatedCount,
      matchedIds,
      matchedNodes,
      modes
    };
  };

  if (scriptId) {
    const exactRes = runPass(true);
    if (exactRes.matchedNodes > 0 || !allowFallback) {
      return exactRes;
    }
  }

  if (!allowFallback) {
    return { changed: false, trees, updatedCount: 0, matchedIds: [], matchedNodes: 0, modes: [] };
  }

  return runPass(false);
}

/**
 * 对比远端 `审核基线.json` 与当前内置规则集，精准计算新增、修改、删除及本地冲突明细。
 */
export function diffRemoteBaseline(remoteBaseline, userConfig = DEFAULT_CONFIG) {
  const remoteRules = remoteBaseline && remoteBaseline.rules && typeof remoteBaseline.rules === 'object'
    ? remoteBaseline.rules
    : null;
  if (!remoteRules) return null;

  const cfg = normalizeConfig(userConfig);
  const disabledSet = new Set(cfg.disabledRules);
  const added = [];
  const modified = [];
  const removed = [];

  for (const [file, r] of Object.entries(remoteRules)) {
    if (!r || typeof r !== 'object') continue;
    const local = BUILTIN_BY_FILE.get(file);
    if (!local) {
      added.push({
        file,
        scriptName: r.scriptName || file,
        findRegex: r.findRegex || '',
        replaceString: r.replaceString ?? ''
      });
    } else if (local.findRegex !== r.findRegex || local.replaceString !== (r.replaceString ?? '')) {
      const localConflict = Boolean(cfg.ruleOverrides[local.name] || disabledSet.has(local.name));
      modified.push({
        file,
        scriptName: local.name,
        oldFindRegex: local.findRegex,
        oldReplaceString: local.replaceString,
        newFindRegex: r.findRegex || '',
        newReplaceString: r.replaceString ?? '',
        localConflict
      });
    }
  }

  for (const local of COMPILED_RULES) {
    if (!Object.prototype.hasOwnProperty.call(remoteRules, local.file)) {
      removed.push({
        file: local.file,
        scriptName: local.name,
        findRegex: local.findRegex,
        replaceString: local.replaceString
      });
    }
  }

  return {
    remoteCount: Object.keys(remoteRules).length,
    localCount: COMPILED_RULES.length,
    added,
    modified,
    removed,
    hasRuleChanges: added.length > 0 || modified.length > 0 || removed.length > 0,
    conflictCount: modified.filter(m => m.localConflict).length
  };
}

export function validateHotReloadSource(sourceCode, currentVersion = SCRIPT_VERSION) {
  const code = typeof sourceCode === 'string' ? sourceCode : '';
  if (code.length < 1000 || !code.includes('initTavernHelper')) {
    return {
      ok: false,
      reason: 'invalid-source',
      message: '远端返回内容不是有效的酒馆助手脚本（可能命中错误页或截断），已拦截加载'
    };
  }
  const m = /export\s+const\s+SCRIPT_VERSION\s*=\s*['"]([^'"]+)['"]/.exec(code);
  if (!m) {
    return {
      ok: false,
      reason: 'missing-version',
      message: '远端脚本缺少版本标识（命中了 CDN 史前旧缓存），已自动拦截降级'
    };
  }
  const remoteVersion = m[1];
  if (compareSemver(remoteVersion, currentVersion) < 0) {
    return {
      ok: false,
      reason: 'downgrade',
      remoteVersion,
      message: `远端返回旧版本 ${remoteVersion}（低于当前 ${currentVersion}），已自动拦截降级`
    };
  }
  return { ok: true, remoteVersion };
}

export function evaluateUpdateState(
  currentVersion,
  tags,
  channel = 'github-tags',
  ruleDiff = null,
  resolvedMainRef = null
) {
  const cur = parseSemver(currentVersion);
  const latestVersion = selectLatestTag(tags);
  const repo = VERSION_REPO;
  const cmp = latestVersion ? compareSemver(latestVersion, cur) : -1;
  const hasTagUpdate = Boolean(latestVersion && cmp > 0);
  // 只有远端存在严格高于当前版本的正式 Tag 时才指向该 Tag，否则优先指向最新不可变 Commit SHA（回退 main）
  const safeMainRef =
    typeof resolvedMainRef === 'string' && /^[0-9a-f]{7,40}$/i.test(resolvedMainRef.trim())
      ? resolvedMainRef.trim().slice(0, 7)
      : 'main';
  const targetRef = hasTagUpdate ? latestVersion : safeMainRef;
  // gcore.jsdelivr.net 对 mutable 分支 @main 存在严重陈年边缘缓存，@main 回退走 cdn.jsdelivr.net，不可变 Tag/SHA 走 gcore
  const cdnHost = targetRef === 'main' ? 'cdn.jsdelivr.net' : 'gcore.jsdelivr.net';
  const moduleUrl = `https://${cdnHost}/gh/${repo}@${targetRef}/dist/anti-archaic.js`;
  const importSnippet = `import '${moduleUrl}'`;

  const hasRuleChanges = Boolean(ruleDiff && ruleDiff.hasRuleChanges);

  if (!latestVersion) {
    return {
      ok: true,
      channel,
      currentVersion: cur ? cur.normalized : String(currentVersion || 'unknown'),
      latestVersion: null,
      targetRef,
      hasUpdate: hasRuleChanges,
      status: hasRuleChanges ? 'rules-updated' : 'no-tags',
      message: hasRuleChanges
        ? `远端规则库有变动（+${ruleDiff.added.length} / ~${ruleDiff.modified.length} / -${ruleDiff.removed.length}）`
        : '远端尚未发布正式版本 Tag，且规则库与本地一致',
      moduleUrl,
      importSnippet,
      ruleDiff
    };
  }

  const hasUpdate = hasTagUpdate || hasRuleChanges;

  let status = 'latest';
  let message = '当前已是最新版本';
  if (hasTagUpdate) {
    status = 'update-available';
    message = `发现新版本 ${latestVersion}（当前 ${cur ? cur.normalized : currentVersion}）`;
  } else if (hasRuleChanges) {
    status = 'rules-updated';
    message = `主分支规则库有变动（+${ruleDiff.added.length} / ~${ruleDiff.modified.length} / -${ruleDiff.removed.length}）`;
  } else if (cmp < 0) {
    status = 'ahead';
    message = `当前版本领先于远端最新正式版 ${latestVersion}，规则库与主分支一致`;
  }

  return {
    ok: true,
    channel,
    currentVersion: cur ? cur.normalized : String(currentVersion || 'unknown'),
    latestVersion,
    targetRef,
    hasUpdate,
    status,
    message,
    moduleUrl,
    importSnippet,
    ruleDiff
  };
}

/**
 * 后台静默检查远端版本与规则增量：
 * 1) 查 GitHub Tags API（失败自动回退 jsDelivr 版本接口）；
 * 2) 同步拉取远端 `审核基线.json`（优先 jsDelivr，失败回退 GitHub Raw）计算新增/修改/删除条数与明细；
 * 3) 带 5 分钟本地缓存冷却。
 */
export async function checkForUpdates({
  force = false,
  currentVersion = SCRIPT_VERSION,
  repo = VERSION_REPO,
  userConfig = DEFAULT_CONFIG,
  fetchImpl = null,
  storage = null,
  now = Date.now()
} = {}) {
  const store = storage || getStorage();
  const curNorm = parseSemver(currentVersion)?.normalized || currentVersion;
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
          cached.result.currentVersion === curNorm
        ) {
          return { ...cached.result, fromCache: true, checkedAt: cached.checkedAt };
        }
      }
    } catch {
      // ignore
    }
  }

  const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  if (!doFetch) {
    return {
      ok: false,
      channel: 'none',
      currentVersion: curNorm,
      latestVersion: null,
      hasUpdate: false,
      status: 'error',
      message: '当前运行环境不支持网络请求',
      ruleDiff: null,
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
      if (!res || !res.ok) throw new Error(`HTTP ${res ? res.status : 'ERR'}`);
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  let tags = null;
  let channel = '';
  let lastError = '';

  try {
    const ghData = await fetchJson(`https://api.github.com/repos/${repo}/tags?per_page=30`);
    if (Array.isArray(ghData)) {
      tags = ghData.map(x => x && x.name).filter(Boolean);
      channel = 'github-tags';
    }
  } catch (e) {
    lastError = e && e.message ? e.message : String(e);
  }

  if (!tags) {
    try {
      const jsdData = await fetchJson(`https://data.jsdelivr.com/v1/package/gh/${repo}`);
      if (jsdData && Array.isArray(jsdData.versions)) {
        tags = jsdData.versions.map(v => (typeof v === 'string' ? v : v && v.version)).filter(Boolean);
        channel = 'jsdelivr';
      }
    } catch (e) {
      lastError = `${lastError ? lastError + ' ; ' : ''}${e && e.message ? e.message : String(e)}`;
    }
  }

  if (!tags) {
    return {
      ok: false,
      channel: 'failed',
      currentVersion: curNorm,
      latestVersion: null,
      hasUpdate: false,
      status: 'error',
      message: `检查更新失败：${lastError || '网络不可达'}`,
      ruleDiff: null,
      fromCache: false,
      checkedAt: now
    };
  }

  // 拉取远端 审核基线.json 计算精确的新增/修改/删除规则数
  // 1) 若远端有严格更新的正式 Tag，使用不可变 Tag；
  // 2) 否则优先通过 GitHub Commits API 解析 main 最新不可变 Commit SHA，避开 gcore.jsdelivr.net 对 @main 的陈年脏缓存；
  // 3) 若无法解析 SHA 而回退 @main，跳过 gcore 改走 cdn.jsdelivr.net + GitHub Raw。
  const latestTag = selectLatestTag(tags);
  const curParsed = parseSemver(currentVersion);
  const hasTagUpdate = Boolean(latestTag && compareSemver(latestTag, curParsed) > 0);
  let resolvedMainRef = null;
  if (!hasTagUpdate) {
    try {
      const commitData = await fetchJson(`https://api.github.com/repos/${repo}/commits/main`);
      if (commitData && typeof commitData.sha === 'string' && /^[0-9a-f]{7,40}$/i.test(commitData.sha)) {
        resolvedMainRef = commitData.sha.slice(0, 7);
      }
    } catch {
      // GitHub API 不可达时静默回退 @main（走 cdn.jsdelivr.net / raw）
    }
  }
  const targetRef = hasTagUpdate ? latestTag : resolvedMainRef || 'main';
  const encodedFile = encodeURIComponent('审核基线.json');
  let remoteBaseline = null;
  const baselineUrls = buildCdnCandidateUrls(encodedFile, targetRef, {
    repo,
    preferredHost: loadPreferredCdnHost(store)
  });
  for (const url of baselineUrls) {
    try {
      const data = await fetchJson(url);
      if (data && data.rules && typeof data.rules === 'object') {
        remoteBaseline = data;
        rememberPreferredCdnHost(url, store);
        break;
      }
    } catch {
      // 回退下一源
    }
  }

  const ruleDiff = remoteBaseline ? diffRemoteBaseline(remoteBaseline, userConfig) : null;
  const result = {
    ...evaluateUpdateState(currentVersion, tags, channel, ruleDiff, resolvedMainRef),
    fromCache: false,
    checkedAt: now
  };

  if (store) {
    try {
      store.setItem(UPDATE_CACHE_KEY, JSON.stringify({ checkedAt: now, result }));
    } catch {
      // ignore
    }
  }
  return result;
}

