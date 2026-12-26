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
        useTavernProxy: true,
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

    const r2 = await mod.requestAiArchaicScan({
      env: mockEnv,
      settings: {
        mode: 'custom',
        apiUrl: 'https://api.deepseek.com/v1/chat/completions',
        apiKey: 'sk-proxy-test',
        model: 'deepseek-chat',
        useTavernProxy: true
      },
      messages: scanMsgs
    });
    assert.strictEqual(r2.via, 'tavern-custom-api');
    assert.deepStrictEqual(genCalls[2].custom_api, {
      source: 'openai',
      apiurl: 'https://api.deepseek.com/v1',
      key: 'sk-proxy-test',
      model: 'deepseek-chat'
    });

    let directFetchArgs = null;
    const r3 = await mod.requestAiArchaicScan({
      env: {},
      settings: {
        mode: 'custom',
        apiUrl: 'https://api.deepseek.com',
        apiKey: 'sk-direct-test',
        model: 'deepseek-chat',
        useTavernProxy: false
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

    // HTTP 401 报错响应体包含密钥时必须脱敏；CORS 网络异常应给出明确提示
    await assert.rejects(
      mod.requestAiArchaicScan({
        env: {},
        settings: { mode: 'custom', apiUrl: 'https://api.deepseek.com/v1', apiKey: 'sk-leak99999', model: 'm1', useTavernProxy: false },
        messages: scanMsgs,
        fetchImpl: async () => ({ ok: false, status: 401, text: async () => 'Invalid Bearer sk-leak99999 token' })
      }),
      err => err && err.message.includes('HTTP 401') && !err.message.includes('sk-leak99999')
    );
    await assert.rejects(
      mod.requestAiArchaicScan({
        env: {},
        settings: { mode: 'custom', apiUrl: 'https://api.deepseek.com/v1', apiKey: 'sk-x', model: 'm1', useTavernProxy: false },
        messages: scanMsgs,
        fetchImpl: async () => { throw new TypeError('Failed to fetch'); }
      }),
      err => err && err.message.includes('CORS')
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
        checked: id === 'aa-scan-use-proxy',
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

      // 模拟第 2 次扫描挂起期间触发 Swipe，必须调用 stopGenerationById 且旧回调不污染候选区
      const pendingPromise = clickAction('ai-scan-latest');
      await new Promise(r => setTimeout(r, 10));
      for (const fn of eventMap.get('msg_swiped') || []) {
        await fn(3);
      }
      assert.ok(getById('#aa-scan-status').textContent.includes('Swipe'), 'Swipe 后应提示自动取消旧楼层扫描');
      assert.strictEqual(uiStoppedIds.length, 1, 'Swipe 取消时应同步通知宿主 stopGenerationById');
      if (resolvePendingScan) {
        resolvePendingScan('[{"word":"正逢","replace":"正好遇到","context":"正逢春雨","narrow":false}]');
      }
      await pendingPromise;
      assert.strictEqual(getById('#aa-scan-results').innerHTML.includes('正逢'), false, '被 Swipe 取消的旧扫描回调不得污染候选区');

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
}

module.exports = registerTests;

if (require.main === module) {
  runSuiteList([registerTests], process.argv[2] || '');
}
