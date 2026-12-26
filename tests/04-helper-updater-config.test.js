// 酒馆助手热更新持久化、配置防覆写与损坏备份、搜索筛选锚点与自定义总闸回归
const {
  assert,
  fs,
  path,
  pathToFileURL,
  REPO_ROOT,
  runSuiteList
} = require('./helpers');

function registerTests(test) {
  test('酒馆助手热更新持久化：改写 ScriptTree 正文与启动自愈防刷新回退', async () => {
    const { pathToFileURL } = require('url');
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);

    const nextUrl = 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@v1.2.1/dist/anti-archaic.js';

    // 1. rewriteScriptImportContent 覆盖 jsDelivr / raw / main / inline / onlyIfOlderThan 防降级与放行 @main
    const oldJs = `// 注释保留\nimport 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@v1.1.0/dist/anti-archaic.js';`;
    const rw1 = mod.rewriteScriptImportContent(oldJs, nextUrl);
    assert.strictEqual(rw1.changed, true);
    assert.strictEqual(rw1.mode, 'url');
    assert.deepStrictEqual(rw1.previousRefs, ['v1.1.0']);
    assert.strictEqual(rw1.content, `// 注释保留\nimport '${nextUrl}';`);

    const rawJs = `import "https://raw.githubusercontent.com/yue-234/anti-archaic-regex/refs/tags/v1.2.0/dist/anti-archaic.js"`;
    const rwRaw = mod.rewriteScriptImportContent(rawJs, nextUrl, { onlyIfOlderThan: 'v1.2.1' });
    assert.strictEqual(rwRaw.changed, true);
    assert.strictEqual(rwRaw.content, `import "${nextUrl}"`);

    // 启动自愈 mode (onlyIfOlderThan) 不得改写 @main、>= 目标版本号或无关脚本
    const mainJs = `import 'https://cdn.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js'`;
    assert.strictEqual(mod.rewriteScriptImportContent(mainJs, nextUrl, { onlyIfOlderThan: 'v1.2.1' }).changed, false);
    // 但用户手动点热更新按钮时（不传 onlyIfOlderThan），允许从 @main 切换/固定到指定目标版本
    assert.strictEqual(mod.rewriteScriptImportContent(mainJs, nextUrl).changed, true);

    const newerJs = `import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@v1.3.0/dist/anti-archaic.js'`;
    assert.strictEqual(mod.rewriteScriptImportContent(newerJs, nextUrl, { onlyIfOlderThan: 'v1.2.1' }).changed, false);

    const otherJs = `import 'https://gcore.jsdelivr.net/gh/someone/other-script@v1.0.0/index.js'`;
    assert.strictEqual(mod.rewriteScriptImportContent(otherJs, nextUrl).changed, false);

    // 内嵌全量源码脚本（即使顶部注释包含 @main URL！）也必须识别为 inline 全量替换，而非只改顶部注释
    const oldInlineWithDocComment = `/**\n * 用法：import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js';\n */\nexport const SCRIPT_VERSION = "v1.1.0";\nconst k = '__ANTI_ARCHAIC_HELPER__';`;
    const newInline = `/**\n * 用法：import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js';\n */\nexport const SCRIPT_VERSION = "v1.2.1";\nconst k = '__ANTI_ARCHAIC_HELPER__';`;
    const rwInline = mod.rewriteScriptImportContent(oldInlineWithDocComment, nextUrl, { fullSource: newInline, onlyIfOlderThan: 'v1.2.1' });
    assert.strictEqual(rwInline.changed, true);
    assert.strictEqual(rwInline.mode, 'inline', '带顶部注释 URL 的内嵌源码必须走 inline 全量更新');
    assert.strictEqual(rwInline.content, newInline);
    // detectOnly 模式下无需 fullSource 即可检测出旧版内嵌源码，且不会误改注释
    const detectInline = mod.rewriteScriptImportContent(oldInlineWithDocComment, nextUrl, { onlyIfOlderThan: 'v1.2.1', detectOnly: true });
    assert.strictEqual(detectInline.changed, true);
    assert.strictEqual(detectInline.mode, 'inline');
    assert.strictEqual(detectInline.content, oldInlineWithDocComment);
    // 缺少 fullSource 时，非 detectOnly 绝不能破坏内嵌源码注释
    assert.strictEqual(mod.rewriteScriptImportContent(oldInlineWithDocComment, nextUrl, { onlyIfOlderThan: 'v1.2.1' }).changed, false);

    // 史前无 SCRIPT_VERSION 但含 RAW_RULES + __ANTI_ARCHAIC_HELPER__ 的内嵌老版本也应走 inline 通道而非误改顶部注释
    const legacyInlineNoVer = `// import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js';\nexport const RAW_RULES = [];\nconst k = '__ANTI_ARCHAIC_HELPER__';`;
    const rwLegacyInline = mod.rewriteScriptImportContent(legacyInlineNoVer, nextUrl, { fullSource: newInline, onlyIfOlderThan: 'v1.2.1' });
    assert.strictEqual(rwLegacyInline.changed, true);
    assert.strictEqual(rwLegacyInline.mode, 'inline');
    assert.strictEqual(rwLegacyInline.content, newInline);

    // URL 边界保护：带 ?query 紧跟 ) / ] / # 时不得误吞右括号
    const dynImport = `await import("https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@v1.1.0/dist/anti-archaic.js?v=1")`;
    assert.strictEqual(mod.rewriteScriptImportContent(dynImport, nextUrl).content, `await import("${nextUrl}")`);
    const bareParen = `load(https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@v1.1.0/dist/anti-archaic.js?t=9)`;
    assert.strictEqual(mod.rewriteScriptImportContent(bareParen, nextUrl).content, `load(${nextUrl})`);

    // raw.githubusercontent.com 绝不得被持久化进 ES Module import，且 @main 回退必须走 cdn.jsdelivr.net 并剥离 #hash
    assert.strictEqual(
      mod.pickPersistableModuleUrl(
        'https://raw.githubusercontent.com/yue-234/anti-archaic-regex/v1.2.3/dist/anti-archaic.js',
        'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@v1.2.3/dist/anti-archaic.js#frag',
        'v1.2.3'
      ),
      'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@v1.2.3/dist/anti-archaic.js'
    );
    assert.strictEqual(
      mod.pickPersistableModuleUrl(
        'https://raw.githubusercontent.com/yue-234/anti-archaic-regex/main/dist/anti-archaic.js',
        '',
        'main'
      ),
      'https://cdn.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js'
    );

    // 国内四节点 jsDelivr 轮询 + 节点记忆（优先于硬编码 primaryUrl）+ @main 严格跳过 gcore 脏缓存 + 去重与非法 host 忽略
    const tagCands = mod.buildCdnCandidateUrls('dist/anti-archaic.js', 'v1.3.0', {
      preferredHost: 'fastly.jsdelivr.net',
      primaryUrl: 'https://GCORE.JSDELIVR.NET/gh/yue-234/anti-archaic-regex@v1.3.0/dist/anti-archaic.js'
    });
    assert.strictEqual(
      tagCands[0],
      'https://fastly.jsdelivr.net/gh/yue-234/anti-archaic-regex@v1.3.0/dist/anti-archaic.js',
      '已记忆的最快节点必须排在硬编码 gcore primaryUrl 之前'
    );
    assert.strictEqual(new Set(tagCands).size, tagCands.length, '大小写不同但同源的候选 URL 必须去重');
    assert.ok(tagCands.some(u => u.includes('testingcf.jsdelivr.net')), '不可变 Tag 候选列表应包含 testingcf 节点');
    assert.ok(tagCands.some(u => u.includes('gcore.jsdelivr.net')), '不可变 Tag 候选列表应包含 gcore 节点');
    assert.ok(tagCands[tagCands.length - 1].startsWith('https://raw.githubusercontent.com/'), '末位应为 GitHub Raw 兜底');

    const mainCands = mod.buildCdnCandidateUrls('dist/anti-archaic.js', 'main', {
      preferredHost: 'gcore.jsdelivr.net',
      primaryUrl: '//gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js'
    });
    assert.strictEqual(mainCands.some(u => u.includes('gcore.jsdelivr.net')), false, '@main 轮询必须严格跳过 gcore.jsdelivr.net（含协议相对地址）');
    assert.strictEqual(mainCands[0], 'https://cdn.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js');
    assert.ok(mainCands.some(u => u.includes('testingcf.jsdelivr.net')) && mainCands.some(u => u.includes('fastly.jsdelivr.net')));

    // 非法 preferredHost 与指向其他 ref 的 primaryUrl 均应被安全忽略
    const safeCands = mod.buildCdnCandidateUrls('dist/anti-archaic.js', 'v1.3.0', {
      preferredHost: 'evil.example.com',
      primaryUrl: 'https://cdn.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js'
    });
    assert.strictEqual(safeCands.some(u => u.includes('evil.example.com')), false);
    assert.strictEqual(safeCands.some(u => u.includes('@main/')), false, '目标为 v1.3.0 时不得混入 @main 的 primaryUrl');

    // 2. rewriteAntiArchaicInScriptTrees 支持嵌套文件夹、环路保护与精确 ID + 兜底匹配
    const sampleTrees = [
      {
        type: 'folder',
        id: 'folder-1',
        name: '常用工具',
        scripts: [
          { type: 'script', id: 'other-id', name: '其他脚本', content: `import 'https://example.com/a.js'` },
          { type: 'script', id: 'my-custom-id', name: '我改过的名字', content: `import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@v1.1.0/dist/anti-archaic.js'` }
        ]
      }
    ];
    const treeRes = mod.rewriteAntiArchaicInScriptTrees(sampleTrees, nextUrl, { scriptId: 'my-custom-id' });
    assert.strictEqual(treeRes.changed, true);
    assert.strictEqual(treeRes.updatedCount, 1);
    assert.strictEqual(treeRes.trees[0].scripts[0].content, `import 'https://example.com/a.js'`, '无关脚本必须原样保留');
    assert.strictEqual(treeRes.trees[0].scripts[1].content, `import '${nextUrl}'`);

    // 当传入的 scriptId 在树中不存在时，自动回退按本仓库 URL/标记匹配且不因文件夹环路栈溢出
    const cyclicFolder = { type: 'folder', id: 'cyc', name: '环路', scripts: [] };
    cyclicFolder.scripts.push(cyclicFolder, { type: 'script', id: 'renamed-id', name: '副本', content: oldJs });
    const fallbackTreeRes = mod.rewriteAntiArchaicInScriptTrees([cyclicFolder], nextUrl, { scriptId: 'non-existent-id' });
    assert.strictEqual(fallbackTreeRes.changed, true);
    assert.strictEqual(fallbackTreeRes.updatedCount, 1);

    // 3. 运行时 persistScriptUpdate：跳过抛错作用域（如未开角色卡的 character）、通过 updateScriptTreesWith 更新文件夹中的脚本
    // 起始使用 @main，确保无论当前构建处于正式 Tag 还是 +dev 态都不会先被启动自愈改写，行为完全确定
    const initialGlobalJs = `// 注释保留\nimport 'https://cdn.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js';`;
    let globalTrees = [
      {
        type: 'folder',
        id: 'f-global',
        name: '插件',
        scripts: [
          { type: 'script', id: 'script-uuid-xyz', name: '自定义名称', content: initialGlobalJs },
          { type: 'script', id: 'keep-me', name: '保留', content: otherJs }
        ]
      }
    ];
    let presetTrees = [
      { type: 'script', id: 'preset-other', name: '预设脚本', content: otherJs }
    ];
    let updateWithCalls = 0;
    const rtEnv = {
      hasTavernHelper: true,
      tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED' },
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      getScriptId: () => 'script-uuid-xyz',
      getScriptTrees: ({ type }) => {
        if (type === 'character') throw new Error('没有打开角色卡');
        if (type === 'global') return globalTrees;
        if (type === 'preset') return presetTrees;
        return [];
      },
      updateScriptTreesWith: (updater, { type }) => {
        updateWithCalls++;
        if (type === 'global') {
          globalTrees = updater(globalTrees);
          return globalTrees;
        }
        return [];
      },
      toastr: { info() {}, success() {}, warning() {} }
    };
    const rt = mod.initTavernHelper(rtEnv);
    await Promise.resolve();
    assert.strictEqual(updateWithCalls, 0, '初始化阶段绝不得自动调用 updateScriptTreesWith 触发脚本重装或卡死');
    const pRes = await rt.persistScriptUpdate(nextUrl);
    assert.strictEqual(pRes.supported, true);
    assert.strictEqual(pRes.updated, true);
    assert.deepStrictEqual(pRes.scopes, ['global']);
    assert.strictEqual(updateWithCalls, 1, '无需变动的 preset 与抛错的 character 不应触发写入');
    assert.strictEqual(globalTrees[0].scripts[0].content, `// 注释保留\nimport '${nextUrl}';`);
    assert.strictEqual(globalTrees[0].scripts[1].content, otherJs);

    // 即使在 @v1.1.0 启动场景下也不应自动写库，只通过 detectOlderHostScript 只读检测
    globalTrees[0].scripts[0].content = oldJs;
    updateWithCalls = 0;
    const rtOld = mod.initTavernHelper(rtEnv);
    await Promise.resolve();
    assert.strictEqual(updateWithCalls, 0, '即使宿主脚本是旧版本号，初始化时也绝不能主动触发重写');
    const hasOlder = await rtOld.detectOlderHostScript();
    assert.strictEqual(typeof hasOlder, 'boolean');
    rtOld.destroy();
    rt.destroy();

    // 4. 跨作用域两阶段隔离：当前运行脚本位于 character，global 中另有旧版/禁用副本时，绝不得误改 global 副本
    let multiGlobal = [
      { type: 'script', id: 'old-disabled-global', name: '古法杀古风', enabled: false, content: oldJs },
      { type: 'script', id: 'old-backup-global', name: '古法杀古风', enabled: true, content: oldJs }
    ];
    let multiChar = [
      { type: 'script', id: 'active-char-id', name: '角色卡内杀古风', enabled: true, content: oldJs }
    ];
    const touchedScopes = [];
    const multiEnv = {
      hasTavernHelper: true,
      tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED' },
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      getScriptId: () => 'active-char-id',
      getScriptTrees: ({ type }) => (type === 'global' ? multiGlobal : type === 'character' ? multiChar : []),
      updateScriptTreesWith: (updater, { type }) => {
        touchedScopes.push(type);
        if (type === 'global') {
          multiGlobal = updater(multiGlobal);
          return multiGlobal;
        }
        if (type === 'character') {
          multiChar = updater(multiChar);
          return multiChar;
        }
        return [];
      },
      toastr: { info() {}, success() {}, warning() {} }
    };
    const rtMulti = mod.initTavernHelper(multiEnv);
    const multiRes = await rtMulti.persistScriptUpdate(nextUrl);
    assert.deepStrictEqual(multiRes.scopes, ['character'], '已通过 scriptId 精确定位到 character，绝不得顺手改写 global 副本');
    assert.deepStrictEqual(touchedScopes, ['character']);
    assert.strictEqual(multiChar[0].content, `// 注释保留\nimport '${nextUrl}';`);
    assert.strictEqual(multiGlobal[0].content, oldJs, 'global 中的禁用旧副本必须原样保留');
    assert.strictEqual(multiGlobal[1].content, oldJs, 'global 中的另一份旧副本绝不得被误改');
    // 兜底扫描模式下（无 scriptId）也应自动跳过 enabled: false 的禁用副本
    const fbSkipDisabled = mod.rewriteAntiArchaicInScriptTrees(multiGlobal, nextUrl, { scriptId: null });
    assert.strictEqual(fbSkipDisabled.updatedCount, 1);
    assert.strictEqual(fbSkipDisabled.trees[0].content, oldJs, '兜底模式不得改写已禁用的脚本副本');
    assert.strictEqual(fbSkipDisabled.trees[1].content, `// 注释保留\nimport '${nextUrl}';`);
    rtMulti.destroy();
  });

  test('tavern-helper: 配置持久化、跨实例防覆写同步、写失败告警、损坏备份与跨版本透传回归', async () => {
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);
    const STORAGE_KEY = 'anti_archaic_helper_config_v1';
    const BACKUP_KEY = 'anti_archaic_helper_config_v1_corrupt_backup';

    // 1. 跨标签页/多实例同步与防旧快照整包覆写
    const sharedMap = new Map();
    const sharedStorage = {
      getItem: k => (sharedMap.has(k) ? sharedMap.get(k) : null),
      setItem: (k, v) => sharedMap.set(k, String(v))
    };
    const sharedMessages = [{ message_id: 0, role: 'assistant', message: '掌柜拿着玉佩对同僚说道' }];
    const makeSharedEnv = () => ({
      hasTavernHelper: true,
      localStorage: sharedStorage,
      tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED' },
      eventOn: () => ({ stop() {} }),
      getChatMessages: id => sharedMessages.filter(m => m.message_id === id).map(m => ({ ...m })),
      setChatMessages: async updates => {
        for (const u of updates) {
          const target = sharedMessages.find(m => m.message_id === u.message_id);
          if (target && typeof u.message === 'string') target.message = u.message;
        }
      },
      getLastMessageId: () => 0,
      toastr: { info() {}, success() {}, warning() {} }
    });

    const rtA = mod.initTavernHelper(makeSharedEnv());
    const rtB = mod.initTavernHelper(makeSharedEnv());
    rtB.setConfig({ disabledRules: ['杀玉佩→吊坠'], whitelist: ['同僚'] });
    // rtA 无需重启即可在消息处理前对齐 rtB 写入的禁用规则与白名单
    await rtA.processMessage(0);
    assert.strictEqual(sharedMessages[0].message, '老板拿着玉佩对同僚说道');
    // rtA 修改无关开关时，绝不得拿旧快照覆写掉 rtB 的禁用词与白名单
    rtA.setConfig({ showToast: false });
    const persistedAfterA = JSON.parse(sharedMap.get(STORAGE_KEY));
    assert.deepStrictEqual(persistedAfterA.disabledRules, ['杀玉佩→吊坠']);
    assert.deepStrictEqual(persistedAfterA.whitelist, ['同僚']);
    assert.strictEqual(persistedAfterA.showToast, false);
    rtA.destroy();
    rtB.destroy();

    // 2. localStorage 配额溢出（QuotaExceededError）非静默告警且不破坏已落盘数据
    const quotaMap = new Map([
      [STORAGE_KEY, JSON.stringify({ whitelist: ['原词'], disabledRules: ['杀玉佩→吊坠'] })]
    ]);
    let failWrite = false;
    const quotaWarnings = [];
    const rtQuota = mod.initTavernHelper({
      hasTavernHelper: true,
      localStorage: {
        getItem: k => (quotaMap.has(k) ? quotaMap.get(k) : null),
        setItem: (k, v) => {
          if (failWrite) {
            const err = new Error('QuotaExceededError');
            err.name = 'QuotaExceededError';
            throw err;
          }
          quotaMap.set(k, String(v));
        }
      },
      tavern_events: {},
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      toastr: {
        info() {},
        success() {},
        warning: msg => quotaWarnings.push(msg)
      }
    });
    failWrite = true;
    rtQuota.setConfig({ whitelist: ['原词', '新增失败词'] });
    assert.strictEqual(quotaWarnings.length, 1, '写盘失败时必须发出 warning 告警，绝不能静默吞错');
    assert.ok(quotaWarnings[0].includes('写入本地存储失败'));
    const keptPayload = JSON.parse(quotaMap.get(STORAGE_KEY));
    assert.deepStrictEqual(keptPayload.whitelist, ['原词'], '写入失败时原已落盘数据不得被破坏');
    rtQuota.destroy();

    // 3. 损坏 JSON 读取保护与备份键留存
    const corruptMap = new Map([[STORAGE_KEY, '{broken']]);
    const rtBroken = mod.initTavernHelper({
      hasTavernHelper: true,
      localStorage: {
        getItem: k => (corruptMap.has(k) ? corruptMap.get(k) : null),
        setItem: (k, v) => corruptMap.set(k, String(v))
      },
      tavern_events: {},
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      toastr: { info() {}, success() {}, warning() {} }
    });
    assert.deepStrictEqual(rtBroken.getConfig().whitelist, []);
    assert.strictEqual(corruptMap.get(BACKUP_KEY), '{broken', '损坏配置原串必须自动留存到备份键');
    rtBroken.destroy();

    // 4. 跨版本未知 disabledRules / ruleOverrides / ruleHistory 透传保留
    const crossVerCfg = mod.normalizeConfig({
      disabledRules: ['杀玉佩→吊坠', '未来新版规则名'],
      ruleOverrides: { '未来新版规则名': { findRegex: '/古风词/g', replaceString: '西幻词' } },
      ruleHistory: {
        '未来新版规则名': [{ findRegex: '/古风词/g', replaceString: '旧词', savedAt: '2026-12-12T00:00:00.000Z', note: '测试' }]
      }
    });
    assert.deepStrictEqual(crossVerCfg.disabledRules, ['杀玉佩→吊坠', '未来新版规则名']);
    assert.strictEqual(crossVerCfg.ruleOverrides['未来新版规则名'].replaceString, '西幻词');
    assert.strictEqual(crossVerCfg.ruleHistory['未来新版规则名'].length, 1);
    assert.strictEqual(mod.applyAntiArchaic('掌柜拿着玉佩', crossVerCfg).text, '老板拿着玉佩');

    // 5. 导入合并模式不覆盖预览后其他实例新增的本地白名单与禁用规则
    const impMap = new Map();
    const impStorage = {
      getItem: k => (impMap.has(k) ? impMap.get(k) : null),
      setItem: (k, v) => impMap.set(k, String(v))
    };
    const makeImpEnv = () => ({
      hasTavernHelper: true,
      localStorage: impStorage,
      tavern_events: {},
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      toastr: { info() {}, success() {}, warning() {} }
    });
    const rtImp1 = mod.initTavernHelper(makeImpEnv());
    const rtImp2 = mod.initTavernHelper(makeImpEnv());
    const importPayload = JSON.stringify({ whitelist: ['导入词'], disabledRules: ['杀掌柜的|掌柜'] });
    rtImp1.previewImportConfig(importPayload, { mode: 'merge' });
    rtImp2.setConfig({ whitelist: ['本地新增茶会'], disabledRules: ['杀同僚→同事'] });
    const mergedImpRes = rtImp1.importConfig(importPayload, { mode: 'merge' });
    assert.ok(mergedImpRes.config.whitelist.includes('本地新增茶会'));
    assert.ok(mergedImpRes.config.whitelist.includes('导入词'));
    assert.ok(mergedImpRes.config.disabledRules.includes('杀同僚→同事'));
    assert.ok(mergedImpRes.config.disabledRules.includes('杀掌柜的|掌柜'));
    rtImp1.destroy();
    rtImp2.destroy();

    // 6. builtinEnabled: false 回归兼容（停用内置期间修改与持久化完整保留，恢复后无缝生效）
    const biMap = new Map();
    const biEnv = {
      hasTavernHelper: true,
      localStorage: {
        getItem: k => (biMap.has(k) ? biMap.get(k) : null),
        setItem: (k, v) => biMap.set(k, String(v))
      },
      tavern_events: {},
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      toastr: { info() {}, success() {}, warning() {} }
    };
    const rtBi1 = mod.initTavernHelper(biEnv);
    rtBi1.setConfig({
      builtinEnabled: false,
      disabledRules: ['杀玉佩→吊坠'],
      ruleOverrides: { '杀掌柜的|掌柜': { findRegex: '/掌柜/g', replaceString: '店主' } }
    });
    assert.strictEqual(rtBi1.applyAntiArchaic('掌柜拿着玉佩').text, '掌柜拿着玉佩');
    rtBi1.destroy();

    const rtBi2 = mod.initTavernHelper(biEnv);
    assert.strictEqual(rtBi2.getConfig().builtinEnabled, false);
    assert.deepStrictEqual(rtBi2.getConfig().disabledRules, ['杀玉佩→吊坠']);
    assert.strictEqual(rtBi2.getConfig().ruleOverrides['杀掌柜的|掌柜'].replaceString, '店主');
    rtBi2.setConfig({ builtinEnabled: true });
    assert.strictEqual(rtBi2.applyAntiArchaic('掌柜拿着玉佩').text, '店主拿着玉佩');
    rtBi2.destroy();

    // 7. 跨实例 MESSAGE_SWIPED 与 Mvu VARIABLE_UPDATE_ENDED 事件同步（缺陷 D1 回归）
    const evMap = new Map();
    const evStorage = {
      getItem: k => (evMap.has(k) ? evMap.get(k) : null),
      setItem: (k, v) => evMap.set(k, String(v))
    };
    const evMessages = [{ message_id: 0, role: 'assistant', message: '掌柜拿着玉佩' }];
    const listenersA = new Map();
    const mvuPayload = { stat_data: { 备注: '掌柜拿着玉佩' } };
    const rtEvA = mod.initTavernHelper({
      hasTavernHelper: true,
      localStorage: evStorage,
      tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED' },
      eventOn(evt, fn) {
        if (!listenersA.has(evt)) listenersA.set(evt, new Set());
        listenersA.get(evt).add(fn);
        return { stop: () => listenersA.get(evt)?.delete(fn) };
      },
      getChatMessages: id => evMessages.filter(m => m.message_id === id).map(m => ({ ...m })),
      setChatMessages: async updates => {
        for (const u of updates) {
          const m = evMessages.find(x => x.message_id === u.message_id);
          if (m && typeof u.message === 'string') m.message = u.message;
        }
      },
      getLastMessageId: () => 0,
      Mvu: {
        events: { VARIABLE_UPDATE_ENDED: 'mag_variable_update_ended' },
        getMvuData: () => mvuPayload,
        replaceMvuData: async () => {}
      },
      toastr: { info() {}, success() {}, warning() {} }
    });
    const rtEvB = mod.initTavernHelper({
      hasTavernHelper: true,
      localStorage: evStorage,
      tavern_events: {},
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      toastr: { info() {}, success() {}, warning() {} }
    });
    // B 关闭 handleSwipe，同时开启 sanitizeVariables 并把玉佩加入白名单
    rtEvB.setConfig({ handleSwipe: false, sanitizeVariables: true, whitelist: ['玉佩'] });
    for (const fn of [...(listenersA.get('MESSAGE_SWIPED') || [])]) {
      await fn(0);
    }
    assert.strictEqual(evMessages[0].message, '掌柜拿着玉佩', 'MESSAGE_SWIPED 应先同步 B 关闭的 handleSwipe，不再触发替换');
    for (const fn of [...(listenersA.get('mag_variable_update_ended') || [])]) {
      await fn(mvuPayload);
    }
    assert.strictEqual(mvuPayload.stat_data.备注, '老板拿着玉佩', 'MVU 回调应先同步 B 的 sanitizeVariables 与 whitelist');
    rtEvA.destroy();
    rtEvB.destroy();

    // 8. getItem 瞬时读错不误触发损坏备份 + 无变更 setConfig 跳过冗余 setItem（缺陷 D2 回归）
    let backupWriteCount = 0;
    const rtReadErr = mod.initTavernHelper({
      hasTavernHelper: true,
      localStorage: {
        getItem: () => {
          throw new Error('Storage temporarily locked');
        },
        setItem: k => {
          if (k === BACKUP_KEY) backupWriteCount++;
        }
      },
      tavern_events: {},
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      toastr: { info() {}, success() {}, warning() {} }
    });
    assert.strictEqual(backupWriteCount, 0, 'getItem 读取异常绝不得误写损坏备份键');
    rtReadErr.destroy();

    const noopMap = new Map();
    let setItemCount = 0;
    let blockNoopWrites = false;
    const noopWarnings = [];
    const rtNoop = mod.initTavernHelper({
      hasTavernHelper: true,
      localStorage: {
        getItem: k => (noopMap.has(k) ? noopMap.get(k) : null),
        setItem: (k, v) => {
          if (blockNoopWrites) throw new Error('QuotaExceededError');
          setItemCount++;
          noopMap.set(k, String(v));
        }
      },
      tavern_events: {},
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      toastr: { info() {}, success() {}, warning: msg => noopWarnings.push(msg) }
    });
    rtNoop.setConfig({ whitelist: ['茶会'] });
    assert.strictEqual(setItemCount, 1);
    blockNoopWrites = true;
    rtNoop.setConfig({ whitelist: ['茶会'] });
    assert.strictEqual(setItemCount, 1, '无实际配置变更时不得重复调用 setItem');
    assert.strictEqual(noopWarnings.length, 0, '无变更跳过写盘时不得在满配额下误报 warning');
    rtNoop.destroy();
  });

  test('tavern-helper: 自定义规则搜索与状态筛选纯逻辑与面板锚点回归', async () => {
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);
    assert.strictEqual(typeof mod.filterCustomRules, 'function');

    const sampleRules = [
      { id: 'c1', name: '炼丹替换', find: '/炼丹炉|丹炉/g', replace: '炼金炉', isRegex: true, enabled: true },
      { id: 'c2', name: '金丹改魔药', find: '九转金丹', replace: 'High-Tier Potion', isRegex: false, enabled: true },
      { id: 'c3', name: '删掉废词', find: '/(?<!魔)法宝/g', replace: '', isRegex: true, enabled: false },
      { id: 'c4', name: '禁用字面量', find: '储物袋', replace: '空间囊', isRegex: false, enabled: false }
    ];

    assert.deepStrictEqual(mod.filterCustomRules(null, '炼丹', 'all'), []);
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, '  ', 'all').map(r => r.id), ['c1', 'c2', 'c3', 'c4']);

    // 按规则名、匹配词/正则、替换词（含英文大小写不敏感与正则元字符字面搜索）
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, '金丹改', 'all').map(r => r.id), ['c2']);
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, '丹炉', 'all').map(r => r.id), ['c1']);
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, 'potion', 'all').map(r => r.id), ['c2']);
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, '(?<!', 'all').map(r => r.id), ['c3']);

    // 5 档筛选条件独立及与关键词组合
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, '', 'enabled').map(r => r.id), ['c1', 'c2']);
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, '', 'disabled').map(r => r.id), ['c3', 'c4']);
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, '', 'regex').map(r => r.id), ['c1', 'c3']);
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, '', 'literal').map(r => r.id), ['c2', 'c4']);
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, '炼', 'enabled').map(r => r.id), ['c1']);
    assert.deepStrictEqual(mod.filterCustomRules(sampleRules, '炼', 'disabled'), []);

    // 兼容未标准化对象字段（findRegex / replaceString / disabled）及非法元素 / 未知 filterMode 容错
    const rawCompat = [
      { id: 'raw1', name: '原始结构', findRegex: '/灵石/g', replaceString: 'Mana Stone', isRegex: true, disabled: true }
    ];
    assert.deepStrictEqual(mod.filterCustomRules(rawCompat, 'mana', 'disabled').map(r => r.id), ['raw1']);
    assert.deepStrictEqual(mod.filterCustomRules(rawCompat, 'mana', 'enabled'), []);
    assert.deepStrictEqual(
      mod.filterCustomRules([null, undefined, 'bad', { id: 'onlyName', name: '仅名称' }], '', 'unknown-mode').map(r => r.id),
      ['onlyName']
    );

    // 构建产物面板模板含自定义搜索栏、筛选下拉、清空按钮、统计条与替换明细跳转锚点
    const distSource = fs.readFileSync(distPath, 'utf8');
    for (const token of [
      'id="aa-custom-search"',
      'id="aa-custom-filter"',
      'id="aa-custom-clear-search"',
      'id="aa-custom-stats"',
      'data-aa-action="custom-clear-search"',
      'data-aa-action="jump-custom"',
      'id="aa-custom-enabled"',
      'id="aa-btn-toggle-all-custom"',
      'id="aa-custom-closed-banner"',
      'data-aa-action="toggle-all-custom"'
    ]) {
      assert.ok(distSource.includes(token), `dist/anti-archaic.js 缺少预期锚点: ${token}`);
    }
    assert.strictEqual(distSource.includes('id="aa-custom-toggle-builtin-btn"'), false, '自定义页右上角不应再残留内置规则开关按钮');
  });

  test('tavern-helper: 一键关闭自定义规则（customEnabled）正文/变量隔离、单条状态保留与导入兼容', async () => {
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);

    assert.strictEqual(mod.DEFAULT_CONFIG.customEnabled, true);
    assert.strictEqual(mod.normalizeConfig({}).customEnabled, true);
    assert.strictEqual(mod.normalizeConfig({ customEnabled: false }).customEnabled, false);

    const customList = [
      { id: 'ce1', name: '金丹改魔药', find: '九转金丹', replace: '高阶魔药', isRegex: false, enabled: true },
      { id: 'ce2', name: '禁用条保留', find: '灵石', replace: '魔石', isRegex: false, enabled: false }
    ];

    // customEnabled: false 时仅执行内置规则，自定义规则（正文 + JSONPatch + 变量树）均不生效
    const offCfg = mod.normalizeConfig({
      builtinEnabled: true,
      customEnabled: false,
      sanitizeVariables: true,
      customRules: customList
    });
    const textWithPatch = '掌柜拿着九转金丹和灵石<JSONPatch>[{"op":"replace","path":"/道具","value":"掌柜的九转金丹"}]</JSONPatch>';
    const offRes = mod.applyAntiArchaic(textWithPatch, offCfg);
    assert.strictEqual(offRes.text, '老板拿着九转金丹和灵石<JSONPatch>[{"op":"replace","path":"/道具","value":"老板九转金丹"}]</JSONPatch>');
    assert.strictEqual(offRes.details.some(d => d.isCustom), false, '关闭自定义规则后不得命中任何自定义规则');

    const varTree = { stat_data: { 描述: '掌柜拿着九转金丹' } };
    const varOffRes = mod.sanitizeVariableTree(varTree, offCfg);
    assert.strictEqual(varOffRes.data.stat_data.描述, '老板拿着九转金丹');

    // 双总关（builtinEnabled: false 且 customEnabled: false）时不产生任何替换
    const bothOff = mod.applyAntiArchaic(textWithPatch, { ...offCfg, builtinEnabled: false });
    assert.strictEqual(bothOff.changed, false);
    assert.strictEqual(bothOff.text, textWithPatch);

    // 恢复开启 customEnabled 后，单条 enabled/disabled 状态必须完好保留
    const restoredCfg = mod.normalizeConfig({ ...offCfg, customEnabled: true });
    assert.deepStrictEqual(restoredCfg.customRules.map(r => r.enabled), [true, false]);
    const onRes = mod.applyAntiArchaic('掌柜拿着九转金丹和灵石', restoredCfg);
    assert.strictEqual(onRes.text, '老板拿着高阶魔药和灵石');

    // 导入导出与预览兼容：支持单开关片段，且合并旧版缺字段配置时不覆盖本地 customEnabled: false
    const snippetPreview = mod.previewImportConfigData(
      JSON.stringify({ customEnabled: false }),
      mod.DEFAULT_CONFIG,
      { mode: 'merge' }
    );
    assert.strictEqual(snippetPreview.sourceKind, 'helper-config');
    assert.deepStrictEqual(
      snippetPreview.flagChanges.map(f => ({ key: f.key, from: f.from, to: f.to })),
      [{ key: 'customEnabled', from: true, to: false }]
    );

    const legacyPreview = mod.previewImportConfigData(
      JSON.stringify({ whitelist: ['茶会'] }),
      { customEnabled: false, customRules: customList },
      { mode: 'merge' }
    );
    assert.strictEqual(legacyPreview.flagChanges.length, 0, '预览合并缺少 customEnabled 的旧配置时不应触发开关变更');

    const legacyImport = mod.importConfigData(
      JSON.stringify({ whitelist: ['茶会'] }),
      { customEnabled: false, customRules: customList },
      { mode: 'merge' }
    );
    assert.strictEqual(legacyImport.config.customEnabled, false, '合并缺少 customEnabled 的旧版配置时应保留本地关闭状态');
    assert.strictEqual(legacyImport.config.customRules.length, 2);

    const patchMerge = mod.importConfigData(
      JSON.stringify({
        schema: 'anti-archaic-patch-v1',
        disabledRules: [],
        overrides: {},
        customRules: {
          'regex-测试补丁.json': { scriptName: '测试补丁', findRegex: '/修仙/g', replaceString: '魔法', disabled: false }
        }
      }),
      { customEnabled: false, customRules: customList },
      { mode: 'merge' }
    );
    assert.strictEqual(patchMerge.sourceKind, 'studio-patch');
    assert.strictEqual(patchMerge.config.customEnabled, false, '合并工作台补丁包时必须保留本地 customEnabled 关闭状态');

    const legacyReplace = mod.importConfigData(
      JSON.stringify({ whitelist: ['茶会'] }),
      { customEnabled: false, customRules: customList },
      { mode: 'replace' }
    );
    assert.strictEqual(legacyReplace.config.customEnabled, true, '覆盖导入缺字段配置时 customEnabled 应按默认 true 重置');

    // 运行时跨实例同步 customEnabled: false 并作用于 processMessage 与 sanitizeVariablesNow
    const syncMap = new Map();
    const syncStorage = {
      getItem: k => (syncMap.has(k) ? syncMap.get(k) : null),
      setItem: (k, v) => syncMap.set(k, String(v))
    };
    const syncMsgs = [{ message_id: 0, role: 'assistant', message: '掌柜拿着九转金丹。' }];
    let syncVars = { stat_data: { 道具: '掌柜的九转金丹' } };
    const makeSyncEnv = () => ({
      hasTavernHelper: true,
      localStorage: syncStorage,
      tavern_events: {},
      eventOn: () => ({ stop() {} }),
      getChatMessages: id => syncMsgs.filter(m => m.message_id === id).map(m => ({ ...m })),
      setChatMessages: async updates => {
        for (const u of updates) {
          const m = syncMsgs.find(x => x.message_id === u.message_id);
          if (m && typeof u.message === 'string') m.message = u.message;
        }
      },
      getVariables: async ({ type }) => (type === 'message' ? JSON.parse(JSON.stringify(syncVars)) : {}),
      replaceVariables: async (next, { type }) => {
        if (type === 'message') syncVars = JSON.parse(JSON.stringify(next));
      },
      getLastMessageId: () => 0,
      toastr: { info() {}, success() {}, warning() {} }
    });
    const instA = mod.initTavernHelper(makeSyncEnv());
    const instB = mod.initTavernHelper(makeSyncEnv());
    instA.setConfig({ builtinEnabled: true, customEnabled: false, sanitizeVariables: true, customRules: customList });
    assert.strictEqual(instB.getConfig().customEnabled, false);
    await instB.processMessage(0);
    await instB.sanitizeVariablesNow({ messageId: 0 });
    assert.strictEqual(syncMsgs[0].message, '老板拿着九转金丹。', '跨实例关闭 customEnabled 后仅执行内置规则');
    assert.strictEqual(syncVars.stat_data.道具, '老板九转金丹', '跨实例关闭 customEnabled 后变量净化仅执行内置规则');
    instA.destroy();
    instB.destroy();
  });

  test('tavern-helper: 设置页 export-file 文件名契约与 hot-reload-update rt.api 桥接回归', async () => {
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(`${pathToFileURL(distPath).href}?t=${Date.now()}_settings_bridge`);
    const storeMap = new Map();
    const storage = {
      getItem: k => (storeMap.has(k) ? storeMap.get(k) : null),
      setItem: (k, v) => storeMap.set(k, String(v)),
      removeItem: k => storeMap.delete(k)
    };
    const toasts = [];
    const downloaded = [];
    const prevDoc = globalThis.document;
    const prevURL = globalThis.URL;
    const prevBlob = globalThis.Blob;

    // 轻量 Mock DOM：支持 export-file 下载链接拦截与真实 openPanel 挂载
    const listeners = new Map();
    const queriedNodes = new Map();
    const makeEl = (tag, attrs = {}) => ({
      tagName: tag.toUpperCase(),
      id: attrs.id || '',
      style: { setProperty() {} },
      classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
      isConnected: true,
      disabled: false,
      checked: false,
      value: '',
      textContent: '',
      innerHTML: '',
      dataset: {},
      _attrs: { ...attrs },
      getAttribute(k) { return this._attrs[k] ?? null; },
      setAttribute(k, v) { this._attrs[k] = String(v); },
      closest(sel) {
        if (sel === '[data-aa-action]' && this._attrs['data-aa-action']) return this;
        return null;
      },
      querySelector(sel) {
        if (!queriedNodes.has(sel)) queriedNodes.set(sel, makeEl('div', { id: sel.replace(/^#/, '') }));
        return queriedNodes.get(sel);
      },
      querySelectorAll() { return []; },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener() {},
      appendChild() {},
      remove() {},
      contains: () => false,
      click() {
        if (this.tagName === 'A') downloaded.push({ download: this.download, href: this.href });
      }
    });

    const overlayEl = makeEl('div', { id: 'anti-archaic-helper-modal' });
    const mockDoc = {
      documentElement: { appendChild() {} },
      body: { appendChild() {}, removeChild() {} },
      activeElement: null,
      defaultView: null,
      getElementById: () => null,
      createElement: tag => (tag === 'div' && !overlayEl._created ? ((overlayEl._created = true), overlayEl) : makeEl(tag))
    };
    globalThis.document = mockDoc;
    globalThis.URL = {
      createObjectURL: () => 'blob:mock-config-export',
      revokeObjectURL() {}
    };
    globalThis.Blob = class MockBlob {
      constructor(parts, opts) { this.parts = parts; this.type = opts?.type || ''; }
    };

    let rt = null;
    try {
      rt = mod.initTavernHelper({
        hasTavernHelper: true,
        localStorage: storage,
        tavern_events: {},
        eventOn: () => ({ stop() {} }),
        getChatMessages: () => [],
        getLastMessageId: () => -1,
        toastr: {
          info: m => toasts.push({ level: 'info', m }),
          success: m => toasts.push({ level: 'success', m }),
          warning: m => toasts.push({ level: 'warning', m })
        }
      });
      rt.openPanel('settings');
      const clickHandlers = listeners.get('click') || [];
      assert.ok(clickHandlers.length >= 1, '面板应绑定 click 委托处理器');

      // 1. 验证 export-file 默认下载文件名严格为 anti-archaic-helper-config.json
      const exportBtn = makeEl('button', { 'data-aa-action': 'export-file' });
      for (const h of clickHandlers) await h({ target: exportBtn });
      assert.strictEqual(downloaded.length, 1, '点击 export-file 应触发一次 JSON 下载');
      assert.strictEqual(downloaded[0].download, 'anti-archaic-helper-config.json', '导出配置默认文件名不得被误替换');

      // 2. 静态源码回归防线：tab-settings.js 热更新分支必须使用 rt.api 而非未定义的裸 api
      const tabSettingsSrc = fs.readFileSync(
        path.join(REPO_ROOT, 'tavern-helper', 'src', 'ui', 'tab-settings.js'),
        'utf8'
      );
      assert.ok(tabSettingsSrc.includes('nextApi !== rt.api'), 'hot-reload-update 必须通过 rt.api 比对当前运行时实例');
      assert.ok(!/\bnextApi\s*!==\s*api\b/.test(tabSettingsSrc), 'hot-reload-update 禁止引用未桥接的裸变量 api');
      assert.ok(!tabSettingsSrc.includes('anti-archaic-helper-rt.config.json'), '禁止残留误替换文件名');
    } finally {
      if (rt) rt.destroy();
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
      if (prevURL === undefined) delete globalThis.URL;
      else globalThis.URL = prevURL;
      if (prevBlob === undefined) delete globalThis.Blob;
      else globalThis.Blob = prevBlob;
    }
  });
}

module.exports = registerTests;

if (require.main === module) {
  runSuiteList([registerTests], process.argv[2] || '');
}
