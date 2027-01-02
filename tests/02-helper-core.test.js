// 酒馆助手核心构建产物同步、全量 __ALL__ 规则、安全区/白名单与更新评估回归
const {
  assert,
  fs,
  path,
  pathToFileURL,
  buildTavernHelper,
  REPO_ROOT,
  withTempDir,
  runSuiteList
} = require('./helpers');

function registerTests(test) {
  // ---------------------------------------------------------------------------
  // 6. 酒馆助手单文件脚本构建产物（dist/anti-archaic.js）与运行时模拟测试
  // ---------------------------------------------------------------------------
  test('tavern-helper: 构建产物与规则库同步、全量 __ALL__ 用例 0 失败、安全区/白名单与事件撤回正常', async () => {
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    assert.ok(fs.existsSync(distPath), '缺少产物 dist/anti-archaic.js');

    // 1. 验证构建结果确定性且与当前 dist/anti-archaic.js 字节一致
    withTempDir(dir => {
      const tmpOut = path.join(dir, 'anti-archaic.js');
      const built = buildTavernHelper(REPO_ROOT, tmpOut);
      assert.strictEqual(built.ruleCount, 298);
      assert.strictEqual(
        fs.readFileSync(tmpOut, 'utf8'),
        fs.readFileSync(distPath, 'utf8'),
        'dist/anti-archaic.js 与当前 regex-*.json 不同步，请运行 node build-tavern-helper.js'
      );
    });

    // 2. 动态 ESM 导入、验证老版本热更新正则兼容并跑全量 test-cases.json 的 __ALL__ 用例
    const mod = await import(pathToFileURL(distPath).href);
    assert.strictEqual(mod.RULE_COUNT, 298);
    assert.strictEqual(typeof mod.applyAntiArchaic, 'function');
    assert.strictEqual(globalThis.__ANTI_ARCHAIC_HELPER__, undefined, 'Node 环境下不应自动挂载酒馆助手实例');
    const distSourceRaw = fs.readFileSync(distPath, 'utf8');
    const selfReloadCheck = mod.validateHotReloadSource(distSourceRaw, 'v0.0.1');
    assert.strictEqual(
      selfReloadCheck.ok,
      true,
      `构建产物必须保留顶层 export const SCRIPT_VERSION 以兼容老版本热更新: ${selfReloadCheck.message || ''}`
    );
    assert.strictEqual(selfReloadCheck.remoteVersion, mod.SCRIPT_VERSION);
    const sameVerReloadCheck = mod.validateHotReloadSource(distSourceRaw, mod.SCRIPT_VERSION);
    assert.strictEqual(sameVerReloadCheck.ok, true, '同版本热更新自检必须返回 ok=true');
    assert.strictEqual(Object.keys(mod).length, 84, `dist/anti-archaic.js 公开导出数量契约应锁死为 84，实际: ${Object.keys(mod).length}`);

    // 验证 ensureInlineScriptVersionExport 在多种版本格式、CRLF、无尾逗号及异常结构下的 fail-fast 行为
    const { ensureInlineScriptVersionExport } = require('../build-tavern-helper');
    for (const ver of ['v1.3.4', 'v1.3.4+dev', 'v1.3.4-beta.1']) {
      const sampleLf = `var SCRIPT_VERSION = "${ver}";\nvar FOO = 1;\nexport {\n  FOO,\n  SCRIPT_VERSION\n};\n`;
      const outLf = ensureInlineScriptVersionExport(sampleLf, ver);
      assert.ok(outLf.includes(`export const SCRIPT_VERSION = "${ver}";`), `${ver} 应提升顶层 export const`);
      assert.ok(!/export\s*\{[\s\S]*\bSCRIPT_VERSION\b/.test(outLf), `${ver} 末尾聚合 export 不得残留 SCRIPT_VERSION`);

      const sampleCrlf = `var SCRIPT_VERSION = "${ver}";\r\nvar FOO = 1;\r\nexport {\r\n  SCRIPT_VERSION,\r\n  FOO\r\n};\r\n`;
      const outCrlf = ensureInlineScriptVersionExport(sampleCrlf, ver);
      assert.ok(outCrlf.includes(`export const SCRIPT_VERSION = "${ver}";`), `${ver} CRLF 应正常提升`);
      assert.ok(!/export\s*\{[\s\S]*\bSCRIPT_VERSION\b/.test(outCrlf), `${ver} CRLF 末尾聚合 export 不得残留 SCRIPT_VERSION`);
    }
    assert.throws(
      () => ensureInlineScriptVersionExport('const X = 1;\nexport {\n  X\n};\n', 'v1.3.4'),
      /缺少 var SCRIPT_VERSION/,
      '缺少 var SCRIPT_VERSION 时必须抛错'
    );
    assert.throws(
      () => ensureInlineScriptVersionExport('var SCRIPT_VERSION = "v1.3.4";\nexport { SCRIPT_VERSION };\n', 'v1.3.4'),
      /未能.*移除 SCRIPT_VERSION/,
      '末尾聚合 export 未实际移除 SCRIPT_VERSION 时必须 fail-fast 抛错'
    );

    const cases = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'test-cases.json'), 'utf8').replace(/^\uFEFF/, ''));
    let allCount = 0;
    for (const [name, target, inp, expected] of cases) {
      if (target !== '__ALL__') continue;
      allCount++;
      const res = mod.applyAntiArchaic(inp, { protectCodeAndTags: false });
      assert.strictEqual(res.text, expected, `酒馆助手引擎用例失败 [${name}]: 实际=${JSON.stringify(res.text)} 期望=${JSON.stringify(expected)}`);
    }
    assert.ok(allCount >= 500, `期望验证大量 __ALL__ 用例，实际: ${allCount}`);

    // 3. 安全区保护、数学比较不误吞、<think> 跳过、白名单、自定义规则
    const htmlRes = mod.applyAntiArchaic('<div data-role="掌柜">掌柜递来玉佩</div><style>.老夫{}</style>```js\nconst 玉佩=1;\n```');
    assert.strictEqual(
      htmlRes.text,
      '<div data-role="掌柜">老板递来吊坠</div><style>.老夫{}</style>```js\nconst 玉佩=1;\n```'
    );
    assert.strictEqual(htmlRes.changed, true);

    const mathRes = mod.applyAntiArchaic('如果 a<b 且老夫说 c>d');
    assert.strictEqual(mathRes.text, '如果 a<b 且我说 c>d');

    const thinkSkip = mod.applyAntiArchaic(
      '<think>老夫思考玉佩</think><thought>掌柜盘算</thought><思考>闭关修炼</思考><思维链>炼金公会分堂</思维链>老夫收起玉佩',
      { skipThinkBlock: true }
    );
    assert.strictEqual(
      thinkSkip.text,
      '<think>老夫思考玉佩</think><thought>掌柜盘算</thought><思考>闭关修炼</思考><思维链>炼金公会分堂</思维链>我收起吊坠',
      '跳过思考链应覆盖内置扩展的英文与中文思维链标签'
    );

    // 自定义排除标签（支持 <小剧场> 自动规范化）+ 自定义排除正则（含注释定界与内部含 <JSONPatch>）+ 显式排除 JSONPatch 本身
    const customExcludeRes = mod.applyAntiArchaic(
      '<小剧场>掌柜在贵妃榻上闭关</小剧场>[OOC]老夫测试<JSONPatch>[{"op":"replace","path":"/k","value":"玉佩"}]</JSONPatch>[/OOC]<!--OOC-->掌柜<!--/OOC--><JSONPatch>[{"op":"replace","path":"/a","value":"掌柜"}]</JSONPatch>掌柜收起玉佩',
      {
        skipThinkBlock: true,
        sanitizeVariables: true,
        excludeBlocks: [
          '<小剧场>',
          '/\\[OOC\\][\\s\\S]*?\\[\\/OOC\\]/gi',
          '/<!--OOC-->[\\s\\S]*?<!--\\/OOC-->/gi'
        ]
      }
    );
    assert.strictEqual(
      customExcludeRes.text,
      '<小剧场>掌柜在贵妃榻上闭关</小剧场>[OOC]老夫测试<JSONPatch>[{"op":"replace","path":"/k","value":"玉佩"}]</JSONPatch>[/OOC]<!--OOC-->掌柜<!--/OOC--><JSONPatch>[{"op":"replace","path":"/a","value":"老板"}]</JSONPatch>老板收起吊坠',
      '自定义排除正则必须优先于注释/<JSONPatch> 掩码执行且不干扰后续正常 <JSONPatch>'
    );

    // 用户显式将 JSONPatch 加入 excludeBlocks 时，应彻底跳过而不被净化 value
    const excludeJpRes = mod.applyAntiArchaic(
      '<JSONPatch>[{"op":"replace","path":"/a","value":"掌柜"}]</JSONPatch>掌柜',
      { sanitizeVariables: true, excludeBlocks: ['JSONPatch'] }
    );
    assert.strictEqual(
      excludeJpRes.text,
      '<JSONPatch>[{"op":"replace","path":"/a","value":"掌柜"}]</JSONPatch>老板',
      '显式排除 JSONPatch 标签时不得进入 JSONPatch 净化队列'
    );

    // parseRulePattern 禁止 y 粘连标志
    assert.strictEqual(mod.parseRulePattern('/掌柜/y', true).ok, false, '必须拒绝 y（粘连）标志避免静默失效');

    // 合并导入旧版缺字段配置（不含 sanitizeChatVariables / sanitizeVariables）不得重置本地已开启的布尔开关；同时支持仅含新字段的配置片段
    const legacyMerge = mod.importConfigData(
      JSON.stringify({ whitelist: ['旧备份词'] }),
      { sanitizeVariables: true, sanitizeChatVariables: true, skipThinkBlock: true, whitelist: ['本地词'] },
      { mode: 'merge' }
    );
    assert.strictEqual(legacyMerge.config.sanitizeVariables, true, '合并旧版缺字段配置不得重置本地 sanitizeVariables');
    assert.strictEqual(legacyMerge.config.sanitizeChatVariables, true, '合并旧版缺字段配置不得重置本地 sanitizeChatVariables');
    assert.strictEqual(legacyMerge.config.skipThinkBlock, true, '合并旧版缺字段配置不得重置本地 skipThinkBlock');
    assert.deepStrictEqual(legacyMerge.config.whitelist.sort(), ['旧备份词', '本地词'].sort());

    const newFieldOnlyPreview = mod.previewImportConfigData(
      JSON.stringify({ excludeBlocks: ['summary'], excludeVarKeys: ['sys_*'] }),
      { excludeBlocks: [], excludeVarKeys: [] },
      { mode: 'merge' }
    );
    assert.deepStrictEqual(newFieldOnlyPreview.addedExcludeBlocks, ['summary']);
    assert.deepStrictEqual(newFieldOnlyPreview.addedExcludeVarKeys, ['sys_*']);

    const wlRes = mod.applyAntiArchaic('药膏和玉佩都在老夫手里', { whitelist: ['药膏', '老夫'] });
    assert.strictEqual(wlRes.text, '药膏和吊坠都在老夫手里');

    const customRes = mod.applyAntiArchaic('拿出九转金丹和炼丹炉', {
      customRules: [
        { id: 'c1', name: '金丹', find: '九转金丹', replace: '高阶魔药', isRegex: false, enabled: true },
        { id: 'c2', name: '丹炉', find: '/炼丹炉|丹炉/g', replace: '炼金炉', isRegex: true, enabled: true },
        { id: 'c3', name: '禁用项', find: '拿出', replace: '丢掉', isRegex: false, enabled: false }
      ]
    });
    assert.strictEqual(customRes.text, '拿出高阶魔药和炼金炉');

    // 3b. 内置规则单条禁用、覆写与非法正则校验
    const disabledBuiltin = mod.applyAntiArchaic('掌柜收起玉佩', { disabledRules: ['杀玉佩→吊坠'] });
    assert.strictEqual(disabledBuiltin.text, '老板收起玉佩');

    const overrideBuiltin = mod.applyAntiArchaic('掌柜收起玉佩', {
      ruleOverrides: { '杀玉佩→吊坠': { findRegex: '/玉佩/g', replaceString: '护符' } }
    });
    assert.strictEqual(overrideBuiltin.text, '老板收起护符');

    assert.strictEqual(mod.parseRulePattern('/(/g', true).ok, false, '非法正则应被拦截');
    assert.strictEqual(mod.parseRulePattern('/a*/g', true).ok, false, '空串匹配正则应被拦截');

    // 3c. 配置导出、合并/覆盖导入、非法输入拦截，以及兼容工作台 anti-archaic-patch-v1
    const exported = mod.exportConfigData({
      whitelist: ['药膏'],
      disabledRules: ['杀玉佩→吊坠'],
      ruleOverrides: { '杀掌柜的|掌柜': { findRegex: '/掌柜/g', replaceString: '店主' } },
      customRules: [{ id: 'c1', name: '金丹', find: '九转金丹', replace: '高阶魔药', isRegex: false, enabled: true }]
    });
    assert.strictEqual(exported.schema, 'anti-archaic-helper-config-v1');

    const mergedImport = mod.importConfigData(JSON.stringify(exported), {
      whitelist: ['百夫长'],
      customRules: [{ id: 'c0', name: '本地旧词', find: '筑基', replace: '进阶', isRegex: false, enabled: true }]
    }, { mode: 'merge' });
    assert.deepStrictEqual(mergedImport.config.whitelist.sort(), ['百夫长', '药膏'].sort());
    assert.strictEqual(mergedImport.config.customRules.length, 2);
    assert.strictEqual(mergedImport.config.disabledRules.includes('杀玉佩→吊坠'), true);
    assert.strictEqual(mergedImport.config.ruleOverrides['杀掌柜的|掌柜'].replaceString, '店主');

    const replacedImport = mod.importConfigData(exported, { whitelist: ['百夫长'] }, { mode: 'replace' });
    assert.deepStrictEqual(replacedImport.config.whitelist, ['药膏']);

    const studioPatch = {
      schema: 'anti-archaic-patch-v1',
      overrides: {
        'regex-杀玉佩→吊坠.json': {
          scriptName: '杀玉佩→吊坠',
          disabledLocally: true,
          current: { findRegex: '/玉佩/g', replaceString: '护身符' }
        }
      },
      customRules: {
        'regex-杀筑基→进阶.json': {
          id: 'studio-1',
          scriptName: '杀筑基→进阶',
          findRegex: '/筑基/g',
          replaceString: '进阶',
          disabled: false
        }
      }
    };
    const fromStudio = mod.importConfigData(studioPatch, { whitelist: ['保留词'] }, { mode: 'merge' });
    assert.strictEqual(fromStudio.sourceKind, 'studio-patch');
    assert.deepStrictEqual(fromStudio.config.whitelist, ['保留词']);
    assert.strictEqual(fromStudio.config.disabledRules.includes('杀玉佩→吊坠'), true);
    assert.strictEqual(fromStudio.config.ruleOverrides['杀玉佩→吊坠'].replaceString, '护身符');
    assert.strictEqual(fromStudio.config.customRules.some(r => r.find === '/筑基/g' && r.replace === '进阶'), true);

    assert.throws(() => mod.importConfigData('not json'), /JSON 解析失败/);
    assert.throws(() => mod.importConfigData('{}'), /无法识别/);

    // 3d. 一键关闭内置规则（builtinEnabled: false）：仅保留自定义规则、保留单条禁用/改写状态、误杀反推退回自定义建议、导入兼容
    assert.strictEqual(mod.DEFAULT_CONFIG.builtinEnabled, true);
    const onlyCustomCfg = {
      builtinEnabled: false,
      disabledRules: ['杀同僚→同事'],
      ruleOverrides: { '杀玉佩→吊坠': { findRegex: '/玉佩/g', replaceString: '护符' } },
      customRules: [
        { id: 'oc1', name: '金丹', find: '九转金丹', replace: '高阶魔药', isRegex: false, enabled: true },
        { id: 'oc2', name: '停用项', find: '掌柜', replace: '店长', isRegex: false, enabled: false }
      ]
    };
    const onlyCustomRes = mod.applyAntiArchaic(
      '掌柜递出九转金丹与玉佩<JSONPatch>[{"op":"replace","path":"/item","value":"掌柜的九转金丹"}]</JSONPatch>',
      { ...onlyCustomCfg, sanitizeVariables: true }
    );
    assert.strictEqual(
      onlyCustomRes.text,
      '掌柜递出高阶魔药与玉佩<JSONPatch>[{"op":"replace","path":"/item","value":"掌柜的高阶魔药"}]</JSONPatch>',
      '关闭内置规则后，正文与 JSONPatch 均不得触发任何内置规则或内置覆写，仅生效启用的自定义规则'
    );
    assert.strictEqual(onlyCustomRes.hitCount, 2);
    assert.ok(onlyCustomRes.details.every(d => d.isCustom === true && d.rule === '金丹'));

    // 仅关闭内置且无任何自定义规则时原样保留
    const allOffRes = mod.applyAntiArchaic('掌柜拿着玉佩和九转金丹', { builtinEnabled: false, customRules: [] });
    assert.strictEqual(allOffRes.changed, false);
    assert.strictEqual(allOffRes.text, '掌柜拿着玉佩和九转金丹');

    // 误杀反推与可疑词扫描在 builtinEnabled=false 时必须跳过内置命中与源头拼接建议（对照 builtinEnabled=true 必然命中组）
    assert.ok(mod.scanSuspectsInText('我今天我面钓了一条鱼', { builtinEnabled: true }).length > 0, '对照组：开启内置时应扫出可疑词');
    assert.deepStrictEqual(mod.scanSuspectsInText('我今天我面钓了一条鱼', { builtinEnabled: false }), []);

    const builtinHitRef = mod.analyzeMistakeDiff('老板笑着收起吊坠', '老板笑着收起玉佩', { builtinEnabled: true });
    assert.ok(builtinHitRef.hunks[0].hitRules.some(h => h.ruleName === '杀玉佩→吊坠'), '对照组：开启内置时应命中杀玉佩→吊坠');
    const customOnlyAna = mod.analyzeMistakeDiff('老板笑着收起吊坠', '老板笑着收起玉佩', { builtinEnabled: false });
    assert.strictEqual(customOnlyAna.hunks[0].hitRules.length, 0, '关闭内置后不应命中任何内置规则');
    assert.ok(customOnlyAna.hunks[0].newRuleSuggestions.length > 0, '关闭内置后应直接给出新规则建议');

    const sourceSkipAna = mod.analyzeMistakeDiff(
      '一个戴着厚圆框眼镜的老老板正趴在账簿上',
      '一个戴着厚圆框眼镜的老板正趴在账簿上',
      {
        builtinEnabled: false,
        ruleOverrides: { '杀掌柜的|掌柜': { findRegex: '/掌柜的|掌柜/g', replaceString: '老板' } }
      }
    );
    assert.strictEqual(sourceSkipAna.hunks[0].hitRules.length, 0);
    assert.strictEqual(sourceSkipAna.hunks[0].adjacentSourceRules.length, 0, '关闭内置后不应再建议升级内置源头规则');

    // 恢复开启内置规则后，原有的 disabledRules、ruleOverrides 与 ruleHistory 必须完好保留
    const cfgWithHist = {
      ...onlyCustomCfg,
      ruleHistory: {
        '杀玉佩→吊坠': [
          { findRegex: '/玉佩/g', replaceString: '吊饰', savedAt: '2026-12-01T00:00:00.000Z', note: '历史快照' }
        ]
      }
    };
    const restoredBuiltinCfg = { ...cfgWithHist, builtinEnabled: true };
    assert.strictEqual(
      mod.applyAntiArchaic('我的同僚与掌柜拿出九转金丹和玉佩', restoredBuiltinCfg).text,
      '我的同僚与老板拿出高阶魔药和护符',
      '恢复开启内置规则后，此前单条禁用（同僚）与改写（玉佩→护符）必须完好生效'
    );
    const revertedAfterRestore = mod.revertBuiltinToHistory(restoredBuiltinCfg, '杀玉佩→吊坠', 0);
    assert.strictEqual(revertedAfterRestore.ruleOverrides['杀玉佩→吊坠'].replaceString, '吊饰', 'ruleHistory 应完好保留并可回退');

    // 导入导出、差异预览与旧配置/工作台补丁兼容矩阵
    const exportedOnlyCustom = mod.exportConfigData(cfgWithHist);
    assert.strictEqual(exportedOnlyCustom.config.builtinEnabled, false);
    const flagPreview = mod.previewImportConfigData(JSON.stringify(exportedOnlyCustom), mod.DEFAULT_CONFIG, { mode: 'merge' });
    assert.ok(flagPreview.flagChanges.some(f => f.key === 'builtinEnabled' && f.from === true && f.to === false));
    const reverseFlagPreview = mod.previewImportConfigData(
      JSON.stringify({ builtinEnabled: true }),
      cfgWithHist,
      { mode: 'merge' }
    );
    assert.ok(reverseFlagPreview.flagChanges.some(f => f.key === 'builtinEnabled' && f.from === false && f.to === true));

    const legacyMergeKeepBuiltinOff = mod.importConfigData(
      JSON.stringify({ whitelist: ['测试保留'] }),
      cfgWithHist,
      { mode: 'merge' }
    );
    assert.strictEqual(legacyMergeKeepBuiltinOff.config.builtinEnabled, false, '合并旧版缺字段配置绝不得重置本地 builtinEnabled=false');
    assert.strictEqual(legacyMergeKeepBuiltinOff.config.ruleHistory['杀玉佩→吊坠'].length, 1);

    const legacyReplaceResetBuiltin = mod.importConfigData(
      JSON.stringify({ whitelist: ['测试覆盖'] }),
      cfgWithHist,
      { mode: 'replace' }
    );
    assert.strictEqual(legacyReplaceResetBuiltin.config.builtinEnabled, true, '覆盖导入缺 builtinEnabled 旧配置应复位为默认 true');
    const legacyReplacePreview = mod.previewImportConfigData(
      JSON.stringify({ whitelist: ['测试覆盖'] }),
      cfgWithHist,
      { mode: 'replace' }
    );
    assert.ok(legacyReplacePreview.flagChanges.some(f => f.key === 'builtinEnabled' && f.from === false && f.to === true));

    const studioKeepOffMerge = mod.importConfigData(studioPatch, cfgWithHist, { mode: 'merge' });
    assert.strictEqual(studioKeepOffMerge.config.builtinEnabled, false, 'merge 导入工作台补丁必须保留本地 builtinEnabled=false');
    const studioKeepOffReplace = mod.importConfigData(studioPatch, cfgWithHist, { mode: 'replace' });
    assert.strictEqual(studioKeepOffReplace.config.builtinEnabled, false, 'replace 导入工作台补丁也必须保留本地 builtinEnabled=false');

    const snippetImport = mod.importConfigData(JSON.stringify({ builtinEnabled: false }), mod.DEFAULT_CONFIG, { mode: 'merge' });
    assert.strictEqual(snippetImport.config.builtinEnabled, false);

    // 4. 模拟酒馆助手运行时：仅改 assistant、支持撤回、尊重撤回不复改、支持强制重洗与卸载
    const messages = [
      { message_id: 0, role: 'user', message: '老夫来买玉佩' },
      { message_id: 1, role: 'assistant', message: '掌柜笑着收起玉佩。' }
    ];
    const listeners = new Map();
    const registeredButtons = [];
    let setCalls = 0;

    const mockEnv = {
      hasTavernHelper: true,
      tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED' },
      eventOn(evt, fn) {
        if (!listeners.has(evt)) listeners.set(evt, new Set());
        listeners.get(evt).add(fn);
        return { stop: () => listeners.get(evt)?.delete(fn) };
      },
      getChatMessages(id) {
        const idx = id < 0 ? messages.length + id : id;
        return messages[idx] ? [{ ...messages[idx] }] : [];
      },
      setChatMessages(updates) {
        setCalls++;
        for (const u of updates) {
          const m = messages.find(x => x.message_id === u.message_id);
          if (m) m.message = u.message;
        }
      },
      getLastMessageId: () => messages.length - 1,
      appendInexistentScriptButtons(btns) {
        registeredButtons.push(...btns);
      },
      getButtonEvent: name => `BTN:${name}`,
      toastr: { info() {}, success() {}, warning() {} }
    };

    const emit = async (evt, payload) => {
      for (const fn of [...(listeners.get(evt) || [])]) {
        await fn(payload);
      }
    };

    const runtime = mod.initTavernHelper(mockEnv);
    assert.ok(runtime, '模拟环境下应成功初始化 runtime');
    assert.strictEqual(registeredButtons.length, 1);
    assert.strictEqual(registeredButtons[0].name, '古法杀古风');

    // 用户消息应被忽略
    await emit('MESSAGE_RECEIVED', 0);
    assert.strictEqual(messages[0].message, '老夫来买玉佩');
    assert.strictEqual(setCalls, 0);

    // AI 消息自动替换并记录历史
    await emit('MESSAGE_RECEIVED', 1);
    assert.strictEqual(messages[1].message, '老板笑着收起吊坠。');
    assert.strictEqual(setCalls, 1);
    assert.strictEqual(runtime.getHistory().length, 1);

    // 一键撤回恢复原文
    const rev = await runtime.revertLast();
    assert.strictEqual(rev.reverted, true);
    assert.strictEqual(messages[1].message, '掌柜笑着收起玉佩。');

    // 撤回后触发 Swipe 切回同一原文不应被强行改回
    await emit('MESSAGE_SWIPED', 1);
    assert.strictEqual(messages[1].message, '掌柜笑着收起玉佩。');

    // 手动强制处理最新 AI 楼层可以再次生效
    const forced = await runtime.processLatestAssistant();
    assert.strictEqual(forced.changed, true);
    assert.strictEqual(messages[1].message, '老板笑着收起吊坠。');

    // 4b. 模拟“加白名单后点击立即重配最新 AI 楼层”：自动先撤回原文再重新匹配；且精准替换记录仅保留最新本轮（1 条）
    messages.push({ message_id: 2, role: 'assistant', message: '我的同僚笑着收起玉佩。' });
    await emit('MESSAGE_RECEIVED', 2);
    assert.strictEqual(messages[2].message, '我的同事笑着收起吊坠。');
    assert.strictEqual(runtime.getHistory().length, 1, '精准替换记录应仅保留最新本轮，不堆积历史楼层');
    assert.strictEqual(runtime.getHistory()[0].messageId, 2);

    // 将“同僚”加入白名单后重配：应恢复“同僚”，同时保留“吊坠”
    runtime.setConfig({ whitelist: ['同僚'] });
    const re1 = await runtime.processLatestAssistant();
    assert.strictEqual(re1.changed, true);
    assert.strictEqual(re1.fromRaw, true);
    assert.strictEqual(messages[2].message, '我的同僚笑着收起吊坠。');

    // 再把“玉佩”也加入白名单后重配：应彻底恢复为原文
    runtime.setConfig({ whitelist: ['同僚', '玉佩'] });
    const re2 = await runtime.processLatestAssistant();
    assert.strictEqual(re2.changed, true);
    assert.strictEqual(re2.restoredToRaw, true);
    assert.strictEqual(messages[2].message, '我的同僚笑着收起玉佩。');

    // 反悔清空白名单后重配：仍可从基准原文再次生效
    runtime.setConfig({ whitelist: [] });
    const re3 = await runtime.processLatestAssistant();
    assert.strictEqual(re3.changed, true);
    assert.strictEqual(messages[2].message, '我的同事笑着收起吊坠。');

    // 如果用户手工编辑了该楼层，重配不得覆盖用户手改文本
    messages[2].message = '用户手改后的同事与玉佩';
    const reUser = await runtime.processLatestAssistant();
    assert.strictEqual(reUser.changed, true);
    assert.strictEqual(messages[2].message, '用户手改后的同事与吊坠');

    // 运行时一键关闭内置规则，仅保留自定义规则后重配，然后再恢复开启内置规则
    messages.push({ message_id: 3, role: 'assistant', message: '掌柜拿着九转金丹和玉佩。' });
    runtime.setConfig({
      builtinEnabled: true,
      customRules: [{ id: 'rt-c1', name: '金丹', find: '九转金丹', replace: '高阶魔药', isRegex: false, enabled: true }]
    });
    await emit('MESSAGE_RECEIVED', 3);
    assert.strictEqual(messages[3].message, '老板拿着高阶魔药和吊坠。');
    runtime.setConfig({ builtinEnabled: false });
    const reOnlyCustom = await runtime.processLatestAssistant();
    assert.strictEqual(reOnlyCustom.changed, true);
    assert.strictEqual(reOnlyCustom.fromRaw, true);
    assert.strictEqual(messages[3].message, '掌柜拿着高阶魔药和玉佩。', '关闭内置规则并重配后，应仅保留自定义规则替换');
    runtime.setConfig({ builtinEnabled: true, customRules: [] });
    const reRestoreBuiltin = await runtime.processLatestAssistant();
    assert.strictEqual(reRestoreBuiltin.changed, true);
    assert.strictEqual(messages[3].message, '老板拿着九转金丹和吊坠。', '恢复开启内置规则并重配后，应重新恢复内置替换');

    // 无自定义规则且关闭内置规则时，重配必须彻底恢复原文（restoredToRaw）并清理正文历史，再开内置可再次生效
    runtime.setConfig({ builtinEnabled: false, customRules: [] });
    const reRestoredRaw = await runtime.processLatestAssistant();
    assert.strictEqual(reRestoredRaw.changed, true);
    assert.strictEqual(reRestoredRaw.restoredToRaw, true);
    assert.strictEqual(messages[3].message, '掌柜拿着九转金丹和玉佩。');
    assert.strictEqual(runtime.getHistory().length, 0, '恢复原文后应清理对应正文历史');
    runtime.setConfig({ builtinEnabled: true });
    const reBuiltinAgain = await runtime.processLatestAssistant();
    assert.strictEqual(reBuiltinAgain.changed, true);
    assert.strictEqual(messages[3].message, '老板拿着九转金丹和吊坠。');

    // 5. 三段式版本比较与静默更新检查（GitHub 失败回退 jsDelivr + 5 分钟缓存冷却 + +dev 开发版防降级）
    assert.strictEqual(mod.compareSemver('v1.2.10', 'v1.2.2'), 1);
    assert.strictEqual(mod.compareSemver('v1.2.0', 'v1.2.0-dev'), 1);
    assert.strictEqual(mod.compareSemver('v1.0.0+dev', 'v1.0.0'), 1);
    assert.strictEqual(mod.compareSemver('v1.0.0', 'v1.0.0+dev'), -1);
    assert.strictEqual(mod.compareSemver('v1.1.0', 'v1.0.0+dev'), 1);
    assert.strictEqual(mod.selectLatestTag(['v1.0.0', 'v1.0.0+dev', 'v1.2.3', 'v1.2.4-beta', 'bad-tag']), 'v1.2.3');

    const evalUp = mod.evaluateUpdateState('v1.2.0', ['v1.2.0', 'v1.2.3']);
    assert.strictEqual(evalUp.hasUpdate, true);
    assert.strictEqual(evalUp.latestVersion, 'v1.2.3');
    assert.strictEqual(evalUp.targetRef, 'v1.2.3');
    assert.ok(evalUp.importSnippet.includes('@v1.2.3/dist/anti-archaic.js'));

    const evalAhead = mod.evaluateUpdateState('v1.0.0+dev', ['v1.0.0']);
    assert.strictEqual(evalAhead.hasUpdate, false);
    assert.strictEqual(evalAhead.status, 'ahead');
    assert.strictEqual(evalAhead.targetRef, 'main');
    assert.ok(
      evalAhead.moduleUrl.includes('cdn.jsdelivr.net') && evalAhead.moduleUrl.includes('@main/dist/anti-archaic.js'),
      '回退 @main 时应走 cdn.jsdelivr.net 避开 gcore 陈年脏缓存'
    );

    const evalAheadSha = mod.evaluateUpdateState('v1.0.0+dev', ['v1.0.0'], 'github-tags', null, '92fd21eabcdef');
    assert.strictEqual(evalAheadSha.targetRef, '92fd21e');
    assert.ok(evalAheadSha.moduleUrl.includes('gcore.jsdelivr.net') && evalAheadSha.moduleUrl.includes('@92fd21e/dist/anti-archaic.js'));

    // 热加载源码预检验身：拦截史前无 SCRIPT_VERSION 脚本与旧版降级脚本
    const ancientCheck = mod.validateHotReloadSource('/* ancient */\nfunction initTavernHelper(){}\n'.repeat(60), 'v1.0.0+dev');
    assert.strictEqual(ancientCheck.ok, false);
    assert.strictEqual(ancientCheck.reason, 'missing-version');
    const downgradeCheck = mod.validateHotReloadSource(
      'export const SCRIPT_VERSION = "v1.0.0";\nfunction initTavernHelper(){}\n'.repeat(60),
      'v1.0.0+dev'
    );
    assert.strictEqual(downgradeCheck.ok, false);
    assert.strictEqual(downgradeCheck.reason, 'downgrade');
    const validReloadCheck = mod.validateHotReloadSource(
      'export const SCRIPT_VERSION = "v1.0.0+dev";\nfunction initTavernHelper(){}\n'.repeat(60),
      'v1.0.0+dev'
    );
    assert.strictEqual(validReloadCheck.ok, true);
    assert.strictEqual(validReloadCheck.remoteVersion, 'v1.0.0+dev');

    const memMap = new Map();
    const fakeStorage = {
      getItem: k => (memMap.has(k) ? memMap.get(k) : null),
      setItem: (k, v) => memMap.set(k, String(v))
    };
    let fetchCount = 0;
    const fallbackFetch = async url => {
      fetchCount++;
      if (url.includes('api.github.com')) throw new Error('rate limit');
      if (url.includes('data.jsdelivr.com')) {
        return { ok: true, status: 200, json: async () => ({ versions: ['v1.0.0', 'v1.1.0'] }) };
      }
      if (url.includes(encodeURIComponent('审核基线.json'))) {
        const localBaseline = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '审核基线.json'), 'utf8').replace(/^\uFEFF/, ''));
        const simulated = { rules: { ...localBaseline.rules } };
        // 模拟远端新增 1 条、修改 1 条、删除 1 条
        simulated.rules['regex-杀九转金丹→高阶魔药.json'] = {
          scriptName: '杀九转金丹→高阶魔药',
          findRegex: '/九转金丹/g',
          replaceString: '高阶魔药'
        };
        simulated.rules['regex-杀玉佩→吊坠.json'] = {
          ...simulated.rules['regex-杀玉佩→吊坠.json'],
          replaceString: '宝石吊坠'
        };
        delete simulated.rules['regex-杀玉簪→发饰.json'];
        return { ok: true, status: 200, json: async () => simulated };
      }
      throw new Error(`unexpected url: ${url}`);
    };
    const upd1 = await mod.checkForUpdates({
      currentVersion: 'v1.0.0',
      userConfig: { ruleOverrides: { '杀玉佩→吊坠': { findRegex: '/玉佩/g', replaceString: '护符' } } },
      fetchImpl: fallbackFetch,
      storage: fakeStorage,
      now: 100000
    });
    assert.strictEqual(upd1.ok, true);
    assert.strictEqual(upd1.channel, 'jsdelivr');
    assert.strictEqual(upd1.hasUpdate, true);
    assert.strictEqual(upd1.latestVersion, 'v1.1.0');
    assert.ok(upd1.ruleDiff, '应返回远端规则库增删改明细');
    assert.strictEqual(upd1.ruleDiff.added.length, 1);
    assert.strictEqual(upd1.ruleDiff.modified.length, 1);
    assert.strictEqual(upd1.ruleDiff.conflictCount, 1);
    assert.strictEqual(upd1.ruleDiff.removed.length, 1);
    assert.strictEqual(fetchCount, 3);

    // 5 分钟内再次检查应走缓存，不重复发请求
    const upd2 = await mod.checkForUpdates({
      currentVersion: 'v1.0.0',
      fetchImpl: fallbackFetch,
      storage: fakeStorage,
      now: 100000 + 60 * 1000
    });
    assert.strictEqual(upd2.fromCache, true);
    assert.strictEqual(fetchCount, 3);

    // 开发版 v1.0.0+dev 面对旧正式 Tag v1.0.0 时：优先解析 main 最新不可变 SHA 并拉取基线，绝不读 gcore/@main 陈年脏缓存
    const requestedBaselineUrls = [];
    const devFetch = async url => {
      if (url.includes('/tags?')) {
        return { ok: true, status: 200, json: async () => [{ name: 'v1.0.0' }] };
      }
      if (url.includes('/commits/main')) {
        return { ok: true, status: 200, json: async () => ({ sha: '92fd21e1234567890abcdef' }) };
      }
      if (url.includes(encodeURIComponent('审核基线.json'))) {
        requestedBaselineUrls.push(url);
        const localBaseline = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '审核基线.json'), 'utf8').replace(/^\uFEFF/, ''));
        return { ok: true, status: 200, json: async () => localBaseline };
      }
      throw new Error(`unexpected url: ${url}`);
    };
    const updDev = await mod.checkForUpdates({
      force: true,
      currentVersion: 'v1.0.0+dev',
      fetchImpl: devFetch,
      storage: fakeStorage,
      now: 200000
    });
    assert.strictEqual(updDev.ok, true);
    assert.strictEqual(updDev.hasUpdate, false);
    assert.strictEqual(updDev.status, 'ahead');
    assert.strictEqual(updDev.targetRef, '92fd21e');
    assert.ok(requestedBaselineUrls.length > 0 && requestedBaselineUrls[0].includes('@92fd21e/'), '开发版基线比对必须优先使用不可变 Commit SHA');

    // 若 commits/main 接口失败回退 @main：基线必须跳过 gcore，优先请求 cdn.jsdelivr.net
    const fallbackMainBaselineUrls = [];
    const devFallbackFetch = async url => {
      if (url.includes('/tags?')) {
        return { ok: true, status: 200, json: async () => [{ name: 'v1.0.0' }] };
      }
      if (url.includes('/commits/main')) {
        throw new Error('rate limit');
      }
      if (url.includes(encodeURIComponent('审核基线.json'))) {
        fallbackMainBaselineUrls.push(url);
        const localBaseline = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '审核基线.json'), 'utf8').replace(/^\uFEFF/, ''));
        return { ok: true, status: 200, json: async () => localBaseline };
      }
      throw new Error(`unexpected url: ${url}`);
    };
    const updDevFallback = await mod.checkForUpdates({
      force: true,
      currentVersion: 'v1.0.0+dev',
      fetchImpl: devFallbackFetch,
      storage: fakeStorage,
      now: 210000
    });
    assert.strictEqual(updDevFallback.targetRef, 'main');
    assert.ok(
      fallbackMainBaselineUrls.length > 0 && fallbackMainBaselineUrls[0].startsWith('https://cdn.jsdelivr.net/'),
      '回退 @main 时必须避开 gcore 陈年脏缓存'
    );

    // 5b. 热加载 / 页面刷新后精准替换记录与原文基准持久化校验
    const sessMap = new Map();
    const fakeSessionStorage = {
      getItem: k => (sessMap.has(k) ? sessMap.get(k) : null),
      setItem: (k, v) => sessMap.set(k, String(v))
    };
    const persistMessages = [{ message_id: 0, role: 'assistant', message: '掌柜笑着递出玉佩。' }];
    const persistListeners = new Map();
    const makePersistEnv = () => ({
      hasTavernHelper: true,
      tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED' },
      getChatMessages: id => persistMessages.filter(m => m.message_id === id),
      getLastMessageId: () => persistMessages.length - 1,
      setChatMessages: updates => {
        for (const u of updates) {
          const target = persistMessages.find(m => m.message_id === u.message_id);
          if (target) target.message = u.message;
        }
      },
      eventOn: (ev, fn) => {
        if (!persistListeners.has(ev)) persistListeners.set(ev, new Set());
        persistListeners.get(ev).add(fn);
        return { stop: () => persistListeners.get(ev).delete(fn) };
      },
      eventRemoveListener: (ev, fn) => persistListeners.get(ev)?.delete(fn),
      sessionStorage: fakeSessionStorage
    });
    const rtBeforeReload = mod.initTavernHelper(makePersistEnv());
    await rtBeforeReload.processMessage(0);
    assert.strictEqual(persistMessages[0].message, '老板笑着递出吊坠。');
    assert.strictEqual(rtBeforeReload.getHistory().length, 1);
    rtBeforeReload.destroy();

    // 模拟热重载或页面刷新后新实例化：记录、重配原文基准与撤回功能均应完整保留
    const rtAfterReload = mod.initTavernHelper(makePersistEnv());
    assert.strictEqual(rtAfterReload.getHistory().length, 1, '热重载/刷新后精准替换记录不应丢失');
    assert.ok(rtAfterReload.getHistory()[0].details.length >= 2, '热重载/刷新后替换明细应完整保留');
    rtAfterReload.setConfig({ whitelist: ['玉佩'] });
    const reAfterReload = await rtAfterReload.processLatestAssistant();
    assert.strictEqual(reAfterReload.fromRaw, true, '热重载/刷新后应仍能从原文基准重配');
    assert.strictEqual(persistMessages[0].message, '老板笑着递出玉佩。');
    const revAfterReload = await rtAfterReload.revertLast();
    assert.strictEqual(revAfterReload.reverted, true, '热重载/刷新后应仍能一键撤回原文');
    assert.strictEqual(persistMessages[0].message, '掌柜笑着递出玉佩。');
    rtAfterReload.destroy();

    // 6. 精准替换明细 details、捕获组模板展开、单条规则历史栈、导入前冲突预览、正文反推与一键导入壳校验
    const detRes = mod.applyAntiArchaic('我的同僚拿着玉佩施展魔法', {
      customRules: [{ id: 'g1', name: '捕获组测试', find: '/魔(法)/g', replace: '奥$1', isRegex: true, enabled: true }]
    });
    assert.strictEqual(detRes.text, '我的同事拿着吊坠施展奥法');
    assert.ok(detRes.details.some(d => d.from === '同僚' && d.to === '同事' && d.rule === '杀同僚→同事'));
    assert.ok(detRes.details.some(d => d.from === '玉佩' && d.to === '吊坠' && d.rule === '杀玉佩→吊坠'));
    assert.ok(detRes.details.some(d => d.from === '魔法' && d.to === '奥法' && d.isCustom === true));
    assert.ok(detRes.details.every(d => !d.contextBefore.includes('\uE000') && !d.contextAfter.includes('\uE000')));
    assert.ok(runtime.getHistory()[0].details.length > 0, '历史记录应包含精准 details 明细');

    // 单条内置规则修改历史栈与回退
    let hCfg = mod.applyBuiltinOverrideWithHistory(mod.DEFAULT_CONFIG, '杀玉佩→吊坠', '/玉佩/g', '护符', '第1次改');
    hCfg = mod.applyBuiltinOverrideWithHistory(hCfg, '杀玉佩→吊坠', '/玉佩/g', '挂坠', '第2次改');
    assert.strictEqual(hCfg.ruleHistory['杀玉佩→吊坠'].length, 2);
    assert.strictEqual(hCfg.ruleHistory['杀玉佩→吊坠'][0].replaceString, '护符');
    hCfg = mod.revertBuiltinToHistory(hCfg, '杀玉佩→吊坠', 0);
    assert.strictEqual(hCfg.ruleOverrides['杀玉佩→吊坠'].replaceString, '护符');
    hCfg = mod.restoreBuiltinWithHistory(hCfg, '杀玉佩→吊坠');
    assert.strictEqual(hCfg.ruleOverrides['杀玉佩→吊坠'], undefined);
    assert.ok(hCfg.ruleHistory['杀玉佩→吊坠'].length >= 4);

    // 导入前差异与冲突预览
    const conflictPreview = mod.previewImportConfigData(
      mod.exportConfigData({
        whitelist: ['新白名单'],
        ruleOverrides: { '杀玉佩→吊坠': { findRegex: '/玉佩/g', replaceString: '导入吊坠' } }
      }),
      {
        whitelist: ['旧白名单'],
        ruleOverrides: { '杀玉佩→吊坠': { findRegex: '/玉佩/g', replaceString: '本地吊坠' } }
      },
      { mode: 'merge' }
    );
    assert.strictEqual(conflictPreview.addedWhitelist.length, 1);
    assert.strictEqual(conflictPreview.conflicts.length, 1);
    assert.strictEqual(conflictPreview.nextConfig.ruleHistory['杀玉佩→吊坠'][0].replaceString, '本地吊坠');

    // 白话版导入差异翻译校验（环视放行词、茶会放行词、替换词变更与自定义规则）
    const diffBianshi = mod.describeRuleDiffHuman(
      { findRegex: '/(?<!方|随)便是/g', replaceString: '就是' },
      { findRegex: '/(?<!即)(?<!方|随)便是/g', replaceString: '就是' }
    );
    assert.ok(diffBianshi.some(line => line.includes('新增放行') && line.includes('即便是')), `期望白话翻译含“新增放行「即便是」”，实际: ${diffBianshi.join(' | ')}`);

    const diffTea = mod.describeRuleDiffHuman(
      { findRegex: '/茶(?=[宴席会])/g', replaceString: '咖啡' },
      { findRegex: '/茶(?=[宴席])|(?<!午后|下午)茶(?=会)/g', replaceString: '咖啡' }
    );
    assert.ok(diffTea.some(line => line.includes('午后茶会') && line.includes('下午茶会')), `期望识别午后/下午茶会放行，实际: ${diffTea.join(' | ')}`);

    const diffReplace = mod.describeRuleDiffHuman(
      { findRegex: '/玉佩/g', replaceString: '吊坠' },
      { findRegex: '/玉佩/g', replaceString: '挂坠' }
    );
    assert.ok(diffReplace.some(line => line.includes('替换结果改为') && line.includes('吊坠') && line.includes('挂坠')));

    const humanCustom = mod.describeRuleHuman({ find: '九转金丹', replace: '高阶魔药', isRegex: false });
    assert.ok(humanCustom.headline.includes('九转金丹') && humanCustom.headline.includes('高阶魔药'));

    // 正文可疑词扫描与误杀差异分析补丁
    const suspects = mod.scanSuspectsInText('我今天我面钓了一条鱼');
    assert.ok(suspects.some(s => s.replaceString === '我' && s.candidates.some(c => c.word === '本座')));
    const diffAna = mod.analyzeMistakeDiff('老板笑着收起吊坠', '老板笑着收起玉佩');
    assert.strictEqual(diffAna.hunks.length, 1);
    assert.ok(diffAna.hunks[0].hitRules.some(h => h.ruleName === '杀玉佩→吊坠' && h.suggestions.length > 0));

    // 未命中内置规则时的“老老板→老板”防误杀语境新规则生成 + 源头拼接规则联动
    const overlapAna = mod.analyzeMistakeDiff(
      '一个戴着厚圆框眼镜的老老板正趴在账簿上',
      '一个戴着厚圆框眼镜的老板正趴在账簿上',
      { ruleOverrides: { '杀掌柜的|掌柜': { findRegex: '/掌柜的|掌柜/g', replaceString: '老板' } } }
    );
    const ovHunk = overlapAna.hunks[0];
    assert.strictEqual(ovHunk.oldPart, '老');
    assert.strictEqual(ovHunk.newPart, '');
    assert.strictEqual(ovHunk.hitRules.length, 0);
    // 绝不能生成裸单字删空规则
    assert.strictEqual(ovHunk.newRuleSuggestions.some(s => s.find === '老' || s.find === '/老/g'), false);
    // 应自动生成整词“老老板→老板”与前瞻“/老(?=老板)/g→空”
    const wholeSug = ovHunk.newRuleSuggestions.find(s => s.find === '老老板' && s.replace === '老板');
    const laSug = ovHunk.newRuleSuggestions.find(s => s.find === '/老(?=老板)/g' && s.replace === '');
    assert.ok(wholeSug, '应自动生成整词定向规则 老老板→老板');
    assert.ok(laSug, '应自动生成前瞻限定正则 /老(?=老板)/g→空');
    // 验证生成的安全规则不会误杀其他含“老”词
    const safeCheck = mod.applyAntiArchaic('老先生和老师正在找老老板谈事', {
      customRules: [{ id: 't-safe', name: laSug.name, find: laSug.find, replace: laSug.replace, isRegex: true, enabled: true }]
    });
    assert.strictEqual(safeCheck.text, '老先生和老师正在找老板谈事');
    // 应检测到源头拼接规则并建议升级为 /老?掌柜的|老?掌柜/g
    assert.ok(
      ovHunk.adjacentSourceRules.some(sr => sr.ruleName === '杀掌柜的|掌柜' && sr.nextFindRegex === '/老?掌柜的|老?掌柜/g'),
      `应建议源头治本补丁，实际: ${JSON.stringify(ovHunk.adjacentSourceRules)}`
    );

    // 官方新版规则本身应直接把“老掌柜”替换为“老板”，不再拼出“老老板”
    const noOverlap = mod.applyAntiArchaic('戴着厚圆框眼镜的老掌柜正趴在账簿上');
    assert.strictEqual(noOverlap.text, '戴着厚圆框眼镜的老板正趴在账簿上');

    // Git 风格内联红绿 Diff 分片测试
    const diffSegs = mod.buildInlineDiffSegments(
      '米莉安的手指刚搭上黄铜门把，在识海深处敲响了脑门。',
      '米莉安的手指刚搭上金属门把，在意识深处敲响了脑门。'
    );
    const replacedSegs = diffSegs.filter(s => s.type === 'replace');
    assert.strictEqual(replacedSegs.length, 2);
    assert.strictEqual(replacedSegs[0].oldText, '黄铜');
    assert.strictEqual(replacedSegs[0].newText, '金属');
    assert.strictEqual(replacedSegs[1].oldText, '识海');
    assert.strictEqual(replacedSegs[1].newText, '意识');
    const delOnlySegs = mod.buildInlineDiffSegments('老老板', '老板');
    assert.ok(delOnlySegs.some(s => s.type === 'del' && s.oldText === '老'));

    // 5000+ 字超长多行 XML 长文 Diff 压力测试：绝不能退化为全文红删+全文绿增
    const longLinesA = ['<recorder_output><recorder_body>'];
    for (let i = 0; i < 60; i++) {
      longLinesA.push(
        `第${i + 1}段：米莉安沿着石板路经过第${i + 1}家商铺，窗台摆放着精致的玻璃瓶与木盒，空气中飘散着烘焙麦饼的香气。` +
        (i % 10 === 0 ? '店里的黄铜铃铛清脆作响，掌柜笑着递出账簿。' : '')
      );
    }
    longLinesA.push('</options>', '</recorder_after_format>', '</recorder_output>');
    const longTextA = longLinesA.join('\n');
    const longTextB = mod.applyAntiArchaic(longTextA).text;
    const longDiff = mod.buildInlineDiffSegments(longTextA, longTextB);
    const longChanged = longDiff.filter(s => s.type !== 'same');
    assert.strictEqual(longChanged.length, 12, `期望精确 12 处词级替换，实际: ${longChanged.length}`);
    assert.ok(longChanged.every(s => (s.oldText || '').length <= 6 && (s.newText || '').length <= 6), '绝不能把大段原文误标为整体删除');

    // 一键导入壳校验
    const wrapperPath = path.join(REPO_ROOT, '⭐导入这个-古法杀古风酒馆助手脚本.json');
    assert.ok(fs.existsSync(wrapperPath), '应存在酒馆助手一键导入壳 JSON');
    const wrapperObj = JSON.parse(fs.readFileSync(wrapperPath, 'utf8'));
    assert.strictEqual(wrapperObj.type, 'script');
    assert.ok(wrapperObj.content.includes('dist/anti-archaic.js'));

    runtime.destroy();
    assert.strictEqual((listeners.get('MESSAGE_RECEIVED') || new Set()).size, 0);
  });

  test('跨存档 / 切 Swipe / 手改楼层重配与撤回防串文回归（根治旧档文章覆盖新档）', async () => {
    const { pathToFileURL } = require('url');
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);

    const sessionMap = new Map();
    const sharedSessionStorage = {
      getItem: k => (sessionMap.has(k) ? sessionMap.get(k) : null),
      setItem: (k, v) => sessionMap.set(k, String(v)),
      removeItem: k => sessionMap.delete(k)
    };

    const chats = {
      'chat-A': {
        characterId: 1,
        messages: [
          { message_id: 8, swipe_id: 0, role: 'assistant', message: '【档A第八楼】掌柜递出玉佩，伙计拿来毛笔。' }
        ]
      },
      'chat-B': {
        characterId: 2,
        messages: [
          { message_id: 8, swipe_id: 0, role: 'assistant', message: '【档B第八楼】同僚拿着青石与玉佩站在店铺前。' }
        ]
      }
    };
    let activeChatId = 'chat-A';
    let setChatLog = [];
    const listeners = new Map();

    const makeEnv = ({ delayRead = null } = {}) => ({
      hasTavernHelper: true,
      tavern_events: {
        MESSAGE_RECEIVED: 'MESSAGE_RECEIVED',
        MESSAGE_SWIPED: 'MESSAGE_SWIPED',
        CHAT_CHANGED: 'CHAT_CHANGED'
      },
      SillyTavern: {
        getContext: () => ({
          chatId: activeChatId,
          characterId: chats[activeChatId].characterId,
          getCurrentChatId: () => activeChatId
        })
      },
      eventOn: (evt, fn) => {
        if (!listeners.has(evt)) listeners.set(evt, new Set());
        listeners.get(evt).add(fn);
        return { stop: () => listeners.get(evt)?.delete(fn) };
      },
      eventRemoveListener: (evt, fn) => listeners.get(evt)?.delete(fn),
      getChatMessages: async id => {
        if (typeof delayRead === 'function') {
          await delayRead(id);
        }
        const m = chats[activeChatId].messages.find(x => x.message_id === id);
        return m ? [{ ...m }] : [];
      },
      getLastMessageId: () => {
        const list = chats[activeChatId].messages;
        return list.length > 0 ? list[list.length - 1].message_id : -1;
      },
      setChatMessages: async updates => {
        for (const u of updates) {
          setChatLog.push({ chatId: activeChatId, messageId: u.message_id, message: u.message });
          const target = chats[activeChatId].messages.find(x => x.message_id === u.message_id);
          if (target && typeof u.message === 'string') target.message = u.message;
        }
      },
      sessionStorage: sharedSessionStorage,
      toastr: { info() {}, success() {}, warning() {} }
    });

    const emit = async (evt, payload) => {
      for (const fn of [...(listeners.get(evt) || [])]) {
        await fn(payload);
      }
    };

    const rt = mod.initTavernHelper(makeEnv());

    // 1. 档 A #8 楼自动处理 -> 切到档 B（触发 CHAT_CHANGED）-> 档 B #8 楼自动处理 -> 改白名单后点重配最新回复
    await emit('MESSAGE_RECEIVED', 8);
    assert.ok(chats['chat-A'].messages[0].message.startsWith('【档A第八楼】'), '档A处理正常');
    assert.ok(chats['chat-A'].messages[0].message.includes('老板') && chats['chat-A'].messages[0].message.includes('吊坠'));
    assert.strictEqual(rt.getHistory().length, 1);

    activeChatId = 'chat-B';
    await emit('CHAT_CHANGED', 'chat-B');
    assert.strictEqual(rt.getHistory().length, 0, 'CHAT_CHANGED 必须清空上个档的替换记录');

    // 在档 B 尚未处理前点撤回，绝不能把档 A #8 楼文章写进档 B #8 楼
    const revEmpty = await rt.revertLast();
    assert.strictEqual(revEmpty.reverted, false);
    assert.strictEqual(chats['chat-B'].messages[0].message, '【档B第八楼】同僚拿着青石与玉佩站在店铺前。');

    // 档 B #8 楼自动处理后再修改白名单点击重配最新回复
    await emit('MESSAGE_RECEIVED', 8);
    assert.ok(chats['chat-B'].messages[0].message.startsWith('【档B第八楼】'));
    assert.ok(chats['chat-B'].messages[0].message.includes('同事') && chats['chat-B'].messages[0].message.includes('吊坠'));

    rt.setConfig({ whitelist: ['玉佩'] });
    const reB = await rt.processLatestAssistant();
    assert.strictEqual(reB.changed, true);
    assert.strictEqual(reB.fromRaw, true);
    assert.ok(
      chats['chat-B'].messages[0].message.startsWith('【档B第八楼】'),
      `重配档B绝不得串入档A正文，实际: ${chats['chat-B'].messages[0].message}`
    );
    assert.ok(chats['chat-B'].messages[0].message.includes('玉佩'), '档B白名单重配应恢复档B自己的“玉佩”');
    assert.ok(!chats['chat-B'].messages[0].message.includes('档A'), '档B绝不得包含档A任何内容');

    // 2. 极端场景：宿主切换 chatId 但漏发 CHAT_CHANGED 事件，连续两次重配也绝不得把旧档文章写入新档
    rt.setConfig({ whitelist: [] });
    chats['chat-A'].messages[0].message = '【档A二轮】掌柜收起玉佩。';
    activeChatId = 'chat-A';
    // 刻意不 emit('CHAT_CHANGED')
    const reA1 = await rt.processLatestAssistant();
    assert.strictEqual(reA1.changed, true);
    assert.strictEqual(chats['chat-A'].messages[0].message, '【档A二轮】老板收起吊坠。');
    rt.setConfig({ whitelist: ['玉佩'] });
    const reA2 = await rt.processLatestAssistant();
    assert.strictEqual(reA2.changed, true);
    assert.strictEqual(reA2.fromRaw, true);
    assert.strictEqual(chats['chat-A'].messages[0].message, '【档A二轮】老板收起玉佩。', '漏发 CHAT_CHANGED 时二次重配也必须以档A原文为基准');

    // 3. 同档同楼层切换 Swipe（swipe_id 0 -> 1）自动处理后再点重配，绝不得把 Swipe 0 原文覆盖进 Swipe 1
    rt.setConfig({ whitelist: [] });
    chats['chat-A'].messages[0] = { message_id: 8, swipe_id: 1, role: 'assistant', message: '【档A分支1】老夫拿出玉佩。' };
    await emit('MESSAGE_SWIPED', 8);
    assert.strictEqual(chats['chat-A'].messages[0].message, '【档A分支1】我拿出吊坠。');
    rt.setConfig({ whitelist: ['玉佩'] });
    const reSwipe1 = await rt.processLatestAssistant();
    assert.strictEqual(reSwipe1.changed, true);
    assert.strictEqual(reSwipe1.fromRaw, true);
    assert.strictEqual(chats['chat-A'].messages[0].message, '【档A分支1】我拿出玉佩。', 'Swipe 1 重配绝不得退回 Swipe 0 正文');

    // 4. 用户手工编辑楼层正文后再连续两次重配，第二次重配必须以手改文为基准，绝不得弹回旧文
    rt.setConfig({ whitelist: [] });
    chats['chat-A'].messages[0].message = '【用户手改版】掌柜留下玉佩。';
    const reEdit1 = await rt.processLatestAssistant();
    assert.strictEqual(reEdit1.changed, true);
    assert.strictEqual(chats['chat-A'].messages[0].message, '【用户手改版】老板留下吊坠。');
    rt.setConfig({ whitelist: ['玉佩'] });
    const reEdit2 = await rt.processLatestAssistant();
    assert.strictEqual(reEdit2.changed, true);
    assert.strictEqual(reEdit2.fromRaw, true);
    assert.strictEqual(chats['chat-A'].messages[0].message, '【用户手改版】老板留下玉佩。', '手改正文后的二次重配必须基于手改文，绝不得还原到旧文章');

    // 5. 正文已被手改或 swipe_id 缺失/不匹配时点「撤回上次替换」，必须拒绝覆盖以防误毁当前正文
    chats['chat-A'].messages[0].message = '【用户刚写完的新内容，绝不可被旧撤回覆盖】';
    const revMismatch = await rt.revertLast();
    assert.strictEqual(revMismatch.reverted, false);
    assert.strictEqual(revMismatch.reason, 'content-mismatch');
    assert.strictEqual(chats['chat-A'].messages[0].message, '【用户刚写完的新内容，绝不可被旧撤回覆盖】');

    // 5b. 记录带 swipe_id=1，当前楼层缺失 swipe_id（单边 null）也必须拦截撤回
    rt.setConfig({ whitelist: [] });
    chats['chat-A'].messages[0] = { message_id: 8, swipe_id: 1, role: 'assistant', message: '【单边Swipe校验】掌柜送出玉佩。' };
    await rt.processLatestAssistant();
    assert.strictEqual(chats['chat-A'].messages[0].message, '【单边Swipe校验】老板送出吊坠。');
    delete chats['chat-A'].messages[0].swipe_id;
    const revSwipeNull = await rt.revertLast();
    assert.strictEqual(revSwipeNull.reverted, false);
    assert.strictEqual(revSwipeNull.reason, 'content-mismatch', '单边 swipe_id 缺失不得放行撤回');

    // 6. 跨档重载 sessionStorage 指纹隔离：档 A 落盘后在档 B 初始化不得恢复档 A 快照；切回档 A 初始化仍可无损恢复
    rt.setConfig({ whitelist: [] });
    chats['chat-A'].messages[0] = { message_id: 8, swipe_id: 0, role: 'assistant', message: '【档A持久化】掌柜送出玉佩。' };
    await rt.processLatestAssistant();
    assert.strictEqual(chats['chat-A'].messages[0].message, '【档A持久化】老板送出吊坠。');
    rt.destroy();

    activeChatId = 'chat-B';
    chats['chat-B'].messages[0] = { message_id: 8, swipe_id: 0, role: 'assistant', message: '【档B纯净文】你好世界。' };
    const rtInB = mod.initTavernHelper(makeEnv());
    assert.strictEqual(rtInB.getHistory().length, 0, '跨档重载绝不得从 sessionStorage 恢复上个档的历史记录');
    const revInB = await rtInB.revertLast();
    assert.strictEqual(revInB.reverted, false);
    assert.strictEqual(chats['chat-B'].messages[0].message, '【档B纯净文】你好世界。');
    rtInB.destroy();

    // 切回档 A 写入快照后再次同档重载，应无损恢复
    activeChatId = 'chat-A';
    chats['chat-A'].messages[0] = { message_id: 8, swipe_id: 0, role: 'assistant', message: '【档A同档重载】掌柜送出玉佩。' };
    const rtA1 = mod.initTavernHelper(makeEnv());
    await rtA1.processLatestAssistant();
    rtA1.destroy();

    const rtA2 = mod.initTavernHelper(makeEnv());
    assert.strictEqual(rtA2.getHistory().length, 1, '同档重载应无损恢复本轮替换记录');
    rtA2.setConfig({ whitelist: ['玉佩'] });
    const reSameChatReload = await rtA2.processLatestAssistant();
    assert.strictEqual(reSameChatReload.fromRaw, true);
    assert.strictEqual(chats['chat-A'].messages[0].message, '【档A同档重载】老板送出玉佩。');
    rtA2.destroy();

    // 7. 异步切档竞态：重配读取挂起期间发生 CHAT_CHANGED，绝不得把档 A 的文章写进档 B
    activeChatId = 'chat-A';
    chats['chat-A'].messages[0] = { message_id: 8, swipe_id: 0, role: 'assistant', message: '【档A竞态文】掌柜递出玉佩。' };
    chats['chat-B'].messages[0] = { message_id: 8, swipe_id: 0, role: 'assistant', message: '【档B安全文】保持原样不动。' };
    setChatLog = [];
    let releaseRead = null;
    let readHitCount = 0;
    const rtRace = mod.initTavernHelper(
      makeEnv({
        delayRead: async () => {
          readHitCount++;
          // 在 processMessage 读取档A第8楼时挂起，等外部触发切档再返回
          if (readHitCount === 2) {
            await new Promise(resolve => {
              releaseRead = resolve;
            });
          }
        }
      })
    );
    const pendingReprocess = rtRace.processLatestAssistant();
    await new Promise(r => setTimeout(r, 10));
    assert.strictEqual(typeof releaseRead, 'function', '应已进入 processMessage 的读取阶段');
    activeChatId = 'chat-B';
    await emit('CHAT_CHANGED', 'chat-B');
    releaseRead();
    const raceRes = await pendingReprocess;
    assert.strictEqual(raceRes.changed, false);
    assert.strictEqual(raceRes.reason, 'chat-changed', '读取期间切档必须立刻中止写入');
    assert.strictEqual(setChatLog.length, 0, '切档竞态下绝不得调用 setChatMessages 写回任何内容');
    assert.strictEqual(chats['chat-B'].messages[0].message, '【档B安全文】保持原样不动。');
    rtRace.destroy();

    // 8. 并发防重入：同时调用两次 revertLast，第二次必须直接返回 reentrant，避免并发双写
    activeChatId = 'chat-A';
    chats['chat-A'].messages[0] = { message_id: 8, swipe_id: 0, role: 'assistant', message: '【并发撤回测试】掌柜递来玉佩。' };
    let releaseRevRead = null;
    let holdNextRevRead = false;
    const rtReent = mod.initTavernHelper(
      makeEnv({
        delayRead: async () => {
          if (holdNextRevRead) {
            holdNextRevRead = false;
            await new Promise(resolve => {
              releaseRevRead = resolve;
            });
          }
        }
      })
    );
    await rtReent.processLatestAssistant();
    assert.strictEqual(chats['chat-A'].messages[0].message, '【并发撤回测试】老板递来吊坠。');
    holdNextRevRead = true;
    const revP1 = rtReent.revertLast();
    await new Promise(r => setTimeout(r, 10));
    assert.strictEqual(typeof releaseRevRead, 'function', '第一次撤回必须处于异步读楼挂起态');
    const revP2 = await rtReent.revertLast();
    assert.strictEqual(revP2.reverted, false);
    assert.strictEqual(revP2.reason, 'reentrant', '并发二次调用 revertLast 必须被运行时锁拦截');
    releaseRevRead();
    const revRes1 = await revP1;
    assert.strictEqual(revRes1.reverted, true);
    assert.strictEqual(chats['chat-A'].messages[0].message, '【并发撤回测试】掌柜递来玉佩。');
    rtReent.destroy();

    // 9. processMessage 持有楼层锁期间并发调用 revertLast：必须返回 reentrant 且绝不得误删原 processingIds 锁
    activeChatId = 'chat-A';
    chats['chat-A'].messages[0] = { message_id: 8, swipe_id: 0, role: 'assistant', message: '【锁安全测试】掌柜递来玉佩。' };
    let releaseProcLock = null;
    let holdNextProcRead = false;
    const rtLock = mod.initTavernHelper(
      makeEnv({
        delayRead: async () => {
          if (holdNextProcRead) {
            holdNextProcRead = false;
            await new Promise(resolve => {
              releaseProcLock = resolve;
            });
          }
        }
      })
    );
    await rtLock.processMessage(8, { force: true });
    assert.strictEqual(chats['chat-A'].messages[0].message, '【锁安全测试】老板递来吊坠。');
    holdNextProcRead = true;
    const procP1 = rtLock.processMessage(8, { force: true, reprocessFromRaw: true });
    await new Promise(r => setTimeout(r, 10));
    const revWhileProc = await rtLock.revertLast();
    assert.strictEqual(revWhileProc.reverted, false);
    assert.strictEqual(revWhileProc.reason, 'reentrant', '楼层处理期间并发撤回必须被互斥拦截');
    const procP2 = await rtLock.processMessage(8, { force: true });
    assert.strictEqual(procP2.changed, false);
    assert.strictEqual(procP2.reason, 'reentrant', 'revertLast 冲突早退绝不得误删正在运行的 processingIds 锁');
    releaseProcLock();
    await procP1;
    rtLock.destroy();

    // 10. 带 chatId 宿主上：正文+变量混合记录经重配恢复原文（clearTextHistory）后，同档 revertLast 必须仍能正常撤回变量；且旧版 v1 无指纹快照必须被丢弃
    activeChatId = 'chat-A';
    let floorVarsA = { 备注: '掌柜藏着玉佩' };
    chats['chat-A'].messages[0] = { message_id: 8, swipe_id: 0, role: 'assistant', message: '【混合降级测试】掌柜递来玉佩。' };
    const envWithVars = {
      ...makeEnv(),
      getVariables: ({ type, message_id }) => (type === 'message' && message_id === 8 ? JSON.parse(JSON.stringify(floorVarsA)) : {}),
      replaceVariables: (next, { type, message_id }) => {
        if (type === 'message' && message_id === 8) floorVarsA = JSON.parse(JSON.stringify(next));
      }
    };
    const rtMix = mod.initTavernHelper(envWithVars);
    rtMix.setConfig({ sanitizeVariables: true, whitelist: [] });
    await rtMix.processMessage(8, { force: true });
    assert.strictEqual(chats['chat-A'].messages[0].message, '【混合降级测试】老板递来吊坠。');
    assert.strictEqual(floorVarsA.备注, '老板藏着吊坠');
    // 全白名单重配恢复原文 -> clearTextHistory 降级为 variables，必须保留 chatKey
    rtMix.setConfig({ whitelist: ['掌柜', '玉佩'] });
    const repMix = await rtMix.processLatestAssistant();
    assert.strictEqual(repMix.restoredToRaw, true);
    assert.strictEqual(chats['chat-A'].messages[0].message, '【混合降级测试】掌柜递来玉佩。');
    const revVarsOnly = await rtMix.revertLast();
    assert.strictEqual(revVarsOnly.reverted, true, 'clearTextHistory 保留 chatKey 后同档必须可正常撤回变量');
    assert.strictEqual(revVarsOnly.varsReverted, true);
    assert.strictEqual(floorVarsA.备注, '掌柜藏着玉佩');
    rtMix.destroy();

    // 旧版 version:1 无 chatKey 快照在具备 chatId 能力的宿主上必须被直接丢弃
    sessionMap.set(
      'anti_archaic_helper_session_v1',
      JSON.stringify({
        version: 1,
        savedAt: Date.now(),
        historyList: [{ messageId: 8, rawText: '旧v1原文', newText: '旧v1改后', hitCount: 1, hits: [], details: [] }],
        rawOrigins: [[8, { rawText: '旧v1原文', lastWrittenText: '旧v1改后' }]],
        reverted: []
      })
    );
    const rtV1Drop = mod.initTavernHelper(makeEnv());
    assert.strictEqual(rtV1Drop.getHistory().length, 0, '带 chatId 的宿主不得恢复无指纹的旧版 v1 会话快照');
    rtV1Drop.destroy();

    // 11. 无 getCurrentChatId/SillyTavern 宿主触发带参 CHAT_CHANGED('chat-2') 后，不得误判 chat-changed 锁死
    const noIdListeners = new Map();
    const noIdMsgs = [{ message_id: 2, role: 'assistant', message: '掌柜送来玉佩。' }];
    const rtNoId = mod.initTavernHelper({
      hasTavernHelper: true,
      tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', CHAT_CHANGED: 'CHAT_CHANGED' },
      eventOn: (evt, fn) => {
        if (!noIdListeners.has(evt)) noIdListeners.set(evt, new Set());
        noIdListeners.get(evt).add(fn);
        return { stop: () => noIdListeners.get(evt)?.delete(fn) };
      },
      getChatMessages: id => noIdMsgs.filter(m => m.message_id === id).map(m => ({ ...m })),
      getLastMessageId: () => 2,
      setChatMessages: updates => {
        for (const u of updates) {
          const target = noIdMsgs.find(m => m.message_id === u.message_id);
          if (target && typeof u.message === 'string') target.message = u.message;
        }
      },
      toastr: { info() {}, success() {}, warning() {} }
    });
    for (const fn of [...(noIdListeners.get('CHAT_CHANGED') || [])]) await fn('chat-2');
    const noIdRes = await rtNoId.processLatestAssistant();
    assert.strictEqual(noIdRes.changed, true, '无 chatId 宿主触发带参 CHAT_CHANGED 后必须正常重配，绝不得永久锁死');
    assert.strictEqual(noIdMsgs[0].message, '老板送来吊坠。');
    const noIdRev = await rtNoId.revertLast();
    assert.strictEqual(noIdRev.reverted, true);
    assert.strictEqual(noIdMsgs[0].message, '掌柜送来玉佩。');
    rtNoId.destroy();

    // 12. processMessage 写完正文正进入 sanitizeVariablesNow 挂起阶段时并发调 revertLast：必须先判锁返回 reentrant 且绝不误删历史
    activeChatId = 'chat-A';
    chats['chat-A'].messages[0] = { message_id: 8, swipe_id: 0, role: 'assistant', message: '【写后并发测试】掌柜递来玉佩。' };
    let releaseVarRead = null;
    let holdVarRead = false;
    let varData12 = { 描述: '同僚到访' };
    const rtPostWrite = mod.initTavernHelper({
      ...makeEnv(),
      getVariables: async ({ type, message_id }) => {
        if (type === 'message' && message_id === 8 && holdVarRead) {
          holdVarRead = false;
          await new Promise(resolve => {
            releaseVarRead = resolve;
          });
        }
        return type === 'message' && message_id === 8 ? JSON.parse(JSON.stringify(varData12)) : {};
      },
      replaceVariables: (next, { type, message_id }) => {
        if (type === 'message' && message_id === 8) varData12 = JSON.parse(JSON.stringify(next));
      }
    });
    rtPostWrite.setConfig({ sanitizeVariables: true, whitelist: [] });
    await rtPostWrite.processMessage(8, { force: true });
    assert.strictEqual(rtPostWrite.getHistory().length, 1);
    // 重配改白名单并挂起在写完正文后的 sanitizeVariablesNow 读阶段
    rtPostWrite.setConfig({ whitelist: ['玉佩'] });
    holdVarRead = true;
    const rePostWriteP = rtPostWrite.processLatestAssistant();
    await new Promise(r => setTimeout(r, 15));
    assert.strictEqual(typeof releaseVarRead, 'function', '应已挂起在写完正文后的变量净化阶段');
    const revDuringVar = await rtPostWrite.revertLast();
    assert.strictEqual(revDuringVar.reverted, false);
    assert.strictEqual(revDuringVar.reason, 'reentrant', '写后持锁期间并发撤回必须先拦截为 reentrant');
    assert.strictEqual(rtPostWrite.getHistory().length, 1, '并发撤回被锁拦截绝不得误删历史记录');
    releaseVarRead();
    await rePostWriteP;
    rtPostWrite.destroy();
  });
}

module.exports = registerTests;

if (require.main === module) {
  runSuiteList([registerTests], process.argv[2] || '');
}
