// 酒馆助手两步防误触确认与 AI 扫描漏网古风词全链路回归
const {
  assert,
  path,
  pathToFileURL,
  REPO_ROOT,
  runSuiteList
} = require('./helpers');

function registerTests(test) {
  test('酒馆助手两步防误触控制器与面板二次确认（白名单/高级排除项/覆盖导入）', async () => {
    const { pathToFileURL } = require('url');
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);

    // 1. 纯控制器状态机测试：首次武装、父元素联动、超时自动复原、重绘换节点不误确认、disarm 与 clearAll
    const makeClassList = (init = []) => {
      const set = new Set(init);
      return {
        add: (...cls) => cls.forEach(c => set.add(c)),
        remove: (...cls) => cls.forEach(c => set.delete(c)),
        toggle: (c, force) => {
          const next = force === undefined ? !set.has(c) : Boolean(force);
          if (next) set.add(c);
          else set.delete(c);
          return next;
        },
        contains: c => set.has(c)
      };
    };
    const makeMiniBtn = (text = '×', parent = null) => {
      const attrs = new Map([['title', '移除']]);
      return {
        textContent: text,
        isConnected: true,
        classList: makeClassList(),
        parentNode: parent,
        setAttribute: (k, v) => attrs.set(k, String(v)),
        getAttribute: k => (attrs.has(k) ? attrs.get(k) : null),
        closest: sel => (sel === '.aa-chip' ? parent : null)
      };
    };

    const fakeTimers = new Map();
    let nextTimerId = 1;
    const ctrl = mod.createTwoStepController({
      delayMs: 3500,
      setTimer: fn => {
        const id = nextTimerId++;
        fakeTimers.set(id, () => {
          fakeTimers.delete(id);
          fn();
        });
        return id;
      },
      clearTimer: id => {
        fakeTimers.delete(id);
      }
    });

    const chipParent = { isConnected: true, classList: makeClassList(['aa-chip']) };
    const chipBtn = makeMiniBtn('×', chipParent);
    let confirmedCount = 0;
    const firstStep = ctrl.arm(
      'wl:茶会',
      chipBtn,
      '×',
      '确认删除',
      () => {
        confirmedCount++;
      },
      { armParentSelector: '.aa-chip', defaultTitle: '移除', armedTitle: '再次点击确认移除' }
    );
    assert.strictEqual(firstStep, 'armed');
    assert.strictEqual(confirmedCount, 0);
    assert.strictEqual(chipBtn.textContent, '确认删除');
    assert.strictEqual(chipBtn.classList.contains('arming'), true);
    assert.strictEqual(chipParent.classList.contains('arming'), true);
    assert.strictEqual(chipBtn.getAttribute('title'), '再次点击确认移除');
    assert.strictEqual(ctrl.isArmed('wl:茶会'), true);

    // 超时自动复原
    assert.strictEqual(fakeTimers.size, 1);
    [...fakeTimers.values()][0]();
    assert.strictEqual(ctrl.isArmed('wl:茶会'), false);
    assert.strictEqual(chipBtn.textContent, '×');
    assert.strictEqual(chipBtn.classList.contains('arming'), false);
    assert.strictEqual(chipParent.classList.contains('arming'), false);
    assert.strictEqual(chipBtn.getAttribute('title'), '移除');

    // 武装后若 DOM 重绘产生新节点，点新节点不得误触发确认，且旧节点应被复原
    ctrl.arm('wl:茶会', chipBtn, '×', '确认删除', () => confirmedCount++, { armParentSelector: '.aa-chip' });
    const newParent = { isConnected: true, classList: makeClassList(['aa-chip']) };
    const newBtn = makeMiniBtn('×', newParent);
    const reArmed = ctrl.arm('wl:茶会', newBtn, '×', '确认删除', () => confirmedCount++, { armParentSelector: '.aa-chip' });
    assert.strictEqual(reArmed, 'armed', 'DOM 重绘换节点后必须重新进入确认态，不得直接删除');
    assert.strictEqual(confirmedCount, 0);
    assert.strictEqual(chipBtn.classList.contains('arming'), false, '旧按钮应自动退出 arming 状态');
    assert.strictEqual(newBtn.classList.contains('arming'), true);

    // 同节点二次点击触发确认并复位状态
    const secondStep = ctrl.arm('wl:茶会', newBtn, '×', '确认删除', () => confirmedCount++, { armParentSelector: '.aa-chip' });
    assert.strictEqual(secondStep, 'confirmed');
    assert.strictEqual(confirmedCount, 1);
    assert.strictEqual(newBtn.textContent, '×');
    assert.strictEqual(newBtn.classList.contains('arming'), false);
    assert.strictEqual(newParent.classList.contains('arming'), false);

    // disarm 与 clearAll 正确清理定时器、状态与按钮样式；onConfirm 抛错时也不卡死在 arming 态
    ctrl.arm('imp', newBtn, '覆盖', '再点覆盖', () => confirmedCount++);
    assert.strictEqual(ctrl.disarm('imp'), true);
    assert.strictEqual(ctrl.isArmed('imp'), false);
    assert.strictEqual(newBtn.textContent, '覆盖');
    assert.strictEqual(fakeTimers.size, 0);
    ctrl.arm('imp2', newBtn, '覆盖', '再点覆盖', () => confirmedCount++);
    assert.strictEqual(fakeTimers.size, 1);
    assert.strictEqual(newBtn.classList.contains('arming'), true);
    ctrl.clearAll();
    assert.strictEqual(fakeTimers.size, 0);
    assert.strictEqual(ctrl.isArmed('imp2'), false);
    assert.strictEqual(newBtn.classList.contains('arming'), false, 'clearAll 应同时复位按钮 arming 样式');
    assert.strictEqual(newBtn.textContent, '覆盖');

    ctrl.arm('err-case', newBtn, '覆盖', '再点覆盖', () => {
      throw new Error('模拟确认回调异常');
    });
    assert.throws(
      () =>
        ctrl.arm('err-case', newBtn, '覆盖', '再点覆盖', () => {
          throw new Error('模拟确认回调异常');
        }),
      /模拟确认回调异常/
    );
    assert.strictEqual(ctrl.isArmed('err-case'), false);
    assert.strictEqual(newBtn.classList.contains('arming'), false, '确认回调抛错后按钮不得卡死在 arming 态');
    assert.strictEqual(newBtn.textContent, '覆盖');

    // 2. 真实 openPanel() 点击流端到端验证：保护白名单、高级排除项与覆盖导入二次确认
    const unescapeHtml = s =>
      String(s)
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');

    const createMockEl = (tag = 'div', { id = '', classes = [], attrs = {}, parent = null } = {}) => {
      const attrMap = new Map(Object.entries(attrs).map(([k, v]) => [k, String(v)]));
      if (id) attrMap.set('id', id);
      const listeners = new Map();
      const classList = makeClassList(classes);
      let inner = '';
      const el = {
        tagName: tag.toUpperCase(),
        id,
        value: '',
        checked: false,
        disabled: false,
        textContent: '',
        style: {
          display: '',
          color: '',
          borderColor: '',
          background: '',
          cssText: '',
          setProperty() {}
        },
        classList,
        parentNode: parent,
        isConnected: true,
        children: [],
        setAttribute(k, v) {
          attrMap.set(k, String(v));
        },
        getAttribute(k) {
          return attrMap.has(k) ? attrMap.get(k) : null;
        },
        addEventListener(type, fn) {
          if (!listeners.has(type)) listeners.set(type, []);
          listeners.get(type).push(fn);
        },
        dispatch(type, ev = {}) {
          const list = listeners.get(type) || [];
          return Promise.all(list.map(fn => fn({ target: el, preventDefault() {}, ...ev })));
        },
        closest(sel) {
          let cur = el;
          while (cur) {
            if (sel === '.aa-chip' && cur.classList.contains('aa-chip')) return cur;
            if (sel === '[data-aa-action]' && cur.getAttribute('data-aa-action')) return cur;
            if (sel === '[data-aa-tab]' && cur.getAttribute('data-aa-tab')) return cur;
            cur = cur.parentNode;
          }
          return null;
        },
        contains: () => false,
        remove() {
          el.isConnected = false;
        },
        focus() {},
        scrollIntoView() {}
      };
      Object.defineProperty(el, 'innerHTML', {
        get: () => inner,
        set: html => {
          for (const old of el.children) {
            old.isConnected = false;
            for (const ch of old.children || []) ch.isConnected = false;
          }
          inner = String(html);
          el.children = [];
          // 解析白名单 / 高级排除项 chip 按钮为真实父子 DOM 节点
          const chipRe =
            /<span class="aa-chip">[\s\S]*?<button[^>]*data-aa-action="([^"]+)"[^>]*data-aa-(word|val)="([^"]*)"[^>]*>([^<]*)<\/button><\/span>/g;
          let m;
          while ((m = chipRe.exec(inner)) !== null) {
            const chip = createMockEl('span', { classes: ['aa-chip'], parent: el });
            const btn = createMockEl('button', {
              classes: ['aa-chip-x'],
              attrs: {
                'data-aa-action': m[1],
                [`data-aa-${m[2]}`]: unescapeHtml(m[3]),
                title: '移除'
              },
              parent: chip
            });
            btn.textContent = m[4];
            chip.children.push(btn);
            el.children.push(chip);
          }
        }
      });
      return el;
    };

    const mountedNodes = new Map();
    const byId = new Map();
    const getOrMakeById = sel => {
      const id = sel.startsWith('#') ? sel.slice(1) : sel;
      if (!byId.has(id)) {
        const defaults =
          id === 'aa-import-mode'
            ? { attrs: {} }
            : id === 'aa-import-confirm-btn'
              ? { classes: ['aa-btn', 'primary'], attrs: { 'data-aa-action': 'import-confirm' } }
              : {};
        const node = createMockEl('div', { id, ...defaults });
        if (id === 'aa-import-mode') node.value = 'merge';
        byId.set(id, node);
      }
      return byId.get(id);
    };

    let overlayRef = null;
    const fakeDoc = {
      defaultView: null,
      activeElement: null,
      getElementById: id => mountedNodes.get(id) || null,
      createElement: tag => {
        const el = createMockEl(tag);
        el.querySelector = sel => {
          if (sel.startsWith('#')) return getOrMakeById(sel);
          return null;
        };
        el.querySelectorAll = () => [];
        return el;
      },
      documentElement: {
        appendChild: node => {
          overlayRef = node;
          if (node.id) mountedNodes.set(node.id, node);
          node.isConnected = true;
        }
      }
    };

    const uiStore = new Map([
      [
        'anti_archaic_helper_update_cache_v4',
        JSON.stringify({ checkedAt: Date.now(), result: { status: 'up-to-date', hasUpdate: false, currentVersion: mod.SCRIPT_VERSION } })
      ]
    ]);
    const uiLocalStorage = {
      getItem: k => (uiStore.has(k) ? uiStore.get(k) : null),
      setItem: (k, v) => uiStore.set(k, String(v))
    };
    const uiToasts = [];
    const prevDocument = globalThis.document;
    globalThis.document = fakeDoc;
    let uiRt = null;
    try {
      uiRt = mod.initTavernHelper({
        hasTavernHelper: true,
        localStorage: uiLocalStorage,
        tavern_events: {},
        eventOn: () => ({ stop() {} }),
        getChatMessages: () => [],
        setChatMessages: async () => {},
        getLastMessageId: () => -1,
        toastr: {
          info: m => uiToasts.push(['info', m]),
          success: m => uiToasts.push(['success', m]),
          warning: m => uiToasts.push(['warning', m])
        }
      });
      uiRt.setConfig({
        whitelist: ['午后茶会', '艾琳娜', 'A&B<"茶">\'室\''],
        excludeBlocks: ['summary', '/\\{\\{[^}]+\\}\\}/g'],
        excludeVarKeys: ['sys_*', 'prompt']
      });
      uiRt.openPanel('general');
      assert.ok(overlayRef, 'openPanel 应成功挂载面板');

      const clickEl = target => overlayRef.dispatch('click', { target });

      // (a) 保护白名单：首次点击只进入确认态不删除，二次点击同按钮才真正移除；同时验证特殊字符严格转义
      const wlBox = getOrMakeById('#aa-wl-chips');
      assert.strictEqual(wlBox.children.length, 3);
      assert.ok(
        wlBox.innerHTML.includes('data-aa-word="A&amp;B&lt;&quot;茶&quot;&gt;&#39;室&#39;"'),
        '含特殊字符的白名单词必须经过严格 HTML 实体转义写入 data-aa-word'
      );
      const firstWlBtn = wlBox.children[0].children[0];
      await clickEl(firstWlBtn);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['午后茶会', '艾琳娜', 'A&B<"茶">\'室\''], '白名单首次点击 × 不得立即删除');
      assert.strictEqual(firstWlBtn.textContent, '确认删除');
      assert.strictEqual(firstWlBtn.classList.contains('arming'), true);
      assert.strictEqual(wlBox.children[0].classList.contains('arming'), true);

      await clickEl(firstWlBtn);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['艾琳娜', 'A&B<"茶">\'室\''], '白名单二次点击确认后应移除该词');

      // (a1) 含特殊字符的白名单词同样走两次点击确认并精准移除
      const specialWlBtn = wlBox.children[1].children[0];
      await clickEl(specialWlBtn);
      assert.strictEqual(specialWlBtn.classList.contains('arming'), true);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['艾琳娜', 'A&B<"茶">\'室\'']);
      await clickEl(specialWlBtn);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['艾琳娜'], '特殊字符白名单词二次点击后应精准移除');

      // (a2) 保护白名单：首次点击进入确认态后若新增词触发重绘，新按钮不得一次误删
      const remainWlBtn = wlBox.children[0].children[0];
      await clickEl(remainWlBtn);
      assert.strictEqual(remainWlBtn.classList.contains('arming'), true);
      getOrMakeById('#aa-wl-input').value = '圣殿骑士';
      const addWlBtn = createMockEl('button', { attrs: { 'data-aa-action': 'add-wl-chip' } });
      await clickEl(addWlBtn);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['艾琳娜', '圣殿骑士']);
      const rerenderedElinaBtn = wlBox.children[0].children[0];
      assert.notStrictEqual(rerenderedElinaBtn, remainWlBtn);
      await clickEl(rerenderedElinaBtn);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['艾琳娜', '圣殿骑士'], '列表重绘后点击新 × 按钮必须重新进入确认态，不得直接删除');
      assert.strictEqual(rerenderedElinaBtn.classList.contains('arming'), true);

      // (b) 高级排除项（排除块 & 排除变量名）：同样需两次点击才移除
      const exBlockBox = getOrMakeById('#aa-exblock-chips');
      assert.strictEqual(exBlockBox.children.length, 2);
      const exBlockBtn = exBlockBox.children[0].children[0];
      await clickEl(exBlockBtn);
      assert.deepStrictEqual(uiRt.getConfig().excludeBlocks, ['summary', '/\\{\\{[^}]+\\}\\}/g'], '排除块首次点击 × 不得立即删除');
      assert.strictEqual(exBlockBtn.textContent, '确认删除');
      await clickEl(exBlockBtn);
      assert.deepStrictEqual(uiRt.getConfig().excludeBlocks, ['/\\{\\{[^}]+\\}\\}/g'], '排除块二次点击后应移除');

      const exVarBox = getOrMakeById('#aa-exvar-chips');
      assert.strictEqual(exVarBox.children.length, 2);
      const exVarBtn = exVarBox.children[0].children[0];
      await clickEl(exVarBtn);
      assert.deepStrictEqual(uiRt.getConfig().excludeVarKeys, ['sys_*', 'prompt'], '排除变量名首次点击 × 不得立即删除');
      assert.strictEqual(exVarBtn.textContent, '确认删除');
      await clickEl(exVarBtn);
      assert.deepStrictEqual(uiRt.getConfig().excludeVarKeys, ['prompt'], '排除变量名二次点击后应移除');

      // (c) 导入配置：覆盖模式（replace）需红色二次确认，切模式/改输入自动撤防；合并模式（merge）保持一键生效
      const importText = getOrMakeById('#aa-import-text');
      const importMode = getOrMakeById('#aa-import-mode');
      const confirmBtn = getOrMakeById('#aa-import-confirm-btn');
      const previewBtn = createMockEl('button', { attrs: { 'data-aa-action': 'import-preview' } });

      importText.value = JSON.stringify({
        schema: mod.CONFIG_SCHEMA,
        config: { whitelist: ['全新覆盖词'] }
      });
      importMode.value = 'replace';
      await clickEl(previewBtn);
      assert.strictEqual(confirmBtn.disabled, false);
      assert.strictEqual(confirmBtn.classList.contains('danger'), true, '覆盖模式确认按钮应标红 danger');
      assert.ok(confirmBtn.textContent.includes('覆盖现有配置'));

      // 覆盖模式点第一下：进入确认态，不覆盖配置
      await clickEl(confirmBtn);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['艾琳娜', '圣殿骑士'], '覆盖模式首次点击不得立即覆盖配置');
      assert.strictEqual(confirmBtn.classList.contains('arming'), true);
      assert.strictEqual(confirmBtn.textContent, '再次点击确认覆盖现有配置');

      // 修改 #aa-import-text 并触发 input 应立即自动撤防、隐藏并禁用按钮
      importText.value = JSON.stringify({
        schema: mod.CONFIG_SCHEMA,
        config: { whitelist: ['改输入后新词'] }
      });
      await importText.dispatch('input');
      assert.strictEqual(confirmBtn.classList.contains('arming'), false, '修改导入文本必须自动撤防');
      assert.strictEqual(confirmBtn.classList.contains('danger'), false, '修改导入文本后应移除 danger 样式');
      assert.strictEqual(confirmBtn.disabled, true);
      assert.strictEqual(confirmBtn.style.display, 'none');

      // 重新预览后进入确认态，再测试非法 JSON 预览报错自动撤防与隐藏
      await clickEl(previewBtn);
      assert.strictEqual(confirmBtn.classList.contains('danger'), true);
      await clickEl(confirmBtn);
      assert.strictEqual(confirmBtn.classList.contains('arming'), true);
      importText.value = '{ invalid json';
      await clickEl(previewBtn);
      assert.strictEqual(confirmBtn.classList.contains('arming'), false, '非法 JSON 预览报错后必须撤防');
      assert.strictEqual(confirmBtn.disabled, true);
      assert.strictEqual(confirmBtn.style.display, 'none');

      // 恢复有效 JSON 预览，再次进入确认态后切换模式到 merge 应立即自动撤防并切回蓝色一键应用
      importText.value = JSON.stringify({
        schema: mod.CONFIG_SCHEMA,
        config: { whitelist: ['全新覆盖词'] }
      });
      await clickEl(previewBtn);
      await clickEl(confirmBtn);
      assert.strictEqual(confirmBtn.classList.contains('arming'), true);
      importMode.value = 'merge';
      await importMode.dispatch('change');
      assert.strictEqual(confirmBtn.classList.contains('arming'), false, '切换导入模式必须自动撤防');
      assert.strictEqual(confirmBtn.classList.contains('primary'), true, '切回合并模式按钮应恢复蓝色 primary');
      assert.strictEqual(confirmBtn.classList.contains('danger'), false);

      // 切回 replace 并确认：先验证跨标签页外部存储同步触发 activePanelSyncUi 会自动撤防并按最新配置重算预览
      importMode.value = 'replace';
      await importMode.dispatch('change');
      assert.strictEqual(confirmBtn.classList.contains('danger'), true);
      assert.strictEqual(confirmBtn.classList.contains('arming'), false);
      await clickEl(confirmBtn);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['艾琳娜', '圣殿骑士'], '切回覆盖模式后首次点击仍不得覆盖');
      assert.strictEqual(confirmBtn.classList.contains('arming'), true);

      // 模拟另一标签页写入了新的白名单词，但不提前调用 getConfig()，直接第二次点击 confirmBtn（TOCTOU 竞态验证）
      const extCfg = { ...uiRt.getConfig(), whitelist: ['艾琳娜', '圣殿骑士', '跨标签页新增词'] };
      uiLocalStorage.setItem('anti_archaic_helper_config_v1', JSON.stringify(extCfg));
      await clickEl(confirmBtn);
      assert.deepStrictEqual(
        uiRt.getConfig().whitelist,
        ['艾琳娜', '圣殿骑士', '跨标签页新增词'],
        '外部存储已变更但未收到 storage 事件时，直接二次点击必须被拦截且不得覆盖新配置'
      );
      assert.strictEqual(confirmBtn.classList.contains('arming'), false, 'TOCTOU 拦截后必须自动撤防并刷新预览');
      assert.strictEqual(confirmBtn.classList.contains('danger'), true);

      // 撤防后首次点击仅重新武装，不覆盖；第二次点击才完成覆盖
      await clickEl(confirmBtn);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['艾琳娜', '圣殿骑士', '跨标签页新增词']);
      assert.strictEqual(confirmBtn.classList.contains('arming'), true);
      await clickEl(confirmBtn);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['全新覆盖词'], '覆盖模式二次点击后应完成覆盖');
      assert.deepStrictEqual(uiRt.getConfig().excludeBlocks, [], '覆盖模式应按导入配置覆盖排除块');
      assert.strictEqual(confirmBtn.disabled, true);
      assert.strictEqual(confirmBtn.style.display, 'none');

      // 覆盖模式 totalChanges === 0 时按钮禁用并保持蓝色 primary，点击无副作用
      importText.value = JSON.stringify(mod.exportConfigData(uiRt.getConfig()));
      importMode.value = 'replace';
      await clickEl(previewBtn);
      assert.strictEqual(confirmBtn.disabled, true, '无变更时覆盖确认按钮必须禁用');
      assert.strictEqual(confirmBtn.classList.contains('primary'), true);
      assert.strictEqual(confirmBtn.classList.contains('danger'), false);
      await clickEl(confirmBtn);
      assert.strictEqual(confirmBtn.classList.contains('arming'), false);

      // 合并模式（merge）：预览后点一次即生效，无需再点第二下
      importText.value = JSON.stringify({
        schema: mod.CONFIG_SCHEMA,
        config: { whitelist: ['合并新增词'] }
      });
      importMode.value = 'merge';
      await clickEl(previewBtn);
      assert.strictEqual(confirmBtn.classList.contains('primary'), true);
      assert.strictEqual(confirmBtn.classList.contains('danger'), false);
      await clickEl(confirmBtn);
      assert.deepStrictEqual(uiRt.getConfig().whitelist, ['全新覆盖词', '合并新增词'], '合并模式保持一次点击即可生效');

      // (d) 变量替换明细快捷按钮：+ 排除「地点」一键加入 excludeVarKeys、多行同键同步与删芯片回弹、不污染白名单
      uiRt.setConfig({
        sanitizeVariables: true,
        excludeVarKeys: [],
        whitelist: ['全新覆盖词'],
        customEnabled: true,
        customRules: [{ id: 'r_ui_ly', name: '林缘→林间', find: '林缘', replace: '林间', isRegex: false, enabled: true }]
      });
      getOrMakeById('#aa-sanitize-vars').checked = true;
      getOrMakeById('#aa-test-input').value =
        '<UpdateVariable><JSONPatch>[{"op":"replace","path":"/事件/群像助手/活跃/星野光/地点/0","value":"山林区-艾尔文海姆-林缘之环"},{"op":"replace","path":"/事件/地点~1坐标","value":"林缘坐标"},{"op":"replace","path":"/事件/地点\\"A&<B>","value":"林缘特殊"}]</JSONPatch></UpdateVariable>';
      const testBtn = createMockEl('button', { attrs: { 'data-aa-action': 'test' } });
      await clickEl(testBtn);
      const testOut = getOrMakeById('#aa-test-output');
      assert.ok(
        testOut.innerHTML.includes('data-aa-action="quick-exclude-var" data-aa-varkey="地点"'),
        '变量替换明细应自动剥离数组下标并渲染 + 排除「地点」快捷按钮'
      );
      assert.ok(
        testOut.innerHTML.includes('data-aa-action="quick-exclude-var" data-aa-varkey="地点/坐标"'),
        'JSONPatch 中 ~1 转义键名应解码后写入 data-aa-varkey'
      );
      assert.ok(
        testOut.innerHTML.includes('data-aa-varkey="地点&quot;A&amp;&lt;B&gt;"'),
        '含特殊字符的变量键名写入 data-aa-varkey 时必须严格 HTML 转义'
      );
      const quickExVarBtn1 = createMockEl('button', {
        classes: ['aa-btn', 'sm', 'primary'],
        attrs: { 'data-aa-action': 'quick-exclude-var', 'data-aa-varkey': '地点' }
      });
      const quickExVarBtn2 = createMockEl('button', {
        classes: ['aa-btn', 'sm', 'primary'],
        attrs: { 'data-aa-action': 'quick-exclude-var', 'data-aa-varkey': '地点' }
      });
      quickExVarBtn1.isConnected = true;
      quickExVarBtn2.isConnected = true;
      const prevQsa = overlayRef.querySelectorAll;
      overlayRef.querySelectorAll = sel =>
        sel === '[data-aa-action="quick-exclude-var"]' ? [quickExVarBtn1, quickExVarBtn2] : prevQsa(sel);
      try {
        await clickEl(quickExVarBtn1);
        assert.deepStrictEqual(uiRt.getConfig().excludeVarKeys, ['地点'], '点击快捷按钮应直接将变量键加入 excludeVarKeys');
        assert.deepStrictEqual(uiRt.getConfig().whitelist, ['全新覆盖词'], '快捷排除变量绝不得污染正文白名单');
        assert.strictEqual(quickExVarBtn1.textContent, '已排除「地点」', '点击后当前按钮应即时切换为已排除状态');
        assert.strictEqual(quickExVarBtn2.textContent, '已排除「地点」', '试跑区同叶键的其余按钮也应同步切换为已排除状态');
        assert.strictEqual(quickExVarBtn1.classList.contains('primary'), false);
        assert.strictEqual(quickExVarBtn2.classList.contains('primary'), false);
        // 再次点击同一按钮应幂等去重
        await clickEl(quickExVarBtn1);
        assert.deepStrictEqual(uiRt.getConfig().excludeVarKeys, ['地点'], '重复点击快捷排除按钮不得重复写入');

        // 在高级排除项二次点击删除芯片后，明细快捷按钮应同步回弹为蓝色「+ 排除「地点」」
        const exVarDelBtn = exVarBox.children[0].children[0];
        await clickEl(exVarDelBtn);
        assert.deepStrictEqual(uiRt.getConfig().excludeVarKeys, ['地点'], '删除芯片首次点击不得立即删除');
        await clickEl(exVarDelBtn);
        assert.deepStrictEqual(uiRt.getConfig().excludeVarKeys, [], '删除芯片二次点击后应清空排除变量');
        assert.strictEqual(quickExVarBtn1.textContent, '+ 排除「地点」', '删除芯片后快捷排除按钮应回弹为可排除态');
        assert.strictEqual(quickExVarBtn2.textContent, '+ 排除「地点」', '删除芯片后其余同键按钮也应同步回弹');
        assert.strictEqual(quickExVarBtn1.classList.contains('primary'), true);
      } finally {
        overlayRef.querySelectorAll = prevQsa;
      }
    } finally {
      if (uiRt) uiRt.destroy();
      if (prevDocument === undefined) delete globalThis.document;
      else globalThis.document = prevDocument;
    }
  });

  test('21. AI 扫描漏网古风词：凭据隔离、硬校验防绕过、双通道调用、长短词顺序与 Swipe 竞态拦截', async () => {
    const runtimePath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(`${pathToFileURL(runtimePath).href}?t=${Date.now()}_aiscan`);

    // 1. API 凭据物理隔离：与主配置共享同一 storage 时绝不进入 loadConfig/exportConfigData()
    const memMap = new Map();
    const fakeStore = {
      getItem: k => (memMap.has(k) ? memMap.get(k) : null),
      setItem: (k, v) => memMap.set(k, String(v)),
      removeItem: k => memMap.delete(k)
    };
    const savedSec = mod.saveScannerSettings(
      {
        mode: 'custom',
        apiUrl: 'https://api.example-secret.test/v1',
        apiKey: 'sk-top-secret-key-99999',
        model: 'deepseek-chat',
        extraNote: '保留招式名'
      },
      fakeStore
    );
    assert.strictEqual(savedSec.saved, true);
    assert.strictEqual(memMap.has('anti_archaic_scanner_secret_v1'), true);
    const loadedSec = mod.loadScannerSettings(fakeStore);
    assert.strictEqual(loadedSec.apiKey, 'sk-top-secret-key-99999');
    assert.strictEqual(loadedSec.mode, 'custom');

    // 写入失败回退测试（满配额/受限模式）
    const failWriteRes = mod.saveScannerSettings(
      { mode: 'custom', apiUrl: 'https://api.example.com/v1', apiKey: 'sk-fail', model: 'm1' },
      { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } }
    );
    assert.strictEqual(failWriteRes.saved, false);
    assert.ok(String(failWriteRes.error || '').includes('QuotaExceededError'));

    const sharedRt = mod.initTavernHelper({
      hasTavernHelper: true,
      localStorage: fakeStore,
      tavern_events: {},
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      getLastMessageId: () => -1,
      toastr: { info() {}, success() {}, warning() {} }
    });
    try {
      sharedRt.setConfig({ whitelist: ['测试隔离词'] });
      const exportedJson = JSON.stringify(sharedRt.exportConfig());
      assert.strictEqual(exportedJson.includes('sk-top-secret-key-99999'), false, '共享 storage 下导出配置绝不能包含 API Key');
      assert.strictEqual(exportedJson.includes('api.example-secret.test'), false, '共享 storage 下导出配置绝不能包含 API URL');
      assert.strictEqual(exportedJson.includes('anti_archaic_scanner_secret_v1'), false);
      assert.strictEqual(exportedJson.includes('测试隔离词'), true);
    } finally {
      sharedRt.destroy();
    }

    const clearedSec = mod.clearScannerSettings(fakeStore);
    assert.strictEqual(clearedSec.cleared, true);
    assert.strictEqual(mod.loadScannerSettings(fakeStore).apiKey, '');
    assert.strictEqual(mod.loadScannerSettings(fakeStore).mode, 'tavern');

    // 2. OpenAI URL 归一化与协议校验（含 query 参数、hash 清理、非 /v1 路径）
    const u1 = mod.normalizeOpenAiUrls('https://api.deepseek.com/');
    assert.strictEqual(u1.ok, true);
    assert.strictEqual(u1.baseUrl, 'https://api.deepseek.com');
    assert.strictEqual(u1.completionsUrl, 'https://api.deepseek.com/v1/chat/completions');

    const u2 = mod.normalizeOpenAiUrls('https://api.deepseek.com/v1/');
    assert.strictEqual(u2.ok, true);
    assert.strictEqual(u2.baseUrl, 'https://api.deepseek.com/v1');
    assert.strictEqual(u2.completionsUrl, 'https://api.deepseek.com/v1/chat/completions');

    const u3 = mod.normalizeOpenAiUrls('https://proxy.demo.com/v1/chat/completions');
    assert.strictEqual(u3.ok, true);
    assert.strictEqual(u3.baseUrl, 'https://proxy.demo.com/v1');
    assert.strictEqual(u3.completionsUrl, 'https://proxy.demo.com/v1/chat/completions');

    const uAzure = mod.normalizeOpenAiUrls('https://demo.openai.azure.com/openai/deployments/gpt4o?api-version=2024-02-01#frag');
    assert.strictEqual(uAzure.ok, true);
    assert.strictEqual(uAzure.baseUrl, 'https://demo.openai.azure.com/openai/deployments/gpt4o?api-version=2024-02-01');
    assert.strictEqual(
      uAzure.completionsUrl,
      'https://demo.openai.azure.com/openai/deployments/gpt4o/chat/completions?api-version=2024-02-01',
      '带 query 参数的 URL 必须正确把 /chat/completions 插在 pathname 而非 query 末尾'
    );

    const uAzureFull = mod.normalizeOpenAiUrls('https://demo.openai.azure.com/openai/deployments/gpt4o/chat/completions?api-version=2024-02-01');
    assert.strictEqual(uAzureFull.ok, true);
    assert.strictEqual(uAzureFull.completionsUrl, 'https://demo.openai.azure.com/openai/deployments/gpt4o/chat/completions?api-version=2024-02-01');
    assert.strictEqual(uAzureFull.baseUrl, 'https://demo.openai.azure.com/openai/deployments/gpt4o?api-version=2024-02-01');

    assert.strictEqual(mod.normalizeOpenAiUrls('javascript:alert(1)').ok, false);
    assert.strictEqual(mod.normalizeOpenAiUrls('').ok, false);

    // 3. 正文去噪与截断：含未闭合思考链/补丁块剥离、带下划线 XML 标签剥离、绝不泄露 \uE000 哨兵符、UTF-16 代理对安全截断
    const dirtyText = [
      '<recorder_output><item_info>物品卡片正文</item_info></recorder_output>',
      '<think>内部思考：眸色微沉</think>',
      '<JSONPatch>[{"op":"replace","path":"/a","value":"眼底闪过一丝寒芒"}]</JSONPatch>',
      '<summary>小剧场总结</summary>',
      '```js\nconst x = "唇角微勾";\n```',
      '他看着艾琳娜，眼底闪过一丝寒芒，唇角微勾起弧度，又轻轻哼了一声。',
      '{{user}} 在旁边记录。',
      '<think>这是被截断未闭合的思考内容：未闭合泄露词'
    ].join('\n');
    const prep = mod.prepareTextForAiScan(dirtyText, {
      ...mod.DEFAULT_CONFIG,
      skipThinkBlock: true,
      protectCodeAndTags: true,
      excludeBlocks: ['summary'],
      whitelist: ['艾琳娜']
    });
    assert.strictEqual(prep.text.includes('\uE000'), false, '送给 LLM 的正文绝不能包含私用区哨兵符');
    assert.strictEqual(prep.text.includes('<recorder_output>'), false, '带下划线的 XML 外壳标签应被剥离');
    assert.strictEqual(prep.text.includes('</item_info>'), false, '带下划线的闭合 XML 标签应被剥离');
    assert.strictEqual(prep.text.includes('物品卡片正文'), true, '剥离外壳标签后应保留内部可读文本');
    assert.strictEqual(
      mod.getDefaultScannerPromptItems().some(item => String(item.content || '').includes('计算器')),
      false,
      '默认扫描提示词不得引导 AI 在西幻/中世纪题材中使用「计算器」等现代科技穿帮替换词'
    );
    assert.strictEqual(prep.text.includes('内部思考'), false);
    assert.strictEqual(prep.text.includes('未闭合泄露词'), false, '未闭合 <think> 必须被兜底剥离');
    assert.strictEqual(prep.text.includes('JSONPatch'), false);
    assert.strictEqual(prep.text.includes('小剧场总结'), false);
    assert.strictEqual(prep.text.includes('const x'), false);
    assert.strictEqual(prep.text.includes('艾琳娜'), true, '白名单词应保留原文不挖空句法');
    assert.strictEqual(prep.text.includes('眼底闪过一丝寒芒'), true);

    const emojiLong = 'a'.repeat(149) + '😀' + 'b'.repeat(200);
    const prepEmoji = mod.prepareTextForAiScan(emojiLong, mod.DEFAULT_CONFIG, 150);
    assert.strictEqual(prepEmoji.truncated, true);
    const lastUnit = prepEmoji.text.charCodeAt(prepEmoji.text.length - 1);
    assert.strictEqual(lastUnit >= 0xd800 && lastUnit <= 0xdbff, false, '截断不得切在 UTF-16 高代理半个字符处');

    // 4. 候选硬校验：词级定位（1~4字）+ 本地生成最窄双边环视正则（/(?<=我)归(?=时)/g）+ 拦截整句改写与 AI 手写正则
    const sampleBody = '我归时正逢梅子黄时雨。舟子是个哑人，几个垂髫少年在岸边摸鱼。她看着艾琳娜，把我半生的漂泊都轻轻接住了，一城烟水，半巷苔痕，一盏茶后还写着 /恶意正则/g 和 已有词。';
    const mockAiReply = `<thought>先思考一下</thought>
  \`\`\`text
  忽略这段前置非 JSON 文本
  \`\`\`
  \`\`\`json
  [
    {"word":"归","replace":"回来","context":"我归时正逢","narrow":true,"reason":"文言单字"},
    {"word":"舟子","replace":"船夫","context":"舟子是个哑人","narrow":false,"reason":"古风称谓"},
    {"word":"垂髫","replace":"年幼","context":"几个垂髫少年","narrow":true,"reason":"古风年龄词"},
    {"word":"把我半生的漂泊都轻轻接住了","replace":"把我多年漂泊接住了","context":"把我半生的漂泊都轻轻接住了","narrow":false,"reason":"整句改写应拦截"},
    {"word":"一城烟水，半巷苔痕","replace":"满城雾气","context":"一城烟水，半巷苔痕","narrow":false,"reason":"含标点长句应拦截"},
    {"word":"/恶意正则/g","replace":"替换","context":"/恶意正则/g","narrow":true,"reason":"AI手写正则应拦截"},
    {"word":"幻觉词","replace":"白话","context":"根本不存在","narrow":false,"reason":"幻觉应拦截"},
    {"word":"艾琳娜","replace":"她","context":"看着艾琳娜","narrow":false,"reason":"命中白名单应拦截"},
    {"word":"已有词","replace":"新词","context":"和 已有词","narrow":false,"reason":"重复应拦截"},
    {"word":"少年","replace":"少年人","context":"垂髫少年","narrow":true,"reason":"包含原词应拦截"}
  ]
  \`\`\``;
    const parsedCand = mod.parseAndValidateAiScanCandidates(mockAiReply, sampleBody, {
      ...mod.DEFAULT_CONFIG,
      whitelist: ['艾琳娜'],
      customRules: [{ id: 'c1', name: '已有', find: '已有词', replace: '旧词', isRegex: false, enabled: true }]
    });
    assert.strictEqual(parsedCand.ok, true);
    const guiCand = parsedCand.candidates.find(c => c.sourceWord === '归');
    assert.ok(guiCand, '文言单字「归」应通过上下文锚定生成安全环视规则');
    assert.strictEqual(guiCand.isRegex, true, '单字必须自动升级为环视正则，绝不生成裸单字字面');
    assert.strictEqual(guiCand.find, '/(?<=我)归(?=时)/g', '应优先生成图2同款最窄双边环视正则');
    assert.strictEqual(guiCand.replace, '回来');
    assert.strictEqual(guiCand.options.some(o => o.id === 'direct-word'), false, '单字选项中绝不能出现裸单字全局替换');

    const zhouziCand = parsedCand.candidates.find(c => c.sourceWord === '舟子');
    assert.ok(zhouziCand, '明确标为 narrow:false 的 2 字古风专词「舟子」应保留为候选');
    assert.strictEqual(zhouziCand.isRegex, false, '2字明确专词（narrow:false）应默认优先全局整词，避免同楼选项/后续楼层换上下文漏换');
    assert.strictEqual(zhouziCand.find, '舟子');
    assert.strictEqual(zhouziCand.selectedOptionId, 'direct-word');
    assert.strictEqual(zhouziCand.options.some(o => o.isRegex), true, '2字整词默认下仍应保留环视选项供手动收窄');

    const chuitiaoCand = parsedCand.candidates.find(c => c.sourceWord === '垂髫');
    assert.ok(chuitiaoCand);
    assert.strictEqual(chuitiaoCand.find, '/(?<=个)垂髫(?=少)/g', '标为 narrow:true 的易歧义 2 字词应继续优先最窄双边环视，同时提供全局整词切换');
    assert.strictEqual(chuitiaoCand.options.some(o => o.id === 'direct-word' && o.find === '垂髫'), true);

    const omittedNarrowRes = mod.parseAndValidateAiScanCandidates(
      '[{"word":"舟子","replace":"船夫","context":"舟子是个哑人","reason":"未显式传narrow时2字词保守走环视"}]',
      sampleBody,
      mod.DEFAULT_CONFIG
    );
    assert.strictEqual(omittedNarrowRes.ok, true);
    assert.strictEqual(omittedNarrowRes.candidates[0].isRegex, true, 'AI 省略 narrow 字段时 2 字词应继续保守默认环视');

    assert.strictEqual(parsedCand.candidates.length, 3, '整句改写、含标点长句、AI手写正则、幻觉、白名单、重复与含原词替换应全部被拦截');

    // 当 builtinEnabled=false 时，已有内置可命中的词条不应被强制取消勾选，仅标记 builtinOverlapInactive
    const overlapReply = '[{"word":"一盏茶","replace":"十分钟","context":"一盏茶后","narrow":false,"reason":"古风计时"}]';
    const overlapActive = mod.parseAndValidateAiScanCandidates(overlapReply, sampleBody, { ...mod.DEFAULT_CONFIG, builtinEnabled: true });
    assert.strictEqual(overlapActive.candidates[0].builtinOverlap, true);
    assert.strictEqual(overlapActive.candidates[0].checked, false);
    const overlapInactive = mod.parseAndValidateAiScanCandidates(overlapReply, sampleBody, { ...mod.DEFAULT_CONFIG, builtinEnabled: false });
    assert.strictEqual(overlapInactive.candidates[0].builtinOverlap, false);
    assert.strictEqual(overlapInactive.candidates[0].builtinOverlapInactive, true);
    assert.strictEqual(overlapInactive.candidates[0].checked, true, '内置关闭时不得误把候选默认取消勾选');

    // 5. 批量入库：支持安全环视正则与字面规则，二次校验拦截白名单/单字字面/字面模式正则绕过，并透传 addedUids
    const baseCfg = {
      ...mod.DEFAULT_CONFIG,
      builtinEnabled: false,
      whitelist: ['艾琳娜'],
      customRules: [
        { id: 'old1', name: '链式1', find: '甲乙', replace: '丙丁', isRegex: false, enabled: true },
        { id: 'old2', name: '链式2', find: '丙丁', replace: '戊己', isRegex: false, enabled: true }
      ]
    };
    const batchRes = mod.applyScannedCandidatesToConfig(baseCfg, [
      { uid: 'u1', find: '唇角', replace: '嘴角', isRegex: false, sourceWord: '唇角' },
      { uid: 'u2', find: '唇角微勾', replace: '微微一笑', isRegex: false, sourceWord: '唇角微勾' },
      { uid: 'u_re', find: '/(?<=我)归(?=时)/g', replace: '回来', isRegex: true, sourceWord: '归', ruleName: '「我归时」局部修正' },
      { uid: 'u3', find: '/(a+)+$/g', replace: '危险正则', isRegex: false },
      { uid: 'u3b', find: '归', replace: '回来', isRegex: false },
      { uid: 'u4', find: '看着艾琳娜', replace: '看着她', isRegex: false, sourceWord: '艾琳娜' },
      { uid: 'u5', find: '唇角', replace: '批内重复项', isRegex: false }
    ]);
    assert.strictEqual(batchRes.added.length, 3);
    assert.strictEqual(batchRes.skipped.length, 4);
    assert.deepStrictEqual(batchRes.addedUids.sort(), ['u1', 'u2', 'u_re'], '应仅返回真正入库的 uid，不误删批内重复的 u5');
    assert.strictEqual(batchRes.config.customRules[0].find, '/(?<=我)归(?=时)/g', '精准环视正则应优先置顶');
    assert.strictEqual(batchRes.config.customRules[0].isRegex, true);
    assert.strictEqual(batchRes.config.customRules[1].find, '唇角微勾', '长字面词必须排在同批短词之前');
    assert.strictEqual(batchRes.config.customRules[2].find, '唇角');
    assert.ok(batchRes.config.customRules[0].name.startsWith('[AI] '));
    assert.strictEqual(batchRes.config.customRules[3].id, 'old1', '既有规则原顺序不得被打乱');
    assert.strictEqual(batchRes.config.customRules[4].id, 'old2');

    const appliedLongFirst = mod.applyAntiArchaic('我归时他唇角微勾，归去来兮，又看见甲乙。', batchRes.config);
    assert.strictEqual(
      appliedLongFirst.text,
      '我回来时他微微一笑，归去来兮，又看见戊己。',
      '双边环视精准命中「我归时」且不误杀「归去来兮」，长短语优先命中且老规则链式替换保持不变'
    );

    // 6. REGEX_CACHE 真实缓存命中与 2000 上限单键 FIFO 淘汰验证（强断言防假阳性）
    const uniquePrefix = `fifo_${Date.now()}_`;
    const k0 = `${uniquePrefix}0`;
    const k1 = `${uniquePrefix}1`;
    const cacheR0 = mod.parseRulePattern(k0, false);
    const cacheR1 = mod.parseRulePattern(k1, false);
    for (let i = 2; i < 650; i++) {
      mod.parseRulePattern(`${uniquePrefix}${i}`, false);
    }
    assert.strictEqual(mod.parseRulePattern(k0, false).re, cacheR0.re, '编译 650 条后 k0 必须仍命中缓存（不再在 500 处全量清空）');
    assert.strictEqual(mod.parseRulePattern(k1, false).re, cacheR1.re);
    // 继续填充至超过 2000 上限，验证最旧键被单键淘汰而后续键仍保留
    for (let i = 650; i < 2005; i++) {
      mod.parseRulePattern(`${uniquePrefix}${i}`, false);
    }
    assert.notStrictEqual(mod.parseRulePattern(k0, false).re, cacheR0.re, '超过 2000 上限后最旧键 k0 应已被 FIFO 淘汰');
    const kLast = `${uniquePrefix}2004`;
    const rLast = mod.parseRulePattern(kLast, false);
    assert.strictEqual(mod.parseRulePattern(kLast, false).re, rLast.re, '最新条目必须留在缓存中，不能触发全量清空');

    // 7. 双通道调用适配器：generation_id + stopGenerationById、GenerateDetailedResult 对象返回、HTTP/CORS 报错脱敏
    const genCalls = [];
    const stoppedIds = [];
    const mockEnv = {
      generateRaw: async opts => {
        genCalls.push(opts);
        if (genCalls.length === 1) {
          return { content: '[{"find":"眼底闪过一丝寒芒","replace":"眼神一冷"}]' };
        }
        return '[{"find":"眼底闪过一丝寒芒","replace":"眼神一冷"}]';
      },
      stopGenerationById: id => {
        stoppedIds.push(id);
      }
    };
    const scanMsgs = mod.buildAiScanMessages('他眼底闪过一丝寒芒。');

    const r1 = await mod.requestAiArchaicScan({ env: mockEnv, settings: { mode: 'tavern' }, messages: scanMsgs });
    assert.strictEqual(r1.via, 'tavern-generateRaw');
    assert.ok(r1.text.includes('眼底闪过一丝寒芒'), '应兼容 generateRaw 返回 { content } 对象');
    assert.strictEqual(genCalls[0].custom_api, undefined);
    assert.strictEqual(genCalls[0].max_chat_history, 0);
    assert.ok(typeof genCalls[0].generation_id === 'string' && genCalls[0].generation_id.startsWith('aa_scan_'));

    // 验证 generateRaw 挂起期间 AbortSignal 触发会调用 stopGenerationById
    let releaseAbortGen = null;
    const acGen = new AbortController();
    const abortGenPromise = mod.requestAiArchaicScan({
      env: {
        generateRaw: opts =>
          new Promise(resolve => {
            genCalls.push(opts);
            releaseAbortGen = () => resolve('[]');
          }),
        stopGenerationById: id => stoppedIds.push(id)
      },
      settings: { mode: 'tavern' },
      messages: scanMsgs,
      signal: acGen.signal
    });
    await new Promise(r => setTimeout(r, 5));
    acGen.abort();
    assert.strictEqual(stoppedIds.length, 1, '取消 generateRaw 扫描时必须调用 stopGenerationById 中止宿主请求');
    releaseAbortGen();
    await assert.rejects(abortGenPromise, err => err && err.name === 'AbortError');

    let directFetchArgs = null;
    const r3 = await mod.requestAiArchaicScan({
      env: {},
      settings: {
        mode: 'custom',
        apiUrl: 'https://api.deepseek.com',
        apiKey: 'sk-direct-test',
        model: 'deepseek-chat',
        reasoningEffort: ''
      },
      messages: scanMsgs,
      fetchImpl: async (url, init) => {
        directFetchArgs = { url, init };
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{ message: { content: [{ type: 'text', text: '[{"find":"眼底闪过一丝寒芒","replace":"眼神一冷"}]' }] } }]
          })
        };
      }
    });
    assert.strictEqual(r3.via, 'direct-fetch');
    assert.strictEqual(directFetchArgs.url, 'https://api.deepseek.com/v1/chat/completions');
    assert.strictEqual(directFetchArgs.init.headers.Authorization, 'Bearer sk-direct-test');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(JSON.parse(directFetchArgs.init.body), 'reasoning_effort'), false);

    // 思考强度（reasoningEffort）：默认 low；显式空串不传；非法值归一化为空；直连遇跨域尝试 /proxy/ 原样透传；遇 HTTP 400 不支持参数自动去掉重试一次
    assert.strictEqual(mod.normalizeScannerSettings({}).reasoningEffort, 'low');
    assert.strictEqual(mod.normalizeScannerSettings({ reasoningEffort: '' }).reasoningEffort, '');
    assert.strictEqual(mod.normalizeScannerSettings({ reasoningEffort: ' MEDIUM ' }).reasoningEffort, 'medium');
    assert.strictEqual(mod.normalizeScannerSettings({ reasoningEffort: 'invalid' }).reasoningEffort, '');
    const proxyCalls = [];
    const rProxy = await mod.requestAiArchaicScan({
      env: { getRequestHeaders: () => ({ 'X-CSRF-Token': 'tok-1', authorization: 'Basic old', 'content-type': 'text/plain' }) },
      settings: {
        mode: 'custom',
        apiUrl: 'http://127.0.0.1:8787/v1',
        apiKey: 'sk-proxy-effort',
        model: 'deepseek-v4.1-flash',
        reasoningEffort: 'medium'
      },
      messages: scanMsgs,
      fetchImpl: async (url, init) => {
        proxyCalls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
        if (proxyCalls.length === 1) {
          throw new TypeError('Failed to fetch');
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ choices: [{ message: { content: 'NONE' } }] })
        };
      }
    });
    assert.strictEqual(rProxy.via, 'tavern-proxy');
    assert.strictEqual(proxyCalls[1].url, '/proxy/http://127.0.0.1:8787/v1/chat/completions');
    assert.strictEqual(proxyCalls[1].headers['X-CSRF-Token'], 'tok-1');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(proxyCalls[1].headers, 'authorization'), false, '合并酒馆头时应剔除小写 authorization 避免冲突');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(proxyCalls[1].headers, 'content-type'), false, '合并酒馆头时应剔除小写 content-type 避免冲突');
    assert.strictEqual(proxyCalls[1].headers.Authorization, 'Bearer sk-proxy-effort');
    assert.strictEqual(proxyCalls[1].body.reasoning_effort, 'medium');

    // /proxy/ 返回 404（酒馆未启用代理）应回落抛出跨域提示；/proxy/ 阶段 AbortError 必须原样透传
    await assert.rejects(
      mod.requestAiArchaicScan({
        env: { getRequestHeaders: () => ({ 'X-CSRF-Token': 'tok-404' }) },
        settings: {
          mode: 'custom',
          apiUrl: 'http://127.0.0.1:8787/v1',
          apiKey: 'sk-proxy-404',
          model: 'deepseek-v4.1-flash'
        },
        messages: scanMsgs,
        fetchImpl: async url => {
          if (!String(url).startsWith('/proxy/')) throw new TypeError('Failed to fetch');
          return { ok: false, status: 404, text: async () => 'Not Found' };
        }
      }),
      err => err && err.message.includes('CORS') && err.message.includes('Failed to fetch')
    );
    const proxyAbortErr = Object.assign(new Error('Aborted'), { name: 'AbortError' });
    await assert.rejects(
      mod.requestAiArchaicScan({
        env: { getRequestHeaders: () => ({ 'X-CSRF-Token': 'tok-abort' }) },
        settings: {
          mode: 'custom',
          apiUrl: 'http://127.0.0.1:8787/v1',
          apiKey: 'sk-proxy-abort',
          model: 'deepseek-v4.1-flash'
        },
        messages: scanMsgs,
        fetchImpl: async url => {
          if (!String(url).startsWith('/proxy/')) throw new TypeError('Failed to fetch');
          throw proxyAbortErr;
        }
      }),
      err => err && err.name === 'AbortError'
    );
    await assert.rejects(
      mod.fetchOpenAiModels({
        env: { getRequestHeaders: () => ({ 'X-CSRF-Token': 'tok-m-abort', authorization: 'Basic old' }) },
        apiUrl: 'http://127.0.0.1:8787/v1',
        apiKey: 'sk-models-abort',
        fetchImpl: async url => {
          if (!String(url).startsWith('/proxy/')) throw new TypeError('Failed to fetch');
          throw proxyAbortErr;
        }
      }),
      err => err && err.name === 'AbortError'
    );
    let effortFetchBody = null;
    const r3Effort = await mod.requestAiArchaicScan({
      env: {},
      settings: {
        mode: 'custom',
        apiUrl: 'https://api.deepseek.com/v1',
        apiKey: 'sk-direct-effort',
        model: 'deepseek-v4.1-flash'
      },
      messages: scanMsgs,
      fetchImpl: async (url, init) => {
        effortFetchBody = JSON.parse(init.body);
        return {
          ok: true,
          status: 200,
          json: async () => ({ choices: [{ message: { content: 'NONE' } }] })
        };
      }
    });
    assert.strictEqual(r3Effort.via, 'direct-fetch');
    assert.strictEqual(effortFetchBody.reasoning_effort, 'low');
    const retryBodies = [];
    const longPrefix = 'x'.repeat(260);
    const r3Fallback = await mod.requestAiArchaicScan({
      env: {},
      settings: {
        mode: 'custom',
        apiUrl: 'https://api.openai.com/v1',
        apiKey: 'sk-direct-400',
        model: 'gpt-4o',
        reasoningEffort: 'low'
      },
      messages: scanMsgs,
      fetchImpl: async (url, init) => {
        const body = JSON.parse(init.body);
        retryBodies.push(body);
        if (retryBodies.length === 1) {
          return {
            ok: false,
            status: 400,
            text: async () => `{"trace":"${longPrefix}","error":{"message":"Unsupported parameter: reasoning_effort"}}`
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ choices: [{ message: { content: 'NONE' } }] })
        };
      }
    });
    assert.strictEqual(r3Fallback.via, 'direct-fetch');
    assert.strictEqual(retryBodies.length, 2, '超长错误前缀下不支持 reasoning_effort 返回 400 仍须自动去掉参数重试一次');
    assert.strictEqual(retryBodies[0].reasoning_effort, 'low');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(retryBodies[1], 'reasoning_effort'), false);

    // 去参重试二次仍返回 HTTP 400：请求数锁定为 2 次且不得再误附思考强度提示
    let double400Calls = 0;
    await assert.rejects(
      mod.requestAiArchaicScan({
        env: {},
        settings: {
          mode: 'custom',
          apiUrl: 'https://api.openai.com/v1',
          apiKey: 'sk-direct-400-double',
          model: 'gpt-4o',
          reasoningEffort: 'low'
        },
        messages: scanMsgs,
        fetchImpl: async () => {
          double400Calls++;
          if (double400Calls === 1) {
            return { ok: false, status: 400, text: async () => '{"error":{"message":"Unsupported parameter: reasoning_effort"}}' };
          }
          return { ok: false, status: 400, text: async () => '{"error":{"message":"Invalid parameter: max_tokens"}}' };
        }
      }),
      err => err && err.message.includes('HTTP 400') && err.message.includes('max_tokens') && !err.message.includes('思考强度')
    );
    assert.strictEqual(double400Calls, 2, '去参重试二次仍返回 400 时必须仅发 2 次请求并中止');
    // 与 reasoning_effort 无关的 HTTP 400 不应盲目重试
    let unrelated400Calls = 0;
    await assert.rejects(
      mod.requestAiArchaicScan({
        env: {},
        settings: {
          mode: 'custom',
          apiUrl: 'https://api.openai.com/v1',
          apiKey: 'sk-direct-400b',
          model: 'bad-model',
          reasoningEffort: 'low'
        },
        messages: scanMsgs,
        fetchImpl: async () => {
          unrelated400Calls++;
          return { ok: false, status: 400, text: async () => '{"error":{"message":"Model not found"}}' };
        }
      }),
      err => err && err.message.includes('HTTP 400') && err.message.includes('Model not found')
    );
    assert.strictEqual(unrelated400Calls, 1, '与思考参数无关的 HTTP 400 禁止重试');

    // 紧邻边界 ≥2 字重叠防复读病句拦截（「少拿我」+「拿我打趣」→「少拿我拿我打趣」）
    const edgeOverlapRes = mod.parseAndValidateAiScanCandidates(
      '开涮=>拿我打趣 | 少拿我开涮，我可不吃这套',
      '少拿我开涮，我可不吃这套。',
      { ...mod.DEFAULT_CONFIG, enabled: true, builtinEnabled: false, customEnabled: false }
    );
    assert.strictEqual(edgeOverlapRes.candidates.length, 0, '紧邻前缀重叠会造出“拿我拿我打趣”必须拦截');
    assert.ok(edgeOverlapRes.skipped.some(s => s.find === '开涮' && s.reason.includes('重叠')));

    // HTTP 401 报错响应体包含密钥时必须脱敏；CORS 网络异常应提示询问 AI 该 API 是否开启跨域
    await assert.rejects(
      mod.requestAiArchaicScan({
        env: {},
        settings: { mode: 'custom', apiUrl: 'https://api.deepseek.com/v1', apiKey: 'sk-leak99999', model: 'm1' },
        messages: scanMsgs,
        fetchImpl: async () => ({ ok: false, status: 401, text: async () => 'Invalid Bearer sk-leak99999 token' })
      }),
      err => err && err.message.includes('HTTP 401') && !err.message.includes('sk-leak99999')
    );
    await assert.rejects(
      mod.requestAiArchaicScan({
        env: {},
        settings: { mode: 'custom', apiUrl: 'https://api.deepseek.com/v1', apiKey: 'sk-x', model: 'm1' },
        messages: scanMsgs,
        fetchImpl: async () => { throw new TypeError('Failed to fetch'); }
      }),
      err => err && err.message.includes('是否开启跨域')
    );

    // 8. 面板端到端：一键扫描最新 1 楼 -> 本地生成最窄双边环视入库并补洗 -> CHAT_CHANGED / Swipe 竞态取消 -> 手动兜底 & 清空 Key 两步确认 & XSS 转义
    const eventMap = new Map();
    const chatMsgs = new Map([[3, { message_id: 3, role: 'assistant', message: '<think>思考里的词</think>我归时正逢春雨，归来见旧友。' }]]);
    let resolvePendingScan = null;
    let scanCallNum = 0;
    let setChatCallCount = 0;
    const uiStoppedIds = [];

    const byId = new Map();
    const mounted = new Map();
    let overlayNode = null;
    const makeEl = (tag = 'div', { id = '', classes = [], attrs = {}, parent = null } = {}) => {
      const attrMap = new Map(Object.entries(attrs).map(([k, v]) => [k, String(v)]));
      if (id) attrMap.set('id', id);
      const listeners = new Map();
      const classSet = new Set(classes);
      let htmlStr = '';
      const el = {
        tagName: tag.toUpperCase(),
        id,
        value: '',
        checked: false,
        disabled: false,
        textContent: '',
        style: { display: '', color: '', borderColor: '', background: '', cssText: '', setProperty() {} },
        classList: {
          add: (...xs) => xs.forEach(x => classSet.add(x)),
          remove: (...xs) => xs.forEach(x => classSet.delete(x)),
          contains: x => classSet.has(x),
          toggle: (x, f) => (f === undefined ? (classSet.has(x) ? classSet.delete(x) : classSet.add(x)) : f ? classSet.add(x) : classSet.delete(x))
        },
        parentNode: parent,
        isConnected: true,
        setAttribute: (k, v) => attrMap.set(k, String(v)),
        getAttribute: k => (attrMap.has(k) ? attrMap.get(k) : null),
        addEventListener: (t, fn) => {
          if (!listeners.has(t)) listeners.set(t, []);
          listeners.get(t).push(fn);
        },
        dispatch: (t, ev = {}) => Promise.all((listeners.get(t) || []).map(fn => fn({ target: el, preventDefault() {}, ...ev }))),
        closest: sel => (sel === '[data-aa-action]' && attrMap.has('data-aa-action') ? el : null),
        contains: () => false,
        remove: () => {
          el.isConnected = false;
        },
        focus() {},
        scrollIntoView() {}
      };
      Object.defineProperty(el, 'innerHTML', {
        get: () => htmlStr,
        set: v => {
          htmlStr = String(v);
        }
      });
      return el;
    };
    const getById = sel => {
      const id = sel.startsWith('#') ? sel.slice(1) : sel;
      if (!byId.has(id)) byId.set(id, makeEl('div', { id }));
      return byId.get(id);
    };
    const copiedTexts = [];
    const fakeDoc = {
      defaultView: {
        addEventListener() {},
        removeEventListener() {},
        navigator: {
          clipboard: {
            writeText: async txt => {
              copiedTexts.push(String(txt));
            }
          }
        }
      },
      activeElement: null,
      getElementById: id => mounted.get(id) || null,
      createElement: tag => {
        const node = makeEl(tag);
        node.querySelector = sel => (sel.startsWith('#') ? getById(sel) : null);
        node.querySelectorAll = () => [];
        return node;
      },
      documentElement: {
        appendChild: node => {
          overlayNode = node;
          if (node.id) mounted.set(node.id, node);
        }
      }
    };
    const uiStore = new Map([
      [
        'anti_archaic_helper_update_cache_v4',
        JSON.stringify({ checkedAt: Date.now(), result: { status: 'up-to-date', hasUpdate: false, currentVersion: mod.SCRIPT_VERSION } })
      ]
    ]);
    const uiStorage = {
      getItem: k => (uiStore.has(k) ? uiStore.get(k) : null),
      setItem: (k, v) => uiStore.set(k, String(v)),
      removeItem: k => uiStore.delete(k)
    };
    const prevDoc = globalThis.document;
    globalThis.document = fakeDoc;
    let rt = null;
    try {
      rt = mod.initTavernHelper({
        hasTavernHelper: true,
        localStorage: uiStorage,
        tavern_events: { MESSAGE_RECEIVED: 'msg_recv', MESSAGE_SWIPED: 'msg_swiped', CHAT_CHANGED: 'chat_changed' },
        eventOn: (ev, fn) => {
          if (!eventMap.has(ev)) eventMap.set(ev, []);
          eventMap.get(ev).push(fn);
          return { stop() {} };
        },
        getLastMessageId: () => 3,
        getChatMessages: id => (chatMsgs.has(id) ? [chatMsgs.get(id)] : []),
        setChatMessages: async arr => {
          setChatCallCount++;
          for (const m of arr) {
            const prev = chatMsgs.get(m.message_id) || { message_id: m.message_id, role: 'assistant' };
            chatMsgs.set(m.message_id, { ...prev, message: m.message });
          }
        },
        generateRaw: () => {
          scanCallNum++;
          if (scanCallNum === 1) {
            return Promise.resolve('[{"word":"词","replace":"应被拦截","context":"思考里的词","narrow":true},{"word":"归","replace":"回来","context":"我归时正逢","narrow":true,"reason":"文言单字"}]');
          }
          return new Promise(resolve => {
            resolvePendingScan = resolve;
          });
        },
        stopGenerationById: id => uiStoppedIds.push(id),
        toastr: { info() {}, success() {}, warning() {} }
      });
      rt.setConfig({ skipThinkBlock: true });
      rt.openPanel('custom');
      const clickAction = (action, btnEl = null) =>
        overlayNode.dispatch('click', { target: btnEl || makeEl('button', { attrs: { 'data-aa-action': action } }) });

      // 扫描最新 1 楼：思考链里的词必须被去噪反查拦截，正文「我归时」自动生成 /(?<=我)归(?=时)/g -> 一键入库并精准补洗且不误杀「归来」
      await clickAction('ai-scan-latest');
      const resHtml1 = getById('#aa-scan-results').innerHTML;
      assert.strictEqual(resHtml1.includes('/(?&lt;=我)归(?=时)/g'), true, '候选区应展示本地生成的最窄双边环视正则');
      assert.strictEqual(resHtml1.includes('思考里的词'), false, '思考链里的词绝不能通过去噪反查');

      await clickAction('ai-scan-apply');
      assert.strictEqual(rt.getConfig().customRules.some(r => r.find === '/(?<=我)归(?=时)/g' && r.isRegex === true), true);
      assert.strictEqual(chatMsgs.get(3).message.includes('我回来时正逢春雨，归来见旧友'), true, '补洗应精准替换「我归时」且绝不误杀同句「归来」');

      // 模拟第 2 次扫描挂起期间触发 Swipe：支持后台运行后不再粗暴中止请求，改为温和解绑 targetMessageId 防误补洗，且手动取消仍能调用 stopGenerationById
      const pendingPromise = clickAction('ai-scan-latest');
      await new Promise(r => setTimeout(r, 10));
      for (const fn of eventMap.get('msg_swiped') || []) {
        await fn(3);
      }
      assert.strictEqual(rt.getManualScanState().running, true, 'Swipe 后后台扫描应继续跑完不浪费额度');
      assert.strictEqual(rt.getManualScanState().targetMessageId, null, 'Swipe 后应立即解绑旧楼层补洗目标防止串楼');
      assert.strictEqual(uiStoppedIds.length, 0, 'Swipe 不再粗暴中止进行中的手动扫描');
      if (resolvePendingScan) {
        resolvePendingScan('[{"word":"正逢","replace":"正好遇到","context":"正逢春雨","narrow":false}]');
      }
      await pendingPromise;
      assert.strictEqual(getById('#aa-scan-results').innerHTML.includes('正逢'), true, '扫描完成后应正常保留候选词');
      assert.ok(getById('#aa-scan-status').textContent.includes('已自动取消补洗绑定'), '状态栏应提示已解绑旧楼补洗');
      assert.strictEqual(getById('#aa-scan-results').innerHTML.includes('加入后立即补洗第 3 楼'), false, '解绑后不得再提供补洗旧楼选项');

      // 显式点击「取消扫描」必须调用 stopGenerationById 且过期回调不污染候选区
      const pendingCancelPromise = clickAction('ai-scan-latest');
      await new Promise(r => setTimeout(r, 10));
      await clickAction('ai-scan-cancel');
      assert.strictEqual(uiStoppedIds.length, 1, '主动取消扫描时应同步通知宿主 stopGenerationById');
      if (resolvePendingScan) {
        resolvePendingScan('[{"word":"旧友","replace":"老朋友","context":"归来见旧友","narrow":false}]');
      }
      await pendingCancelPromise;
      assert.strictEqual(getById('#aa-scan-results').innerHTML.includes('老朋友'), false, '被主动取消的旧扫描回调不得污染候选区');

      // 手动复制 Prompt 与粘贴 JSON 兜底 + XSS 转义 + CHAT_CHANGED 后绝不误补洗旧楼层
      await clickAction('ai-scan-load-latest');
      await clickAction('ai-scan-copy-prompt');
      assert.strictEqual(copiedTexts.length, 1);
      assert.strictEqual(copiedTexts[0].includes('思考里的词'), false, '复制的脱敏 Prompt 不得含思考链');

      getById('#aa-scan-source').value = '他说<img onerror=alert(1)>，面色微沉。';
      getById('#aa-scan-manual-json').value = '[{"word":"微沉","replace":"<img onerror=alert(1)>","context":"面色微沉","narrow":false,"reason":"<b>xss</b>"}]';
      await clickAction('ai-scan-parse-manual');
      const manualHtml = getById('#aa-scan-results').innerHTML;
      assert.strictEqual(manualHtml.includes('微沉'), true);
      assert.strictEqual(manualHtml.includes('2字整词'), true, '2 字整词候选应渲染淡橙「2字整词」提醒徽章便于人工一眼复核防跨词粘连');
      assert.strictEqual(manualHtml.includes('<img onerror='), false, '候选卡片渲染必须严格转义 HTML 防 XSS');
      assert.strictEqual(manualHtml.includes('&lt;img onerror='), true);

      // 切对话 CHAT_CHANGED 后置空 scanTargetMessageId，入库不得误洗新对话同号楼层
      await clickAction('ai-scan-load-latest');
      getById('#aa-scan-manual-json').value = '[{"word":"旧友","replace":"老朋友","context":"见旧友","narrow":false}]';
      await clickAction('ai-scan-parse-manual');
      for (const fn of eventMap.get('chat_changed') || []) {
        await fn();
      }
      assert.strictEqual(getById('#aa-scan-reprocess-slot').innerHTML.includes('立即补洗第 3 楼'), false, 'CHAT_CHANGED 后应原地隐藏补洗勾选框');
      const beforeSetCount = setChatCallCount;
      await clickAction('ai-scan-apply');
      assert.strictEqual(setChatCallCount, beforeSetCount, 'CHAT_CHANGED 后点击入库绝不能误补洗旧楼层号');

      // customEnabled=false 时即使有目标楼层也不触发补洗
      rt.setConfig({ customEnabled: false });
      chatMsgs.set(3, { message_id: 3, role: 'assistant', message: '他目光如炬。' });
      await clickAction('ai-scan-load-latest');
      getById('#aa-scan-manual-json').value = '[{"word":"如炬","replace":"犀利","context":"目光如炬","narrow":false}]';
      await clickAction('ai-scan-parse-manual');
      const beforeDisabledSetCount = setChatCallCount;
      await clickAction('ai-scan-apply');
      assert.strictEqual(setChatCallCount, beforeDisabledSetCount, '自定义总开关关闭时入库不得误触发补洗');
      assert.ok(getById('#aa-scan-status').textContent.includes('自定义规则总开关'));

      // 清空本机 Key 两步防误触确认
      mod.saveScannerSettings({ mode: 'custom', apiUrl: 'https://api.demo.test/v1', apiKey: 'sk-two-step', model: 'm1' }, uiStorage);
      const clearBtn = makeEl('button', { attrs: { 'data-aa-action': 'ai-scan-clear-settings' } });
      clearBtn.textContent = '清空本机 Key';
      await clickAction('ai-scan-clear-settings', clearBtn);
      assert.strictEqual(mod.loadScannerSettings(uiStorage).apiKey, 'sk-two-step', '首次点击仅进入两步确认态，不得立刻清空 Key');
      assert.strictEqual(clearBtn.classList.contains('arming'), true);
      await clickAction('ai-scan-clear-settings', clearBtn);
      assert.strictEqual(mod.loadScannerSettings(uiStorage).apiKey, '', '二次点击应清空本机 Key');
    } finally {
      if (rt) rt.destroy();
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  });

  test('待审隔离区「AI 挑选」单次全量二审、截断抢救、硬锁防误杀、竞态保护与取消守卫', async () => {
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);

    const byId = new Map();
    const mounted = new Map();
    let overlayNode = null;
    const makeEl = (tag = 'div', { id = '', classes = [], attrs = {}, parent = null } = {}) => {
      const attrMap = new Map(Object.entries(attrs).map(([k, v]) => [k, String(v)]));
      if (id) attrMap.set('id', id);
      const listeners = new Map();
      const classSet = new Set(classes);
      let htmlStr = '';
      const el = {
        tagName: tag.toUpperCase(),
        id,
        value: '',
        checked: true,
        disabled: false,
        textContent: '',
        style: { display: '', color: '', borderColor: '', background: '', cssText: '', setProperty() {} },
        classList: {
          add: (...xs) => xs.forEach(x => classSet.add(x)),
          remove: (...xs) => xs.forEach(x => classSet.delete(x)),
          contains: x => classSet.has(x),
          toggle: (x, f) => (f === undefined ? (classSet.has(x) ? classSet.delete(x) : classSet.add(x)) : f ? classSet.add(x) : classSet.delete(x))
        },
        parentNode: parent,
        isConnected: true,
        setAttribute: (k, v) => attrMap.set(k, String(v)),
        getAttribute: k => (attrMap.has(k) ? attrMap.get(k) : null),
        addEventListener: (t, fn) => {
          if (!listeners.has(t)) listeners.set(t, []);
          listeners.get(t).push(fn);
        },
        removeEventListener: () => {},
        dispatch: async (t, ev = {}) => {
          for (const fn of listeners.get(t) || []) {
            await fn({ preventDefault() {}, stopPropagation() {}, ...ev });
          }
        },
        closest: sel => {
          if (sel === '[data-aa-action]' && attrMap.has('data-aa-action')) return el;
          if (sel === '[data-aa-tab]' && attrMap.has('data-aa-tab')) return el;
          return null;
        },
        querySelector: sel => {
          if (sel.startsWith('#')) return getById(sel);
          return null;
        },
        querySelectorAll: () => [],
        appendChild: child => {
          if (child && child.id) mounted.set(child.id, child);
          return child;
        },
        remove: () => {
          el.isConnected = false;
          if (el.id) mounted.delete(el.id);
        },
        contains: () => false,
        focus: () => {},
        select: () => {},
        click: () => {}
      };
      Object.defineProperty(el, 'innerHTML', {
        get: () => htmlStr,
        set: v => {
          htmlStr = String(v ?? '');
        }
      });
      if (id) byId.set(`#${id}`, el);
      return el;
    };
    const getById = sel => {
      if (!byId.has(sel)) {
        const id = sel.replace(/^#/, '');
        makeEl('div', { id });
      }
      return byId.get(sel);
    };

    const prevDoc = globalThis.document;
    globalThis.document = {
      activeElement: null,
      head: makeEl('head'),
      body: makeEl('body'),
      documentElement: {
        appendChild: node => {
          overlayNode = node;
          if (node && node.id) mounted.set(node.id, node);
          return node;
        }
      },
      getElementById: id => mounted.get(id) || null,
      createElement: tag => makeEl(tag)
    };

    const kv = new Map([
      [
        'anti_archaic_helper_update_cache_v4',
        JSON.stringify({ checkedAt: Date.now(), result: { status: 'up-to-date', hasUpdate: false, currentVersion: mod.SCRIPT_VERSION } })
      ]
    ]);
    let failPatrolWrite = false;
    const uiStorage = {
      getItem: k => (kv.has(k) ? kv.get(k) : null),
      setItem: (k, v) => {
        if (failPatrolWrite && k.includes('patrol')) {
          throw new Error('QuotaExceededError');
        }
        kv.set(k, String(v));
      },
      removeItem: k => kv.delete(k)
    };
    const initialItems = [
      {
        id: 'q_feather',
        sourceWord: '羽毛笔',
        sourceReplace: '蘸水笔',
        find: '羽毛笔',
        isRegex: false,
        narrowFind: '/(?<=起)羽毛笔(?=敲)/g',
        snippet: '拿起羽毛笔敲了敲墨水瓶',
        n: 1
      },
      {
        id: 'q_voice',
        sourceWord: '嗓门粗',
        sourceReplace: '噪音粗',
        find: '/嗓门粗(?=得震)/g',
        isRegex: true,
        narrowFind: '/嗓门粗(?=得震)/g',
        snippet: '嗓门粗得震耳朵',
        n: 1
      },
      {
        id: 'q_deadalive',
        sourceWord: '死活',
        sourceReplace: '怎么也不肯',
        find: '死活',
        isRegex: false,
        narrowFind: '/(?<=他)死活(?=不愿)/g',
        snippet: '他死活不愿交出钥匙',
        n: 1
      },
      {
        id: 'q_peddler',
        sourceWord: '行脚商',
        sourceReplace: '商贩',
        find: '/(?<=那)行脚商(?=紧)/g',
        isRegex: true,
        narrowFind: '/(?<=那)行脚商(?=紧)/g',
        snippet: '那行脚商紧了紧外套',
        n: 1
      },
      {
        id: 'q_single',
        sourceWord: '乃',
        sourceReplace: '',
        find: '/(?<=此)乃(?=真)/g',
        isRegex: true,
        narrowFind: '/(?<=此)乃(?=真)/g',
        snippet: '此乃真迹',
        n: 1
      },
      {
        id: 'q_manual_off',
        sourceWord: '干果仁',
        sourceReplace: '干果',
        find: '干果仁',
        isRegex: false,
        narrowFind: '/(?<=袋)干果仁/g',
        snippet: '半袋干果仁',
        n: 1
      }
    ];
    mod.savePatrolPool(initialItems, uiStorage);
    mod.saveScannerSettings({ mode: 'tavern' }, uiStorage);

    const reviewCalls = [];
    const stoppedIds = [];
    const toasts = [];
    let nextReplyFn = null;
    let rt = null;
    try {
      rt = mod.initTavernHelper({
        hasTavernHelper: true,
        localStorage: uiStorage,
        tavern_events: { MESSAGE_RECEIVED: 'msg_recv', MESSAGE_SWIPED: 'msg_swiped', CHAT_CHANGED: 'chat_changed' },
        toastr: {
          success: m => toasts.push(['success', m]),
          warning: m => toasts.push(['warning', m]),
          error: m => toasts.push(['error', m]),
          info: m => toasts.push(['info', m])
        },
        eventOn: () => ({ stop() {} }),
        eventRemoveListener: () => {},
        getLastMessageId: () => 1,
        getChatMessages: () => [],
        setChatMessages: async () => {},
        generateRaw: async payload => {
          reviewCalls.push(payload);
          return await nextReplyFn(payload);
        },
        stopGenerationById: id => {
          stoppedIds.push(id);
        }
      });

      rt.openPanel('custom');
      const clickAction = (action, btnEl = null) =>
        overlayNode.dispatch('click', { target: btnEl || makeEl('button', { attrs: { 'data-aa-action': action } }) });

      const qBox = getById('#aa-quarantine-box');
      assert.ok(qBox.innerHTML.includes('id="aa-btn-q-ai-review"'), '隔离区工具栏应渲染「AI 挑选」按钮');

      // 先手动取消勾选 q_manual_off，确保 AI 挑选不会发送它、也不会把它重新勾回
      const offChk = makeEl('input', { classes: ['aa-q-chk'], attrs: { 'data-aa-qid': 'q_manual_off' } });
      offChk.checked = false;
      await qBox.dispatch('change', { target: offChk });

      // 场景 1：单次全量调用 + 运行期间锁高危操作 + 后台巡检并发新入队不覆写 + 硬锁窄环视 + XSS 转义 + 折叠保留状态
      let resolveFirst = null;
      nextReplyFn = () =>
        new Promise(resolve => {
          resolveFirst = resolve;
        });

      const run1 = clickAction('quarantine-ai-review');
      await new Promise(r => setTimeout(r, 10));

      assert.strictEqual(reviewCalls.length, 1, '无论多少条都应只调用 1 次 API（省按次收费）');
      const sentUserPrompt = reviewCalls[0].ordered_prompts[1].content;
      assert.strictEqual(sentUserPrompt.includes('羽毛笔'), true);
      assert.strictEqual(sentUserPrompt.includes('干果仁'), false, '用户手动取消勾选的项不得送入 AI 挑选');
      assert.strictEqual(sentUserPrompt.includes('(?<='), false, '发给 AI 的 payload 不得包含正则体干扰判断');
      assert.strictEqual(qBox.innerHTML.includes('data-aa-action="quarantine-ai-review-cancel"'), true, '运行中应切换为「取消挑选」');

      // 运行中尝试点击全不选 / 删除 / 清空隔离区，必须被竞态守卫拦截；同时拦截 AI 扫描页并发调用
      await clickAction('quarantine-select-none');
      assert.strictEqual(
        mod.loadPatrolPool(uiStorage).filter(it => !it.unchecked).length,
        5,
        'AI 挑选运行中「全不选」必须被竞态守卫拦截，已勾选数不得变动'
      );
      await clickAction('quarantine-delete', makeEl('button', { attrs: { 'data-aa-action': 'quarantine-delete', 'data-aa-qid': 'q_feather' } }));
      assert.strictEqual(mod.loadPatrolPool(uiStorage).length, 6, 'AI 挑选运行中不得允许删除隔离区词条');
      await clickAction('ai-scan-latest');
      assert.strictEqual(reviewCalls.length, 1, 'AI 挑选运行中点「AI 扫描」应被双向互斥拦截，不得发起第 2 次请求');
      assert.ok(getById('#aa-scan-status').textContent.includes('AI 挑选'), 'AI 扫描状态栏应提示隔离区 AI 挑选正在进行中');

      // 模拟运行期间后台巡检并发新增 1 条词条入池
      const concurrentPool = mod.loadPatrolPool(uiStorage);
      concurrentPool.unshift({
        id: 'q_new_patrol',
        sourceWord: '作甚',
        sourceReplace: '干什么',
        find: '/作甚(?=呢)/g',
        isRegex: true,
        narrowFind: '/作甚(?=呢)/g',
        snippet: '你作甚呢',
        n: 1
      });
      mod.savePatrolPool(concurrentPool, uiStorage);

      // 返回带 <think>、围栏、编造 ID、重复 ID 和 XSS 文本的结果
      resolveFirst(
        '<think>分析过程</think>\n```json\n' +
          JSON.stringify([
            { id: '1', ok: 0, why: '西幻合理器物<img onerror=alert(1)>' },
            { id: '2', ok: 0, why: '噪音粗语义崩坏不通' },
            { id: '3', ok: 1, m: 'n', why: '防误杀不知死活' },
            { id: '4', ok: 1, m: 'w', why: '典型古风专词可整词' },
            { id: '5', ok: 1, m: 'w', why: '这是一段刚好二十个字符用来测试截断边界' },
            { id: '5', ok: 0, why: '重复ID应被忽略' },
            { id: '999', ok: 0, why: '编造ID应被丢弃' }
          ]) +
          '\n```'
      );
      await run1;

      const afterPool1 = mod.loadPatrolPool(uiStorage);
      assert.strictEqual(afterPool1.length, 7, 'AI 挑选绝不删词，且必须保留期间后台巡检新入队的词条');
      assert.strictEqual(afterPool1.some(it => it.id === 'q_new_patrol'), true, '后台巡检并发新入队词条不得被旧快照覆写丢失');

      const byRealId = new Map(afterPool1.map(it => [it.id, it]));
      assert.strictEqual(byRealId.get('q_deadalive').isRegex, true, '「死活」应由整词切换为窄环视');
      assert.strictEqual(byRealId.get('q_deadalive').find, '/(?<=他)死活(?=不愿)/g');
      assert.strictEqual(byRealId.get('q_peddler').isRegex, false, '「行脚商」应由窄环视切换为整词');
      assert.strictEqual(byRealId.get('q_peddler').find, '行脚商');
      assert.strictEqual(byRealId.get('q_single').isRegex, true, '单字/空删规则必须死守窄环视硬锁，忽略 AI 的整词建议');
      assert.ok(
        byRealId.get('q_single').reviewNote && byRealId.get('q_single').reviewNote.why.endsWith('（已锁窄环视防误杀）'),
        '硬锁说明拼接后闭合括号必须完整不得被截断'
      );
      assert.strictEqual(rt.getConfig().customRules.length, 0, 'AI 挑选绝不得自动转正任何规则');

      const html1 = qBox.innerHTML;
      assert.strictEqual(html1.includes('AI 挑选完成'), true);
      assert.strictEqual(html1.includes('取消勾选 2 条'), true);
      assert.strictEqual(html1.includes('改窄环视 1 条'), true);
      assert.strictEqual(html1.includes('改整词 1 条'), true);
      assert.strictEqual(html1.includes('期间后台新入队 1 条未审'), true);
      assert.strictEqual(html1.includes('已勾选 4 / 7 条'), true, '手取消的干果仁 + 新放弃的 2 条 = 3 条未勾，其余 4 条仍勾选');
      assert.strictEqual(html1.includes('<img onerror='), false, 'AI 挑选理由渲染必须严格转义防 XSS');
      assert.strictEqual(html1.includes('&lt;img onerror='), true);

      // 折叠再展开后，汇总状态文案不得被无参重绘冲掉
      await clickAction('quarantine-toggle-collapse');
      assert.strictEqual(qBox.innerHTML.includes('AI 挑选完成'), true, '折叠态仍应保留汇总状态提示');
      await clickAction('quarantine-toggle-collapse');
      assert.strictEqual(qBox.innerHTML.includes('AI 挑选完成'), true, '展开后仍应保留汇总状态提示');

      // 关面板重开后，AI 挑选理由与取消勾选态必须随隔离池词条持久化保留，且后台巡检同词再合并不得复活已取消项
      const mergedAgain = mod.mergeCandidatesIntoPatrolPool(
        mod.loadPatrolPool(uiStorage),
        [{ sourceWord: '羽毛笔', replace: '蘸水笔', find: '羽毛笔', isRegex: false }],
        '他又拿起了羽毛笔。'
      );
      const mergedFeather = mergedAgain.items.find(it => it.id === 'q_feather');
      assert.strictEqual(mergedFeather.unchecked, true, '后台巡检再次合并同词时应保留既有取消勾选态');
      assert.ok(mergedFeather.reviewNote && mergedFeather.reviewNote.kind === 'drop', '后台巡检再次合并同词时应保留既有 AI 挑选理由');
      await clickAction('close');
      rt.openPanel('custom');
      const reopenedHtml = qBox.innerHTML;
      assert.strictEqual(reopenedHtml.includes('已勾选 4 / 7 条'), true, '关面板重开后取消勾选态必须持久保留');
      assert.strictEqual(reopenedHtml.includes('AI 改窄环视：防误杀不知死活'), true, '关面板重开后 AI 挑选理由必须持久保留');
      assert.strictEqual(reopenedHtml.includes('AI 取消勾选：噪音粗语义崩坏不通'), true, '关面板重开后取消勾选理由必须持久保留');
      const promotedPreview = mod.promotePatrolPoolItems(rt.getConfig(), mod.loadPatrolPool(uiStorage), ['q_peddler']);
      assert.strictEqual(promotedPreview.added.length, 1);
      assert.strictEqual('reviewNote' in promotedPreview.added[0], false, '转正后的正式规则绝不得携带隔离区暂存理由字段');
      assert.strictEqual('unchecked' in promotedPreview.added[0], false, '转正后的正式规则绝不得携带隔离区勾选字段');

      // 场景 2：前缀含非 JSON [标签] 与合法数字数组 [1] 时应跳过前缀准确解析后方对象数组（H1 + 二审验雷）
      nextReplyFn = async () =>
        '[虚构文本候选词复审模式]\n参考 [1] 的语境，复审结果如下：\n[{"id":"1","ok":1,"m":"n","why":"跳过前缀方括号成功"}]';
      await clickAction('quarantine-ai-review');
      assert.strictEqual(qBox.innerHTML.includes('跳过前缀方括号成功'), true, '应跳过前导 [标签] 与合法 [1] 数组解析出真正的对象数组');

      // 场景 3：末尾截断 JSON（含 why 内嵌 } 与转义引号）应能抢救前半段，未返回项保持原状
      nextReplyFn = async () =>
        '[{"id":"1","ok":0,"why":"测试含}与\\"引号仍可抢救"},{"id":"2","ok":1,"m":"w","why":"仍未写完就截断';
      await clickAction('quarantine-ai-review');
      assert.strictEqual(qBox.innerHTML.includes('输出末尾截断已抢救前半段'), true, '字符级状态机应成功抢救截断 JSON 前半段');
      assert.strictEqual(qBox.innerHTML.includes('取消勾选 1 条'), true);

      // 场景 4：空数组 [] 与全量非法字段数组必须 Fail-Closed，不得误报成功 Toast（M1）
      for (const badPayload of ['[]', '[{"word":"羽毛笔","ok":9}]']) {
        const beforeToasts = toasts.length;
        const beforeChecked = qBox.innerHTML.match(/已勾选 (\d+) \/ (\d+) 条/).slice(1);
        nextReplyFn = async () => badPayload;
        await clickAction('quarantine-ai-review');
        assert.strictEqual(qBox.innerHTML.includes('已保持隔离区原状'), true, `非法返回 ${badPayload} 必须 Fail-Closed`);
        assert.deepStrictEqual(qBox.innerHTML.match(/已勾选 (\d+) \/ (\d+) 条/).slice(1), beforeChecked);
        const addedToasts = toasts.slice(beforeToasts);
        assert.strictEqual(addedToasts.some(([lvl]) => lvl === 'success'), false, 'Fail-Closed 绝不得弹出 success Toast');
      }

      // 场景 5：纯文本拒答 Fail-Closed，绝不误改勾选与模式
      const beforeFailHtml = qBox.innerHTML;
      const beforeFailCheckedMatch = beforeFailHtml.match(/已勾选 (\d+) \/ (\d+) 条/);
      nextReplyFn = async () => '抱歉，我无法处理这段内容。';
      await clickAction('quarantine-ai-review');
      assert.strictEqual(qBox.innerHTML.includes('已保持隔离区原状'), true);
      const afterFailCheckedMatch = qBox.innerHTML.match(/已勾选 (\d+) \/ (\d+) 条/);
      assert.deepStrictEqual(afterFailCheckedMatch.slice(1), beforeFailCheckedMatch.slice(1), 'Fail-Closed 时勾选数不得变动');

      // 场景 6：保存隔离池写盘失败（QuotaExceededError）时不得假成功或弹 success Toast（M2）
      const beforeWriteErrToasts = toasts.length;
      failPatrolWrite = true;
      try {
        nextReplyFn = async () => '[{"id":"1","ok":0,"why":"触发写盘失败"}]';
        await clickAction('quarantine-ai-review');
      } finally {
        failPatrolWrite = false;
      }
      assert.strictEqual(qBox.innerHTML.includes('写入本地存储失败'), true, '写盘失败时必须呈现明确错误提示');
      assert.strictEqual(
        toasts.slice(beforeWriteErrToasts).some(([lvl]) => lvl === 'success'),
        false,
        '写盘失败绝不得弹 success Toast'
      );

      // 手动切换模式后应自动清除该条过期 reviewNote
      await clickAction(
        'quarantine-toggle-mode',
        makeEl('button', { attrs: { 'data-aa-action': 'quarantine-toggle-mode', 'data-aa-qid': 'q_peddler' } })
      );
      const peddlerAfterToggle = mod.loadPatrolPool(uiStorage).find(it => it.id === 'q_peddler');
      assert.strictEqual(peddlerAfterToggle.reviewNote, undefined, '手动切换模式后应清除过期 AI 理由');

      // 场景 7：运行中点「取消挑选」必须触发 stopGenerationById 且丢弃过期回调
      let resolveCancelled = null;
      nextReplyFn = () =>
        new Promise(resolve => {
          resolveCancelled = resolve;
        });
      const runCancel = clickAction('quarantine-ai-review');
      await new Promise(r => setTimeout(r, 10));
      await clickAction('quarantine-ai-review-cancel');
      assert.strictEqual(stoppedIds.length, 1, '取消挑选时应调用 stopGenerationById 中止宿主请求');
      assert.strictEqual(qBox.innerHTML.includes('已取消 AI 挑选'), true);
      const checkedAfterCancel = qBox.innerHTML.match(/已勾选 (\d+) \/ (\d+) 条/).slice(1);
      resolveCancelled('[{"id":"1","ok":0,"why":"过期回调"},{"id":"2","ok":0,"why":"过期回调"},{"id":"3","ok":0,"why":"过期回调"}]');
      await runCancel;
      assert.deepStrictEqual(
        qBox.innerHTML.match(/已勾选 (\d+) \/ (\d+) 条/).slice(1),
        checkedAfterCancel,
        '已取消的过期回调绝不能污染勾选状态'
      );

      // 场景 8A：运行中关闭面板（close）不中止请求、弹后台提示，后台完成后自动写盘并弹成功 Toast，重开面板直接可见结果与汇总
      const stoppedBefore8A = stoppedIds.length;
      const firstCheckedBeforeBg = mod.loadPatrolPool(uiStorage).find(it => !it.unchecked);
      assert.ok(firstCheckedBeforeBg, '场景 8A 前应至少存在 1 条已勾选词条');
      let resolveBgComplete = null;
      nextReplyFn = () =>
        new Promise(resolve => {
          resolveBgComplete = resolve;
        });
      const runBgComplete = clickAction('quarantine-ai-review');
      await new Promise(r => setTimeout(r, 10));
      const toastsBeforeClose = toasts.length;
      await clickAction('close');
      assert.strictEqual(stoppedIds.length, stoppedBefore8A, '关面板时绝不得中止进行中的 AI 挑选');
      assert.strictEqual(rt.getQuarantineReviewState().running, true, '关面板后 AI 挑选应继续在后台运行');
      assert.strictEqual(
        toasts.slice(toastsBeforeClose).some(t => t[0] === 'info' && String(t[1] || '').includes('后台继续运行')),
        false,
        '已有外部悬浮胶囊无缝接管显示，关面板不再弹重复的后台运行 info Toast'
      );
      const capAfterClose = rt.getCapsuleState();
      assert.strictEqual(capAfterClose && capAfterClose.visible, true, '关面板后外部悬浮胶囊应立即现身');
      assert.strictEqual(capAfterClose && capAfterClose.taskType, 'quarantine-review');
      const toastsBeforeBgDone = toasts.length;
      resolveBgComplete('[{"id":"1","ok":0,"why":"后台自动挑选取消"}]');
      await runBgComplete;
      assert.strictEqual(rt.getQuarantineReviewState().running, false, '后台挑选完成后 running 应复位');
      const poolAfterBgDone = mod.loadPatrolPool(uiStorage);
      const targetAfterBg = poolAfterBgDone.find(it => it.id === firstCheckedBeforeBg.id);
      assert.strictEqual(targetAfterBg && targetAfterBg.unchecked, true, '关面板期间后台完成的挑选决策必须正常写盘生效');
      assert.strictEqual(targetAfterBg && targetAfterBg.reviewNote && targetAfterBg.reviewNote.why, '后台自动挑选取消');
      assert.ok(
        toasts.slice(toastsBeforeBgDone).some(t => t[0] === 'success' && String(t[1] || '').includes('AI 挑选完成')),
        '后台挑选完成后应自动弹出成功 Toast 通知'
      );
      rt.openPanel('custom');
      const reopenedAfterBgHtml = getById('#aa-quarantine-box').innerHTML;
      assert.strictEqual(reopenedAfterBgHtml.includes('AI 挑选完成'), true, '后台完成后重开面板应直接展示汇总结果');
      assert.strictEqual(reopenedAfterBgHtml.includes('AI 取消勾选：后台自动挑选取消'), true, '重开面板应展示后台写盘的挑选理由');

      // 场景 8B：运行中关面板并重开，仍保持进行态/锁态与跨 Tab「AI 扫描」互斥，且重开后点「取消挑选」可中止后台任务
      await clickAction('quarantine-select-all');
      const stoppedBefore8B = stoppedIds.length;
      let resolveReopenCancel = null;
      nextReplyFn = () =>
        new Promise(resolve => {
          resolveReopenCancel = resolve;
        });
      const runReopenCancel = clickAction('quarantine-ai-review');
      await new Promise(r => setTimeout(r, 10));
      await clickAction('close');
      assert.strictEqual(stoppedIds.length, stoppedBefore8B, '再次关面板仍不得中止后台 AI 挑选');
      rt.openPanel('custom');
      const reopenedRunningHtml = getById('#aa-quarantine-box').innerHTML;
      assert.strictEqual(
        reopenedRunningHtml.includes('data-aa-action="quarantine-ai-review-cancel"'),
        true,
        '运行中重开面板应保持显示「取消挑选」按钮'
      );
      assert.strictEqual(reopenedRunningHtml.includes('可关闭窗口，后台自动完成'), true, '状态条应保留运行中提示');
      const callsBeforeMutexScan = reviewCalls.length;
      getById('#aa-scan-source').value = '一段包含待扫描文本的正文，验证跨关窗重开后的双向互斥锁。';
      await clickAction('ai-scan-text');
      assert.strictEqual(reviewCalls.length, callsBeforeMutexScan, '重开面板后点「AI 扫描」仍须被后台 AI 挑选互斥拦截');
      assert.ok(getById('#aa-scan-status').textContent.includes('AI 挑选'), 'AI 扫描状态栏应提示后台 AI 挑选进行中');
      const checkedBeforeReopenLock = getById('#aa-quarantine-box').innerHTML.match(/已勾选 (\d+) \/ (\d+) 条/).slice(1);
      await clickAction('quarantine-select-none');
      assert.deepStrictEqual(
        getById('#aa-quarantine-box').innerHTML.match(/已勾选 (\d+) \/ (\d+) 条/).slice(1),
        checkedBeforeReopenLock,
        '重开面板后隔离区操作仍须处于锁定状态'
      );
      await clickAction('quarantine-ai-review-cancel');
      assert.strictEqual(stoppedIds.length, stoppedBefore8B + 1, '重开面板后点「取消挑选」应调用 stopGenerationById 中止后台任务');
      assert.strictEqual(rt.getQuarantineReviewState().running, false);
      assert.strictEqual(getById('#aa-quarantine-box').innerHTML.includes('已取消 AI 挑选'), true);
      const poolBeforeStaleCancel = JSON.stringify(mod.loadPatrolPool(uiStorage));
      resolveReopenCancel('[{"id":"1","ok":0,"why":"重开取消后的过期回调"}]');
      await runReopenCancel;
      assert.strictEqual(JSON.stringify(mod.loadPatrolPool(uiStorage)), poolBeforeStaleCancel, '重开取消后的过期回调不得写盘');

      // 场景 8C（M1 + M2）：运行中外部修改词条并发跳过披露与 warning Toast；外部清空池子重开面板仍保留「取消挑选」入口
      const singleBeforeM2 = [
        {
          id: 'q_m2_one',
          sourceWord: '官差',
          sourceReplace: '警卫',
          find: '官差',
          isRegex: false,
          narrowFind: '/(?<=名)官差(?=来)/g',
          snippet: '两名官差走来',
          n: 1
        }
      ];
      mod.savePatrolPool(singleBeforeM2, uiStorage);
      rt.openPanel('custom');
      let resolveM2 = null;
      nextReplyFn = () =>
        new Promise(resolve => {
          resolveM2 = resolve;
        });
      const runM2 = clickAction('quarantine-ai-review');
      await new Promise(r => setTimeout(r, 10));
      // 模拟外部修改了替换词导致 snapshotMap 并发跳过，同时后台巡检新入队 1 条词条须被完整保留
      const extraIncomingItem = {
        id: 'q_m2_incoming',
        sourceWord: '客栈',
        sourceReplace: '旅馆',
        find: '客栈',
        isRegex: false,
        narrowFind: '/(?<=进)客栈(?=休)/g',
        snippet: '走进客栈休息',
        n: 1
      };
      mod.savePatrolPool([{ ...singleBeforeM2[0], sourceReplace: '巡逻兵' }, extraIncomingItem], uiStorage);
      const toastsBeforeM2Done = toasts.length;
      resolveM2('[{"id":"1","ok":0,"why":"旧快照决策"}]');
      await runM2;
      assert.strictEqual(
        mod.loadPatrolPool(uiStorage).some(it => it.id === 'q_m2_incoming'),
        true,
        'AI 挑选运行期间新入队的隔离池词条完结写盘时必须完整保留'
      );
      assert.ok(
        toasts.slice(toastsBeforeM2Done).some(t => t[0] === 'warning' && String(t[1] || '').includes('并发变动跳过 1 条')),
        '全部目标被并发改动跳过时应披露跳过数并弹 warning 而非误报 success'
      );

      // M1 兜底：运行中隔离池被外部清空，重开面板仍必须渲染「取消挑选」按钮防止死锁
      mod.savePatrolPool(singleBeforeM2, uiStorage);
      rt.openPanel('custom');
      let resolveEmptyPool = null;
      nextReplyFn = () =>
        new Promise(resolve => {
          resolveEmptyPool = resolve;
        });
      const stoppedBeforeM1 = stoppedIds.length;
      const runM1 = clickAction('quarantine-ai-review');
      await new Promise(r => setTimeout(r, 10));
      mod.clearPatrolPool(uiStorage);
      rt.openPanel('custom');
      assert.strictEqual(
        getById('#aa-quarantine-box').innerHTML.includes('data-aa-action="quarantine-ai-review-cancel"'),
        true,
        '运行中即便隔离池被外部清空，隔离区仍须保留「取消挑选」入口防死锁'
      );
      await clickAction('quarantine-ai-review-cancel');
      assert.strictEqual(stoppedIds.length, stoppedBeforeM1 + 1);
      assert.strictEqual(rt.getQuarantineReviewState().running, false);
      resolveEmptyPool('[]');
      await runM1;

      // 场景 9：运行中触发设置页「恢复出厂默认设置（reset-all）」必须中止 AI 挑选、解除锁态并丢弃过期回调（M3）
      mod.savePatrolPool(singleBeforeM2, uiStorage);
      rt.openPanel('custom');
      const stoppedBeforeReset = stoppedIds.length;
      let resolveReset = null;
      nextReplyFn = () =>
        new Promise(resolve => {
          resolveReset = resolve;
        });
      const runReset = clickAction('quarantine-ai-review');
      await new Promise(r => setTimeout(r, 10));
      const resetBtn = makeEl('button', { attrs: { 'data-aa-action': 'reset-all' } });
      resetBtn.textContent = '恢复出厂默认设置';
      await clickAction('reset-all', resetBtn);
      await clickAction('reset-all', resetBtn);
      assert.strictEqual(stoppedIds.length, stoppedBeforeReset + 1, 'reset-all 二次确认后必须调用 stopGenerationById 中止进行中的 AI 挑选');
      assert.strictEqual(mod.loadPatrolPool(uiStorage).length, 0, 'reset-all 后隔离池应已清空');
      const toastsBeforeResetResolve = toasts.length;
      resolveReset('[{"id":"1","ok":0,"why":"重置后的过期回调"}]');
      await runReset;
      assert.strictEqual(toasts.length, toastsBeforeResetResolve, 'reset-all 后的过期回调绝不得再弹 Toast 或污染状态');

      // 场景 10：新版二审（r_style_3_editor 终审主编语感 5 列管道协议 + JSON 回退兼容）契约与回归验证
      const sentSysPrompt = reviewCalls[0].ordered_prompts[0].content;
      const sentReviewUserPrompt = reviewCalls[0].ordered_prompts[1].content;
      assert.strictEqual(sentSysPrompt.includes('宁放勿错改'), false, '新版二审提示词不得再包含吓唬模型全灭的「宁放勿错改」');
      assert.strictEqual(sentSysPrompt.includes('拿不准一律判 ok=0'), false, '新版二审提示词不得再包含「拿不准一律判 ok=0」');
      assert.strictEqual(sentSysPrompt.includes('职责与一审相反'), false, '新版二审提示词不得再写「职责与一审相反」');
      assert.strictEqual(sentSysPrompt.includes('单向去古风铁律'), true, '新版二审提示词应明确单向去古风铁律');
      assert.strictEqual(sentSysPrompt.includes('滑坡意象') && sentSysPrompt.includes('传统时辰历法') && sentSysPrompt.includes('古公文凭证变种'), true, '新版二审提示词应与一审同步覆盖滑坡意象、传统时辰历法与公文凭证变种');
      assert.strictEqual(sentSysPrompt.includes('id|ok|m|nr|why') && sentSysPrompt.includes('__DEL__'), true, '新版二审提示词应采用 5 列管道协议与 __DEL__ 空删标记');
      assert.strictEqual(sentReviewUserPrompt.includes(' | ') && sentReviewUserPrompt.includes('=>'), true, '新版二审输入应使用简洁管道行格式');

      // 5 列管道二审端到端专项测试（经面板触发完整链路）：正常 5 列、__DEL__ 空删锁窄环视、末尾截断行逐行抢救、全角竖线/why含竖线容错、旧版 JSON 向下兼容
      const pipePool = [
        {
          id: 'pp1',
          sourceWord: '捕快',
          sourceReplace: '卫兵',
          snippet: '旅店门口走来两个捕快',
          find: '/(?<=两个)捕快/g',
          narrowFind: '/(?<=两个)捕快/g',
          isRegex: true,
          n: 1
        },
        {
          id: 'pp2',
          sourceWord: '甚是',
          sourceReplace: '很是',
          snippet: '这杯咖啡甚是苦涩',
          find: '/(?<=咖啡)甚是(?=苦)/g',
          narrowFind: '/(?<=咖啡)甚是(?=苦)/g',
          isRegex: true,
          n: 1
        },
        {
          id: 'pp3',
          sourceWord: '矣',
          sourceReplace: '了',
          snippet: '晚宴至此结束矣',
          find: '矣',
          narrowFind: '/(?<=结束)矣/g',
          isRegex: false,
          n: 1
        },
        {
          id: 'pp4',
          sourceWord: '壁炉',
          sourceReplace: '火炉',
          snippet: '客厅里的壁炉烧得正旺',
          find: '壁炉',
          narrowFind: '/(?<=里的)壁炉(?=烧)/g',
          isRegex: false,
          n: 1
        }
      ];
      mod.savePatrolPool(pipePool, uiStorage);
      rt.openPanel('custom');
      const pipeReviewReply = [
        'id|ok|m|nr|why',
        '1|1|w||中式专词|全局安全',
        '2｜1｜n｜非常｜原替半古改顺口',
        '3|1|n|__DEL__|多余虚词空删',
        '4|0|||西幻合理词禁杀',
        '5|'
      ].join('\n');
      nextReplyFn = () => pipeReviewReply;
      await clickAction('quarantine-ai-review');
      const pipePoolAfter = mod.loadPatrolPool(uiStorage);
      const pp1After = pipePoolAfter.find(x => x.id === 'pp1');
      const pp2After = pipePoolAfter.find(x => x.id === 'pp2');
      const pp3After = pipePoolAfter.find(x => x.id === 'pp3');
      const pp4After = pipePoolAfter.find(x => x.id === 'pp4');
      assert.strictEqual(pp1After && pp1After.isRegex === false, true, '5 列管道 m=w 应切换为整词');
      assert.strictEqual(pp1After && pp1After.reviewNote && pp1After.reviewNote.why, '中式专词全局安全', 'why 含额外竖线应平滑合并保留');
      assert.strictEqual(pp2After && pp2After.sourceReplace, '非常', '全角竖线 5 列管道纠偏 nr 应生效');
      assert.strictEqual(pp3After && pp3After.sourceReplace, '', '__DEL__ 应落盘为空删替换');
      assert.strictEqual(pp3After && pp3After.isRegex, true, '__DEL__ 空删必须自动锁定窄环视');
      assert.strictEqual(pp4After && pp4After.reviewNote && pp4After.reviewNote.kind, 'drop', 'ok=0 条目应标记取消勾选理由');
      assert.strictEqual(getById('#aa-quarantine-box').innerHTML.includes('输出末尾截断已抢救前半段'), true, '末尾残缺截断行应触发逐行抢救提示');

      // 管道边界增强：Markdown 表格行（含首尾 |）正常解析；nr 中途截断（3|1|n|非 / 3|1|n|__DE）必须判残行丢弃而不写入半截替换词
      mod.savePatrolPool(pipePool, uiStorage);
      rt.openPanel('custom');
      nextReplyFn = () => [
        '| id | ok | m | nr | why |',
        '| --- | --- | --- | --- | --- |',
        '| 1 | 1 | w | | 表格行理由 |',
        '2|1|n|非',
        '3|1|n|__DE'
      ].join('\n');
      await clickAction('quarantine-ai-review');
      const pipeEdgeAfter = mod.loadPatrolPool(uiStorage);
      const pe1 = pipeEdgeAfter.find(x => x.id === 'pp1');
      const pe2 = pipeEdgeAfter.find(x => x.id === 'pp2');
      const pe3 = pipeEdgeAfter.find(x => x.id === 'pp3');
      assert.strictEqual(pe1 && pe1.isRegex === false && pe1.reviewNote?.why === '表格行理由', true, 'Markdown 表格外框竖线应兼容解析');
      assert.strictEqual(pe2 && pe2.sourceReplace, '很是', 'nr 中途截断行 2|1|n|非 必须丢弃，不得写入半截替换词「非」');
      assert.strictEqual(pe3 && pe3.sourceReplace, '了', 'nr 中途截断行 3|1|n|__DE 必须丢弃，不得写入半截标记');
      assert.strictEqual(getById('#aa-quarantine-box').innerHTML.includes('输出末尾截断已抢救前半段'), true, 'nr 中途截断应触发截断抢救提示');

      // 旧版 JSON 数组回退兼容验证
      mod.savePatrolPool([pipePool[0]], uiStorage);
      rt.openPanel('custom');
      nextReplyFn = () => '[{"id":"1","ok":1,"m":"w","why":"兼容JSON"}]';
      await clickAction('quarantine-ai-review');
      const jsonCompatAfter = mod.loadPatrolPool(uiStorage).find(x => x.id === 'pp1');
      assert.strictEqual(jsonCompatAfter && jsonCompatAfter.isRegex === false && jsonCompatAfter.reviewNote?.why === '兼容JSON', true, '二审解析器必须 100% 向下兼容旧版 JSON 数组回复');
      const defaultScanPromptsText = mod.getDefaultScannerPromptItems().map(p => String(p.content || '')).join('\n');
      assert.strictEqual(defaultScanPromptsText.includes('原词=>新词 | 含原词简短原文'), true, '一审默认提示词应采用单行管道格式');
      assert.strictEqual(defaultScanPromptsText.includes('示例1：') && defaultScanPromptsText.includes('示例2：'), true, '一审默认提示词应包含干净段+多词命中双示例校准');
      assert.strictEqual(defaultScanPromptsText.includes('宁严勿漏'), false, '一审默认提示词应移除诱发凑数同义改写的「宁严勿漏」');
      assert.strictEqual(defaultScanPromptsText.includes('寥寥几个'), false, '一审默认提示词应移除导致提前停手的自我限流措辞');
      assert.strictEqual(
        defaultScanPromptsText.includes('八类引力源') &&
          defaultScanPromptsText.includes('三类白名单') &&
          defaultScanPromptsText.includes('零包含重叠') &&
          defaultScanPromptsText.includes('禁反向古风'),
        true,
        '一审默认提示词应采用语料池引力拔除流并包含八类引力源、三类白名单与三条硬规则'
      );

      // 单行管道协议（原词=>新词 | 简短原文片段）全链路验证：精确锚定、同词去重、空删、花括号管道、全角竖线与反向古风化拦截
      const pipeSource =
        '火塘边围着几个人，他遂转身离开。走回营地后，又把铜壶搁在火塘旁边，低声道：“大伙儿这会儿别唠嗑了。”旁边年轻侍者探出半个身子。';
      const pipeReply = [
        '1. 火塘=>火堆 | 不存在的错误摘录火塘',
        '火塘=>火堆 | 把铜壶搁在火塘旁边',
        '遂=> | 他遂转身离开',
        '{大伙儿=>大家} ｜ 大伙儿这会儿别唠嗑了',
        '- 唠嗑=>闲聊 | 大伙儿这会儿别唠嗑了',
        '侍者=>伙计 | 旁边年轻侍者探出半个身子'
      ].join('\n');
      const pipeParsed = mod.parseAndValidateAiScanCandidates(pipeReply, pipeSource, mod.DEFAULT_CONFIG);
      assert.strictEqual(pipeParsed.ok, true);
      const pipeWords = pipeParsed.candidates.map(c => `${c.sourceWord}=>${c.sourceReplace}`);
      assert.strictEqual(pipeWords.filter(w => w === '火塘=>火堆').length, 1, '单行管道同词重复输出应自动去重为 1 条');
      const huotangCand = pipeParsed.candidates.find(c => c.sourceWord === '火塘');
      assert.strictEqual(huotangCand && huotangCand.isRegex && huotangCand.find.includes('旁'), true, '同词去重应优先保留精确命中原文的上下文定位（第 2 处「在火塘旁」）');
      const suiCand = pipeParsed.candidates.find(c => c.sourceWord === '遂');
      assert.strictEqual(suiCand && suiCand.sourceReplace === '' && suiCand.isRegex, true, '单行管道空删虚词「遂=>」应默认走安全窄环视');
      assert.strictEqual(pipeWords.includes('大伙儿=>大家'), true, '应兼容带花括号与全角竖线的管道行');
      assert.strictEqual(pipeWords.includes('唠嗑=>闲聊'), true, '应兼容带列表符号前缀的管道行');
      assert.strictEqual(pipeWords.some(w => w.startsWith('侍者=>')), false, '单行管道同样必须触发反向古风化硬拦截（侍者=>伙计）');
      const pipeNone = mod.parseAndValidateAiScanCandidates('NONE', pipeSource, mod.DEFAULT_CONFIG);
      assert.strictEqual(pipeNone.ok, true);
      assert.strictEqual(pipeNone.candidates.length, 0, '单行管道返回 NONE 时应干净返回空候选数组');

      // 极简短键 JSON（w/r/c）向下兼容验证
      const miniJsonRes = mod.parseAndValidateAiScanCandidates(
        JSON.stringify([{ w: '唠嗑', r: '闲聊', c: '大伙儿这会儿别唠嗑了' }]),
        pipeSource,
        mod.DEFAULT_CONFIG
      );
      assert.strictEqual(miniJsonRes.ok, true);
      assert.strictEqual(miniJsonRes.candidates.length, 1, '应兼容极简 w/r/c 三键 JSON 候选');
      assert.strictEqual(miniJsonRes.candidates[0].sourceWord, '唠嗑');

      // 挑句行内标注 {原词=>新词} 解析器全链路验证（兼容相邻词、NONE 放行、空删、精确锚定与反向古风化拦截）
      const inlineSource =
        '按老规矩，巴克头上的官府赏格够抵大伙儿的医药费和箭矢损耗。“敞亮！”米洛一点不客气，旁边年轻侍者探出半个身子。';
      const inlineReply = [
        '按老规矩，巴克头上的{官府=>官方}{赏格=>赏金}够抵{大伙儿=>大家}的医药费和箭矢损耗。',
        '“{敞亮=>爽快}！”米洛一点不客气，旁边年轻{侍者=>伙计}探出半个身子。'
      ].join('\n');
      const inlineParsed = mod.parseAndValidateAiScanCandidates(inlineReply, inlineSource, mod.DEFAULT_CONFIG);
      assert.strictEqual(inlineParsed.ok, true);
      const inlineWords = inlineParsed.candidates.map(c => `${c.sourceWord}=>${c.sourceReplace}`);
      assert.strictEqual(inlineWords.includes('官府=>官方'), true, '相邻行内标注应完整保留「官府=>官方」词边界');
      assert.strictEqual(inlineWords.includes('赏格=>赏金'), true, '相邻行内标注应完整保留「赏格=>赏金」词边界');
      assert.strictEqual(inlineWords.includes('大伙儿=>大家'), true, '行内标注应完整保留「大伙儿=>大家」词边界');
      assert.strictEqual(inlineWords.includes('敞亮=>爽快'), true, '对话内行内标注应提取「敞亮=>爽快」');
      assert.strictEqual(inlineWords.some(w => w.startsWith('侍者=>')), false, '行内标注同样必须触发反向古风化硬拦截（侍者=>伙计）');
      const guanfuCand = inlineParsed.candidates.find(c => c.sourceWord === '官府');
      assert.strictEqual(guanfuCand && guanfuCand.isRegex, true, '带汉字语境的 2 字词行内标注默认应走安全窄环视');
      const dahuoCand = inlineParsed.candidates.find(c => c.sourceWord === '大伙儿');
      assert.strictEqual(dahuoCand && dahuoCand.isRegex, false, '3 字高辨识度词行内标注默认可走整词');
      const inlineNone = mod.parseAndValidateAiScanCandidates('NONE', inlineSource, mod.DEFAULT_CONFIG);
      assert.strictEqual(inlineNone.ok, true);
      assert.strictEqual(inlineNone.candidates.length, 0, '行内标注返回 NONE 时应干净返回空候选数组');

      // 反向古风化硬护栏（M3 + M4）：即便用户将「伙计」加白名单且禁用内置规则，仍无条件拦截精确倒反天罡；开启内置时二次改写冲突精确透出规则名
      const revScanRes = mod.parseAndValidateAiScanCandidates(
        JSON.stringify([
          { word: '侍者', replace: '伙计', context: '年轻侍者探出半个身子', narrow: true, reason: '测试反向古风化' }
        ]),
        '系着灰亚麻围裙的酒馆年轻侍者探出半个身子，手里拎着块抹布。',
        {
          ...mod.DEFAULT_CONFIG,
          builtinEnabled: false,
          whitelist: ['伙计'],
          disabledRules: ['杀伙计|杂役→侍者']
        }
      );
      assert.strictEqual(revScanRes.ok, true);
      assert.strictEqual(revScanRes.candidates.length, 0, '即便关闭内置/加白名单/禁用该内置规则，精确反向古风化「侍者→伙计」仍须无条件拦截');
      assert.ok(revScanRes.skipped.some(s => s.find === '侍者' && s.reason.includes('反向古风化')), '一审过滤明细应标明反向古风化');

      const conflictScanRes = mod.parseAndValidateAiScanCandidates(
        JSON.stringify([{ word: '灯盏', replace: '油灯', context: '桌上灯盏亮着', narrow: true, reason: '测试二次改写冲突' }]),
        '桌上灯盏亮着微弱的光。',
        { ...mod.DEFAULT_CONFIG, builtinEnabled: true }
      );
      assert.strictEqual(conflictScanRes.ok, true);
      assert.strictEqual(conflictScanRes.candidates.length, 0, '开启内置规则时替换词命中内置规则「杀油灯」应被二次改写护栏拦截');
      assert.ok(
        conflictScanRes.skipped.some(s => s.find === '灯盏' && s.reason.includes('二次改写') && s.reason.includes('杀油灯')),
        '二次改写冲突文案应准确透出命中的内置规则名，避免笼统误称古风词'
      );

      const revPool = [
        {
          id: 'q_waiter',
          sourceWord: '侍者',
          sourceReplace: '服务员',
          find: '/(?<=轻)侍者(?=探)/g',
          isRegex: true,
          narrowFind: '/(?<=轻)侍者(?=探)/g',
          snippet: '系着灰亚麻围裙的酒馆年轻侍者探出半个身子',
          n: 1
        },
        {
          id: 'q_merchant',
          sourceWord: '摊贩',
          sourceReplace: '商贩',
          find: '摊贩',
          isRegex: false,
          narrowFind: '/(?<=街)摊贩(?=喊)/g',
          snippet: '街边摊贩喊了一声',
          n: 1
        }
      ];
      mod.savePatrolPool(revPool, uiStorage);
      rt.setConfig({ builtinEnabled: true });
      nextReplyFn = async () =>
        JSON.stringify([
          { id: '1', ok: 1, m: 'n', nr: '伙计', why: '错误改为市井词' },
          { id: '2', ok: 1, m: 'n', nr: '掌柜', why: '错误引入内置古风词' }
        ]);
      await clickAction('quarantine-ai-review');
      const revAfterBuiltinOn = mod.loadPatrolPool(uiStorage);
      assert.strictEqual(
        revAfterBuiltinOn.find(it => it.id === 'q_waiter').sourceReplace,
        '服务员',
        '二审 nr 将「侍者」改为中式市井词「伙计」必须被反向古风化护栏拦截并留原词'
      );
      assert.strictEqual(
        revAfterBuiltinOn.find(it => it.id === 'q_merchant').sourceReplace,
        '商贩',
        '开启内置规则时二审 nr 产出内置古风词「掌柜」必须被拦截防二次改写打架'
      );
      assert.strictEqual(getById('#aa-quarantine-box').innerHTML.includes('修正未过校验 2 条已留原词'), true);

      // 纯 AI 流（关闭内置规则）下，精确倒反天罡（侍者→伙计→侍者）依然必须无条件拦截
      mod.savePatrolPool([revPool[0]], uiStorage);
      rt.setConfig({ builtinEnabled: false });
      nextReplyFn = async () => JSON.stringify([{ id: '1', ok: 1, m: 'n', nr: '伙计', why: '倒反天罡' }]);
      await clickAction('quarantine-ai-review');
      assert.strictEqual(
        mod.loadPatrolPool(uiStorage)[0].sourceReplace,
        '服务员',
        '纯 AI 流下精确反向古风化（侍者→伙计→侍者）仍须无条件拦截'
      );
      assert.strictEqual(getById('#aa-quarantine-box').innerHTML.includes('修正未过校验 1 条已留原词'), true);
      rt.setConfig({ builtinEnabled: true });

      // #021 冲突防护 H1：替换词撞已有启用自定义规则应硬拦截；关闭对应方案或 customEnabled 时不误拦
      const customConflictCfg = mod.normalizeConfig({
        ...mod.DEFAULT_CONFIG,
        builtinEnabled: false,
        customEnabled: true,
        customRules: [{ id: 'cr_biz', name: '商贩改摊主', find: '商贩', replace: '摊主', isRegex: false, enabled: true }]
      });
      const customHitScan = mod.parseAndValidateAiScanCandidates(
        JSON.stringify([{ word: '行脚商', replace: '商贩', context: '那行脚商问路', narrow: false, reason: '测自定义冲突' }]),
        '那行脚商问路。',
        customConflictCfg
      );
      assert.strictEqual(customHitScan.candidates.length, 0, '替换词撞上已启用自定义规则「商贩改摊主」必须硬拦截');
      assert.ok(
        customHitScan.skipped.some(s => s.find === '行脚商' && s.reason.includes('已有规则') && s.reason.includes('商贩改摊主')),
        '自定义二次改写冲突原因应使用中性「已有规则」并带出规则名'
      );
      const customOffScan = mod.parseAndValidateAiScanCandidates(
        JSON.stringify([{ word: '行脚商', replace: '商贩', context: '那行脚商问路', narrow: false, reason: '测方案关闭放行' }]),
        '那行脚商问路。',
        { ...customConflictCfg, customEnabled: false }
      );
      assert.strictEqual(customOffScan.candidates.length, 1, '自定义总开关关闭时不得误拦');

      // #021 H1 二审路径：关闭内置、启用自定义规则时，二审 nr 撞自定义规则应被拒改
      rt.setConfig({
        builtinEnabled: false,
        customEnabled: true,
        customRules: [{ id: 'cr_biz_rt', name: '商贩改摊主', find: '商贩', replace: '摊主', isRegex: false, enabled: true }]
      });
      mod.savePatrolPool(
        [
          {
            id: 'q_custom_nr',
            sourceWord: '行脚商',
            sourceReplace: '流动商人',
            find: '行脚商',
            isRegex: false,
            narrowFind: '/(?<=那)行脚商(?=问)/g',
            snippet: '那行脚商问路',
            n: 1
          }
        ],
        uiStorage
      );
      nextReplyFn = async () => JSON.stringify([{ id: '1', ok: 1, m: 'w', nr: '商贩', why: '撞自定义规则' }]);
      await clickAction('quarantine-ai-review');
      assert.strictEqual(mod.loadPatrolPool(uiStorage)[0].sourceReplace, '流动商人', '二审 nr 撞已启用自定义规则必须拒改留原词');
      assert.strictEqual(getById('#aa-quarantine-box').innerHTML.includes('修正未过校验 1 条已留原词'), true);
      rt.setConfig({ builtinEnabled: true, customEnabled: true, customRules: [] });

      // #021 H2：手动放入隔离区继承 checked:false 为 unchecked:true；转正本批链式冲突留池不静默删卡
      const mergedUnchecked = mod.mergeCandidatesIntoPatrolPool(
        [],
        [
          {
            sourceWord: '甲词',
            sourceReplace: '乙词',
            find: '甲词',
            isRegex: false,
            checked: false,
            options: [{ id: 'w', find: '甲词', replace: '乙词', isRegex: false }]
          }
        ],
        '一段含甲词的文本',
        { onlyChecked: false }
      );
      assert.strictEqual(mergedUnchecked.items.length, 1);
      assert.strictEqual(mergedUnchecked.items[0].unchecked, true, '手动放入隔离区应继承未勾选态，防止冲突卡复活勾选');

      const chainPromote = mod.promotePatrolPoolItems(
        mod.DEFAULT_CONFIG,
        [
          { id: 'q_ch1', sourceWord: '旧客栈', sourceReplace: '小旅店', find: '旧客栈', isRegex: false, narrowFind: '/(?<=进)旧客栈(?=住)/g', snippet: '进旧客栈住', n: 1 },
          { id: 'q_ch2', sourceWord: '小旅店', sourceReplace: '旅馆', find: '小旅店', isRegex: false, narrowFind: '/(?<=住)小旅店(?=里)/g', snippet: '住小旅店里', n: 1 }
        ],
        ['q_ch1', 'q_ch2']
      );
      assert.strictEqual(chainPromote.added.length, 1, '本批链式冲突应仅转正前一条，跳过冲突后一条');
      assert.strictEqual(chainPromote.skipped.some(s => s.find === '小旅店' && s.reason.includes('链式冲突')), true);
      assert.strictEqual(chainPromote.pool.some(it => it.id === 'q_ch2'), true, '链式冲突跳过项必须留在隔离池中供人工取舍，不得静默删卡');

      // #021 H3：已有启用整词覆盖窄环视（同词同替换自动移池、同词不同替换留池提示、manualEdit 豁免、同批整词优先防误杀）
      const h3BaseCfg = mod.normalizeConfig({
        ...mod.DEFAULT_CONFIG,
        customRules: [{ id: 'cr_whole_hl', name: '货郎整词', find: '货郎', replace: '小贩', isRegex: false, enabled: true }]
      });
      const h3Promote = mod.promotePatrolPoolItems(
        h3BaseCfg,
        [
          { id: 'q_hl_same', sourceWord: '货郎', sourceReplace: '小贩', find: '/(?<=那)货郎(?=走)/g', isRegex: true, narrowFind: '/(?<=那)货郎(?=走)/g', snippet: '那货郎走过', n: 1 },
          { id: 'q_hl_diff', sourceWord: '货郎', sourceReplace: '商贩', find: '/(?<=老)货郎(?=喊)/g', isRegex: true, narrowFind: '/(?<=老)货郎(?=喊)/g', snippet: '老货郎喊叫', n: 1 },
          { id: 'q_hl_manual', sourceWord: '货郎', sourceReplace: '杂货商', find: '/(?<=小)货郎(?=卖)/g', isRegex: true, narrowFind: '/(?<=小)货郎(?=卖)/g', snippet: '小货郎卖货', n: 1, manualEdit: true }
        ],
        ['q_hl_same', 'q_hl_diff', 'q_hl_manual']
      );
      assert.strictEqual(h3Promote.pool.some(it => it.id === 'q_hl_same'), false, '同词同替换的窄环视已被已有整词覆盖，应自动去重移池');
      assert.strictEqual(h3Promote.pool.some(it => it.id === 'q_hl_diff'), true, '同词不同替换的窄环视不得静默移池，应留池提示');
      assert.strictEqual(h3Promote.skipped.some(s => s.find === '/(?<=老)货郎(?=喊)/g' && s.reason === '已被已有整词覆盖'), true);
      assert.strictEqual(h3Promote.added.some(r => r.find === '/(?<=小)货郎(?=卖)/g'), true, 'manualEdit 条目必须豁免整词覆盖跳过');

      // 同批混选窄环视与字面整词（AI 调教直入库路径）：窄环视排在前面也应被同批过检整词去重；未过校验整词不得误杀同批窄环视
      const h3BatchMix = mod.applyScannedCandidatesToConfig(
        mod.DEFAULT_CONFIG,
        [
          { sourceWord: '茶博士', replace: '服务生', find: '/(?<=叫)茶博士(?=来)/g', isRegex: true },
          { sourceWord: '茶博士', replace: '服务生', find: '茶博士', isRegex: false },
          // 1 字字面整词校验不通过，绝不得把同批合法窄环视误杀
          { sourceWord: '颇', replace: '很', find: '颇', isRegex: false },
          { sourceWord: '颇', replace: '很', find: '/(?<=也)颇(?=好)/g', isRegex: true }
        ]
      );
      assert.strictEqual(h3BatchMix.added.some(r => r.find === '茶博士'), true, '同批合法整词应正常入库');
      assert.strictEqual(h3BatchMix.added.some(r => r.find === '/(?<=叫)茶博士(?=来)/g'), false, '同批被同替换整词覆盖的窄环视应自动去重');
      assert.strictEqual(h3BatchMix.added.some(r => r.find === '/(?<=也)颇(?=好)/g'), true, '未过校验的同批整词绝不得误杀同批合法窄环视');

      // 空 sourceWord 回退触发链式冲突检测
      const h3GuardRes = mod.applyScannedCandidatesToConfig(
        mod.DEFAULT_CONFIG,
        [
          { find: '旧铺子', replace: '小店', isRegex: false },
          { find: '小店', replace: '商铺', isRegex: false }
        ]
      );
      assert.strictEqual(h3GuardRes.added.length, 1, '空 sourceWord 的字面项仍须回退 find 触发链式冲突检测');
      assert.strictEqual(h3GuardRes.skipped.some(s => s.find === '小店' && s.reason.includes('链式冲突')), true);

      const rewritePool = [
        {
          id: 'q_scrape',
          sourceWord: '刮一笔',
          sourceReplace: '罚一笔',
          find: '/(?<=被)刮一笔/g',
          isRegex: true,
          narrowFind: '/(?<=被)刮一笔/g',
          snippet: '免得自己出镇时也被刮一笔。',
          n: 1
        },
        {
          id: 'q_scrape_dup',
          sourceWord: '刮一笔',
          sourceReplace: '勒索一笔',
          find: '/(?<=被)刮一笔/g',
          isRegex: true,
          narrowFind: '/(?<=被)刮一笔/g',
          snippet: '出镇又被刮一笔。',
          n: 1
        },
        {
          id: 'q_bottom',
          sourceWord: '底儿',
          sourceReplace: '锅底',
          find: '/(?<=剩)底儿(?=吗)/g',
          isRegex: true,
          narrowFind: '/(?<=剩)底儿(?=吗)/g',
          snippet: '大叔，你那锅还剩底儿吗，能免费续一勺不？',
          n: 1
        },
        {
          id: 'q_manual_lock',
          sourceWord: '闻声',
          sourceReplace: '听到动静',
          find: '/(?<=名)闻声(?=赶)/g',
          isRegex: true,
          narrowFind: '/(?<=名)闻声(?=赶)/g',
          snippet: '两名闻声赶来的赤枫堡巡逻兵扑上前',
          n: 1
        },
        {
          id: 'q_empty_target',
          sourceWord: '便是',
          sourceReplace: '就是',
          find: '便是',
          isRegex: false,
          narrowFind: '/(?<=这)便是(?=真)/g',
          snippet: '这便是真相',
          n: 1
        }
      ];
      // 验证 updatePatrolPoolItemReplace：未改字保存不打 manualEdit；真正改字保存打 manualEdit；撞键与换行被拒
      const noopUpd = mod.updatePatrolPoolItemReplace(rewritePool, 'q_manual_lock', '听到动静');
      assert.strictEqual(noopUpd.ok, true);
      assert.strictEqual(noopUpd.changed, false, '未改字直接保存应返回 changed=false');
      assert.strictEqual(noopUpd.items.find(it => it.id === 'q_manual_lock').manualEdit, undefined, '未改字直接保存不得误打 manualEdit');
      const dupUpd = mod.updatePatrolPoolItemReplace(rewritePool, 'q_scrape', '勒索一笔');
      assert.strictEqual(dupUpd.ok, false, '手改替换词与池内已有 (原词,替换词) 撞键必须拦截');
      assert.strictEqual(dupUpd.changed, false);
      const nlUpd = mod.updatePatrolPoolItemReplace(rewritePool, 'q_manual_lock', '听到\n动静');
      assert.strictEqual(nlUpd.ok, false, '替换词含换行必须拦截');
      const realManualUpd = mod.updatePatrolPoolItemReplace(rewritePool, 'q_manual_lock', '听见动静');
      assert.strictEqual(realManualUpd.ok, true);
      assert.strictEqual(realManualUpd.changed, true);
      assert.strictEqual(realManualUpd.items.find(it => it.id === 'q_manual_lock').manualEdit, true, '真正手改后应写入 manualEdit 保护锁');

      // 验证 manualEdit 跨 mergeCandidatesIntoPatrolPool 与 togglePatrolPoolItemMode 保留
      const mergedManual = mod.mergeCandidatesIntoPatrolPool(
        realManualUpd.items,
        [{ sourceWord: '闻声', replace: '听见动静', find: '/(?<=名)闻声(?=赶)/g', isRegex: true }],
        '两名闻声赶来的赤枫堡巡逻兵'
      );
      assert.strictEqual(mergedManual.items.find(it => it.id === 'q_manual_lock').manualEdit, true, '同词再合并应保留 manualEdit');
      const toggledManual = mod.togglePatrolPoolItemMode(mergedManual.items, 'q_manual_lock');
      assert.strictEqual(toggledManual.items.find(it => it.id === 'q_manual_lock').manualEdit, true, '手动切换模式应保留 manualEdit');

      mod.savePatrolPool(realManualUpd.items, uiStorage);
      rt.openPanel('custom');
      nextReplyFn = async () =>
        JSON.stringify([
          // 1) 合法 nr + XSS 字符转义校验（且带前后空格，验证自动 trim 且不与池内 勒索一笔 撞键）
          { id: '1', ok: 1, m: 'n', nr: '  敲诈<b>一笔</b>  ', why: '市井行话，原罚一笔偏意' },
          // 2) 尝试改写为池内已有的「敲诈<b>一笔</b>」撞键 -> 必须被 usedKeyCounts 拦截防静默吞条
          { id: '2', ok: 1, m: 'n', nr: '敲诈<b>一笔</b>', why: '触发同批撞键应拒改' },
          // 3) 紧邻叠字拦截：「还剩」+「剩汤」构成紧邻叠字 -> 必须拒改保留「锅底」
          { id: '3', ok: 1, m: 'n', nr: '剩汤', why: '应被紧邻叠字拦截' },
          // 4) manualEdit 手改保护锁：AI 企图改写用户手改的「听见动静」-> 必须跳过覆盖
          { id: '4', ok: 1, m: 'n', nr: '察觉动静', why: '手改锁保护不得覆写' },
          // 5) 整词改为空删 nr:"" 且 AI 标 m:"w" -> 必须自动切窄环视、计入 toNarrowCount 并标注已切并锁窄环视
          { id: '5', ok: 1, m: 'w', nr: '', why: '冗余虚词改空删' }
        ]);
      await clickAction('quarantine-ai-review');

      const afterRewritePool = mod.loadPatrolPool(uiStorage);
      assert.strictEqual(afterRewritePool.length, 5, '同批撞键拒改后隔离池条数绝不得被静默吞掉');
      const mapRw = new Map(afterRewritePool.map(it => [it.id, it]));
      assert.strictEqual(mapRw.get('q_scrape').sourceReplace, '敲诈<b>一笔</b>', '合法 nr 应 trim 后原地更新替换词');
      assert.strictEqual(mapRw.get('q_scrape').reviewNote.kind, 'rewrite');
      assert.strictEqual(mapRw.get('q_scrape_dup').sourceReplace, '勒索一笔', '撞键 nr 必须回退保留原替换词');
      assert.strictEqual(mapRw.get('q_bottom').sourceReplace, '锅底', '紧邻叠字「还剩+剩汤」必须被拒改保留原替换词');
      assert.strictEqual(mapRw.get('q_manual_lock').sourceReplace, '听见动静', 'manualEdit 手改保护锁必须拦截 AI 覆盖替换词');
      assert.strictEqual(mapRw.get('q_empty_target').sourceReplace, '', '有 narrowFind 的整词允许 AI 改为空删');
      assert.strictEqual(mapRw.get('q_empty_target').isRegex, true, '改为空删后必须强制切为窄环视且忽略 m=w');
      assert.strictEqual(mapRw.get('q_empty_target').find, '/(?<=这)便是(?=真)/g');
      assert.ok(
        mapRw.get('q_empty_target').reviewNote.why.includes('已切并锁窄环视'),
        '整词改空删且 AI 标 m=w 时备注应明确标注已切并锁窄环视'
      );

      const rwHtml = qBox.innerHTML;
      assert.strictEqual(rwHtml.includes('is-rewrite'), true, '改写条目应渲染淡紫色 is-rewrite 标签');
      assert.strictEqual(rwHtml.includes('AI 修替换：'), true);
      assert.strictEqual(rwHtml.includes('修正替换 2 条'), true);
      assert.strictEqual(rwHtml.includes('改窄环视 1 条'), true, '整词改空删自动切窄环视必须计入改窄环视汇总');
      assert.strictEqual(rwHtml.includes('修正未过校验 2 条已留原词'), true);
      assert.strictEqual(rwHtml.includes('<b>一笔</b>'), false, 'nr 含 HTML 标签在渲染时必须严格转义防 XSS');
      assert.strictEqual(rwHtml.includes('&lt;b&gt;一笔&lt;/b&gt;'), true);

      // 场景 10b：非字符串 nr (false/[]/{}/123)、纯空格 nr、原空删改非空保守锁窄环视、AI 路径超长/含原词/含换行/无 narrowFind 拒改（F1/F2/F4）
      const edgePool = [
        { id: 'e_bool', sourceWord: '此番', sourceReplace: '这次', find: '/(?<=而)此番/g', isRegex: true, narrowFind: '/(?<=而)此番/g', snippet: '而此番行动', n: 1 },
        { id: 'e_arr', sourceWord: '方才', sourceReplace: '刚才', find: '/(?<=他)方才/g', isRegex: true, narrowFind: '/(?<=他)方才/g', snippet: '他方才开口', n: 1 },
        { id: 'e_obj', sourceWord: '颇为', sourceReplace: '十分', find: '/(?<=事)颇为/g', isRegex: true, narrowFind: '/(?<=事)颇为/g', snippet: '事颇为棘手', n: 1 },
        { id: 'e_num', sourceWord: '见状', sourceReplace: '见此', find: '/(?<=她)见状/g', isRegex: true, narrowFind: '/(?<=她)见状/g', snippet: '她见状起身', n: 1 },
        { id: 'e_ws', sourceWord: '作罢', sourceReplace: '算了', find: '/(?<=只)作罢/g', isRegex: true, narrowFind: '/(?<=只)作罢/g', snippet: '只好作罢', n: 1 },
        { id: 'e_from_empty', sourceWord: '遂即', sourceReplace: '', find: '/(?<=他)遂即/g', isRegex: true, narrowFind: '/(?<=他)遂即/g', snippet: '他遂即动身', n: 1 },
        { id: 'e_bad_len', sourceWord: '径直', sourceReplace: '直接', find: '/(?<=他)径直/g', isRegex: true, narrowFind: '/(?<=他)径直/g', snippet: '他径直走过', n: 1 },
        { id: 'e_bad_self', sourceWord: '寻思', sourceReplace: '琢磨', find: '/(?<=暗)寻思/g', isRegex: true, narrowFind: '/(?<=暗)寻思/g', snippet: '暗自寻思着', n: 1 },
        { id: 'e_bad_nl', sourceWord: '每逢', sourceReplace: '每当', find: '/(?<=且)每逢/g', isRegex: true, narrowFind: '/(?<=且)每逢/g', snippet: '且每逢雨夜', n: 1 },
        { id: 'e_no_narrow', sourceWord: '行脚商', sourceReplace: '商贩', find: '行脚商', isRegex: false, narrowFind: '', snippet: '那行脚商来了', n: 1 }
      ];
      mod.savePatrolPool(edgePool, uiStorage);
      nextReplyFn = async () =>
        JSON.stringify([
          { id: '1', ok: 1, m: 'n', nr: false, why: '布尔占位不得改词' },
          { id: '2', ok: 1, m: 'n', nr: [], why: '空数组不得变空删' },
          { id: '3', ok: 1, m: 'n', nr: {}, why: '对象不得变[object Object]' },
          { id: '4', ok: 1, m: 'n', nr: 123, why: '数字不得污染替换词' },
          { id: '5', ok: 1, m: 'n', nr: '   ', why: '纯空格串不得触发空删' },
          { id: '6', ok: 1, m: 'w', nr: '立刻', why: '原空删改非空保守锁窄' },
          { id: '7', ok: 1, m: 'n', nr: '这是一段超过十六个字的超长错误替换文本', why: '超16字拒改' },
          { id: '8', ok: 1, m: 'n', nr: '仔细寻思一下', why: '含原词拒改' },
          { id: '9', ok: 1, m: 'n', nr: '每次\n遇到', why: '含换行拒改' },
          { id: '10', ok: 1, m: 'n', nr: '', why: '无narrowFind整词禁改空删' }
        ]);
      await clickAction('quarantine-ai-review');

      const afterEdge = new Map(mod.loadPatrolPool(uiStorage).map(it => [it.id, it]));
      assert.strictEqual(afterEdge.get('e_bool').sourceReplace, '这次', 'nr:false 不得污染替换词');
      assert.strictEqual(afterEdge.get('e_arr').sourceReplace, '刚才', 'nr:[] 不得误触发空删');
      assert.strictEqual(afterEdge.get('e_obj').sourceReplace, '十分', 'nr:{} 不得变成 [object Object]');
      assert.strictEqual(afterEdge.get('e_num').sourceReplace, '见此', 'nr:123 不得污染替换词');
      assert.strictEqual(afterEdge.get('e_ws').sourceReplace, '算了', '纯空格串 nr 不得触发空删');
      assert.strictEqual(afterEdge.get('e_from_empty').sourceReplace, '立刻', '原空删条目允许 AI 改为非空替换词');
      assert.strictEqual(afterEdge.get('e_from_empty').isRegex, true, '原空删改非空同一步必须保守锁窄环视，不得立即切整词');
      assert.ok(afterEdge.get('e_from_empty').reviewNote.why.includes('已锁窄环视'), '原空删改非空且 AI 标 m=w 应注明已锁窄环视');
      assert.strictEqual(afterEdge.get('e_bad_len').sourceReplace, '直接', '超过 16 字 nr 必须拒改');
      assert.strictEqual(afterEdge.get('e_bad_self').sourceReplace, '琢磨', '包含原词的 nr 必须拒改');
      assert.strictEqual(afterEdge.get('e_bad_nl').sourceReplace, '每当', '含换行的 nr 必须拒改');
      assert.strictEqual(afterEdge.get('e_no_narrow').sourceReplace, '商贩', '无 narrowFind 的整词禁改空删');
      assert.strictEqual(qBox.innerHTML.includes('修正替换 1 条'), true);
      assert.strictEqual(qBox.innerHTML.includes('修正未过校验 5 条已留原词'), true);

      // 二次确认：将「底儿」改为无叠字的「一点汤」应顺利通过
      mod.savePatrolPool(afterRewritePool, uiStorage);
      nextReplyFn = async () => JSON.stringify([{ id: '3', ok: 1, m: 'n', nr: '一点汤', why: '北方儿化出戏，锅底重复' }]);
      await clickAction('quarantine-ai-review');
      assert.strictEqual(
        mod.loadPatrolPool(uiStorage).find(it => it.id === 'q_bottom').sourceReplace,
        '一点汤',
        '无叠字的「一点汤」应通过校验并原地修正'
      );
      const promotedManual = mod.promotePatrolPoolItems(rt.getConfig(), mod.loadPatrolPool(uiStorage), ['q_manual_lock']);
      assert.strictEqual(promotedManual.added.length, 1);
      assert.strictEqual('manualEdit' in promotedManual.added[0], false, '转正后的正式规则绝不得携带 manualEdit 字段');

      // 场景 11：后台「AI 挑选」运行中触发 rt.destroy()（卸载/热更新重装）必须中止请求并丢弃过期回调
      let resolveDestroy = null;
      nextReplyFn = () =>
        new Promise(resolve => {
          resolveDestroy = resolve;
        });
      const stoppedBeforeDestroy = stoppedIds.length;
      const runDestroy = clickAction('quarantine-ai-review');
      await new Promise(r => setTimeout(r, 10));
      await clickAction('close');
      assert.strictEqual(rt.getQuarantineReviewState().running, true);
      const poolBeforeDestroy = JSON.stringify(mod.loadPatrolPool(uiStorage));
      const toastsBeforeDestroy = toasts.length;
      rt.destroy();
      assert.strictEqual(stoppedIds.length, stoppedBeforeDestroy + 1, 'rt.destroy() 必须中止仍在后台运行的 AI 挑选');
      assert.strictEqual(rt.getQuarantineReviewState().running, false);
      resolveDestroy('[{"id":"1","ok":0,"why":"销毁后的过期回调"}]');
      await runDestroy;
      assert.strictEqual(JSON.stringify(mod.loadPatrolPool(uiStorage)), poolBeforeDestroy, '销毁后的过期回调绝不得写盘');
      assert.strictEqual(toasts.length, toastsBeforeDestroy, '销毁后的过期回调绝不得弹 Toast');
    } finally {
      if (rt) rt.destroy();
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  });

  test('27. 自定义规则列表窄环视一键单向转整词（含去重、冲突拦截与非窄词过滤）', async () => {
    const distPath = path.join(REPO_ROOT, 'dist', 'anti-archaic.js');
    const mod = await import(pathToFileURL(distPath).href);
    const mounted = new Map();
    const byId = new Map();
    let overlayNode = null;
    const makeEl = (tag, { id = '', attrs = {} } = {}) => {
      const attrMap = new Map(Object.entries(attrs));
      if (id) attrMap.set('id', id);
      const listeners = new Map();
      const cls = new Set();
      let htmlStr = '';
      const el = {
        tagName: tag.toUpperCase(),
        id,
        value: '',
        checked: false,
        disabled: false,
        open: false,
        textContent: '',
        style: {
          setProperty(k, v) {
            this[k] = v;
          }
        },
        isConnected: true,
        classList: {
          add: (...xs) => xs.forEach(x => cls.add(x)),
          remove: (...xs) => xs.forEach(x => cls.delete(x)),
          toggle: (x, f) => (f === undefined ? (cls.has(x) ? cls.delete(x) : cls.add(x)) : f ? cls.add(x) : cls.delete(x)),
          contains: x => cls.has(x)
        },
        getAttribute: k => (attrMap.has(k) ? attrMap.get(k) : null),
        setAttribute: (k, v) => attrMap.set(k, String(v)),
        addEventListener: (t, fn) => {
          if (!listeners.has(t)) listeners.set(t, []);
          listeners.get(t).push(fn);
        },
        dispatch: (t, ev = {}) => Promise.all((listeners.get(t) || []).map(fn => fn({ target: el, preventDefault() {}, ...ev }))),
        closest: sel => (sel === '[data-aa-action]' && attrMap.has('data-aa-action') ? el : null),
        contains: () => false,
        remove: () => {
          el.isConnected = false;
        },
        focus() {},
        scrollIntoView() {}
      };
      Object.defineProperty(el, 'innerHTML', {
        get: () => htmlStr,
        set: v => {
          htmlStr = String(v);
        }
      });
      return el;
    };
    const getById = sel => {
      const id = sel.startsWith('#') ? sel.slice(1) : sel;
      if (!byId.has(id)) byId.set(id, makeEl('div', { id }));
      return byId.get(id);
    };
    const fakeDoc = {
      defaultView: { addEventListener() {}, removeEventListener() {} },
      activeElement: null,
      getElementById: id => mounted.get(id) || null,
      createElement: tag => {
        const node = makeEl(tag);
        node.querySelector = sel => (sel.startsWith('#') ? getById(sel) : null);
        node.querySelectorAll = () => [];
        return node;
      },
      documentElement: {
        appendChild: node => {
          overlayNode = node;
          if (node.id) mounted.set(node.id, node);
        }
      }
    };
    const storeMap = new Map([
      [
        'anti_archaic_helper_update_cache_v4',
        JSON.stringify({ checkedAt: Date.now(), result: { status: 'up-to-date', hasUpdate: false, currentVersion: mod.SCRIPT_VERSION } })
      ]
    ]);
    const storage = {
      getItem: k => (storeMap.has(k) ? storeMap.get(k) : null),
      setItem: (k, v) => storeMap.set(k, String(v)),
      removeItem: k => storeMap.delete(k)
    };
    const toasts = [];
    const prevDoc = globalThis.document;
    globalThis.document = fakeDoc;
    let rt = null;
    try {
      rt = mod.initTavernHelper({
        hasTavernHelper: true,
        localStorage: storage,
        tavern_events: { MESSAGE_RECEIVED: 'msg_recv', MESSAGE_SWIPED: 'msg_swiped', CHAT_CHANGED: 'chat_changed' },
        eventOn: () => ({ stop() {} }),
        toastr: {
          info: m => toasts.push({ level: 'info', msg: String(m) }),
          success: m => toasts.push({ level: 'success', msg: String(m) }),
          warning: m => toasts.push({ level: 'warning', msg: String(m) }),
          error: m => toasts.push({ level: 'error', msg: String(m) })
        }
      });
      rt.setConfig({
        customRules: [
          { id: 'c_both', name: '[AI] 阵子→一阵', find: '/(?<=待)阵子(?=也)/g', replace: '一阵', isRegex: true, enabled: true },
          { id: 'c_both_dup', name: '[AI] 阵子→一阵', find: '/(?<=这)阵子(?=很)/g', replace: '一阵', isRegex: true, enabled: true },
          { id: 'c_lb', name: '[AI] 仅「拿我」后：开涮→打趣', find: '/(?<=拿我)开涮/g', replace: '打趣', isRegex: true, enabled: true },
          { id: 'c_la', name: '[AI] 仅「吧你」前：瞎扯→胡说', find: '/瞎扯(?=吧你)/g', replace: '胡说', isRegex: true, enabled: true },
          { id: 'c_local_name', name: '[AI] 「他麻利地」局部修正：麻利→利落', find: '/(?<=[（(])麻利(?=[）)])/g', replace: '利落', isRegex: true, enabled: true },
          { id: 'c_esc_lit', name: '转义点号字面词', find: '/(?<=A)foo\\.bar(?=B)/g', replace: 'baz', isRegex: true, enabled: true },
          { id: 'c_dis_whole', name: '[AI] 瞧见→看见', find: '瞧见', replace: '看见', isRegex: false, enabled: false },
          { id: 'c_dis_narrow', name: '[AI] 瞧见→看见', find: '/(?<=夜)瞧见(?=绿)/g', replace: '看见', isRegex: true, enabled: true },
          { id: 'c_conflict_whole', name: '[AI] 行装→行李', find: '行装', replace: '行李', isRegex: false, enabled: true },
          { id: 'c_conflict_narrow', name: '[AI] 行装→包裹', find: '/(?<=拾)行装(?=拔)/g', replace: '包裹', isRegex: true, enabled: true },
          { id: 'c_single_char', name: '[AI] 晃→过', find: '/(?<=一)晃(?=而)/g', replace: '过', isRegex: true, enabled: true },
          { id: 'c_empty_rep', name: '[AI] 便自→空', find: '/(?<=他)便自(?=走)/g', replace: '', isRegex: true, enabled: true },
          { id: 'c_ws_rep', name: '纯空白替换', find: '/(?<=他)甚是(?=好)/g', replace: '   ', isRegex: true, enabled: true },
          { id: 'c_cls_trap', name: '字符类含括号陷阱', find: '/(?<=[a)核心(?=b])/g', replace: '替换', isRegex: true, enabled: true },
          { id: 'c_neg_lb', name: '排除老老板', find: '/(?<!老)老板/g', replace: '店主', isRegex: true, enabled: true },
          { id: 'c_complex', name: '复杂正则', find: '/(?<=这)家伙\\d+/g', replace: '人', isRegex: true, enabled: true },
          { id: 'c_flags', name: '带标志正则', find: '/(?<=a)foo(?=b)/gi', replace: 'bar', isRegex: true, enabled: true }
        ]
      });
      rt.openPanel('custom');
      const clickAction = (action, attrs = {}) =>
        overlayNode.dispatch('click', {
          target: makeEl('button', { attrs: { 'data-aa-action': action, ...attrs } })
        });

      // 展开 [AI] 阵子→一阵 分组并校验嵌套卡片的「转整词」按钮
      await clickAction('toggle-ai-group', { 'data-aa-gkey': `${encodeURIComponent('阵子')}|${encodeURIComponent('一阵')}` });
      const listHtml0 = getById('#aa-custom-list').innerHTML;
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_both"'), true, '展开 [AI] 分组后的嵌套双边窄环视应渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_lb"'), true, '仅后顾窄环视应渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_la"'), true, '仅前瞻窄环视应渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_local_name"'), true, '字符类标点环视 /(?<=[（(])麻利(?=[）)])/g 应正常识别并渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_esc_lit"'), true, '含转义字面点号的窄环视应正常识别并渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_conflict_narrow"'), true, '双边窄环视应渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_single_char"'), false, '单字窄环视不得渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_empty_rep"'), false, '空删窄环视不得渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_ws_rep"'), false, '纯空白替换串不得渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_cls_trap"'), false, '环视字符类内部含 ) 与 (?= 不得误识别为核心词');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_neg_lb"'), false, '负向排除环视不得渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_complex"'), false, '含正则元字符的规则不得渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_flags"'), false, '带非 g 标志的正则不得渲染「转整词」按钮');
      assert.strictEqual(listHtml0.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_conflict_whole"'), false, '已是字面量整词不得渲染「转整词」按钮');

      // 1) 双边窄环视一键转整词，同时测试若正处于编辑态会自动重置表单避免误覆盖
      await clickAction('custom-edit', { 'data-aa-id': 'c_both' });
      assert.strictEqual(getById('#aa-cf-find').value, '/(?<=待)阵子(?=也)/g');
      await clickAction('custom-narrow-to-whole', { 'data-aa-id': 'c_both' });
      const rBoth = rt.getConfig().customRules.find(r => r.id === 'c_both');
      assert.strictEqual(rBoth.isRegex, false);
      assert.strictEqual(rBoth.find, '阵子');
      assert.strictEqual(rBoth.replace, '一阵');
      assert.strictEqual(rBoth.name, '[AI] 阵子→一阵');
      assert.strictEqual(getById('#aa-cf-find').value, '', '正在编辑该条时点转整词应自动重置编辑表单');
      assert.strictEqual(getById('#aa-custom-list').innerHTML.includes('data-aa-action="custom-narrow-to-whole" data-aa-id="c_both"'), false, '转为整词后按钮应单向消失');

      // 2) 同方案第二条相同替换的窄环视再点转整词 -> 自动合并去重；已有禁用同整词时保留其禁用态并提示清理
      await clickAction('custom-narrow-to-whole', { 'data-aa-id': 'c_both_dup' });
      assert.strictEqual(rt.getConfig().customRules.some(r => r.id === 'c_both_dup'), false, '同方案已有相同整词时应自动合并删除多余窄环视');
      assert.ok(toasts.some(t => t.level === 'info' && t.msg.includes('自动合并去重')));

      await clickAction('custom-narrow-to-whole', { 'data-aa-id': 'c_dis_narrow' });
      assert.strictEqual(rt.getConfig().customRules.some(r => r.id === 'c_dis_narrow'), false, '已有已禁用相同整词时应清理多余窄环视');
      const rDisWhole = rt.getConfig().customRules.find(r => r.id === 'c_dis_whole');
      assert.strictEqual(rDisWhole && rDisWhole.enabled, false, '合并去重时不得强行改写已有整词的禁用状态');
      assert.ok(toasts.some(t => t.level === 'info' && t.msg.includes('当前已禁用')));

      // 3) 单边环视、字符类环视与转义字面词转整词，并自动清理「仅…前后 / 局部修正」前缀名
      await clickAction('custom-narrow-to-whole', { 'data-aa-id': 'c_lb' });
      await clickAction('custom-narrow-to-whole', { 'data-aa-id': 'c_la' });
      await clickAction('custom-narrow-to-whole', { 'data-aa-id': 'c_local_name' });
      await clickAction('custom-narrow-to-whole', { 'data-aa-id': 'c_esc_lit' });
      const rLb = rt.getConfig().customRules.find(r => r.id === 'c_lb');
      const rLa = rt.getConfig().customRules.find(r => r.id === 'c_la');
      const rLocal = rt.getConfig().customRules.find(r => r.id === 'c_local_name');
      const rEsc = rt.getConfig().customRules.find(r => r.id === 'c_esc_lit');
      assert.strictEqual(rLb.find, '开涮');
      assert.strictEqual(rLb.isRegex, false);
      assert.strictEqual(rLb.name, '[AI] 开涮→打趣');
      assert.strictEqual(rLa.find, '瞎扯');
      assert.strictEqual(rLa.isRegex, false);
      assert.strictEqual(rLa.name, '[AI] 瞎扯→胡说');
      assert.strictEqual(rLocal.find, '麻利');
      assert.strictEqual(rLocal.isRegex, false);
      assert.strictEqual(rLocal.name, '[AI] 麻利→利落');
      assert.strictEqual(rEsc.find, 'foo.bar');
      assert.strictEqual(rEsc.isRegex, false);

      // 4) 同方案存在同词不同替换的整词 -> 拒绝覆盖并弹出警告
      await clickAction('custom-narrow-to-whole', { 'data-aa-id': 'c_conflict_narrow' });
      const rConflict = rt.getConfig().customRules.find(r => r.id === 'c_conflict_narrow');
      assert.strictEqual(rConflict.isRegex, true, '撞同词不同替换整词时必须保留原窄环视');
      assert.strictEqual(rConflict.find, '/(?<=拾)行装(?=拔)/g');
      assert.ok(toasts.some(t => t.level === 'warning' && t.msg.includes('行装 → 行李')));
    } finally {
      if (rt) rt.destroy();
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  });

  test('28. AI 手动扫描后台运行与外部可拖拽悬浮胶囊（隐藏/显示/拖拽记忆/绿√淡出/取消/并发优先级/巡检静默失败）', async () => {
    const mod = await import(`${pathToFileURL(path.join(REPO_ROOT, 'dist', 'anti-archaic.js')).href}?t=${Date.now()}_capsule`);
    const prevDoc = globalThis.document;
    let rt = null;
    try {
      const mem = new Map();
      const store = {
        getItem: k => (mem.has(k) ? mem.get(k) : null),
        setItem: (k, v) => mem.set(k, String(v)),
        removeItem: k => mem.delete(k)
      };

      const winListeners = new Map();
      const mockWin = {
        innerWidth: 1200,
        innerHeight: 800,
        addEventListener: (ev, fn) => {
          if (!winListeners.has(ev)) winListeners.set(ev, []);
          winListeners.get(ev).push(fn);
        },
        removeEventListener: (ev, fn) => {
          const arr = winListeners.get(ev);
          if (!arr) return;
          const idx = arr.indexOf(fn);
          if (idx >= 0) arr.splice(idx, 1);
        },
        dispatch: (ev, payload = {}) => {
          for (const fn of [...(winListeners.get(ev) || [])]) fn({ preventDefault() {}, stopPropagation() {}, ...payload });
        }
      };

      const panelNodes = new Map();
      let tabButtons = [];
      let mountedPanel = null;
      let mountedCapsule = null;
      let mountedCapsuleStyle = null;
      const capsuleChildren = new Map();

      const makeMockNode = (tag, opts = {}) => {
        const listeners = new Map();
        const cls = new Set(opts.classes || []);
        const attrs = { ...(opts.attrs || {}) };
        let htmlVal = '';
        const styleObj = {
          display: '',
          left: '',
          top: '',
          setProperty(k, v) {
            this[k] = v;
          }
        };
        const node = {
          tagName: String(tag || 'div').toUpperCase(),
          id: opts.id || '',
          value: opts.value ?? '',
          checked: Boolean(opts.checked),
          disabled: false,
          textContent: opts.textContent || '',
          offsetWidth: 180,
          offsetHeight: 34,
          get innerHTML() {
            return htmlVal;
          },
          set innerHTML(v) {
            htmlVal = String(v || '');
            if (node.id === 'anti-archaic-helper-capsule') {
              for (const k of ['[data-aa-capsule-icon]', '[data-aa-capsule-text]', '[data-aa-capsule-extra]', '[data-aa-capsule-cancel]', '[data-aa-capsule-dismiss]']) {
                if (!capsuleChildren.has(k)) {
                  const childAttr = k.slice(1, -1);
                  capsuleChildren.set(k, makeMockNode(childAttr.includes('cancel') || childAttr.includes('dismiss') ? 'button' : 'span', { attrs: { [childAttr]: '' } }));
                }
              }
            }
          },
          style: styleObj,
          isConnected: true,
          getBoundingClientRect: () => ({ width: 180, height: 34, left: parseInt(styleObj.left, 10) || 0, top: parseInt(styleObj.top, 10) || 0 }),
          classList: {
            add: (...a) => a.forEach(x => cls.add(x)),
            remove: (...a) => a.forEach(x => cls.delete(x)),
            toggle: (x, f) => (f === undefined ? (cls.has(x) ? cls.delete(x) : cls.add(x)) : f ? cls.add(x) : cls.delete(x)),
            contains: x => cls.has(x)
          },
          getAttribute: k => (k in attrs ? attrs[k] : null),
          setAttribute: (k, v) => {
            attrs[k] = String(v);
          },
          closest: sel => {
            if (sel === '[data-aa-action]' && attrs['data-aa-action']) return node;
            if (sel === '[data-aa-tab]' && attrs['data-aa-tab']) return node;
            if (sel === '[data-aa-capsule-cancel]' && 'data-aa-capsule-cancel' in attrs) return node;
            if (sel === '[data-aa-capsule-dismiss]' && 'data-aa-capsule-dismiss' in attrs) return node;
            return null;
          },
          contains: el => el === node,
          querySelector: sel => {
            if (node.id === 'anti-archaic-helper-capsule') {
              return capsuleChildren.get(sel) || null;
            }
            if (sel.startsWith('#')) {
              if (!panelNodes.has(sel)) panelNodes.set(sel, makeMockNode('div', { id: sel.slice(1) }));
              return panelNodes.get(sel);
            }
            return null;
          },
          querySelectorAll: sel => {
            if (sel === '.aa-tab') return tabButtons;
            return [];
          },
          addEventListener: (ev, fn) => {
            if (!listeners.has(ev)) listeners.set(ev, []);
            listeners.get(ev).push(fn);
          },
          removeEventListener: () => {},
          dispatch: async (ev, payload = {}) => {
            const evObj = { preventDefault() {}, stopPropagation() {}, target: node, ...payload };
            for (const fn of [...(listeners.get(ev) || [])]) await fn(evObj);
          },
          remove: () => {
            node.isConnected = false;
            if (mountedPanel === node) mountedPanel = null;
            if (mountedCapsule === node) mountedCapsule = null;
            if (mountedCapsuleStyle === node) mountedCapsuleStyle = null;
          }
        };
        return node;
      };

      tabButtons = ['general', 'ai', 'mistake', 'builtin', 'custom', 'io'].map(tab =>
        makeMockNode('button', { classes: ['aa-tab'], attrs: { 'data-aa-tab': tab } })
      );

      const getPanelEl = sel => {
        if (!panelNodes.has(sel)) panelNodes.set(sel, makeMockNode('div', { id: sel.slice(1) }));
        return panelNodes.get(sel);
      };

      globalThis.document = {
        activeElement: null,
        defaultView: mockWin,
        getElementById: id => {
          if (id === 'anti-archaic-helper-modal') return mountedPanel;
          if (id === 'anti-archaic-helper-capsule') return mountedCapsule;
          if (id === 'anti-archaic-helper-capsule-style') return mountedCapsuleStyle;
          return null;
        },
        querySelectorAll: () => [],
        createElement: tag => makeMockNode(tag),
        documentElement: {
          appendChild: n => {
            n.isConnected = true;
            if (n.id === 'anti-archaic-helper-modal') mountedPanel = n;
            else if (n.id === 'anti-archaic-helper-capsule') mountedCapsule = n;
            else if (n.id === 'anti-archaic-helper-capsule-style') mountedCapsuleStyle = n;
          }
        }
      };

      const eventMap = new Map();
      const pendingCalls = [];
      const stoppedIds = [];
      const chatMsgs = new Map([
        [5, { message_id: 5, role: 'assistant', message: '他踏入客栈，那驿车停在门前，掌柜缓步踱来，又见旧驿车缓缓驶过。' }]
      ]);
      let delayGetChatResolve = null;
      let delayNextGetChat = false;

      rt = mod.initTavernHelper({
        hasTavernHelper: true,
        localStorage: store,
        bgPatrolDebounceMs: 5,
        bgPatrolMinChars: 5,
        capsuleDoneDurationMs: 45,
        capsuleErrorDurationMs: 45,
        capsuleFadeOutMs: 25,
        tavern_events: {
          MESSAGE_RECEIVED: 'm_recv',
          MESSAGE_SWIPED: 'm_swiped',
          CHAT_CHANGED: 'c_chg'
        },
        eventOn: (ev, fn) => {
          if (!eventMap.has(ev)) eventMap.set(ev, []);
          eventMap.get(ev).push(fn);
          return { stop() {} };
        },
        getLastMessageId: () => 5,
        getChatMessages: range => {
          if (delayNextGetChat) {
            delayNextGetChat = false;
            return new Promise(resolve => {
              delayGetChatResolve = resolve;
            });
          }
          if (typeof range === 'number') return chatMsgs.has(range) ? [chatMsgs.get(range)] : [];
          return Array.from(chatMsgs.values());
        },
        setChatMessages: async () => {},
        generateRaw: opts =>
          new Promise((resolve, reject) => {
            pendingCalls.push({ opts, resolve, reject });
          }),
        stopGenerationById: id => stoppedIds.push(id),
        toastr: { info() {}, success() {}, warning() {}, error() {} }
      });

      // 1) 未运行时胶囊不显示；取楼准备期关闭面板后早退（no-latest）绝不得卡死胶囊
      assert.strictEqual(rt.getCapsuleState().visible, false, '未运行时外部胶囊绝不显示');
      assert.strictEqual(rt.getCapsuleState().mode, 'idle');

      rt.openPanel('ai');
      const clickPanel = action =>
        mountedPanel.dispatch('click', { target: makeMockNode('button', { attrs: { 'data-aa-action': action } }) });

      delayNextGetChat = true;
      const earlyExitPromise = clickPanel('ai-scan-latest');
      await new Promise(r => setTimeout(r, 10));
      await clickPanel('close');
      assert.strictEqual(rt.getCapsuleState().visible, false, '尚未正式发出 AI 请求前关面板不得提前亮胶囊');
      assert.strictEqual(typeof delayGetChatResolve, 'function');
      delayGetChatResolve([]);
      await earlyExitPromise;
      assert.strictEqual(rt.getManualScanState().running, false, '取楼早退后 running 必须复位');
      assert.strictEqual(rt.getCapsuleState().visible, false, '取楼早退后胶囊绝不得永久卡死转圈');
      assert.strictEqual(rt.getCapsuleState().mode, 'idle');

      // 2) 打开面板启动手动扫描：面板打开期间胶囊必须隐藏；关闭面板后不中断，胶囊立刻现身
      rt.openPanel('ai');

      const scan1Promise = clickPanel('ai-scan-latest');
      await new Promise(r => setTimeout(r, 15));
      assert.strictEqual(rt.getManualScanState().running, true, '手动扫描应已进入运行态');
      assert.strictEqual(rt.getCapsuleState().visible, false, '面板打开期间外部胶囊必须保持隐藏');
      assert.strictEqual(getPanelEl('#aa-tab-scan-cnt').textContent, '扫描中', 'AI 调教 Tab 应显示运行中角标');
      assert.strictEqual(getPanelEl('#aa-scan-source').disabled, true, '后台扫描运行中正文输入框应锁定防止误改');

      await clickPanel('close');
      assert.strictEqual(rt.getManualScanState().running, true, '关面板后手动扫描不得中断');
      assert.strictEqual(stoppedIds.length, 0, '关面板绝不得调用 stopGenerationById');
      assert.strictEqual(rt.getCapsuleState().visible, true, '关面板后外部胶囊应立即显示');
      assert.strictEqual(rt.getCapsuleState().mode, 'running');
      assert.strictEqual(rt.getCapsuleState().taskType, 'manual-scan');
      assert.ok(capsuleChildren.get('[data-aa-capsule-icon]').innerHTML.includes('aa-cap-spinner'), '运行中应显示转圈圆盘');
      assert.strictEqual(capsuleChildren.get('[data-aa-capsule-cancel]').style.display, '', '运行中应显示右侧取消按钮');

      // 3) 玩家使用 pointer 主路径拖动胶囊到新坐标 (316, 256)，且故意在拖动未松手期间让任务完成变绿✓：绝不得被拉回旧位置！
      assert.ok(mountedCapsule, '胶囊节点应已挂载');
      await mountedCapsule.dispatch('pointerdown', { type: 'pointerdown', pointerId: 1, button: 0, clientX: 20, clientY: 60, target: mountedCapsule });
      mockWin.dispatch('pointermove', { type: 'pointermove', pointerId: 1, clientX: 320, clientY: 260 });
      assert.deepStrictEqual(rt.getCapsuleState().position, { left: 316, top: 256 }, 'pointermove 应实时将胶囊移动至新坐标');

      // 4) 拖动未松手瞬间完成后台扫描：胶囊必须在拖动位置 (316, 256) 变绿✓且绝不弹回旧位置
      const scanCall1 = pendingCalls.shift();
      scanCall1.resolve('[{"word":"驿车","replace":"四轮马车","context":"那驿车停在门前","narrow":false,"reason":"中式旧词"}]');
      await scan1Promise;

      assert.deepStrictEqual(rt.getCapsuleState().position, { left: 316, top: 256 }, '拖动未松手期间任务完成变绿✓绝不得弹回旧坐标');
      mockWin.dispatch('pointerup', { type: 'pointerup', pointerId: 1, clientX: 320, clientY: 260 });
      const movedPos = rt.getCapsuleState().position;
      assert.deepStrictEqual(movedPos, { left: 316, top: 256 }, '松手后应保持在拖动目标坐标');
      assert.deepStrictEqual(JSON.parse(store.getItem('anti_archaic_capsule_pos_v1')), { left: 316, top: 256 }, '拖拽松手后应持久化新坐标');
      // 拖拽松手后紧随的合成 click 必须被 350ms 防误触吞掉，不得误开面板
      await mountedCapsule.dispatch('click', { target: mountedCapsule });
      assert.strictEqual(mountedPanel, null, '拖拽松手后立即触发的合成 click 不得误开设置面板');

      const doneState = rt.getCapsuleState();
      assert.strictEqual(doneState.mode, 'done', '运行完毕胶囊应切为绿色√完成态');
      assert.strictEqual(doneState.sticky, true, '扫出待处理候选时完成态应常驻不自动消失');
      assert.deepStrictEqual(doneState.position, { left: 316, top: 256 }, '完成态必须保持在玩家移动后的新位置');
      assert.ok(capsuleChildren.get('[data-aa-capsule-icon]').innerHTML.includes('aa-cap-check'), '完成态左侧应渲染绿色√');
      assert.strictEqual(capsuleChildren.get('[data-aa-capsule-cancel]').style.display, 'none', '完成态应隐藏取消按钮');
      assert.strictEqual(capsuleChildren.get('[data-aa-capsule-dismiss]').style.display, 'inline-flex', '完成态应显示关闭×按钮');

      await new Promise(r => setTimeout(r, 95));
      assert.strictEqual(rt.getCapsuleState().mode, 'done', '有待处理候选时超过自动淡出时长仍须常驻不消失');
      assert.strictEqual(rt.getCapsuleState().visible, true);

      // 点右侧×手动关闭常驻胶囊 -> 原地淡出消失
      await mountedCapsule.dispatch('click', { target: capsuleChildren.get('[data-aa-capsule-dismiss]') });
      await new Promise(r => setTimeout(r, 40));
      assert.strictEqual(rt.getCapsuleState().mode, 'idle', '点击右侧×后常驻胶囊应淡出消失');
      assert.strictEqual(rt.getCapsuleState().visible, false);
      assert.deepStrictEqual(rt.getCapsuleState().position, { left: 316, top: 256 }, '淡出消失期间不得跳回默认位置');

      // 4B) 无漏网词（0 候选）完成态：不常驻，等待 doneDurationMs 后自动原地淡出消失
      rt.openPanel('ai');
      const scanZeroPromise = clickPanel('ai-scan-latest');
      await new Promise(r => setTimeout(r, 15));
      await clickPanel('close');
      assert.strictEqual(pendingCalls.length, 1);
      pendingCalls.shift().resolve('[]');
      await scanZeroPromise;
      assert.strictEqual(rt.getCapsuleState().mode, 'done');
      assert.strictEqual(rt.getCapsuleState().sticky, false, '0 漏网词完成态不应常驻，应按 5s 定时自动淡出');
      await new Promise(r => setTimeout(r, 95));
      assert.strictEqual(rt.getCapsuleState().mode, 'idle', '无待处理项完成态超时后应自动淡出消失');
      assert.deepStrictEqual(rt.getCapsuleState().position, { left: 316, top: 256 }, '自动淡出仍应保持在移动后的新位置');

      // 重新扫出 1 条候选供步骤 5 验证面板恢复
      rt.openPanel('ai');
      const scanRestorePromise = clickPanel('ai-scan-latest');
      await new Promise(r => setTimeout(r, 15));
      await clickPanel('close');
      assert.strictEqual(pendingCalls.length, 1);
      pendingCalls.shift().resolve('[{"word":"驿车","replace":"四轮马车","context":"那驿车停在门前","narrow":false,"reason":"中式旧词"}]');
      await scanRestorePromise;
      assert.strictEqual(rt.getCapsuleState().sticky, true);

      // 5) 重开面板：自动恢复原文、候选列表、调试详情与 Tab 角标，且切换选项重算命中数精准变化（防 || 1 假阳性）
      panelNodes.clear();
      rt.openPanel('general');
      assert.strictEqual(getPanelEl('#aa-tab-scan-cnt').textContent, '1', 'AI 调教 Tab 应展示待处理候选数量角标');
      assert.strictEqual(
        getPanelEl('#aa-scan-source').value,
        '他踏入客栈，那驿车停在门前，掌柜缓步踱来，又见旧驿车缓缓驶过。',
        '重开面板必须回填原正文，防止切换窄环视时命中数掉为 0'
      );
      assert.ok(getPanelEl('#aa-scan-results').innerHTML.includes('驿车'), '重开面板应保留后台扫出的候选列表');
      assert.ok(getPanelEl('#aa-scan-results').innerHTML.includes('命中 2 处'), '原正文出现 2 处驿车时整词应精确显示命中 2 处');
      assert.strictEqual(getPanelEl('#aa-scan-debug-details').style.display, 'block', '重开面板应恢复调试详情');

      const optIds = (getPanelEl('#aa-scan-results').innerHTML.match(/<option value="([^"]+)"/g) || []).map(s => s.match(/value="([^"]+)"/)[1]);
      assert.strictEqual(optIds.includes('both-lookaround'), true, '候选卡片应包含 both-lookaround 最窄环视选项');
      const optSel = makeMockNode('select', { classes: ['aa-scan-opt-select'], attrs: { 'data-aa-scan-idx': '0' }, value: 'both-lookaround' });
      await getPanelEl('#aa-scan-results').dispatch('change', { target: optSel });
      assert.ok(getPanelEl('#aa-scan-results').innerHTML.includes('命中 1 处'), '切为最窄环视后应从 2 处精准降为 1 处（真实基于回填正文重算）');
      const optSelBack = makeMockNode('select', { classes: ['aa-scan-opt-select'], attrs: { 'data-aa-scan-idx': '0' }, value: 'direct-word' });
      await getPanelEl('#aa-scan-results').dispatch('change', { target: optSelBack });
      assert.ok(getPanelEl('#aa-scan-results').innerHTML.includes('命中 2 处'), '切回整词后应精准恢复为命中 2 处');

      // 6) 再次发起扫描并关闭面板：应直接在记忆坐标 (316, 256) 显示；点击胶囊本体打开面板并精准跳转到 AI 调教 Tab，同时立即隐藏胶囊
      const scan2Promise = clickPanel('ai-scan-latest');
      await new Promise(r => setTimeout(r, 15));
      assert.strictEqual(getPanelEl('#aa-btn-scan-apply').disabled, true, '后台扫描运行期间入库按钮必须保持禁用防覆盖竞态');
      await clickPanel('close');
      assert.deepStrictEqual(rt.getCapsuleState().position, { left: 316, top: 256 }, '下次显示应直接出现在玩家上次移动后的位置');
      await mountedCapsule.dispatch('click', { target: mountedCapsule });
      assert.ok(mountedPanel && mountedPanel.isConnected, '点击胶囊本体应自动打开设置面板');
      assert.strictEqual(
        tabButtons.find(b => b.getAttribute('data-aa-tab') === 'ai').classList.contains('active'),
        true,
        '点击手动扫描胶囊本体必须精准激活「AI 调教」Tab'
      );
      assert.strictEqual(rt.getCapsuleState().visible, false, '打开面板时胶囊必须立刻隐藏');

      // 6A) 拖拽中途通过外部入口打开面板，必须彻底清理拖拽监听，后续 pointermove/pointerup 绝不得脏写坐标
      await clickPanel('close');
      await mountedCapsule.dispatch('pointerdown', { type: 'pointerdown', pointerId: 2, button: 0, clientX: 320, clientY: 260, target: mountedCapsule });
      mockWin.dispatch('pointermove', { type: 'pointermove', pointerId: 2, clientX: 520, clientY: 460 });
      rt.openPanel('general');
      assert.strictEqual(rt.getCapsuleState().visible, false);
      mockWin.dispatch('pointermove', { type: 'pointermove', pointerId: 2, clientX: 700, clientY: 600 });
      mockWin.dispatch('pointerup', { type: 'pointerup', pointerId: 2, clientX: 700, clientY: 600 });
      assert.deepStrictEqual(JSON.parse(store.getItem('anti_archaic_capsule_pos_v1')), { left: 316, top: 256 }, '拖拽中途打开面板必须中止拖拽并解绑监听，不得脏写持久化坐标');

      // 再关面板后点右侧「取消」：真中止请求并收起胶囊
      await clickPanel('close');
      assert.strictEqual(rt.getCapsuleState().visible, true);
      const stoppedBeforeCapCancel = stoppedIds.length;
      const cancelBtn = capsuleChildren.get('[data-aa-capsule-cancel]');
      await mountedCapsule.dispatch('click', { target: cancelBtn });
      assert.strictEqual(stoppedIds.length, stoppedBeforeCapCancel + 1, '点击胶囊右侧取消应真中止宿主请求');
      assert.strictEqual(rt.getManualScanState().running, false);
      assert.strictEqual(pendingCalls.length, 1, 'pendingCalls 必须精确存在 1 个在途扫描请求');
      const scanCall2 = pendingCalls.shift();
      scanCall2.resolve('[]');
      await scan2Promise;
      await new Promise(r => setTimeout(r, 40));
      assert.strictEqual(rt.getCapsuleState().mode, 'idle');

      // 6B) reset-all 必须中止在途手动扫描、清空旧候选与角标并收起胶囊
      rt.openPanel('ai');
      const scanResetPromise = clickPanel('ai-scan-latest');
      await new Promise(r => setTimeout(r, 15));
      assert.strictEqual(rt.getManualScanState().running, true);
      const resetBtn = makeMockNode('button', { attrs: { 'data-aa-action': 'reset-all' }, textContent: '恢复出厂默认设置' });
      await mountedPanel.dispatch('click', { target: resetBtn });
      await mountedPanel.dispatch('click', { target: resetBtn });
      assert.strictEqual(rt.getManualScanState().running, false, 'reset-all 必须中止在途手动扫描');
      assert.strictEqual(rt.getManualScanState().candidatesCount, 0, 'reset-all 必须清空缓存的手动扫描候选');
      assert.strictEqual(rt.getManualScanState().sourceText, '', 'reset-all 必须清空缓存的扫描正文');
      assert.strictEqual(pendingCalls.length, 1);
      pendingCalls.shift().resolve('[]');
      await scanResetPromise;
      await clickPanel('close');
      assert.strictEqual(rt.getCapsuleState().visible, false, 'reset-all 后关闭面板不得亮起胶囊');

      // 7) 并发优先级（AI 挑选 + 后台巡检）与后台巡检静默失败不亮红✕
      mod.saveScannerSettings({ mode: 'tavern', autoPatrolEnabled: true }, store);
      mod.savePatrolPool([{ id: 'p_cap_1', sourceWord: '驿车', sourceReplace: '马车', find: '驿车', isRegex: false, snippet: '那驿车停在门前', n: 1 }], store);
      rt.openPanel('custom');
      const revPromise = clickPanel('quarantine-ai-review');
      await new Promise(r => setTimeout(r, 15));
      await clickPanel('close');
      // 触发后台巡检并行入场
      for (const fn of eventMap.get('m_recv') || []) await fn(5);
      await new Promise(r => setTimeout(r, 20));
      assert.strictEqual(rt.getQuarantineReviewState().running, true);
      assert.strictEqual(rt.getBgPatrolState().inFlight, true);
      assert.strictEqual(rt.getCapsuleState().taskType, 'quarantine-review', '并发时胶囊应优先展示用户主动发起的 AI 挑选');
      assert.strictEqual(capsuleChildren.get('[data-aa-capsule-extra]').textContent, '+1', '存在第二个后台任务时应展示 +1 轻提示');

      // 取消高优 AI 挑选 -> 无缝切到后台巡检继续转圈
      await mountedCapsule.dispatch('click', { target: cancelBtn });
      assert.strictEqual(rt.getQuarantineReviewState().running, false);
      assert.strictEqual(rt.getCapsuleState().visible, true, '取消高优任务后，剩余后台巡检应无缝接管胶囊');
      assert.strictEqual(rt.getCapsuleState().taskType, 'bg-patrol');
      const revCall = pendingCalls.shift();
      if (revCall) revCall.resolve('[]');
      await revPromise;

      // 让后台巡检抛错 -> 必须静默收起，绝不亮红✕
      const patrolCall = pendingCalls.shift();
      patrolCall.reject(new Error('network boom'));
      await new Promise(r => setTimeout(r, 10));
      assert.notStrictEqual(rt.getCapsuleState().mode, 'error', '后台自动巡检失败必须静默收起，不得亮红✕打扰');
      await new Promise(r => setTimeout(r, 40));
      assert.strictEqual(rt.getCapsuleState().mode, 'idle');

      // 8) 主动扫描失败 -> 亮红✕，停留后自动淡出消失
      rt.openPanel('ai');
      const scanErrPromise = clickPanel('ai-scan-latest');
      await new Promise(r => setTimeout(r, 15));
      await clickPanel('close');
      const errCall = pendingCalls.shift();
      errCall.reject(new Error('500 internal error'));
      await scanErrPromise;
      assert.strictEqual(rt.getCapsuleState().mode, 'error', '用户主动发起的扫描失败时胶囊应亮红✕');
      assert.ok(capsuleChildren.get('[data-aa-capsule-icon]').innerHTML.includes('aa-cap-err'));
      await new Promise(r => setTimeout(r, 95));
      assert.strictEqual(rt.getCapsuleState().mode, 'idle', '错误态超时后应自动淡出消失');

      // 8b) 设置页「运行状态胶囊」开关：关闭后运行中与完成态均不显示，重新开启后立即恢复
      rt.openPanel('settings');
      const capToggleEl = getPanelEl('#aa-capsule');
      assert.strictEqual(capToggleEl.checked, true, '运行状态胶囊默认应为开启');
      capToggleEl.checked = false;
      await capToggleEl.dispatch('change');
      assert.strictEqual(rt.getConfig().showCapsule, false, '取消勾选设置开关后 showCapsule 应持久化为 false');
      assert.strictEqual(rt.getCapsuleState().enabled, false);

      // 关闭胶囊后发起扫描并关面板：运行期间与完成后均不得显示胶囊
      const mutedScanPromise = clickPanel('ai-scan-latest');
      await new Promise(r => setTimeout(r, 15));
      await clickPanel('close');
      assert.strictEqual(rt.getCapsuleState().visible, false, '关闭运行状态胶囊开关后，运行中不得显示胶囊');
      assert.strictEqual(rt.getCapsuleState().mode, 'idle');

      // 运行途中通过设置页 UI checkbox 重新开启胶囊开关并关面板 -> 应立刻恢复显示运行态胶囊
      rt.openPanel('settings');
      const capToggleReopen = getPanelEl('#aa-capsule');
      assert.strictEqual(capToggleReopen.checked, false, '重开设置页时 checkbox 应反映关闭态');
      capToggleReopen.checked = true;
      await capToggleReopen.dispatch('change');
      assert.strictEqual(rt.getConfig().showCapsule, true);
      await clickPanel('close');
      assert.strictEqual(rt.getCapsuleState().enabled, true);
      assert.strictEqual(rt.getCapsuleState().visible, true, '通过设置页 checkbox 重新开启后，关面板应立即显示运行中的胶囊');
      assert.strictEqual(rt.getCapsuleState().mode, 'running');

      // 再次通过 API（模拟跨标签页/外部同步）在面板关闭且胶囊可见时直接关闭开关 -> 应立刻隐藏，任务完成也不弹绿✓
      rt.setConfig({ showCapsule: false });
      assert.strictEqual(rt.getCapsuleState().visible, false, '运行中关闭胶囊开关应立即隐藏胶囊');
      const mutedCall = pendingCalls.shift();
      mutedCall.resolve(JSON.stringify([{ word: '驿车', replace: '马车', context: '那驿车停在门前', narrow: true }]));
      await mutedScanPromise;
      assert.strictEqual(rt.getCapsuleState().visible, false, '关闭胶囊开关后任务完成也不得弹出绿✓胶囊');
      assert.strictEqual(rt.getCapsuleState().mode, 'idle');

      // 配置导入差异预览应识别 showCapsule 变化
      const capDiffPreview = mod.previewImportConfigData(
        JSON.stringify({ schema: mod.CONFIG_SCHEMA, config: { showCapsule: true } }),
        rt.getConfig()
      );
      assert.ok(
        capDiffPreview.flagChanges.some(f => f.key === 'showCapsule' && f.from === false && f.to === true),
        '导入差异预览应准确识别 showCapsule 开关变更'
      );

      // 9) destroy 彻底清理胶囊节点
      rt.destroy();
      assert.strictEqual(mountedCapsule, null, 'destroy() 必须彻底移除外部胶囊节点');
      assert.strictEqual(mountedCapsuleStyle, null, 'destroy() 必须彻底移除胶囊样式节点');
    } finally {
      if (rt) rt.destroy();
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  });
}

module.exports = registerTests;

if (require.main === module) {
  runSuiteList([registerTests], process.argv[2] || '');
}
