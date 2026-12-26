// 酒馆助手方案 A：JSONPatch 与变量树 / MVU 净化、DAG 与状态机撤回回归
const {
  assert,
  path,
  pathToFileURL,
  REPO_ROOT,
  runSuiteList
} = require('./helpers');

function registerTests(test) {
  test('酒馆助手方案A：JSONPatch value 定向净化与变量树/MVU同步更新及撤回', async () => {
    const { pathToFileURL } = require('url');
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);

    // 1. 默认关闭 sanitizeVariables 时，<JSONPatch> 与 <UpdateVariable> 整块受安全区保护不被改动
    const patchMsg =
      '正文：掌柜递来玉佩。\n' +
      '<UpdateVariable>\n' +
      '<JSONPatch>\n' +
      '[\n' +
      '  { "op": "replace", "path": "/人物/掌柜/随身物", "value": "一块上等玉佩" },\n' +
      '  { "op": "replace", "path": "/事件/备注", "value": "老夫与同僚离去" }\n' +
      ']\n' +
      '</JSONPatch>\n' +
      '</UpdateVariable>';
    const resProtected = mod.applyAntiArchaic(patchMsg, { protectCodeAndTags: true, sanitizeVariables: false });
    assert.ok(resProtected.text.startsWith('正文：老板递来吊坠。'), '正文应正常杀古风');
    assert.ok(resProtected.text.includes('"path": "/人物/掌柜/随身物"'), '默认应保护 JSONPatch 路径');
    assert.ok(resProtected.text.includes('"value": "一块上等玉佩"'), '关闭变量净化时应保护 JSONPatch value 原文');

    // 2. 开启 sanitizeVariables 时，仅净化 JSONPatch 里的 value 字段，绝不动 op/path/from 与 JSON 结构
    const resSanitizedPatch = mod.applyAntiArchaic(patchMsg, { protectCodeAndTags: true, sanitizeVariables: true });
    assert.ok(resSanitizedPatch.text.includes('"path": "/人物/掌柜/随身物"'), '即使开启变量净化也绝不能改 path 路径');
    assert.ok(resSanitizedPatch.text.includes('"value": "一块上等吊坠"'), 'JSONPatch 的字符串 value 应被净化');
    assert.ok(resSanitizedPatch.text.includes('"value": "我与同事离去"'), 'JSONPatch 里的古风描述应被净化');

    // 非法 JSON 的 <JSONPatch> 不应崩溃或破坏原文
    const badPatchMsg = '老夫看看：<JSONPatch>[{ invalid json 掌柜 }]</JSONPatch>';
    const resBadPatch = mod.applyAntiArchaic(badPatchMsg, { protectCodeAndTags: true, sanitizeVariables: true });
    assert.strictEqual(resBadPatch.text, '我看看：<JSONPatch>[{ invalid json 掌柜 }]</JSONPatch>');

    // 3. sanitizeVariableTree 纯函数：只改自然语言值，严守键名/数字/布尔/URL/路径/系统元数据
    const rawTree = {
      initialized_lorebooks: { '掌柜传': ['老夫规则'] },
      schema: { title: '老夫架构' },
      stat_data: {
        掌柜: {
          好感度: 10,
          是否营业: true,
          头像链接: 'https://example.com/掌柜/玉佩.png',
          内部路径: '/掌柜/玉佩',
          描述: '掌柜正擦拭玉佩',
          动态: ['老夫刚到', '同僚已走']
        }
      }
    };
    const treeRes = mod.sanitizeVariableTree(rawTree);
    assert.strictEqual(treeRes.changed, true);
    assert.deepStrictEqual(rawTree.stat_data['掌柜'].描述, '掌柜正擦拭玉佩', '不可变版本不应原地修改原对象');
    assert.deepStrictEqual(treeRes.data.initialized_lorebooks, { '掌柜传': ['老夫规则'] }, 'MVU 系统元数据绝不能修改');
    assert.deepStrictEqual(treeRes.data.schema, { title: '老夫架构' }, 'schema 字段绝不能修改');
    assert.ok(Object.prototype.hasOwnProperty.call(treeRes.data.stat_data, '掌柜'), '键名中的“掌柜”绝不能被改成“老板”');
    assert.strictEqual(treeRes.data.stat_data['掌柜'].好感度, 10);
    assert.strictEqual(treeRes.data.stat_data['掌柜'].是否营业, true);
    assert.strictEqual(treeRes.data.stat_data['掌柜'].头像链接, 'https://example.com/掌柜/玉佩.png');
    assert.strictEqual(treeRes.data.stat_data['掌柜'].内部路径, '/掌柜/玉佩');
    assert.strictEqual(treeRes.data.stat_data['掌柜'].描述, '老板正擦拭吊坠');
    assert.deepStrictEqual(treeRes.data.stat_data['掌柜'].动态, ['我刚到', '同事已走']);

    // 4. 运行时 MVU + chat 变量手动净化、刷新与撤回 + 自动联动（MESSAGE_RECEIVED & VARIABLE_UPDATE_ENDED）
    const listeners = new Map();
    const storageMap = new Map();
    const messages = [{ message_id: 0, role: 'assistant', message: '普通开场白。' }];
    const refreshCalls = [];
    let msgVars = {
      initialized_lorebooks: { '测试书': ['掌柜'] },
      stat_data: { 掌柜: { 说明: '掌柜拿着玉佩' } }
    };
    let chatVars = {
      当前场景: '老夫正在客栈前',
      VOID2: '禁止任何角色自称“老夫、老朽、在下”',
      sys_prompt: '系统提示：老夫不该被替换',
      数值: 42
    };
    const mvuMock = {
      events: { VARIABLE_UPDATE_ENDED: 'mag_variable_update_ended' },
      getMvuData: ({ type, message_id }) => (type === 'message' && message_id === 0 ? msgVars : null),
      replaceMvuData: async (nextData, { type, message_id }) => {
        if (type === 'message' && message_id === 0) msgVars = nextData;
      }
    };
    const rtEnv = {
      hasTavernHelper: true,
      localStorage: {
        getItem: k => (storageMap.has(k) ? storageMap.get(k) : null),
        setItem: (k, v) => storageMap.set(k, String(v))
      },
      tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED' },
      eventOn(evt, fn) {
        if (!listeners.has(evt)) listeners.set(evt, new Set());
        listeners.get(evt).add(fn);
        return { stop: () => listeners.get(evt)?.delete(fn) };
      },
      getChatMessages: id => {
        const m = messages.find(x => x.message_id === id);
        return m ? [{ ...m }] : [];
      },
      setChatMessages: async (updates, opts) => {
        refreshCalls.push({ updates, opts });
        for (const u of updates) {
          const m = messages.find(x => x.message_id === u.message_id);
          if (m && typeof u.message === 'string') m.message = u.message;
        }
      },
      getLastMessageId: () => messages.length - 1,
      getVariables: ({ type }) => (type === 'chat' ? chatVars : {}),
      replaceVariables: (nextVars, { type }) => {
        if (type === 'chat') chatVars = nextVars;
      },
      Mvu: mvuMock,
      toastr: { info() {}, success() {}, warning() {} }
    };
    const emit = async (evt, payload) => {
      for (const fn of [...(listeners.get(evt) || [])]) {
        await fn(payload);
      }
    };

    const rt = mod.initTavernHelper(rtEnv);
    // 1) 默认关闭 sanitizeChatVariables：只净化当前楼层 MVU，绝不误伤聊天级变量（如 chat.VOID2 预设提示词）
    const defaultManRes = await rt.sanitizeVariablesNow();
    assert.strictEqual(defaultManRes.changed, true);
    assert.strictEqual(msgVars.stat_data['掌柜'].说明, '老板拿着吊坠');
    assert.strictEqual(chatVars.当前场景, '老夫正在客栈前', '默认关闭含聊天级变量时不得修改 chatVars');
    assert.strictEqual(chatVars.VOID2, '禁止任何角色自称“老夫、老朽、在下”', '预设宏槽位 VOID2 必须原样保留');
    await rt.revertLast();
    assert.strictEqual(msgVars.stat_data['掌柜'].说明, '掌柜拿着玉佩');
    refreshCalls.length = 0;

    // 2) 显式开启 sanitizeChatVariables + excludeVarKeys：净化普通 chat 变量，但仍内置跳过 VOID* 且跳过用户排除前缀 sys_*
    rt.setConfig({ sanitizeChatVariables: true, excludeVarKeys: ['sys_*'] });
    const manRes = await rt.sanitizeVariablesNow();
    assert.strictEqual(manRes.changed, true);
    assert.strictEqual(msgVars.stat_data['掌柜'].说明, '老板拿着吊坠');
    assert.deepStrictEqual(msgVars.initialized_lorebooks, { '测试书': ['掌柜'] });
    assert.strictEqual(chatVars.当前场景, '我正在客栈前');
    assert.strictEqual(chatVars.VOID2, '禁止任何角色自称“老夫、老朽、在下”', '即使开启聊天级变量，内置 VOID* 宏槽位也绝不得误洗');
    assert.strictEqual(chatVars.sys_prompt, '系统提示：老夫不该被替换', '命中 excludeVarKeys 前缀通配的变量必须原样保留');
    assert.strictEqual(chatVars.数值, 42);
    assert.strictEqual(refreshCalls.length, 1);
    assert.deepStrictEqual(refreshCalls[0], { updates: [{ message_id: 0 }], opts: { refresh: 'affected' } });

    // 撤回上次替换应一并恢复变量到净化前原状
    const revVar = await rt.revertLast();
    assert.strictEqual(revVar.reverted, true);
    assert.strictEqual(revVar.varsReverted, true);
    assert.strictEqual(msgVars.stat_data['掌柜'].说明, '掌柜拿着玉佩');
    assert.strictEqual(chatVars.当前场景, '老夫正在客栈前');

    // 开启 sanitizeVariables 后，MESSAGE_RECEIVED 与 MVU.VARIABLE_UPDATE_ENDED 自动同步净化
    rt.setConfig({ sanitizeVariables: true });
    await emit('MESSAGE_RECEIVED', 0);
    assert.strictEqual(msgVars.stat_data['掌柜'].说明, '老板拿着吊坠');

    const asyncMvuPayload = {
      initialized_lorebooks: { '另一本书': ['同僚'] },
      stat_data: { 同僚: { 评价: '同僚赠予玉佩' } }
    };
    await emit('mag_variable_update_ended', asyncMvuPayload);
    assert.ok(Object.prototype.hasOwnProperty.call(asyncMvuPayload.stat_data, '同僚'), 'MVU 回调中也不得改动键名');
    assert.strictEqual(asyncMvuPayload.stat_data['同僚'].评价, '同事赠予吊坠');

    // 纯变量树函数 & 运行时变量净化在 builtinEnabled: false 时仅执行自定义规则，无自定义规则不改动
    const varTreeInput = { 角色: { 说明: '掌柜递出九转金丹与玉佩' } };
    const varOnlyCustom = mod.sanitizeVariableTree(varTreeInput, {
      builtinEnabled: false,
      customRules: [{ id: 'vt1', name: '金丹', find: '九转金丹', replace: '高阶魔药', isRegex: false, enabled: true }]
    });
    assert.strictEqual(varOnlyCustom.changed, true);
    assert.strictEqual(varOnlyCustom.data.角色.说明, '掌柜递出高阶魔药与玉佩');

    const varTreeNoCustom = { 角色: { 说明: '掌柜递出玉佩' } };
    const varInPlaceOff = mod.sanitizeVariableTreeInPlace(varTreeNoCustom, { builtinEnabled: false, customRules: [] });
    assert.strictEqual(varInPlaceOff.changed, false);
    assert.strictEqual(varTreeNoCustom.角色.说明, '掌柜递出玉佩');

    await rt.revertLast();
    msgVars.stat_data['掌柜'].说明 = '掌柜拿着九转金丹与玉佩';
    rt.setConfig({
      builtinEnabled: false,
      sanitizeVariables: true,
      customRules: [{ id: 'rtv1', name: '金丹', find: '九转金丹', replace: '高阶魔药', isRegex: false, enabled: true }]
    });
    const rtVarOnlyCustom = await rt.sanitizeVariablesNow();
    assert.strictEqual(rtVarOnlyCustom.changed, true);
    assert.strictEqual(msgVars.stat_data['掌柜'].说明, '掌柜拿着高阶魔药与玉佩', '运行时关闭内置后 sanitizeVariablesNow 应仅执行自定义规则');
    await rt.revertLast();
    rt.setConfig({ customRules: [] });
    const mvuPayloadOff = { stat_data: { 掌柜: { 描述: '掌柜拿着玉佩' } } };
    await emit('mag_variable_update_ended', mvuPayloadOff);
    assert.strictEqual(mvuPayloadOff.stat_data['掌柜'].描述, '掌柜拿着玉佩', '关闭内置且无自定义规则时 MVU 回调不应改动变量');
    rt.setConfig({ builtinEnabled: true });

    // 配置导入预览应识别 sanitizeVariables 开关差异
    const preview = mod.previewImportConfigData(
      JSON.stringify({ schema: mod.CONFIG_SCHEMA, config: { sanitizeVariables: true } }),
      mod.DEFAULT_CONFIG
    );
    assert.ok(preview.flagChanges.some(f => f.key === 'sanitizeVariables' && f.from === false && f.to === true));

    rt.destroy();
    assert.strictEqual((listeners.get('mag_variable_update_ended') || new Set()).size, 0);
  });

  test('酒馆助手方案A：边界防护、嵌套保护、DAG/JSON串、状态机撤回与会话持久化', async () => {
    const { pathToFileURL } = require('url');
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);

    // 1. <UpdateVariable> 内嵌 <JSONPatch> 后跟 _.set 语句，不能提前在 </JSONPatch> 处结束保护
    const nestedUpdateMsg =
      '掌柜来了。\n' +
      '<UpdateVariable>\n' +
      '<JSONPatch type="mvu">\n```json\n' +
      '[{"op":"replace","path":"/角色/掌柜","value":"老夫收下玉佩"},{"op":"test","path":"/校验","value":"掌柜"}]\n' +
      '```\n</JSONPatch>\n' +
      "_.set('掌柜.状态', '老夫');\n" +
      '</UpdateVariable>';
    const nestedProtected = mod.applyAntiArchaic(nestedUpdateMsg, { protectCodeAndTags: true, sanitizeVariables: false });
    assert.ok(nestedProtected.text.startsWith('老板来了。'));
    assert.ok(nestedProtected.text.includes("_.set('掌柜.状态', '老夫');"), 'UpdateVariable 尾部 _.set 必须完整受保护');

    const nestedSanitized = mod.applyAntiArchaic(nestedUpdateMsg, { protectCodeAndTags: true, sanitizeVariables: true });
    assert.ok(nestedSanitized.text.includes("_.set('掌柜.状态', '老夫');"), '开启变量净化时 UpdateVariable 中的 _.set 仍应受保护');
    assert.ok(nestedSanitized.text.includes('"path":"/角色/掌柜"'), 'JSONPatch 路径绝不能被改');
    assert.ok(nestedSanitized.text.includes('"value":"我收下吊坠"'), 'JSONPatch replace value 应被净化');
    assert.ok(nestedSanitized.text.includes('"op":"test","path":"/校验","value":"掌柜"'), 'op=test 断言值绝不能被改');

    // 2. <think> 与 Markdown 代码块示例中的 <JSONPatch> 不得被击穿改写；关闭 protectCodeAndTags 但开启 sanitizeVariables 时路径仍须保护
    const boundaryMsg =
      '<think><JSONPatch>[{"op":"replace","path":"/a","value":"老夫"}]</JSONPatch></think>\n' +
      '```xml\n<JSONPatch>[{"op":"replace","path":"/b","value":"掌柜"}]</JSONPatch>\n```\n' +
      '<JSONPatch>[{"op":"replace","path":"/角色/掌柜","value":"老夫在此"}]</JSONPatch>';
    const boundaryRes = mod.applyAntiArchaic(boundaryMsg, {
      skipThinkBlock: true,
      protectCodeAndTags: true,
      sanitizeVariables: true
    });
    assert.ok(boundaryRes.text.includes('<think><JSONPatch>[{"op":"replace","path":"/a","value":"老夫"}]</JSONPatch></think>'));
    assert.ok(boundaryRes.text.includes('```xml\n<JSONPatch>[{"op":"replace","path":"/b","value":"掌柜"}]</JSONPatch>\n```'));
    assert.ok(boundaryRes.text.includes('"path":"/角色/掌柜"'));
    assert.ok(boundaryRes.text.includes('"value":"我在此"'));

    const noTagProtectPatch = mod.applyAntiArchaic(
      '老夫说<JSONPatch>[{"op":"replace","path":"/掌柜","value":"玉佩"}]</JSONPatch>',
      { protectCodeAndTags: false, sanitizeVariables: true }
    );
    assert.strictEqual(
      noTagProtectPatch.text,
      '我说<JSONPatch>[{"op":"replace","path":"/掌柜","value":"吊坠"}]</JSONPatch>',
      '关闭代码标签保护仅开启变量净化时，JSONPatch 路径仍须受到保护'
    );

    // 3. 酒馆宏 {{...}} 与 EJS <% ... %> 保护；嵌套 JSON 字符串、相对路径、DAG 共享引用、循环引用与 Map/Date 保护
    const tplRes = mod.applyAntiArchaic('状态栏：{{getvar::掌柜.备注}} 和 <%= stat_data.老夫 %>，然后掌柜说话了。');
    assert.strictEqual(tplRes.text, '状态栏：{{getvar::掌柜.备注}} 和 <%= stat_data.老夫 %>，然后老板说话了。');

    const sharedLeaf = { 备注: '掌柜递来玉佩' };
    const mapObj = new Map([['k', '老夫']]);
    const dt = new Date('2026-01-01T00:00:00Z');
    const complexVars = {
      相对路径: './assets/掌柜.png',
      文件: '玉佩.webp',
      内嵌JSON: '{"掌柜":{"台词":"老夫收起玉佩"},"数量":3}',
      嵌套宏: '{{getvar::掌柜.好感}}，老夫很高兴',
      分支A: sharedLeaf,
      分支B: sharedLeaf,
      保留Map: mapObj,
      保留Date: dt,
      __meta: { 说明: '掌柜元信息' }
    };
    complexVars.selfLoop = complexVars;
    const complexRes = mod.sanitizeVariableTree(complexVars);
    assert.strictEqual(complexRes.data.相对路径, './assets/掌柜.png');
    assert.strictEqual(complexRes.data.文件, '玉佩.webp');
    assert.strictEqual(complexRes.data.内嵌JSON, '{"掌柜":{"台词":"我收起吊坠"},"数量":3}');
    assert.strictEqual(complexRes.data.嵌套宏, '{{getvar::掌柜.好感}}，我很高兴');
    assert.strictEqual(complexRes.data.分支A.备注, '老板递来吊坠');
    assert.strictEqual(complexRes.data.分支B.备注, '老板递来吊坠', 'DAG 共享引用两个分支都必须净化');
    assert.strictEqual(complexRes.data.保留Map, mapObj, '非 plain 对象应原样保留，不能变 {}');
    assert.strictEqual(complexRes.data.保留Date, dt);
    assert.deepStrictEqual(complexRes.data.__meta, { 说明: '掌柜元信息' });

    // 4. 运行时状态机：刷新顺序、降级 vars-message、重配保留 varBackups、多源备份合并、会话持久化和异步 waitGlobalInitialized
    const sessionStoreMap = new Map();
    const storageMap = new Map();
    const makeStateEnv = () => {
      const listeners = new Map();
      const messages = [
        { message_id: 0, role: 'assistant', message: '掌柜收下玉佩。' },
        { message_id: 1, role: 'assistant', message: '普通对白。' }
      ];
      let msgVars0 = { 描述: '老夫在此', num: 1 };
      let msgVars1 = { 描述: '掌柜喝茶' };
      let chatVars = { 全局摘要: '无古风' };
      const opLog = [];
      let delayedResolveMvu = null;

      const env = {
        hasTavernHelper: true,
        localStorage: {
          getItem: k => (storageMap.has(k) ? storageMap.get(k) : null),
          setItem: (k, v) => storageMap.set(k, String(v))
        },
        sessionStorage: {
          getItem: k => (sessionStoreMap.has(k) ? sessionStoreMap.get(k) : null),
          setItem: (k, v) => sessionStoreMap.set(k, String(v))
        },
        tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED', MESSAGE_SWIPED: 'MESSAGE_SWIPED' },
        eventOn(evt, fn) {
          if (!listeners.has(evt)) listeners.set(evt, new Set());
          listeners.get(evt).add(fn);
          return { stop: () => listeners.get(evt)?.delete(fn) };
        },
        getChatMessages: id => {
          const m = messages.find(x => x.message_id === id);
          return m ? [{ ...m }] : [];
        },
        setChatMessages: async (updates, opts) => {
          for (const u of updates) {
            opLog.push(`setChat:${u.message_id}:${typeof u.message === 'string' ? 'text' : 'refresh'}`);
            const m = messages.find(x => x.message_id === u.message_id);
            if (m && typeof u.message === 'string') m.message = u.message;
          }
          return opts;
        },
        getLastMessageId: () => messages.length - 1,
        getVariables: ({ type, message_id }) => {
          if (type === 'chat') return chatVars;
          if (type === 'message' && message_id === 0) return msgVars0;
          if (type === 'message' && message_id === 1) return msgVars1;
          return {};
        },
        replaceVariables: (next, { type, message_id }) => {
          if (type === 'chat') {
            opLog.push('replaceVar:chat');
            chatVars = next;
          } else if (type === 'message' && message_id === 0) {
            opLog.push('replaceVar:msg0');
            msgVars0 = next;
          } else if (type === 'message' && message_id === 1) {
            opLog.push('replaceVar:msg1');
            msgVars1 = next;
          }
        },
        waitGlobalInitialized: () => new Promise(resolve => { delayedResolveMvu = resolve; }),
        toastr: { info() {}, success() {}, warning() {} }
      };
      return {
        env,
        listeners,
        messages,
        opLog,
        getMsgVars0: () => msgVars0,
        getMsgVars1: () => msgVars1,
        setMsgVars0: v => { msgVars0 = v; },
        setChatVars: v => { chatVars = v; },
        getChatVars: () => chatVars,
        resolveMvu: m => delayedResolveMvu && delayedResolveMvu(m)
      };
    };

    const st1 = makeStateEnv();
    const rt1 = mod.initTavernHelper(st1.env);
    rt1.setConfig({ sanitizeVariables: true });

    // 4a. 正文+变量混合替换（降级使用 vars-message，无 Mvu）
    await st1.env.eventOn ? null : null;
    for (const fn of [...(st1.listeners.get('MESSAGE_RECEIVED') || [])]) await fn(0);
    assert.strictEqual(st1.messages[0].message, '老板收下吊坠。');
    assert.strictEqual(st1.getMsgVars0().描述, '我在此');

    // 4b. 在白名单屏蔽正文全部词后重配第 0 楼，正文恢复原文的同时必须保留第 0 楼的变量撤回栈与变量明细！
    rt1.setConfig({ whitelist: ['掌柜', '玉佩'] });
    const rep0 = await rt1.processMessage(0, { force: true, reprocessFromRaw: true });
    assert.strictEqual(rep0.restoredToRaw, true);
    assert.strictEqual(st1.messages[0].message, '掌柜收下玉佩。');
    const histAfterClear = rt1.getHistory();
    assert.strictEqual(histAfterClear[0].messageId, 0);
    assert.strictEqual(histAfterClear[0].entryType, 'variables');
    assert.strictEqual(histAfterClear[0].varBackups.length, 1);

    // 4c. 随后开启含聊天级变量并对同一楼层修改 chatVars 后再点一次净化，既保留原 vars-message 备份，又追加 vars-chat 备份
    rt1.setConfig({ sanitizeChatVariables: true });
    st1.setChatVars({ 全局摘要: '同僚到访' });
    await rt1.sanitizeVariablesNow({ messageId: 0 });
    assert.strictEqual(st1.getChatVars().全局摘要, '同事到访');
    assert.strictEqual(rt1.getHistory()[0].varBackups.length, 2);

    // 4d. 验证持久化：重建 runtime 后 varBackups 与 entryType='variables' 仍可恢复并正常撤回！
    rt1.destroy();
    // 验证 destroy() 之后 waitGlobalInitialized resolve 不会挂载泄漏钩子
    st1.resolveMvu({ events: { VARIABLE_UPDATE_ENDED: 'late_mvu' } });
    await Promise.resolve();
    assert.strictEqual((st1.listeners.get('late_mvu') || new Set()).size, 0);

    const st2 = makeStateEnv();
    // 先把 st2 的变量设为 st1 改后的状态来测会话接力还原
    st2.setMsgVars0(st1.getMsgVars0());
    st2.setChatVars(st1.getChatVars());
    const rt2 = mod.initTavernHelper(st2.env);
    st2.opLog.length = 0;
    const rev2 = await rt2.revertLast();
    assert.strictEqual(rev2.reverted, true);
    assert.strictEqual(rev2.varsReverted, true);
    assert.strictEqual(st2.getMsgVars0().描述, '老夫在此', '跨重载撤回应还原 msg0 变量');
    assert.strictEqual(st2.getChatVars().全局摘要, '同僚到访', '跨重载撤回应还原 chat 变量到净化前备份');
    const chatOpIdx = st2.opLog.findIndex(x => x.startsWith('replaceVar:'));
    const refreshOpIdx = st2.opLog.findIndex(x => x.startsWith('setChat:0'));
    assert.ok(chatOpIdx >= 0 && refreshOpIdx > chatOpIdx, '必须先还原变量再刷新楼层 UI');

    // 4e. 先净化变量，再替换同一楼层正文（recordHistory）不得丢失变量明细
    rt2.setConfig({ whitelist: [] });
    await rt2.sanitizeVariablesNow({ messageId: 1 });
    st2.messages[1].message = '老夫又来了。';
    await rt2.processMessage(1, { force: true });
    const topHist = rt2.getHistory()[0];
    assert.strictEqual(topHist.messageId, 1);
    assert.ok(topHist.details.some(d => d.varPath && d.varPath.startsWith('msg.')), 'recordHistory 不得丢弃已有变量明细');
    assert.ok(topHist.details.some(d => !d.varPath), '应同时保留正文替换明细');

    rt2.destroy();

    // 5. 跨 iframe / 跨 Realm 变量对象（vm.runInNewContext）+ Mvu 存在但本卡用 ChatMessage.data / getVariables 兜底
    const vm = require('vm');
    const foreignObj = vm.runInNewContext('({ stat_data: { 掌柜: { 介绍: "老夫持有玉佩" } }, nested: ["同僚"], d: new Date("2026-01-01") })');
    assert.notStrictEqual(Object.getPrototypeOf(foreignObj), Object.prototype, '前置条件：必须是跨 Realm 原型对象');
    const foreignRes = mod.sanitizeVariableTree(foreignObj);
    assert.strictEqual(foreignRes.changed, true, '跨 iframe/Realm 对象必须正常递归净化');
    assert.strictEqual(foreignRes.data.stat_data['掌柜'].介绍, '我持有吊坠');
    assert.deepStrictEqual(foreignRes.data.nested, ['同事']);
    assert.ok(foreignRes.data.d === foreignObj.d, '跨 Realm Date 也应原样保留');

    // 模拟 sanitizeVariables 关闭状态下直接单点 sanitizeVariablesNow：Mvu.getMvuData 返回空，但 ChatMessage.data 有跨 Realm 变量，且 latest 为 user 楼层
    let crossMsgData = vm.runInNewContext('({ 角色简介: "掌柜拿出玉佩" })');
    const fbListeners = new Map();
    const fbRefreshLog = [];
    const fbMessages = [
      { message_id: 0, role: 'assistant', message: '开场。', data: crossMsgData },
      { message_id: 1, role: 'user', message: '用户发言', data: vm.runInNewContext('({ 用户备注: "同僚同行" })') }
    ];
    const fbEnv = {
      hasTavernHelper: true,
      tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED' },
      eventOn(evt, fn) {
        if (!fbListeners.has(evt)) fbListeners.set(evt, new Set());
        fbListeners.get(evt).add(fn);
        return { stop: () => fbListeners.get(evt)?.delete(fn) };
      },
      getChatMessages: id => {
        const m = fbMessages.find(x => x.message_id === id);
        return m ? [{ ...m }] : [];
      },
      setChatMessages: async (updates, opts) => {
        fbRefreshLog.push({ ids: updates.map(u => u.message_id), refresh: opts?.refresh || 'all' });
        for (const u of updates) {
          const m = fbMessages.find(x => x.message_id === u.message_id);
          if (m && u.data !== undefined) m.data = u.data;
        }
      },
      getLastMessageId: () => fbMessages.length - 1,
      Mvu: {
        getMvuData: () => null,
        replaceMvuData: async () => {}
      },
      toastr: { info() {}, success() {}, warning() {} }
    };
    const rtFb = mod.initTavernHelper(fbEnv);
    assert.strictEqual(rtFb.getConfig().sanitizeVariables, false);
    const fbRes = await rtFb.sanitizeVariablesNow();
    assert.strictEqual(fbRes.changed, true, '即使开关关闭且 Mvu 返回空，单点净化仍应净化楼层 data');
    assert.strictEqual(fbMessages[0].data.角色简介, '老板拿出吊坠');
    assert.strictEqual(fbMessages[1].data.用户备注, '同事同行');
    assert.ok(fbRes.details.some(d => d.varPath.startsWith('msg#0.')), '多楼层变量明细应标注 #0 楼前缀');
    assert.ok(fbRes.details.some(d => d.varPath.startsWith('msg#1.')), '多楼层变量明细应标注 #1 楼前缀');

    fbRefreshLog.length = 0;
    const fbRev = await rtFb.revertLast();
    assert.strictEqual(fbRev.varsReverted, true);
    assert.strictEqual(fbMessages[0].data.角色简介, '掌柜拿出玉佩');
    assert.strictEqual(fbMessages[1].data.用户备注, '同僚同行', '撤回时必须同时还原另一受影响楼层的变量');
    const affectedRefreshes = fbRefreshLog.filter(x => x.refresh === 'affected').flatMap(x => x.ids);
    assert.ok(affectedRefreshes.includes(0) && affectedRefreshes.includes(1), '多楼层变量撤回后，所有被还原的楼层都必须收到 affected 刷新');
    rtFb.destroy();

    // 6. Mvu 与 getVariables({ type: 'message' }) 独立返回副本时：MVU 顶层键不得双计次、同楼层平级非 MVU 变量仍应净化；撤回期间防 VARIABLE_UPDATE_ENDED 回弹；老旧 20 条快照自动裁剪至 6 条；destroy() 幂等不覆盖新会话
    let mvuStore = { stat_data: { 角色: { 说明: '掌柜递来玉佩' } } };
    let msgVarsStore = { stat_data: { 角色: { 说明: '掌柜递来玉佩' } }, 自定义备注: '同僚到访' };
    let varsMsgWriteCount = 0;
    const sharedListeners = new Map();
    const legacySessionMap = new Map();
    const legacyRawOrigins = Array.from({ length: 20 }, (_, i) => [i, { rawText: `老夫#${i}`, lastWrittenText: `我#${i}` }]);
    const legacyReverted = Array.from({ length: 20 }, (_, i) => [i, `老夫#${i}`]);
    legacySessionMap.set(
      'anti_archaic_helper_session_v1',
      JSON.stringify({ version: 1, savedAt: Date.now(), historyList: [], rawOrigins: legacyRawOrigins, reverted: legacyReverted })
    );
    const sharedEnv = {
      hasTavernHelper: true,
      tavern_events: { MESSAGE_RECEIVED: 'MESSAGE_RECEIVED' },
      eventOn: (evt, fn) => {
        if (!sharedListeners.has(evt)) sharedListeners.set(evt, new Set());
        sharedListeners.get(evt).add(fn);
        return { stop: () => sharedListeners.get(evt)?.delete(fn) };
      },
      getChatMessages: id => [{ message_id: id, role: 'assistant', message: '正文。' }],
      setChatMessages: async () => {},
      getLastMessageId: () => 0,
      Mvu: {
        events: { VARIABLE_UPDATE_ENDED: 'MVU_ENDED' },
        getMvuData: async () => JSON.parse(JSON.stringify(mvuStore)),
        replaceMvuData: async next => {
          mvuStore = JSON.parse(JSON.stringify(next));
          // 模拟宿主在 replaceMvuData 时同步派发 VARIABLE_UPDATE_ENDED（撤回时不应被立刻回弹复洗）
          for (const fn of [...(sharedListeners.get('MVU_ENDED') || [])]) {
            await fn(mvuStore);
          }
        }
      },
      // 刻意返回未同步的 stat_data 独立副本 + 非 MVU 平级变量，验证真防双计次且不漏杀非 MVU 变量
      getVariables: async ({ type }) => (type === 'message' ? JSON.parse(JSON.stringify(msgVarsStore)) : {}),
      replaceVariables: async (next, { type }) => {
        if (type === 'message') {
          varsMsgWriteCount++;
          msgVarsStore = JSON.parse(JSON.stringify(next));
        }
      },
      sessionStorage: {
        getItem: k => legacySessionMap.get(k) || null,
        setItem: (k, v) => legacySessionMap.set(k, String(v))
      },
      toastr: { info() {}, success() {}, warning() {} }
    };
    const rtShared = mod.initTavernHelper(sharedEnv);
    rtShared.setConfig({ sanitizeVariables: true });
    const sharedRes = await rtShared.sanitizeVariablesNow({ messageId: 0 });
    assert.strictEqual(sharedRes.changed, true);
    assert.strictEqual(mvuStore.stat_data.角色.说明, '老板递来吊坠');
    assert.strictEqual(msgVarsStore.自定义备注, '同事到访', '同楼层 MVU 命中后仍应净化平级非 MVU 普通变量');
    assert.strictEqual(sharedRes.hitCount, 3, '应精确命中 MVU 2 处 + 平级非 MVU 1 处（严防 stat_data 双计次）');
    assert.strictEqual(varsMsgWriteCount, 1);

    // 撤回时即使 replaceMvuData 触发 VARIABLE_UPDATE_ENDED，也不得立刻回弹复洗
    const revShared = await rtShared.revertLast();
    assert.strictEqual(revShared.reverted, true);
    assert.strictEqual(mvuStore.stat_data.角色.说明, '掌柜递来玉佩', '撤回期间 VARIABLE_UPDATE_ENDED 不得把刚还原的 MVU 变量再次洗掉');
    assert.strictEqual(msgVarsStore.自定义备注, '同僚到访');

    rtShared.destroy();
    const trimmedSnap = JSON.parse(legacySessionMap.get('anti_archaic_helper_session_v1'));
    assert.ok(trimmedSnap.rawOrigins.length <= 6, `旧会话 rawOrigins 应裁剪至 <=6 条，实际 ${trimmedSnap.rawOrigins.length}`);
    assert.ok(trimmedSnap.reverted.length <= 6, `旧会话 reverted 应裁剪至 <=6 条，实际 ${trimmedSnap.reverted.length}`);

    // destroy() 幂等性验证：二次调用绝不得覆盖已被外部写入的新 sessionStorage
    legacySessionMap.set('anti_archaic_helper_session_v1', '{"sentinel":true}');
    rtShared.destroy();
    assert.strictEqual(legacySessionMap.get('anti_archaic_helper_session_v1'), '{"sentinel":true}', '重复 destroy() 不得覆盖新实例会话');
  });

  test('变量路径排除与 JSONPatch 路径拦截回归（防地址/地点类变量误杀）', async () => {
    const { pathToFileURL } = require('url');
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);

    const customCfg = {
      enabled: true,
      builtinEnabled: false,
      customEnabled: true,
      customRules: [
        { id: 'r_linyuan', name: '林缘→林间', find: '林缘', replace: '林间', isRegex: false, enabled: true }
      ]
    };

    const mvuTree = {
      stat_data: {
        事件: {
          群像助手: {
            活跃: {
              星野光: {
                地点: '山林区-艾尔文海姆-林缘之环-烁露林口道路口',
                简介: '星野光独自穿过林缘小径'
              },
              林小雨: {
                地点: '山林区-艾尔文海姆-林缘之环-西口',
                简介: '林小雨在林缘等候'
              }
            }
          },
          主线: {
            地点: '城外林缘营地',
            当前地点: '山林区-林缘哨所',
            地点备注: '林缘风大'
          },
          列表: ['林缘路口', '林缘营火']
        }
      }
    };

    // 1. 不排除时，默认复现替换行为
    const baseRes = mod.sanitizeVariableTree(mvuTree, customCfg, { pathPrefix: 'mvu' });
    assert.strictEqual(baseRes.data.stat_data.事件.群像助手.活跃.星野光.地点, '山林区-艾尔文海姆-林间之环-烁露林口道路口');
    assert.strictEqual(baseRes.data.stat_data.事件.群像助手.活跃.星野光.简介, '星野光独自穿过林间小径');

    // 2. 单键排除 `地点`：保护全部 `地点` 字段，不影响同级 `简介`、`当前地点`、`地点备注`
    const byKeyRes = mod.sanitizeVariableTree(mvuTree, { ...customCfg, excludeVarKeys: ['地点'] }, { pathPrefix: 'mvu' });
    assert.strictEqual(byKeyRes.data.stat_data.事件.群像助手.活跃.星野光.地点, '山林区-艾尔文海姆-林缘之环-烁露林口道路口');
    assert.strictEqual(byKeyRes.data.stat_data.事件.群像助手.活跃.林小雨.地点, '山林区-艾尔文海姆-林缘之环-西口');
    assert.strictEqual(byKeyRes.data.stat_data.事件.主线.地点, '城外林缘营地');
    assert.strictEqual(byKeyRes.data.stat_data.事件.群像助手.活跃.星野光.简介, '星野光独自穿过林间小径');
    assert.strictEqual(byKeyRes.data.stat_data.事件.主线.当前地点, '山林区-林间哨所');
    assert.strictEqual(byKeyRes.data.stat_data.事件.主线.地点备注, '林间风大');

    // 3. 通配键名 `*地点`：同时保护 `地点` 与 `当前地点`，不误放 `地点备注`
    const byGlobKeyRes = mod.sanitizeVariableTree(mvuTree, { ...customCfg, excludeVarKeys: ['*地点'] }, { pathPrefix: 'mvu' });
    assert.strictEqual(byGlobKeyRes.data.stat_data.事件.主线.地点, '城外林缘营地');
    assert.strictEqual(byGlobKeyRes.data.stat_data.事件.主线.当前地点, '山林区-林缘哨所');
    assert.strictEqual(byGlobKeyRes.data.stat_data.事件.主线.地点备注, '林间风大');

    // 4. 路径通配 `群像助手.*.地点`：仅保护群像助手子树下的 `地点`，不误放 `主线.地点` 与 `星野光.简介`
    const byPathWildRes = mod.sanitizeVariableTree(mvuTree, { ...customCfg, excludeVarKeys: ['群像助手.*.地点'] }, { pathPrefix: 'mvu#3' });
    assert.strictEqual(byPathWildRes.data.stat_data.事件.群像助手.活跃.星野光.地点, '山林区-艾尔文海姆-林缘之环-烁露林口道路口');
    assert.strictEqual(byPathWildRes.data.stat_data.事件.群像助手.活跃.林小雨.地点, '山林区-艾尔文海姆-林缘之环-西口');
    assert.strictEqual(byPathWildRes.data.stat_data.事件.群像助手.活跃.星野光.简介, '星野光独自穿过林间小径');
    assert.strictEqual(byPathWildRes.data.stat_data.事件.主线.地点, '城外林间营地');

    // 5. 精确作用域路径 `mvu.stat_data.事件.群像助手.活跃.星野光.地点`：仅保护星野光的地点，同级林小雨照常净化
    const exactRule = 'mvu.stat_data.事件.群像助手.活跃.星野光.地点';
    const byExactRes = mod.sanitizeVariableTree(mvuTree, { ...customCfg, excludeVarKeys: [exactRule] }, { pathPrefix: 'mvu' });
    assert.strictEqual(byExactRes.data.stat_data.事件.群像助手.活跃.星野光.地点, '山林区-艾尔文海姆-林缘之环-烁露林口道路口');
    assert.strictEqual(byExactRes.data.stat_data.事件.群像助手.活跃.林小雨.地点, '山林区-艾尔文海姆-林间之环-西口');

    // 6. 数组下标路径排除 `事件.列表.0`
    const byArrIdxRes = mod.sanitizeVariableTree(mvuTree, { ...customCfg, excludeVarKeys: ['事件.列表.0'] }, { pathPrefix: 'mvu' });
    assert.deepStrictEqual(byArrIdxRes.data.stat_data.事件.列表, ['林缘路口', '林间营火']);

    // 7. 误配纯通配 `*` / `**` / `**/*` / `**.*` / `/**` 不得导致整棵变量树与 JSONPatch 被静默跳过
    const safeWildCfg = { ...customCfg, excludeVarKeys: ['*', '**', '***', '*.*', '**/*', '**.*', '/*', '/**'] };
    const safeWildRes = mod.sanitizeVariableTree(mvuTree, safeWildCfg, { pathPrefix: 'mvu' });
    assert.strictEqual(safeWildRes.data.stat_data.事件.主线.地点, '城外林间营地', '纯多星号通配不得误跳过整棵变量树');
    const safeWildPatch = mod.applyAntiArchaic(
      '<JSONPatch>[{"op":"replace","path":"/事件/主线/地点","value":"城外林缘营地"}]</JSONPatch>',
      { ...safeWildCfg, protectCodeAndTags: true, sanitizeVariables: true }
    );
    assert.ok(safeWildPatch.text.includes('"城外林间营地"'), '纯多星号通配不得误跳过 JSONPatch');

    // 7b. `**` 作为中间路径段（如 `群像助手.**.地点`）与 `mvu`/`msg`/`patch` 对称跨作用域、chat 隔离
    const byDoubleStarRes = mod.sanitizeVariableTree(mvuTree, { ...customCfg, excludeVarKeys: ['群像助手.**.地点'] }, { pathPrefix: 'mvu' });
    assert.strictEqual(byDoubleStarRes.data.stat_data.事件.群像助手.活跃.星野光.地点, '山林区-艾尔文海姆-林缘之环-烁露林口道路口');
    assert.strictEqual(byDoubleStarRes.data.stat_data.事件.主线.地点, '城外林间营地');

    // mvu.stat_data.* 同步保护 msg.stat_data.*；patch:/* 反向同步保护 mvu 与 msg
    const mvuToMsgRes = mod.sanitizeVariableTree(mvuTree, { ...customCfg, excludeVarKeys: [exactRule] }, { pathPrefix: 'msg' });
    assert.strictEqual(mvuToMsgRes.data.stat_data.事件.群像助手.活跃.星野光.地点, '山林区-艾尔文海姆-林缘之环-烁露林口道路口', 'mvu.stat_data.* 应同步保护降级到 msg.stat_data.* 的变量');
    assert.strictEqual(mvuToMsgRes.data.stat_data.事件.群像助手.活跃.林小雨.地点, '山林区-艾尔文海姆-林间之环-西口');

    const patchRule = 'patch:/事件/群像助手/活跃/星野光/地点';
    const patchToMvuRes = mod.sanitizeVariableTree(mvuTree, { ...customCfg, excludeVarKeys: [patchRule] }, { pathPrefix: 'mvu' });
    const patchToMsgRes = mod.sanitizeVariableTree(mvuTree, { ...customCfg, excludeVarKeys: [patchRule] }, { pathPrefix: 'msg' });
    assert.strictEqual(patchToMvuRes.data.stat_data.事件.群像助手.活跃.星野光.地点, '山林区-艾尔文海姆-林缘之环-烁露林口道路口', 'patch:/* 应反向保护 mvu.stat_data.*');
    assert.strictEqual(patchToMsgRes.data.stat_data.事件.群像助手.活跃.星野光.地点, '山林区-艾尔文海姆-林缘之环-烁露林口道路口', 'patch:/* 应反向保护 msg.stat_data.*');

    // chat 作用域隔离：chat.事件.主线.地点 仅跳过 chat，绝不跳过 mvu、无前缀调用或 JSONPatch
    const chatRuleCfg = { ...customCfg, excludeVarKeys: ['chat.事件.主线.地点'] };
    const chatScopeRes = mod.sanitizeVariableTree({ 事件: { 主线: { 地点: '城外林缘营地' } } }, chatRuleCfg, { pathPrefix: 'chat' });
    const noPrefixChatRes = mod.sanitizeVariableTree({ 事件: { 主线: { 地点: '城外林缘营地' } } }, chatRuleCfg);
    const mvuScopeRes = mod.sanitizeVariableTree(mvuTree, chatRuleCfg, { pathPrefix: 'mvu' });
    assert.strictEqual(chatScopeRes.data.事件.主线.地点, '城外林缘营地', 'chat.* 应正常跳过 chat 作用域');
    assert.strictEqual(noPrefixChatRes.data.事件.主线.地点, '城外林间营地', 'chat.* 不应穿透无前缀调用');
    assert.strictEqual(mvuScopeRes.data.stat_data.事件.主线.地点, '城外林间营地', 'chat.* 不应影响 mvu 作用域');

    // 7c. RFC 6901 ~1/~0 与含 `/`、`.` 特殊键名精确匹配 + `sanitizeVariableTreeInPlace` 路径通配回归
    const specialKeyTree = { stat_data: { 事件: { '地点/坐标': '林缘之环', 'Dr.Smith': '林缘医生', 简介: '林缘风吹' } } };
    const specialKeyRes = mod.sanitizeVariableTree(specialKeyTree, { ...customCfg, excludeVarKeys: ['地点/坐标', 'Dr.Smith'] }, { pathPrefix: 'mvu' });
    assert.strictEqual(specialKeyRes.data.stat_data.事件['地点/坐标'], '林缘之环', '字面含 / 的单键应可被排除');
    assert.strictEqual(specialKeyRes.data.stat_data.事件['Dr.Smith'], '林缘医生', '字面含 . 的单键应可被排除');
    assert.strictEqual(specialKeyRes.data.stat_data.事件.简介, '林间风吹');

    const escapedPatchMsg = '<JSONPatch>[{"op":"replace","path":"/事件/地点~1坐标","value":"林缘之环"},{"op":"replace","path":"/事件/列表/-","value":"林缘新增项"}]</JSONPatch>';
    const escapedPatchRes = mod.applyAntiArchaic(escapedPatchMsg, {
      ...customCfg,
      protectCodeAndTags: true,
      sanitizeVariables: true,
      excludeVarKeys: ['地点/坐标', '事件.列表.*']
    });
    assert.ok(escapedPatchRes.text.includes('"林缘之环"'), 'JSONPatch ~1 转义键应被 地点/坐标 拦截');
    assert.ok(escapedPatchRes.text.includes('"林缘新增项"'), 'JSONPatch /- 追加路径应被 事件.列表.* 拦截');

    const inPlaceTree = JSON.parse(JSON.stringify(mvuTree));
    const inPlaceRes = mod.sanitizeVariableTreeInPlace(inPlaceTree, { ...customCfg, excludeVarKeys: ['群像助手.*.地点', '事件.列表.0'] }, { pathPrefix: 'mvu' });
    assert.strictEqual(inPlaceRes.changed, true);
    assert.strictEqual(inPlaceTree.stat_data.事件.群像助手.活跃.星野光.地点, '山林区-艾尔文海姆-林缘之环-烁露林口道路口', '原地净化应遵守路径通配');
    assert.deepStrictEqual(inPlaceTree.stat_data.事件.列表, ['林缘路口', '林间营火'], '原地净化应遵守数组下标排除');

    // 8. <JSONPatch> 同步遵守 excludeVarKeys（单键 / 路径通配 / mvu.stat_data 跨作用域映射）及内置保护键
    const patchMsg =
      '正文：他穿过林缘。\n' +
      '<UpdateVariable>\n' +
      '<JSONPatch>\n' +
      JSON.stringify([
        { op: 'replace', path: '/事件/群像助手/活跃/星野光/地点', value: '山林区-艾尔文海姆-林缘之环-烁露林口道路口' },
        { op: 'replace', path: '/事件/群像助手/活跃/星野光/简介', value: '星野光在林缘巡逻' },
        { op: 'replace', path: '/事件/群像助手', value: { 活跃: { 林小雨: { 地点: '山林区-林缘之环', 简介: '林缘小径' } } } },
        { op: 'replace', path: '/事件/主线/地点', value: '城外林缘营地' },
        { op: 'replace', path: '/schema/desc', value: '林缘架构说明' },
        { op: 'replace', path: '/$meta/title', value: '林缘元数据' },
        { op: 'replace', path: '/VOID2', value: '林缘预设槽位' }
      ], null, 2) +
      '\n</JSONPatch>\n</UpdateVariable>';

    const patchByKey = mod.applyAntiArchaic(patchMsg, {
      ...customCfg,
      protectCodeAndTags: true,
      sanitizeVariables: true,
      excludeVarKeys: ['地点']
    });
    assert.ok(patchByKey.text.startsWith('正文：他穿过林间。'), '正文不受 excludeVarKeys 影响，仍应正常替换');
    assert.ok(patchByKey.text.includes('"山林区-艾尔文海姆-林缘之环-烁露林口道路口"'), 'JSONPatch 顶层单字符串 value 的排除键必须原样保留');
    assert.ok(patchByKey.text.includes('"星野光在林间巡逻"'), 'JSONPatch 未排除字段应正常净化');
    assert.ok(patchByKey.text.includes('"地点": "山林区-林缘之环"'), 'JSONPatch 嵌套对象 value 里的排除键也必须原样保留');
    assert.ok(patchByKey.text.includes('"简介": "林间小径"'), 'JSONPatch 嵌套对象 value 里的非排除键应正常净化');
    assert.ok(patchByKey.text.includes('"城外林缘营地"'), '单键排除 `地点` 应同时保护 /事件/主线/地点');
    assert.ok(patchByKey.text.includes('"林缘架构说明"'), 'JSONPatch 必须遵守内置保护键 schema');
    assert.ok(patchByKey.text.includes('"林缘元数据"'), 'JSONPatch 必须遵守内置保护键 $meta');
    assert.ok(patchByKey.text.includes('"林缘预设槽位"'), 'JSONPatch 必须遵守内置保护键 VOID*');

    // 路径通配 `群像助手.*.地点` 在 JSONPatch 中同时拦截直接路径与嵌套对象，并放行 `/事件/主线/地点`
    const patchByPathWild = mod.applyAntiArchaic(patchMsg, {
      ...customCfg,
      protectCodeAndTags: true,
      sanitizeVariables: true,
      excludeVarKeys: ['群像助手.*.地点']
    });
    assert.ok(patchByPathWild.text.includes('"山林区-艾尔文海姆-林缘之环-烁露林口道路口"'), 'JSONPatch 应命中路径通配 群像助手.*.地点');
    assert.ok(patchByPathWild.text.includes('"地点": "山林区-林缘之环"'), 'JSONPatch 嵌套对象应拼接 baseSegments 并命中 群像助手.*.地点');
    assert.ok(patchByPathWild.text.includes('"城外林间营地"'), '不在群像助手下的 /事件/主线/地点 应正常净化');

    // 带 `mvu.stat_data.` 前缀的完整路径规则也能跨作用域同步拦截 JSONPatch 的对应逻辑路径
    const patchByMvuFull = mod.applyAntiArchaic(patchMsg, {
      ...customCfg,
      protectCodeAndTags: true,
      sanitizeVariables: true,
      excludeVarKeys: [exactRule]
    });
    assert.ok(patchByMvuFull.text.includes('"山林区-艾尔文海姆-林缘之环-烁露林口道路口"'), 'mvu.stat_data.* 路径规则应同步拦截对应的 JSONPatch 路径');
    assert.ok(patchByMvuFull.text.includes('"地点": "山林区-林间之环"'), '未命中的林小雨地点应正常净化');
  });
}

module.exports = registerTests;

if (require.main === module) {
  runSuiteList([registerTests], process.argv[2] || '');
}
