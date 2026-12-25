/**
 * 工具脚本自动化单元测试与端到端集成测试（零外部依赖，使用 Node 内置模块）
 * 运行：node test-scripts.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { buildTavernHelper } = require('./build-tavern-helper');

const { loadRuleFiles, validateRules } = require('./rules-common');
const {
  assertSafeRuleFileName,
  getEffectiveState,
  saveLocalOverride,
  restoreSingleRule,
  toggleRuleRemoved,
  resolveRuleConflict,
  exportSharePatch,
  previewImportPatch,
  applyImportPatch,
  previewNewRule,
  createNewRule
} = require('./local-store');
const {
  readCardFromBuffer,
  writeCardToBuffer,
  deployToCardBuffer,
  removeFromCardBuffer,
  backupFile,
  expandPatternToSamples,
  buildBranchPatchOptions,
  analyzeMistakes,
  applyRuleFixes
} = require('./card-lib');
const { createServer } = require('./card-studio');

const REPO_ROOT = __dirname;
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function makeSyntheticPng(textChunks = [], includeIend = true) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const parts = [PNG_SIG, makePngChunk('IHDR', ihdr), ...textChunks];
  if (includeIend) parts.push(makePngChunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(parts);
}

function makeRule(scriptName, findRegex, replaceString, id = crypto.randomUUID()) {
  return {
    id,
    scriptName,
    disabled: false,
    runOnEdit: true,
    findRegex,
    trimStrings: [],
    replaceString,
    placement: [2],
    substituteRegex: 0,
    minDepth: null,
    maxDepth: null,
    markdownOnly: true,
    promptOnly: true
  };
}

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anti-archaic-test-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function withTempDirAsync(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anti-archaic-test-'));
  try {
    return await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function setupMiniRepo(dir, extraRules = {}, cases = null) {
  const r1 = makeRule('杀大侠→骑士', '/大侠/g', '骑士', '11111111-1111-4111-8111-111111111111');
  const r2 = makeRule('杀江湖→大陆', '/江湖/g', '大陆', '22222222-2222-4222-8222-222222222222');
  fs.writeFileSync(path.join(dir, 'regex-杀大侠→骑士.json'), JSON.stringify(r1, null, 4) + '\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'regex-杀江湖→大陆.json'), JSON.stringify(r2, null, 4) + '\n', 'utf8');
  for (const [name, obj] of Object.entries(extraRules)) {
    fs.writeFileSync(path.join(dir, name), JSON.stringify(obj, null, 4) + '\n', 'utf8');
  }
  const defaultCases = cases || [
    ['大侠测试', '__ALL__', '那位大侠走遍江湖', '那位骑士走遍大陆'],
    ['单规则大侠', 'regex-杀大侠→骑士.json', '那位大侠', '那位骑士'],
    ['链式大侠江湖', ['regex-杀大侠→骑士.json', 'regex-杀江湖→大陆.json'], '大侠在江湖', '骑士在大陆']
  ];
  fs.writeFileSync(path.join(dir, 'test-cases.json'), JSON.stringify(defaultCases, null, 2) + '\n', 'utf8');
}

function httpRequest({ port, method = 'GET', reqPath = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      method,
      path: reqPath,
      headers
    }, res => {
      const chunks = [];
      res.on('data', d => chunks.push(d));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(text); } catch { /* non-json */ }
        resolve({ status: res.statusCode, headers: res.headers, text, json });
      });
    });
    req.on('error', reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

// ---------------------------------------------------------------------------
// 1. rules-common.js 边界与自触发校验
// ---------------------------------------------------------------------------
test('rules-common: 顶层 null/数组 JSON 归入 jsonErrors，自触发替换被拦截', () => {
  withTempDir(dir => {
    fs.writeFileSync(path.join(dir, 'regex-null.json'), 'null', 'utf8');
    fs.writeFileSync(path.join(dir, 'regex-arr.json'), '[]', 'utf8');
    fs.writeFileSync(
      path.join(dir, 'regex-自触发.json'),
      JSON.stringify(makeRule('杀剑→长剑', '/剑/g', '长剑'), null, 2),
      'utf8'
    );
    const { parsed, jsonErrors } = loadRuleFiles(dir);
    assert.strictEqual(jsonErrors.length, 2);
    assert.strictEqual(parsed.length, 1);

    const { errorsByFile } = validateRules(parsed);
    const errs = errorsByFile.get('regex-自触发.json') || [];
    assert.ok(errs.some(e => e.includes('二次命中')), `应拦截自触发，实际: ${errs.join('; ')}`);
  });
});

// ---------------------------------------------------------------------------
// 2. local-store.js 状态机、冲突一致性与安全门禁
// ---------------------------------------------------------------------------
test('local-store: 还原与恢复彻底回到 upstream，不污染导出，不阻塞未来上游升级', () => {
  withTempDir(dir => {
    setupMiniRepo(dir);
    const file = 'regex-杀大侠→骑士.json';

    // 先做本地覆盖
    saveLocalOverride(dir, file, { findRegex: '/(?<!假)大侠/g', replaceString: '游侠' });
    let st = getEffectiveState(dir);
    assert.strictEqual(st.ruleEntries.find(e => e.file === file).status, 'customized');

    // 一键还原默认 -> 必须回到 upstream，不再出现在分享补丁
    st = restoreSingleRule(dir, file);
    assert.strictEqual(st.ruleEntries.find(e => e.file === file).status, 'upstream');
    assert.strictEqual(exportSharePatch(dir).overrideCount, 0);

    // 模拟上游升级 V1 -> V2：已还原规则应直接生效 V2 且 0 冲突
    const rulePath = path.join(dir, file);
    const v2 = JSON.parse(fs.readFileSync(rulePath, 'utf8'));
    v2.findRegex = '/大侠|侠客/g';
    v2.replaceString = '剑士';
    fs.writeFileSync(rulePath, JSON.stringify(v2, null, 4), 'utf8');

    st = getEffectiveState(dir);
    const entryV2 = st.ruleEntries.find(e => e.file === file);
    assert.strictEqual(entryV2.status, 'upstream');
    assert.strictEqual(entryV2.obj.replaceString, '剑士');
    assert.strictEqual(st.conflicts.length, 0);

    // 本地屏蔽再恢复 -> 回到 upstream
    st = toggleRuleRemoved(dir, file, true);
    assert.strictEqual(st.ruleEntries.find(e => e.file === file).status, 'disabled');
    st = toggleRuleRemoved(dir, file, false);
    assert.strictEqual(st.ruleEntries.find(e => e.file === file).status, 'upstream');
  });
});

test('local-store: 禁用规则遇到上游更新时 conflicts 与 ruleEntries 状态一致为 conflict-disabled', () => {
  withTempDir(dir => {
    setupMiniRepo(dir);
    const file = 'regex-杀大侠→骑士.json';

    toggleRuleRemoved(dir, file, true);

    // 上游修改了同一条规则
    const rulePath = path.join(dir, file);
    const up = JSON.parse(fs.readFileSync(rulePath, 'utf8'));
    up.findRegex = '/大侠|少侠/g';
    fs.writeFileSync(rulePath, JSON.stringify(up, null, 4), 'utf8');

    const st = getEffectiveState(dir);
    assert.strictEqual(st.conflicts.length, 1);
    assert.strictEqual(st.conflicts[0].file, file);
    assert.strictEqual(st.ruleEntries.find(e => e.file === file).status, 'conflict-disabled');

    // 裁决 keep-local 后冲突消除但仍保持 disabled
    const resolved = resolveRuleConflict(dir, file, 'keep-local');
    assert.strictEqual(resolved.conflicts.length, 0);
    assert.strictEqual(resolved.ruleEntries.find(e => e.file === file).status, 'disabled');
  });
});

test('local-store: saveLocalOverride 传入 replaceString=undefined 不破坏 customRules', () => {
  withTempDir(dir => {
    setupMiniRepo(dir);
    const created = createNewRule(dir, {
      findRegex: '丹炉',
      replaceString: '炼金炉',
      scriptName: '杀丹炉→炼金炉',
      sampleInput: '桌上有丹炉',
      mode: 'local'
    });
    assert.strictEqual(created.ok, true);

    const st = saveLocalOverride(dir, created.file, { findRegex: '/丹炉|药炉/g' });
    const entry = st.ruleEntries.find(e => e.file === created.file);
    assert.strictEqual(entry.obj.replaceString, '炼金炉');
    assert.strictEqual(st.store.customRules[created.file].replaceString, '炼金炉');
  });
});

test('local-store: 路径穿越拦截、导入安全校验门禁与同内容 customRules 去重', () => {
  withTempDir(dir => {
    setupMiniRepo(dir);
    assert.throws(() => assertSafeRuleFileName(dir, '../evil.json'), /非法规则文件名/);
    assert.throws(() => assertSafeRuleFileName(dir, 'sub/regex-a.json'), /非法规则文件名/);

    // 含路径穿越的导入包必须被拦截
    assert.throws(() => previewImportPatch(dir, {
      schema: 'anti-archaic-patch-v1',
      overrides: {},
      customRules: { '../regex-evil.json': makeRule('坏', '/坏/g', '好') }
    }), /非法规则文件名/);

    // 含回归破坏的导入包必须被 applyImportPatch 阻止写入
    const brokenPatch = {
      schema: 'anti-archaic-patch-v1',
      overrides: {
        'regex-杀大侠→骑士.json': {
          scriptName: '杀大侠→骑士',
          current: { findRegex: '/大侠/g', replaceString: '破坏回归词' },
          disabledLocally: false
        }
      },
      customRules: {}
    };
    const prev = previewImportPatch(dir, brokenPatch);
    assert.strictEqual(prev.validation.ok, false);
    assert.ok(prev.validation.regressionFail > 0);
    assert.throws(() => applyImportPatch(dir, brokenPatch), /导入安全校验未通过/);

    // 相同自定义规则应识别为 identical 而非 conflict
    const created = createNewRule(dir, {
      findRegex: '玉佩',
      replaceString: '吊坠',
      scriptName: '杀玉佩→吊坠',
      sampleInput: '戴着玉佩',
      mode: 'local'
    });
    const samePatch = {
      schema: 'anti-archaic-patch-v1',
      overrides: {},
      customRules: { [created.file]: created.ruleObj }
    };
    const prevSame = previewImportPatch(dir, samePatch);
    assert.strictEqual(prevSame.summary.identicalCount, 1);
    assert.strictEqual(prevSame.summary.conflictCount, 0);
  });
});

test('local-store: createNewRule repo 模式在 snapshot-rules.js 失败时原子回滚', () => {
  withTempDir(dir => {
    setupMiniRepo(dir);
    // 放一个必定报错的 snapshot-rules.js 模拟同步失败
    fs.writeFileSync(path.join(dir, 'snapshot-rules.js'), 'process.exit(1);\n', 'utf8');
    const beforeCases = fs.readFileSync(path.join(dir, 'test-cases.json'), 'utf8');

    assert.throws(() => createNewRule(dir, {
      findRegex: '丹炉',
      replaceString: '炼金炉',
      scriptName: '杀丹炉→炼金炉',
      sampleInput: '这里有丹炉',
      mode: 'repo'
    }), /自动回滚/);

    assert.strictEqual(fs.existsSync(path.join(dir, 'regex-杀丹炉→炼金炉.json')), false);
    assert.strictEqual(fs.readFileSync(path.join(dir, 'test-cases.json'), 'utf8'), beforeCases);
  });
});

test('local-store: 真实仓库全量用例下 previewNewRule（含单规则与链式 target）0 失败', () => {
  const prev = previewNewRule(__dirname, {
    findRegex: '九转金丹',
    replaceString: '高阶魔药',
    sampleInput: '巫师拿出九转金丹放进背包',
    mode: 'local'
  });
  assert.strictEqual(prev.ok, true, `真实仓库预检失败: ${JSON.stringify(prev.failedCases)}`);
  assert.strictEqual(prev.regressionFail, 0);
  assert.ok(prev.regressionPass >= 1045, `期望回归用例 >= 1045，实际: ${prev.regressionPass}`);
  assert.strictEqual(prev.samplePreview.outputFwd, '巫师拿出高阶魔药放进背包');
  assert.strictEqual(prev.samplePreview.orderConsistent, true);
});

// ---------------------------------------------------------------------------
// 3. card-lib.js PNG(tEXt/zTXt/iTXt)、边界校验、算法修复与回滚
// ---------------------------------------------------------------------------
test('card-lib: 拒绝 null JSON 与截断/缺 IEND 的 PNG，完整读写 tEXt/zTXt/iTXt', () => {
  withTempDir(dir => {
    setupMiniRepo(dir);

    assert.throws(() => readCardFromBuffer(Buffer.from('null'), 'bad.json'), /对象格式/);
    assert.throws(() => readCardFromBuffer(Buffer.from('[]'), 'arr.json'), /对象格式/);

    // 缺少 IEND
    const noIend = makeSyntheticPng([], false);
    assert.throws(() => readCardFromBuffer(noIend, 'trunc.png'), /IEND/);

    // 末尾截断
    const baseCard = {
      spec: 'chara_card_v3',
      data: {
        name: 'Alice',
        extensions: { regex_scripts: [{ id: 'native-1', findRegex: '/foo/g', replaceString: 'bar' }] }
      }
    };
    const b64 = Buffer.from(JSON.stringify(baseCard), 'utf8').toString('base64');

    // tEXt / zTXt / iTXt(压缩) 三种格式全部实测部署 + 剔除
    const textChunk = makePngChunk('tEXt', Buffer.concat([Buffer.from('chara\0', 'latin1'), Buffer.from(b64, 'latin1')]));
    const ztxtChunk = makePngChunk('zTXt', Buffer.concat([Buffer.from('chara\0\0', 'latin1'), zlib.deflateSync(Buffer.from(b64, 'latin1'))]));
    const itxtChunk = makePngChunk('iTXt', Buffer.concat([
      Buffer.from('ccv3', 'latin1'),
      Buffer.from([0, 1, 0, 0, 0]),
      zlib.deflateSync(Buffer.from(b64, 'utf8'))
    ]));

    for (const [label, chunk] of [['tEXt', textChunk], ['zTXt', ztxtChunk], ['iTXt', itxtChunk]]) {
      const pngBuf = makeSyntheticPng([chunk], true);
      const deployed = deployToCardBuffer(pngBuf, `${label}.png`, dir);
      assert.strictEqual(deployed.summary.nativeRegexCount, 1, `${label} 应保留原生正则`);
      assert.strictEqual(deployed.summary.antiArchaicByIdCount, 2, `${label} 应部署 2 条正则`);

      const removed = removeFromCardBuffer(deployed.buffer, `${label}.png`, dir);
      assert.strictEqual(removed.removedCount, 2, `${label} 应剔除 2 条`);
      assert.strictEqual(removed.summary.nativeRegexCount, 1, `${label} 剔除后原生正则仍在`);
      const parsedAgain = readCardFromBuffer(removed.buffer, `${label}.png`);
      assert.strictEqual(parsedAgain.card.data.name, 'Alice');
    }

    // backupFile 同毫秒防撞名
    const sampleFile = path.join(dir, 'sample.json');
    fs.writeFileSync(sampleFile, '{"name":"a"}', 'utf8');
    const b1 = backupFile(sampleFile);
    const b2 = backupFile(sampleFile);
    const b3 = backupFile(sampleFile);
    assert.strictEqual(new Set([b1, b2, b3]).size, 3);
  });
});

test('card-lib: buildBranchPatchOptions、expandPatternToSamples 与 analyzeMistakes 多匹配修复', () => {
  withTempDir(dir => {
    setupMiniRepo(dir);

    // 1. (A)(B) 不能错脱外层括号
    const optsAB = buildBranchPatchOptions(
      makeRule('测试', '/(大)(侠)/g', '骑士'),
      '大侠',
      '老',
      '客'
    );
    assert.ok(optsAB.length > 0);
    for (const o of optsAB) {
      assert.doesNotThrow(() => new RegExp(o.nextFindRegex.slice(1, -2), 'g'), `生成非法正则: ${o.nextFindRegex}`);
    }

    // 2. 带正向前瞻/后顾的分支仍能命中并产出建议
    const optsPosLook = buildBranchPatchOptions(
      makeRule('测试正向后顾', '/(?<=老)大侠|江湖/g', '骑士'),
      '大侠',
      '老',
      '客'
    );
    assert.ok(optsPosLook.length > 0, '带正向后顾的分支应产出修补建议');

    // 3. 否定字符类 (?<![^甲]) 不得直接把新字并入 [^...]
    const optsNegCls = buildBranchPatchOptions(
      makeRule('测试否定类', '/(?<![^甲])大侠/g', '骑士'),
      '大侠',
      '甲',
      '客'
    );
    const lb1 = optsNegCls.find(o => o.id === 'lookbehind-1');
    assert.ok(lb1 && !lb1.nextFindRegex.includes('[^甲甲]'), `不应污染否定字符类: ${lb1?.nextFindRegex}`);

    // 4. expandPatternToSamples 环视内含 [(] 不错断且不加空格
    const samples = expandPatternToSamples('/(?<![(（])大侠/g');
    assert.ok(samples.includes('大侠'), `应展开出“大侠”，实际: ${JSON.stringify(samples)}`);

    // 5. analyzeMistakes：ctxBefore 与 newPart 同时含命中词时，不得吞掉 newPart 误杀
    const analysis = analyzeMistakes(
      '大侠说这位骑士真强',
      '大侠说这位大侠真强',
      dir
    );
    assert.strictEqual(analysis.mode, 'diff-repair');
    assert.strictEqual(analysis.hunks.length, 1);
    assert.strictEqual(analysis.hunks[0].hitRules.length, 1);
    assert.strictEqual(analysis.hunks[0].hitRules[0].file, 'regex-杀大侠→骑士.json');
    assert.strictEqual(analysis.hunks[0].hitRules[0].matchedText, '大侠');
  });
});

test('card-lib: applyRuleFixes repo 模式在 snapshot-rules.js 失败时全量回滚', () => {
  withTempDir(dir => {
    setupMiniRepo(dir);
    fs.writeFileSync(path.join(dir, 'snapshot-rules.js'), 'process.exit(1);\n', 'utf8');
    const rulePath = path.join(dir, 'regex-杀大侠→骑士.json');
    const origRuleRaw = fs.readFileSync(rulePath, 'utf8');
    const origCasesRaw = fs.readFileSync(path.join(dir, 'test-cases.json'), 'utf8');

    assert.throws(() => applyRuleFixes(dir, [
      { file: 'regex-杀大侠→骑士.json', findRegex: '/(?<!假)大侠/g', replaceString: '骑士' }
    ], {
      mode: 'repo',
      addTestCases: [['防假大侠', '__ALL__', '假大侠', '假大侠']],
      runSnapshot: true
    }), /自动回滚/);

    assert.strictEqual(fs.readFileSync(rulePath, 'utf8'), origRuleRaw);
    assert.strictEqual(fs.readFileSync(path.join(dir, 'test-cases.json'), 'utf8'), origCasesRaw);
  });
});

// ---------------------------------------------------------------------------
// 4. card-studio.js HTTP 端到端安全测试（XSS/CSRF/DNS Rebinding/输入校验/防垃圾 bak）
// ---------------------------------------------------------------------------
test('card-studio: XSS 清除、Host/Origin/Content-Type 防护、参数校验与防垃圾 .bak', async () => {
  await withTempDirAsync(async dir => {
    setupMiniRepo(dir);
    const server = createServer(dir);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    try {
      // 1. HTML 检查：escHtml 完整转义引号，无 inline onclick
      const home = await httpRequest({ port, method: 'GET', reqPath: '/', headers: { Host: `127.0.0.1:${port}` } });
      assert.strictEqual(home.status, 200);
      assert.ok(home.text.includes('&quot;') && home.text.includes('&#39;'), 'escHtml 必须转义双引号与单引号');
      assert.strictEqual(/onclick\s*=\s*"/i.test(home.text), false, 'HTML 中不得残留 inline onclick 属性');

      // 2. 带查询参数的路由正常工作
      const stRes = await httpRequest({ port, method: 'GET', reqPath: '/api/state?ts=1', headers: { Host: `127.0.0.1:${port}` } });
      assert.strictEqual(stRes.status, 200);
      assert.strictEqual(stRes.json.effectiveCount, 2);

      // 3. DNS Rebinding 防护
      const badHost = await httpRequest({ port, method: 'GET', reqPath: '/api/state', headers: { Host: 'evil.attacker.com' } });
      assert.strictEqual(badHost.status, 403);

      // 4. CSRF 防护：跨站 Origin 与 text/plain
      const badOrigin = await httpRequest({
        port,
        method: 'POST',
        reqPath: '/api/rule/restore',
        headers: {
          Host: `127.0.0.1:${port}`,
          Origin: 'https://evil.example',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ file: 'regex-杀大侠→骑士.json' })
      });
      assert.strictEqual(badOrigin.status, 403);

      const badCt = await httpRequest({
        port,
        method: 'POST',
        reqPath: '/api/rule/restore',
        headers: {
          Host: `127.0.0.1:${port}`,
          'Content-Type': 'text/plain'
        },
        body: JSON.stringify({ file: 'regex-杀大侠→骑士.json' })
      });
      assert.strictEqual(badCt.status, 415);

      // 5. 输入校验：非法 JSON / null / 数组 / 缺失字段 -> 400
      const postJson = (reqPath, rawBody) => httpRequest({
        port,
        method: 'POST',
        reqPath,
        headers: { Host: `127.0.0.1:${port}`, 'Content-Type': 'application/json' },
        body: rawBody
      });

      assert.strictEqual((await postJson('/api/rule/restore', '{bad')).status, 400);
      assert.strictEqual((await postJson('/api/rule/restore', 'null')).status, 400);
      assert.strictEqual((await postJson('/api/rule/restore', '[]')).status, 400);
      assert.strictEqual((await postJson('/api/rule/restore', '{}')).status, 400);
      assert.strictEqual((await postJson('/api/card/deploy', '{}')).status, 400);
      assert.strictEqual((await postJson('/api/apply-fixes', '{"patches":[]}')).status, 400);

      // 6. 损坏角色卡原地 deploy 不得生成 .bak
      const badCardPath = path.join(dir, 'broken.json');
      fs.writeFileSync(badCardPath, 'null', 'utf8');
      const badDeploy = await postJson('/api/card/deploy', JSON.stringify({ filePath: badCardPath }));
      assert.notStrictEqual(badDeploy.status, 200);
      assert.strictEqual(fs.existsSync(badCardPath + '.bak'), false, '失败时不得留下 .bak 垃圾文件');

      // 7. 正常角色卡原地 deploy + remove 成功
      const goodCardPath = path.join(dir, 'alice.json');
      fs.writeFileSync(goodCardPath, JSON.stringify({ name: 'Alice', data: { name: 'Alice' } }), 'utf8');
      const okDeploy = await postJson('/api/card/deploy', JSON.stringify({ filePath: goodCardPath }));
      assert.strictEqual(okDeploy.status, 200);
      assert.strictEqual(okDeploy.json.summary.antiArchaicByIdCount, 2);
      assert.strictEqual(fs.existsSync(goodCardPath + '.bak'), true);

      const okRemove = await postJson('/api/card/remove', JSON.stringify({ filePath: goodCardPath }));
      assert.strictEqual(okRemove.status, 200);
      assert.strictEqual(okRemove.json.removedCount, 2);
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  });
});

// ---------------------------------------------------------------------------
// 5. CLI 参数校验与 test-regex 100% 覆盖率门禁测试
// ---------------------------------------------------------------------------
test('CLI: card-tool.js 与 card-studio.js 拒绝非法参数，test-regex.js 拦截未覆盖规则', () => {
  const expectFail = (args, script) => {
    let failed = false;
    try {
      execFileSync(process.execPath, [path.join(REPO_ROOT, script), ...args], { stdio: 'pipe' });
    } catch (e) {
      failed = e.status !== 0;
    }
    assert.strictEqual(failed, true, `${script} ${args.join(' ')} 应以非 0 状态码退出`);
  };

  expectFail(['unknown-cmd'], 'card-tool.js');
  expectFail(['deploy', 'x.json', '--out'], 'card-tool.js');
  expectFail(['deploy', 'x.json', '--out', '--other'], 'card-tool.js');
  expectFail(['studio', '--port', 'abc'], 'card-tool.js');
  expectFail(['--port', 'abc'], 'card-studio.js');

  // 确认 test-regex.js 在存在未触发规则时默认失败、传 --allow-untested 时通过
  withTempDir(dir => {
    setupMiniRepo(dir, {
      'regex-杀未触发→测试.json': makeRule('杀未触发→测试', '/绝不出现词/g', '测试')
    });
    fs.copyFileSync(path.join(REPO_ROOT, 'rules-common.js'), path.join(dir, 'rules-common.js'));
    fs.copyFileSync(path.join(REPO_ROOT, 'test-regex.js'), path.join(dir, 'test-regex.js'));

    let strictFailed = false;
    try {
      execFileSync(process.execPath, [path.join(dir, 'test-regex.js')], { cwd: dir, stdio: 'pipe' });
    } catch (e) {
      strictFailed = e.status !== 0;
    }
    assert.strictEqual(strictFailed, true, '存在未覆盖规则时 test-regex.js 应默认失败');

    execFileSync(process.execPath, [path.join(dir, 'test-regex.js'), '--allow-untested'], { cwd: dir, stdio: 'pipe' });
  });
});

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

  // 2. 动态 ESM 导入并跑全量 test-cases.json 的 __ALL__ 用例
  const mod = await import(pathToFileURL(distPath).href);
  assert.strictEqual(mod.RULE_COUNT, 298);
  assert.strictEqual(typeof mod.applyAntiArchaic, 'function');
  assert.strictEqual(globalThis.__ANTI_ARCHAIC_HELPER__, undefined, 'Node 环境下不应自动挂载酒馆助手实例');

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
  } finally {
    if (uiRt) uiRt.destroy();
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
});

test('21. AI 扫描漏网古风词：凭据隔离、硬校验防绕过、双通道调用、长短词顺序与 Swipe 竞态拦截', async () => {
  const runtimePath = path.join(__dirname, 'dist', 'anti-archaic.js');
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

  const chuitiaoCand = parsedCand.candidates.find(c => c.sourceWord === '垂髫');
  assert.ok(chuitiaoCand);
  assert.strictEqual(chuitiaoCand.find, '/(?<=个)垂髫(?=少)/g', '2字词默认优先最窄双边环视，同时提供全局整词切换');
  assert.strictEqual(chuitiaoCand.options.some(o => o.id === 'direct-word' && o.find === '垂髫'), true);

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

test('22. dev4 升级：提示词条目编排/导入导出/获取模型/自定义误杀反推/[AI]分组折叠/后台单槽巡检', async () => {
  const distUrl = pathToFileURL(path.join(__dirname, 'dist', 'anti-archaic.js')).href;
  const mod = await import(`${distUrl}?t=${Date.now()}_dev4`);

  // 1. 提示词条目独立持久化：清空 Key 绝不连坐删光提示词
  const mem = new Map();
  const fakeStore = {
    getItem: k => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: k => mem.delete(k)
  };
  const defPrompts = mod.getDefaultScannerPromptItems();
  assert.strictEqual(defPrompts.length, 6, '默认应内置 6 条提示词条目');
  assert.strictEqual(defPrompts[0].id, 'aa_p_jailbreak', '首条应为默认开启的内置轻量破甲');
  assert.strictEqual(defPrompts[0].enabled, true);

  mod.saveScannerSettings({ mode: 'custom', apiUrl: 'https://api.example.com/v1', apiKey: 'sk-secret-keep-prompts', model: 'm1' }, fakeStore);
  const customPrompts = [...defPrompts, { id: 'p_extra', title: '附加规则', role: 'system', content: '测试自定义条目', enabled: true }];
  mod.saveScannerPromptItems(customPrompts, fakeStore);
  mod.clearScannerSettings(fakeStore);
  assert.strictEqual(mod.loadScannerSettings(fakeStore).apiKey, '');
  assert.strictEqual(mod.loadScannerPromptItems(fakeStore).length, 7, '清空本机 Key 绝不能连坐删除独立存储的提示词条目');

  // 2. 提示词单遍替换防 $& / 二次注入、相邻同角色合并、无 {{正文}} 自动追加、全禁拦截
  const compiled = mod.compileAiScanMessages(
    [
      { id: 's1', title: 'S1', role: 'system', content: '系统段1', enabled: true },
      { id: 's2', title: 'S2', role: 'system', content: '系统段2', enabled: true },
      { id: 'u1', title: 'U1', role: 'user', content: '正文：\n{{正文}}\n{{附加要求}}', enabled: true }
    ],
    { text: '价格 $& $` 字面 {{附加要求}} 归来', extraNote: '只抓古风词' }
  );
  assert.strictEqual(compiled.ok, true);
  assert.strictEqual(compiled.messages.length, 2, '相邻两条 system 应合并为 1 条');
  assert.strictEqual(compiled.messages[0].content, '系统段1\n\n系统段2');
  assert.strictEqual(compiled.messages[1].content.includes('价格 $& $` 字面 {{附加要求}} 归来'), true, '单遍替换不得错展开 $& 或把正文里的 {{附加要求}} 二次替换');
  assert.strictEqual(compiled.messages[1].content.includes('用户附加要求：只抓古风词'), true);

  const noPlaceholder = mod.compileAiScanMessages([{ id: 's1', title: 'S1', role: 'system', content: '纯指令', enabled: true }], { text: '测试正文' });
  assert.strictEqual(noPlaceholder.ok, true);
  assert.strictEqual(noPlaceholder.messages.length, 2);
  assert.strictEqual(noPlaceholder.messages[1].role, 'user');
  assert.strictEqual(noPlaceholder.messages[1].content.includes('测试正文'), true);

  const allDisabled = mod.compileAiScanMessages([{ id: 's1', title: 'S1', role: 'system', content: 'A', enabled: false }], { text: '测试' });
  assert.strictEqual(allDisabled.ok, false);

  const manualPrompt = mod.formatManualScanPrompt('我归时正逢雨', '保留专名', customPrompts);
  assert.strictEqual(manualPrompt.includes('测试自定义条目'), true);
  assert.strictEqual(manualPrompt.includes('我归时正逢雨'), true);

  // 提示词导出不含 Key；导入拒绝酒馆完整预设
  const exportedPrompts = mod.exportScannerPromptsData(customPrompts);
  const exportedStr = JSON.stringify(exportedPrompts);
  assert.strictEqual(exportedStr.includes('sk-secret'), false);
  const importedOk = mod.importScannerPromptsData(exportedStr);
  assert.strictEqual(importedOk.ok, true);
  assert.strictEqual(importedOk.items.length, 7);
  const rejectStPreset = mod.importScannerPromptsData(JSON.stringify({ prompts: [{ identifier: 'main', content: 'hi' }], prompt_order: [] }));
  assert.strictEqual(rejectStPreset.ok, false);
  assert.strictEqual(rejectStPreset.error.includes('酒馆完整对话预设'), true);

  // 3. /models URL 归一化、异构解析、/proxy/ 兜底与非 sk- 密钥脱敏
  const uOllama = mod.normalizeOpenAiUrls('http://127.0.0.1:11434');
  assert.strictEqual(uOllama.modelsUrl, 'http://127.0.0.1:11434/v1/models');
  const uComp = mod.normalizeOpenAiUrls('https://api.deepseek.com/v1/chat/completions');
  assert.strictEqual(uComp.modelsUrl, 'https://api.deepseek.com/v1/models');
  const uGeminiOpenAi = mod.normalizeOpenAiUrls('https://generativelanguage.googleapis.com/v1beta/openai');
  assert.strictEqual(uGeminiOpenAi.modelsUrl, 'https://generativelanguage.googleapis.com/v1beta/openai/models');
  const uAzure = mod.normalizeOpenAiUrls('https://my.openai.azure.com/openai/deployments/gpt4o/chat/completions?api-version=2024-02-01');
  assert.strictEqual(uAzure.modelsUrl, '');
  const uGeminiRaw = mod.normalizeOpenAiUrls('https://generativelanguage.googleapis.com/v1beta');
  assert.strictEqual(uGeminiRaw.modelsUrl, '');

  let helperCallOpts = null;
  let fetchTouched = false;
  const modelsViaHelper = await mod.fetchOpenAiModels({
    apiUrl: 'http://127.0.0.1:8787/v1',
    apiKey: 'AIzaSyLocalProxyKey8787',
    env: {
      getModelList: async opts => {
        helperCallOpts = opts;
        return ['deepseek-v4.1-flash', { id: 'gpt-4o-mini' }, 'deepseek-v4.1-flash'];
      }
    },
    fetchImpl: async () => {
      fetchTouched = true;
      throw new Error('不应走浏览器直连');
    }
  });
  assert.strictEqual(modelsViaHelper.via, 'tavern-getModelList', '存在 getModelList 时应优先走酒馆助手免跨域拉取');
  assert.deepStrictEqual(helperCallOpts, { apiurl: 'http://127.0.0.1:8787/v1', key: 'AIzaSyLocalProxyKey8787' });
  assert.strictEqual(fetchTouched, false, 'getModelList 成功时不应触发浏览器 fetch');
  assert.deepStrictEqual(modelsViaHelper.models, ['deepseek-v4.1-flash', 'gpt-4o-mini']);

  // getModelList 失败时应平滑降级到直连/proxy，且若全链路失败错误中密钥必须脱敏
  const modelsFallback = await mod.fetchOpenAiModels({
    apiUrl: 'http://127.0.0.1:8787/v1/chat/completions',
    apiKey: 'AIzaSyFallbackSecret777',
    env: {
      getModelList: async () => {
        throw new Error('helper failed with AIzaSyFallbackSecret777');
      }
    },
    fetchImpl: async url => {
      assert.strictEqual(String(url), 'http://127.0.0.1:8787/v1/models');
      return { ok: true, status: 200, json: async () => ({ data: [{ id: 'fallback-model' }] }) };
    }
  });
  assert.strictEqual(modelsFallback.via, 'direct-fetch');
  assert.deepStrictEqual(modelsFallback.models, ['fallback-model']);

  await assert.rejects(
    mod.fetchOpenAiModels({
      apiUrl: 'http://127.0.0.1:8787/v1',
      apiKey: 'AIzaSyLeakCheckSecret888',
      env: {
        getModelList: async () => {
          throw new Error('backend rejected AIzaSyLeakCheckSecret888');
        }
      },
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      }
    }),
    err =>
      err &&
      err.message.includes('酒馆助手') &&
      !err.message.includes('AIzaSyLeakCheckSecret888') &&
      err.message.includes('[已脱敏]')
  );

  let proxyTried = false;
  const modelsViaProxy = await mod.fetchOpenAiModels({
    apiUrl: 'https://api.demo.test/v1',
    apiKey: 'AIzaSyTestSecretKey9999',
    env: { getRequestHeaders: () => ({ 'X-CSRF-Token': 'tok' }) },
    fetchImpl: async url => {
      if (String(url).startsWith('https://')) throw new TypeError('Failed to fetch');
      proxyTried = String(url) === '/proxy/https://api.demo.test/v1/models';
      return {
        ok: true,
        status: 200,
        json: async () => ({ models: [{ id: 'deepseek-chat' }, { name: 'gemini-2.5-flash' }, { id: 'deepseek-chat' }] })
      };
    }
  });
  assert.strictEqual(proxyTried, true, '直连 CORS 失败时应自动尝试酒馆 /proxy/ 兜底');
  assert.deepStrictEqual(modelsViaProxy.models, ['deepseek-chat', 'gemini-2.5-flash']);

  await assert.rejects(
    mod.fetchOpenAiModels({
      apiUrl: 'https://api.demo.test/v1',
      apiKey: 'AIzaSyTestSecretKey9999',
      fetchImpl: async () => ({
        ok: false,
        status: 401,
        text: async () => 'Invalid key AIzaSyTestSecretKey9999'
      })
    }),
    err => err && !err.message.includes('AIzaSyTestSecretKey9999') && err.message.includes('[已脱敏]')
  );

  // 4. 扫前预清洗、customOverlap 与拒答轻提示（绝不误伤合法空数组 []）
  const preCleanOn = mod.prepareCleanedTextForAiScan('他半晌才开口，我归时下雨了。', {
    ...mod.DEFAULT_CONFIG,
    builtinEnabled: true,
    customEnabled: true
  });
  assert.strictEqual(preCleanOn.preCleanedCount >= 1, true, '开启内置规则时扫前预清洗应过滤已命中词');
  assert.strictEqual(preCleanOn.text.includes('半晌'), false);
  const preCleanOff = mod.prepareCleanedTextForAiScan('他半晌才开口。', {
    ...mod.DEFAULT_CONFIG,
    builtinEnabled: false,
    customEnabled: false
  });
  assert.strictEqual(preCleanOff.preCleanedCount, 0);
  assert.strictEqual(preCleanOff.text.includes('半晌'), true);

  const emptyValid = mod.parseAndValidateAiScanCandidates('[]', '这是现代白话正文。', mod.DEFAULT_CONFIG);
  assert.strictEqual(emptyValid.ok, true);
  assert.strictEqual(emptyValid.candidates.length, 0);
  assert.notStrictEqual(emptyValid.suspectedRefusal, true, '合法空数组 [] 绝不能误判为拒答');

  const refusalRes = mod.parseAndValidateAiScanCandidates('抱歉，我无法协助处理包含敏感内容的文本。', '正文', mod.DEFAULT_CONFIG);
  assert.strictEqual(refusalRes.ok, false);
  assert.strictEqual(refusalRes.suspectedRefusal, true);
  assert.strictEqual(refusalRes.error.includes('破甲'), true);

  // 同批左手打右手（A->B 且同批又有 B->C）应自动标 batchConflict、取消默认勾选并禁止自动巡检自动收编
  const chainConflictRes = mod.parseAndValidateAiScanCandidates(
    JSON.stringify([
      { word: '账本', replace: '账簿', context: '拨着账本核对', narrow: true },
      { word: '账簿', replace: '账册', context: '夹着账簿转身', narrow: true }
    ]),
    '老板娘拨着账本核对，夹着账簿转身进了后厨。',
    { ...mod.DEFAULT_CONFIG, builtinEnabled: false }
  );
  assert.strictEqual(chainConflictRes.ok, true);
  assert.strictEqual(chainConflictRes.candidates.length, 2);
  assert.strictEqual(chainConflictRes.candidates.every(c => Boolean(c.batchConflict) && c.checked === false), true, '同批 A->B->C 冲突必须默认取消勾选');
  const poolAfterConflict = mod.mergeCandidatesIntoPatrolPool([], chainConflictRes.candidates, '老板娘拨着账本核对，夹着账簿转身进了后厨。');
  assert.strictEqual(poolAfterConflict.items.length, 0, '隔离池默认 onlyChecked=true 绝不能把未勾选的冲突候选写入待审池');

  // 防线 1：同分句造重复词硬拦截（如 拨着账本核对账簿 -> 账本→账簿），但绝不误杀 word 包含 replace 的合法缩词（如 账房先生→账房）
  const dupClauseRes = mod.parseAndValidateAiScanCandidates(
    JSON.stringify([
      { word: '账本', replace: '账簿', context: '拨着账本核对', narrow: true },
      { word: '账房先生', replace: '账房', context: '请账房先生来', narrow: false },
      { word: '差事', replace: '任务', context: '接下差事后', narrow: false },
      { word: '算盘', replace: '计算器', context: '摆着算盘', narrow: false }
    ]),
    '老板娘正拨着账本核对账簿。请账房先生来，他接下差事后摆着算盘。',
    { ...mod.DEFAULT_CONFIG, builtinEnabled: false }
  );
  assert.strictEqual(dupClauseRes.ok, true);
  assert.strictEqual(dupClauseRes.skipped.some(s => s.find === '账本' && s.reason.includes('同分句')), true, '同分句已含替换词「账簿」时必须拦截防造重复病句');
  assert.strictEqual(dupClauseRes.candidates.some(c => c.sourceWord === '账房先生' && c.replace === '账房'), true, '抠除 word 自身后不得误杀 word.includes(replace) 的合法缩词');
  assert.strictEqual(dupClauseRes.candidates.some(c => c.sourceWord === '差事'), true);
  assert.strictEqual(dupClauseRes.candidates.some(c => c.sourceWord === '算盘'), true);

  const overlapCfg = {
    ...mod.DEFAULT_CONFIG,
    builtinEnabled: false,
    customEnabled: true,
    customRules: [{ id: 'c_wide', name: '舟子宽规则', find: '舟子', replace: '船夫', isRegex: false, enabled: true }]
  };
  const customOverlapRes = mod.parseAndValidateAiScanCandidates(
    '[{"word":"舟子","replace":"船夫","context":"那舟子摇船","narrow":true}]',
    '那舟子摇船过来。',
    overlapCfg
  );
  // 与字面 find 重复时会被 skipped，若换成一个会被正则自定义规则命中的变体则标 customOverlap
  const overlapRegexCfg = {
    ...mod.DEFAULT_CONFIG,
    builtinEnabled: false,
    customEnabled: true,
    customRules: [{ id: 'c_re', name: '正则覆盖', find: '/舟子|船家/g', replace: '船夫', isRegex: true, enabled: true }]
  };
  const customOverlapRes2 = mod.parseAndValidateAiScanCandidates(
    '[{"word":"舟子","replace":"船夫","context":"那舟子摇船","narrow":true}]',
    '那舟子摇船过来。',
    overlapRegexCfg
  );
  assert.strictEqual(customOverlapRes2.ok, true);
  assert.strictEqual(customOverlapRes2.candidates[0].customOverlap, true);
  assert.strictEqual(customOverlapRes2.candidates[0].checked, false, '已被自定义规则覆盖的候选默认应取消勾选');
  assert.strictEqual(customOverlapRes.ok, true);
  assert.strictEqual(customOverlapRes.candidates.length, 0, '与字面自定义规则完全重复时应跳过不重复进候选');
  assert.strictEqual(customOverlapRes.skipped.some(s => s.reason.includes('已存在于自定义规则')), true);

  // 5. 自定义规则误杀反推：宽字面量(含正则元字符)可安全生排除补丁；AI 窄环视/复杂正则不叠环视
  const customMistakeCfg = {
    ...mod.DEFAULT_CONFIG,
    builtinEnabled: false,
    customEnabled: true,
    customRules: [
      { id: 'c_lit', name: '点号字面', find: 'a.b', replace: 'XY', isRegex: false, enabled: true },
      { id: 'c_wide2', name: '宽词在下', find: '在下', replace: '我', isRegex: false, enabled: true },
      { id: 'c_narrow', name: '[AI] 「我归时」局部修正：归→回来', find: '/(?<=我)归(?=时)/g', replace: '回来', isRegex: true, enabled: true }
    ]
  };
  const diffLit = mod.analyzeMistakeDiff('测试XY结果', '测试a.b结果', customMistakeCfg);
  const hitLit = diffLit.hunks[0].hitRules.find(h => h.ruleId === 'c_lit');
  assert.ok(hitLit && hitLit.source === 'custom');
  assert.strictEqual(hitLit.suggestions.length > 0, true, '含正则元字符的字面量自定义规则应安全转义并生成负向排除补丁');
  assert.strictEqual(hitLit.suggestions.every(s => s.nextFindRegex.includes('a\\.b') && s.willConvertToRegex === true), true);

  const diffWide = mod.analyzeMistakeDiff('今天我雨了', '今天在下雨了', customMistakeCfg);
  const hitWide = diffWide.hunks[0].hitRules.find(h => h.ruleId === 'c_wide2');
  assert.ok(hitWide && hitWide.suggestions.some(s => s.nextFindRegex === '/在下(?!雨)/g'));

  const diffNarrow = mod.analyzeMistakeDiff('我回来时下雨', '我归时下雨', customMistakeCfg);
  const hitNarrow = diffNarrow.hunks[0].hitRules.find(h => h.ruleId === 'c_narrow');
  assert.ok(hitNarrow && hitNarrow.source === 'custom');
  assert.strictEqual(hitNarrow.suggestions.length, 0, 'AI 窄环视自定义规则绝不能套娃叠环视，应交由 UI 直接禁用/删除');

  // 5b. 经典对照改句：一句话同时改多处（如「我归时正逢梅子黄时雨」->「我回来时正好遇到梅子黄时雨」）应拆出独立 hunks 各自生成窄正则，且不影响「识海->意识」词级微合并
  const multiDiff = mod.analyzeMistakeDiff('我归时正逢梅子黄时雨', '我回来时正好遇到梅子黄时雨', {
    ...mod.DEFAULT_CONFIG,
    builtinEnabled: false,
    customEnabled: false
  });
  assert.strictEqual(multiDiff.hunks.length, 2, '一句话同时改 2 处应精准拆出 2 个独立 hunk，不能粘连');
  assert.strictEqual(multiDiff.hunks[0].oldPart, '归');
  assert.strictEqual(multiDiff.hunks[0].newPart, '回来');
  assert.strictEqual(
    multiDiff.hunks[0].newRuleSuggestions.some(s => s.find === '/(?<=我)归(?=时)/g' && s.replace === '回来'),
    true,
    '第 1 处改动应自动产出 /(?<=我)归(?=时)/g -> 回来'
  );
  // 「正逢->正好遇到」共享首字「正」，diff 定位「逢->好遇到」并由 1 字前向绑定产出「正逢->正好遇到」与双边环视
  assert.strictEqual(
    multiDiff.hunks[1].newRuleSuggestions.some(s => s.find === '正逢' && s.replace === '正好遇到'),
    true,
    '第 2 处改动应自动产出 正逢 -> 正好遇到'
  );
  assert.strictEqual(
    multiDiff.hunks[1].newRuleSuggestions.some(s => s.find === '/(?<=正)逢(?=梅)/g' && s.replace === '好遇到'),
    true,
    '第 2 处改动也应产出最窄双边环视选项'
  );
  const swapSegs = mod.buildInlineDiffSegments('他的识海剧烈震荡', '他的意识剧烈震荡').filter(s => s.type !== 'same');
  assert.strictEqual(swapSegs.length, 1);
  assert.strictEqual(swapSegs[0].oldText, '识海');
  assert.strictEqual(swapSegs[0].newText, '意识');

  // 6. [AI] 同目标词分组折叠（零 schema 改动，含删空与改名脱组）
  const grouped = mod.groupCustomRulesForDisplay([
    { id: '1', name: '[AI] 「我归时」局部修正：归→回来', find: '/(?<=我)归(?=时)/g', replace: '回来', isRegex: true, enabled: true },
    { id: '2', name: '[AI] 「未归人」局部修正：归→回来', find: '/(?<=未)归(?=人)/g', replace: '回来', isRegex: true, enabled: false },
    { id: '3', name: '[AI] 「个儿好」局部修正：儿→空', find: '/(?<=个)儿(?=好)/g', replace: '', isRegex: true, enabled: true },
    { id: '4', name: '[AI] 「这儿走」局部修正：儿→空', find: '/(?<=这)儿(?=走)/g', replace: '', isRegex: true, enabled: true },
    { id: '5', name: '手改名称脱离AI组', find: '/(?<=早)归(?=吧)/g', replace: '回来', isRegex: true, enabled: true }
  ]);
  const grpReturn = grouped.find(g => g.type === 'group' && g.coreWord === '归');
  const grpEmpty = grouped.find(g => g.type === 'group' && g.coreWord === '儿');
  assert.ok(grpReturn && grpReturn.totalCount === 2 && grpReturn.enabledCount === 1);
  assert.ok(grpEmpty && grpEmpty.replaceLabel === '（删空）' && grpEmpty.totalCount === 2);
  assert.strictEqual(grouped.some(g => g.type === 'single' && g.item.id === '5'), true, '改名去掉 [AI] 前缀的规则应独立展示不误并组');

  // 7. 持久化隔离暂存区（anti_archaic_patrol_pool_v1）纯函数 + 勾选批量转正 + 老配置静默降级
  const poolMem = new Map();
  const poolStore = {
    getItem: k => (poolMem.has(k) ? poolMem.get(k) : null),
    setItem: (k, v) => poolMem.set(k, String(v)),
    removeItem: k => poolMem.delete(k)
  };
  const legacySettings = mod.normalizeScannerSettings({ mode: 'custom', apiUrl: 'https://demo/v1', model: 'm1', autoPatrolEnabled: true, autoPatrolMode: 'auto-apply', triageStyle: '西幻轻小说' });
  assert.strictEqual('autoPatrolMode' in legacySettings, false, '老配置残留的 autoPatrolMode:auto-apply 应静默丢弃不再激活');
  assert.strictEqual('triageStyle' in legacySettings, false, '已移除的 triageStyle 应静默丢弃');

  const candForPool = mod.parseAndValidateAiScanCandidates(
    JSON.stringify([
      { word: '归', replace: '回来', context: '我归时正逢', narrow: true },
      { word: '驿车', replace: '马车', context: '满载干草的驿车', narrow: false },
      { word: '白墙黛瓦', replace: '白墙黑瓦', context: '那片白墙黛瓦', narrow: false }
    ]),
    '我归时正逢雨天，路过满载干草的驿车，回望那片白墙黛瓦。',
    { ...mod.DEFAULT_CONFIG, builtinEnabled: false }
  );
  assert.strictEqual(candForPool.ok, true);
  const m1 = mod.mergeCandidatesIntoPatrolPool([], candForPool.candidates, '我归时正逢雨天，路过满载干草的驿车，回望那片白墙黛瓦。');
  assert.strictEqual(m1.items.length, 3);
  const itemYiChe = m1.items.find(it => it.sourceWord === '驿车');
  const itemGui = m1.items.find(it => it.sourceWord === '归');
  const itemBaiQiang = m1.items.find(it => it.sourceWord === '白墙黛瓦');
  assert.ok(itemYiChe && itemYiChe.isRegex === true && Boolean(itemYiChe.narrowFind), '2 字专词默认保持最窄环视防误杀');
  assert.strictEqual(mod.canTogglePatrolPoolItemMode(itemYiChe), true, '2 字非空替换且有 narrowFind 应支持 1 键切整词/窄环视');
  assert.strictEqual(mod.canTogglePatrolPoolItemMode(itemGui), false, '单字古动词必须锁死最窄环视禁止切裸整词');
  assert.ok(itemBaiQiang && itemBaiQiang.isRegex === false && itemBaiQiang.find === '白墙黛瓦', '4 字专词默认应按整词入池提升复用率');

  // 1 键切换「窄环视 <-> 整词」+ 重复入池计数累加 + 60 条 FIFO 上限
  const toggledYiChe = mod.togglePatrolPoolItemMode(m1.items, itemYiChe.id);
  assert.strictEqual(toggledYiChe.changed, true);
  const afterToggleYiChe = toggledYiChe.items.find(it => it.id === itemYiChe.id);
  assert.strictEqual(afterToggleYiChe.isRegex, false);
  assert.strictEqual(afterToggleYiChe.find, '驿车');
  const m2 = mod.mergeCandidatesIntoPatrolPool(toggledYiChe.items, [candForPool.candidates.find(c => c.sourceWord === '驿车')]);
  assert.strictEqual(m2.updatedCount, 1);
  assert.strictEqual(m2.items[0].sourceWord, '驿车');
  assert.strictEqual(m2.items[0].n, 2, '同词复现应累加命中次数并置顶');

  const updErr = mod.updatePatrolPoolItemReplace(m2.items, itemYiChe.id, '大驿车');
  assert.strictEqual(updErr.ok, false, '行内微调替换词不得包含原词');
  const updOk = mod.updatePatrolPoolItemReplace(m2.items, itemYiChe.id, '货车');
  assert.strictEqual(updOk.ok, true);
  assert.strictEqual(updOk.items.find(it => it.id === itemYiChe.id).sourceReplace, '货车');

  // 60 条上限 FIFO 淘汰最旧
  const bulkItems = Array.from({ length: 65 }, (_, i) => ({
    id: `bulk_${i}`,
    sourceWord: `古词${i}`,
    sourceReplace: `白话${i}`,
    find: `古词${i}`,
    isRegex: false,
    narrowFind: '',
    snippet: '',
    n: 1
  }));
  assert.strictEqual(mod.normalizePatrolPool(bulkItems).length, 60, '隔离池硬上限必须为 60 条');

  // 存储溢出折半重试
  let quotaFailOnce = true;
  const quotaStore = {
    getItem: () => null,
    setItem: (k, v) => {
      if (quotaFailOnce) {
        quotaFailOnce = false;
        throw new Error('QuotaExceededError');
      }
      poolMem.set(k, String(v));
    }
  };
  const retryRes = mod.savePatrolPool(m2.items, quotaStore);
  assert.strictEqual(retryRes.saved, true);
  assert.strictEqual(retryRes.trimmed, true, '存储溢出时应折半淘汰最旧条目自动重试一次');

  // 转正入库：只转正已勾选 ID、未勾选词条安全留在隔离区、且隔离词绝不进入 exportConfigData
  const promRes = mod.promotePatrolPoolItems({ ...mod.DEFAULT_CONFIG, builtinEnabled: false }, updOk.items, [itemYiChe.id, itemBaiQiang.id]);
  assert.strictEqual(promRes.added.length, 2);
  assert.strictEqual(promRes.added.some(r => r.find === '驿车' && r.replace === '货车'), true);
  assert.strictEqual(promRes.added.some(r => r.find === '白墙黛瓦' && r.replace === '白墙黑瓦'), true);
  assert.strictEqual(promRes.pool.length, 1, '未勾选的隔离词应安全留在池内');
  assert.strictEqual(promRes.pool[0].sourceWord, '归');
  mod.savePatrolPool(promRes.pool, poolStore);
  const poolExportedStr = JSON.stringify(mod.exportConfigData(promRes.config));
  assert.strictEqual(poolExportedStr.includes('(?<=我)归'), false, '隔离池待审词绝不能污染分享导出配置');

  // 8. 顶层后台自动巡检状态机：防抖、生成中避让、累计写入持久化隔离池、绝不改正文/弹 Toast、切聊不丢池
  const patrolEvents = new Map();
  let patrolSetMsgCalls = 0;
  let patrolToastrCalls = 0;
  let patrolGenCount = 0;
  let hostBusy = false;
  const patrolChat = new Map([
    [10, { message_id: 10, role: 'assistant', message: '我归时正逢江南烟雨，乌篷船停在渡口。' }],
    [11, { message_id: 11, role: 'assistant', message: '次日清晨，舟子在岸边等着我出发。' }]
  ]);
  const patrolMem = new Map();
  const patrolStore = {
    getItem: k => (patrolMem.has(k) ? patrolMem.get(k) : null),
    setItem: (k, v) => patrolMem.set(k, String(v)),
    removeItem: k => patrolMem.delete(k)
  };
  const rtPatrol = mod.initTavernHelper({
    hasTavernHelper: true,
    localStorage: patrolStore,
    bgPatrolDebounceMs: 15,
    bgPatrolMinChars: 5,
    isGenerating: () => hostBusy,
    tavern_events: { MESSAGE_RECEIVED: 'm_recv', MESSAGE_SWIPED: 'm_swipe', CHAT_CHANGED: 'c_chg' },
    eventOn: (ev, fn) => {
      if (!patrolEvents.has(ev)) patrolEvents.set(ev, []);
      patrolEvents.get(ev).push(fn);
      return { stop() {} };
    },
    getLastMessageId: () => 11,
    getChatMessages: id => (patrolChat.has(id) ? [patrolChat.get(id)] : []),
    setChatMessages: async () => {
      patrolSetMsgCalls++;
    },
    generateRaw: async () => {
      patrolGenCount++;
      if (patrolGenCount === 1) {
        return '[{"word":"归","replace":"回来","context":"我归时正逢","narrow":true}]';
      }
      return '[{"word":"次日","replace":"第二天","context":"次日清晨","narrow":false},{"word":"舟子","replace":"船夫","context":"舟子在岸边","narrow":false}]';
    },
    toastr: {
      info() { patrolToastrCalls++; },
      success() { patrolToastrCalls++; },
      warning() { patrolToastrCalls++; }
    }
  });
  try {
    rtPatrol.setConfig({ enabled: false }); // 避免 processMessage 触动正文，纯测后台巡检
    // 默认关闭时绝不偷跑 API
    for (const fn of patrolEvents.get('m_recv') || []) await fn(10);
    await new Promise(r => setTimeout(r, 40));
    assert.strictEqual(patrolGenCount, 0, '后台巡检默认关闭时绝不能发起 API 请求');

    // 开启后台巡检（即使老配置残存 autoPatrolMode:'auto-apply'）后，宿主忙时自动避让跳过
    mod.saveScannerSettings({ mode: 'tavern', autoPatrolEnabled: true, autoPatrolMode: 'auto-apply' }, patrolStore);
    hostBusy = true;
    for (const fn of patrolEvents.get('m_recv') || []) await fn(10);
    await new Promise(r => setTimeout(r, 40));
    assert.strictEqual(patrolGenCount, 0, '酒馆主 API 巡检遇到宿主生成中应自动跳过不抢主通道');

    // 第 10 楼：静默写入持久化隔离池，绝不弹 Toast、绝不改正文
    hostBusy = false;
    for (const fn of patrolEvents.get('m_recv') || []) await fn(10);
    await new Promise(r => setTimeout(r, 50));
    assert.strictEqual(patrolGenCount, 1);
    assert.deepStrictEqual(rtPatrol.getBgPatrolState(), { inFlight: false, poolCount: 1 });
    assert.strictEqual(patrolSetMsgCalls, 0, '后台巡检绝不能偷偷改写当前楼层正文');
    assert.strictEqual(patrolToastrCalls, 0, '后台巡检绝不能弹 Toast 打扰阅读');

    // 第 11 楼到来后：累计合并入隔离池（不覆盖旧词！1 + 2 = 3 条），依然零正文改动
    for (const fn of patrolEvents.get('m_recv') || []) await fn(11);
    await new Promise(r => setTimeout(r, 50));
    assert.strictEqual(patrolGenCount, 2);
    assert.deepStrictEqual(rtPatrol.getBgPatrolState(), { inFlight: false, poolCount: 3 });
    assert.strictEqual(patrolSetMsgCalls, 0, '即使老配置曾存 auto-apply，后台巡检也绝不再擅自补洗楼层');
    assert.strictEqual(mod.loadPatrolPool(patrolStore).length, 3);

    // CHAT_CHANGED 仅中止在途请求，绝不清空已持久化的隔离池
    for (const fn of patrolEvents.get('c_chg') || []) await fn();
    assert.deepStrictEqual(rtPatrol.getBgPatrolState(), { inFlight: false, poolCount: 3 });
  } finally {
    rtPatrol.destroy();
  }

  // 9. 端到端 Mock DOM 点击流：getModelList 按钮、放入隔离区、特殊字符 ID 编辑、写盘失败保池、勾选批量转正、免确认删除、reset-all 防回写与 Promise.race 零未捕获拒绝
  let unhandledRejectCount = 0;
  const onUnhandled = () => {
    unhandledRejectCount++;
  };
  process.on('unhandledRejection', onUnhandled);
  const prevDoc22 = globalThis.document;
  let rtUi22 = null;
  try {
    // 9a. 取消/超时后 getModelList 原 Promise 延迟 reject 绝不触发 unhandledRejection
    const abortCtrl22 = new AbortController();
    let rejectLateHelper = null;
    const lateFetchPromise = mod.fetchOpenAiModels({
      apiUrl: 'http://127.0.0.1:8787/v1',
      apiKey: 'k22',
      signal: abortCtrl22.signal,
      env: {
        getModelList: () =>
          new Promise((_, rej) => {
            rejectLateHelper = rej;
          })
      }
    });
    abortCtrl22.abort();
    await assert.rejects(lateFetchPromise, err => err && err.name === 'AbortError');
    assert.strictEqual(typeof rejectLateHelper, 'function', 'getModelList 应已被调用并暴露延迟 reject 句柄');
    rejectLateHelper(new Error('late helper rejection after abort'));
    await new Promise(r => setTimeout(r, 15));
    assert.strictEqual(unhandledRejectCount, 0, '取消后延迟 reject 的 getModelList Promise 不得触发 unhandledRejection');

    // 9b. Mock DOM 驱动完整 UI 点击流
    const ui22Nodes = new Map();
    let overlay22 = null;
    const mkNode = (tag, opts = {}) => {
      const listeners = new Map();
      const cls = new Set(opts.classes || []);
      const attrs = { ...(opts.attrs || {}) };
      const node = {
        tagName: String(tag || 'div').toUpperCase(),
        id: opts.id || '',
        value: opts.value ?? '',
        checked: Boolean(opts.checked),
        disabled: false,
        textContent: opts.textContent || '',
        innerHTML: '',
        scrollTop: 0,
        style: { setProperty() {} },
        isConnected: true,
        classList: {
          add: (...a) => a.forEach(x => cls.add(x)),
          remove: (...a) => a.forEach(x => cls.delete(x)),
          toggle: (x, force) => (force === undefined ? (cls.has(x) ? cls.delete(x) : cls.add(x)) : force ? cls.add(x) : cls.delete(x)),
          contains: x => cls.has(x)
        },
        getAttribute: k => (k in attrs ? attrs[k] : null),
        setAttribute: (k, v) => {
          attrs[k] = String(v);
        },
        closest: sel => {
          if (sel === '[data-aa-action]' && attrs['data-aa-action']) return node;
          if (sel === '.aa-q-card' && cls.has('aa-q-card')) return node;
          return null;
        },
        contains: el => el === node,
        focus() {
          fakeDoc22.activeElement = node;
        },
        click() {
          if (overlay22) overlay22.dispatch('click', { target: node });
        },
        addEventListener: (ev, fn) => {
          if (!listeners.has(ev)) listeners.set(ev, []);
          listeners.get(ev).push(fn);
        },
        removeEventListener: () => {},
        dispatch: async (ev, payload = {}) => {
          const evObj = { preventDefault() {}, stopPropagation() {}, target: node, ...payload };
          for (const fn of listeners.get(ev) || []) await fn(evObj);
        },
        remove: () => {
          node.isConnected = false;
        }
      };
      return node;
    };
    const getNode22 = sel => {
      if (!ui22Nodes.has(sel)) ui22Nodes.set(sel, mkNode('div', { id: sel.replace(/^#/, '') }));
      return ui22Nodes.get(sel);
    };
    let dynamicEditInputs = [];
    let dynamicSaveBtns = [];
    let dynamicQChks = [];
    const fakeDoc22 = {
      activeElement: null,
      defaultView: { addEventListener() {}, removeEventListener() {} },
      getElementById: () => null,
      createElement: tag => {
        const n = mkNode(tag);
        n.querySelector = sel => (sel.startsWith('#') ? getNode22(sel) : null);
        n.querySelectorAll = sel => {
          if (sel === '.aa-q-edit-input') return dynamicEditInputs;
          if (sel === '[data-aa-action="quarantine-edit-save"]') return dynamicSaveBtns;
          if (sel === '#aa-quarantine-box .aa-q-chk') return dynamicQChks;
          return [];
        };
        return n;
      },
      documentElement: {
        appendChild: n => {
          overlay22 = n;
        }
      }
    };
    globalThis.document = fakeDoc22;

    const ui22Mem = new Map([
      [
        'anti_archaic_helper_update_cache_v4',
        JSON.stringify({ checkedAt: Date.now(), result: { status: 'up-to-date', hasUpdate: false, currentVersion: mod.SCRIPT_VERSION } })
      ]
    ]);
    let failConfigWrite = false;
    const ui22Storage = {
      getItem: k => (ui22Mem.has(k) ? ui22Mem.get(k) : null),
      setItem: (k, v) => {
        if (failConfigWrite && k === 'anti_archaic_helper_config_v1') throw new Error('QuotaExceededError');
        ui22Mem.set(k, String(v));
      },
      removeItem: k => ui22Mem.delete(k)
    };
    let resolvePatrolInFlight = null;
    const ui22Events = new Map();
    const ui22Toasts = [];
    rtUi22 = mod.initTavernHelper({
      hasTavernHelper: true,
      localStorage: ui22Storage,
      bgPatrolDebounceMs: 10,
      bgPatrolMinChars: 5,
      tavern_events: { MESSAGE_RECEIVED: 'm_recv', MESSAGE_SWIPED: 'm_swipe', CHAT_CHANGED: 'c_chg' },
      eventOn: (ev, fn) => {
        if (!ui22Events.has(ev)) ui22Events.set(ev, []);
        ui22Events.get(ev).push(fn);
        return { stop() {} };
      },
      getLastMessageId: () => 1,
      getChatMessages: () => [{ message_id: 1, role: 'assistant', message: '他踱进客栈，打听修理钟楼的告示。' }],
      setChatMessages: async () => {},
      getModelList: async opts => {
        assert.strictEqual(opts.apiurl, 'http://127.0.0.1:8787/v1');
        return ['deepseek-v4.1-flash', { id: 'qwen-plus' }];
      },
      generateRaw: () =>
        new Promise(resolve => {
          resolvePatrolInFlight = resolve;
        }),
      toastr: {
        info: msg => ui22Toasts.push({ type: 'info', msg: String(msg) }),
        success: msg => ui22Toasts.push({ type: 'success', msg: String(msg) }),
        warning: msg => ui22Toasts.push({ type: 'warning', msg: String(msg) }),
        error: msg => ui22Toasts.push({ type: 'error', msg: String(msg) })
      }
    });
    rtUi22.setConfig({ builtinEnabled: false });
    rtUi22.openPanel('custom');
    const click22 = (action, extraAttrs = {}) =>
      overlay22.dispatch('click', { target: mkNode('button', { attrs: { 'data-aa-action': action, ...extraAttrs } }) });

    // (1) getModelList 按钮点击流
    getNode22('#aa-scan-mode').value = 'custom';
    getNode22('#aa-scan-api-url').value = 'http://127.0.0.1:8787/v1';
    getNode22('#aa-scan-api-key').value = 'sk-local-test';
    await click22('ai-scan-fetch-models');
    assert.strictEqual(getNode22('#aa-model-fetch-msg').textContent.includes('经酒馆助手免跨域'), true, '获取模型按钮应优先走 getModelList 并展示免跨域提示');

    // (2) 手动解析 + ai-scan-to-quarantine 放入微黄隔离区
    getNode22('#aa-scan-source').value = '他避开驿车，看完旧告示，顺手摸了摸行囊。';
    getNode22('#aa-scan-manual-json').value = JSON.stringify([
      { word: '驿车', replace: '马车', context: '避开驿车，看完', narrow: false },
      { word: '告示', replace: '公告', context: '看完旧告示', narrow: false },
      { word: '行囊', replace: '行李', context: '摸了摸行囊', narrow: false }
    ]);
    await click22('ai-scan-parse-manual');
    await click22('ai-scan-to-quarantine');
    assert.strictEqual(mod.loadPatrolPool(ui22Storage).length, 3, 'ai-scan-to-quarantine 应将候选写入隔离池');

    // (3) 特殊字符 ID 行内编辑（含 " 和 \）回车 + 点击保存均不得抛 DOMException
    const specialId = 'q_"weird"\\id';
    const seededPool = mod.loadPatrolPool(ui22Storage);
    seededPool[0].id = specialId;
    mod.savePatrolPool(seededPool, ui22Storage);
    const editInp = mkNode('input', { classes: ['aa-q-edit-input'], attrs: { 'data-aa-qid': specialId }, value: '四轮马车' });
    const saveBtn = mkNode('button', { attrs: { 'data-aa-action': 'quarantine-edit-save', 'data-aa-qid': specialId } });
    dynamicEditInputs = [editInp];
    dynamicSaveBtns = [saveBtn];
    await getNode22('#aa-quarantine-box').dispatch('keydown', { key: 'Enter', target: editInp });
    assert.strictEqual(mod.loadPatrolPool(ui22Storage).find(it => it.id === specialId).sourceReplace, '四轮马车', '含引号反斜杠的 qid 行内回车保存应成功且不抛 DOMException');

    // (4) 切换整词模式 + 免确认秒删 1 条
    const idSecond = seededPool[1].id;
    const idThird = seededPool[2].id;
    await click22('quarantine-toggle-mode', { 'data-aa-qid': specialId });
    assert.strictEqual(mod.loadPatrolPool(ui22Storage).find(it => it.id === specialId).isRegex, false, 'quarantine-toggle-mode 应切为整词');
    await click22('quarantine-delete', { 'data-aa-qid': idThird });
    assert.strictEqual(mod.loadPatrolPool(ui22Storage).length, 2, '免确认删除应立即从隔离池移除');

    // (5) 取消勾选 1 条，写盘失败时点一键确定已勾选不得脏写内存 config 且不丢失隔离池词条；恢复写盘后只转正已勾选项且触发 success（非重复跳过）
    const chkUncheck = mkNode('input', { classes: ['aa-q-chk'], attrs: { 'data-aa-qid': idSecond }, checked: false });
    dynamicQChks = [chkUncheck];
    await getNode22('#aa-quarantine-box').dispatch('change', { target: chkUncheck });
    ui22Toasts.length = 0;
    failConfigWrite = true;
    await click22('quarantine-promote-selected');
    assert.strictEqual(mod.loadPatrolPool(ui22Storage).length, 2, '配置写盘失败时严禁误删隔离池词条');
    assert.strictEqual(rtUi22.getConfig().customRules.length, 0, '配置写盘失败时必须回滚内存 config，防止幽灵规则与重试判重');
    assert.strictEqual(ui22Toasts.length, 1, '写盘失败应仅弹 1 条错误提示，不得重复弹 warning + error');
    assert.strictEqual(ui22Toasts[0].type, 'error');
    assert.strictEqual(getNode22('#aa-quarantine-box').innerHTML.includes('配置写盘失败'), true);

    ui22Toasts.length = 0;
    failConfigWrite = false;
    await click22('quarantine-promote-selected');
    assert.strictEqual(rtUi22.getConfig().customRules.some(r => r.find === '驿车' && r.replace === '四轮马车'), true, '恢复写盘重试后勾选词条应正式转正入 customRules');
    assert.strictEqual(ui22Toasts.some(t => t.type === 'success' && t.msg.includes('已一键启用 1 条')), true, '重试应走成功路径而非重复跳过');
    assert.strictEqual(ui22Toasts.some(t => t.type === 'warning'), false, '重试不应触发重复跳过警告');
    assert.strictEqual(mod.loadPatrolPool(ui22Storage).length, 1, '未勾选词条应安全保留在隔离池');
    assert.strictEqual(mod.loadPatrolPool(ui22Storage)[0].id, idSecond);

    // (5b) 单条「确定使用」同样验证写盘失败保池与内存回滚 + 恢复写盘重试成功
    ui22Toasts.length = 0;
    failConfigWrite = true;
    await click22('quarantine-promote', { 'data-aa-qid': idSecond });
    assert.strictEqual(mod.loadPatrolPool(ui22Storage).length, 1, '单条转正写盘失败时隔离池不得丢失');
    assert.strictEqual(rtUi22.getConfig().customRules.length, 1, '单条转正写盘失败时内存 config 不得脏增规则');
    assert.strictEqual(ui22Toasts.length, 1);
    assert.strictEqual(ui22Toasts[0].type, 'error');

    ui22Toasts.length = 0;
    failConfigWrite = false;
    await click22('quarantine-promote', { 'data-aa-qid': idSecond });
    assert.strictEqual(mod.loadPatrolPool(ui22Storage).length, 0, '单条转正恢复写盘重试后应清空对应隔离词');
    assert.strictEqual(rtUi22.getConfig().customRules.length, 2, '单条转正恢复写盘重试后应正式写入第 2 条规则');
    assert.strictEqual(ui22Toasts.some(t => t.type === 'success' && t.msg.includes('已正式启用规则')), true);

    // (6) reset-all 取消在途后台巡检，旧任务 resolve 后不得回写隔离池
    mod.saveScannerSettings({ mode: 'tavern', autoPatrolEnabled: true }, ui22Storage);
    for (const fn of ui22Events.get('m_recv') || []) await fn(1);
    await new Promise(r => setTimeout(r, 25));
    assert.strictEqual(typeof resolvePatrolInFlight, 'function', '后台巡检应已进入在途态');
    const resetBtn = mkNode('button', { attrs: { 'data-aa-action': 'reset-all' }, textContent: '恢复出厂默认设置' });
    await overlay22.dispatch('click', { target: resetBtn }); // 第 1 次武装
    await overlay22.dispatch('click', { target: resetBtn }); // 第 2 次确认重置
    resolvePatrolInFlight('[{"word":"客栈","replace":"旅馆","context":"踱进客栈","narrow":false}]');
    await new Promise(r => setTimeout(r, 20));
    assert.strictEqual(mod.loadPatrolPool(ui22Storage).length, 0, 'reset-all 必须中止在途后台巡检，防止旧结果回写已清空的隔离区');
  } finally {
    process.off('unhandledRejection', onUnhandled);
    if (rtUi22) rtUi22.destroy();
    globalThis.document = prevDoc22;
  }
});

test('23. 自定义多方案（路线1瘦身叠加版）：总分闸/仅用此项/同名合并/单方案分享/批量移动/AI与反推全链路/内置借用', async () => {
  const mod = await import(`${pathToFileURL(path.join(__dirname, 'dist', 'anti-archaic.js')).href}?t=${Date.now()}_schemes`);

  // 1. 老 v1.3.x 配置与工作台补丁 100% 无损兼容 + normalizeConfig 保留名「通用」顺延避撞（P1-1）
  const legacyImp = mod.importConfigData(
    JSON.stringify({ whitelist: ['白银城'], customRules: [{ find: '客栈', replace: '旅馆', isRegex: false }] }),
    mod.DEFAULT_CONFIG,
    { mode: 'merge' }
  );
  assert.deepStrictEqual(legacyImp.config.customSchemes, []);
  assert.strictEqual(legacyImp.config.defaultSchemeEnabled, true);

  const avoidCollide = mod.normalizeConfig({
    customSchemes: [
      { name: '通用', enabled: false, rules: [{ find: '甲词', replace: '乙词', isRegex: false }] },
      { name: '方案 1', enabled: true, rules: [{ find: '丙词', replace: '丁词', isRegex: false }] }
    ]
  });
  assert.strictEqual(avoidCollide.customSchemes.length, 2, '保留名顺延不得与后续既有「方案 1」串方案合并');
  assert.strictEqual(avoidCollide.customSchemes[0].name, '方案 2');
  assert.strictEqual(avoidCollide.customSchemes[0].enabled, false);
  assert.strictEqual(avoidCollide.customSchemes[1].name, '方案 1');
  assert.strictEqual(avoidCollide.customSchemes[1].enabled, true);

  // 2. 多方案 CRUD、总分闸独立语义与 1 步「仅用此项」切卡
  let cfg = legacyImp.config;
  const addW = mod.addCustomScheme(cfg, '西幻');
  const westId = addW.schemeId;
  cfg = mod.appendCustomRuleToScheme(addW.config, westId, { name: '驿车改马车', find: '驿车', replace: '马车', isRegex: false }).config;
  const westOrigRuleId = mod.getCustomScheme(cfg, westId).rules[0].id;
  const addM = mod.addCustomScheme(cfg, '现代都市');
  const modId = addM.schemeId;
  cfg = mod.appendCustomRuleToScheme(addM.config, modId, { name: '官差改警察', find: '官差', replace: '警察', isRegex: false }).config;
  assert.throws(() => mod.addCustomScheme(cfg, '  西幻  '), /同名/);
  assert.throws(() => mod.addCustomScheme(cfg, '通用'), /保留名称/);

  // 叠加执行：通用 + 西幻 + 现代同时生效，details 带 schemeId/schemeName
  const runAll = mod.applyAntiArchaic('他走出客栈，避开驿车与官差。', { ...cfg, builtinEnabled: false });
  assert.strictEqual(runAll.text, '他走出旅馆，避开马车与警察。');
  assert.strictEqual(runAll.details.some(d => d.from === '驿车' && d.schemeId === westId && d.schemeName === '西幻'), true);

  // 关闭「通用」（defaultSchemeEnabled = false），西幻与现代仍生效
  const offDef = mod.setCustomSchemeEnabled(cfg, '', false);
  const runNoDef = mod.applyAntiArchaic('他走出客栈，避开驿车。', { ...offDef, builtinEnabled: false });
  assert.strictEqual(runNoDef.text, '他走出客栈，避开马车。', '「通用」应可独立关闭而不影响附加方案');

  // 首页总闸 customEnabled = false 压住全部方案，但不破坏各方案记忆
  const offMaster = { ...cfg, builtinEnabled: false, customEnabled: false };
  assert.strictEqual(mod.applyAntiArchaic('他走出客栈，避开驿车。', offMaster).changed, false);
  assert.strictEqual(mod.getCustomScheme(offMaster, westId).enabled, true);

  // 1 步「仅用此项」切到现代都市：通用与西幻均关闭，仅现代生效
  const onlyMod = mod.useOnlyCustomScheme(cfg, modId);
  assert.strictEqual(onlyMod.defaultSchemeEnabled, false);
  assert.strictEqual(mod.getCustomScheme(onlyMod, westId).enabled, false);
  assert.strictEqual(mod.getCustomScheme(onlyMod, modId).enabled, true);
  assert.strictEqual(mod.applyAntiArchaic('他走出客栈，避开驿车与官差。', { ...onlyMod, builtinEnabled: false }).text, '他走出客栈，避开驿车与警察。');

  // 3. 单方案导出（标准局部 JSON）+ 按归一化方案名合并导入（保留本地开关、保留原规则 id、支持元字段与 replace 预览）
  const sharedPack = mod.exportSchemeData(cfg, westId);
  const packStr = JSON.stringify(sharedPack);
  assert.deepStrictEqual(Object.keys(sharedPack), ['customSchemes']);
  assert.strictEqual(packStr.includes('anti_archaic_scanner_secret_v1'), false);
  const defaultPack = mod.exportSchemeData(cfg, '');
  assert.strictEqual(defaultPack.customSchemes[0].name, '自定义规则分享包');
  assert.ok(defaultPack.customSchemes[0].id && defaultPack.customSchemes[0].id !== '');

  const cfgWestClosed = mod.setCustomSchemeEnabled(cfg, westId, false);
  const incomingSameName = {
    note: '群友分享西幻包',
    customSchemes: [
      {
        id: 'cs_different_random_id_999',
        name: '  西幻 ',
        enabled: true,
        rules: [
          { find: '驿车', replace: '马车', isRegex: false, name: '驿车改马车（新版）', enabled: false },
          { find: '银两', replace: '金币', isRegex: false, name: '银两改金币' }
        ]
      }
    ]
  };
  const pvSame = mod.previewImportConfigData(incomingSameName, cfgWestClosed, { mode: 'merge' });
  assert.strictEqual(pvSame.sourceKind, 'scheme-pack', '含额外元字段的单方案分享包仍应识别为 scheme-pack');
  assert.strictEqual(pvSame.addedSchemes.length, 0, '同名方案不同 id 合并时绝不得新建重复同名方案');
  assert.strictEqual(pvSame.updatedSchemes.length, 1);
  assert.strictEqual(pvSame.updatedSchemes[0].added.length, 1);
  assert.strictEqual(pvSame.updatedSchemes[0].enabledFrom, false, '预览与落盘必须保持一致，不得误报本地关闭方案将被打开');
  assert.strictEqual(pvSame.updatedSchemes[0].enabledTo, false);

  // 同规则且本地关闭的同名 scheme-pack 合并预览应返回 0 变更
  const pvNoopSamePack = mod.previewImportConfigData(sharedPack, cfgWestClosed, { mode: 'merge' });
  assert.strictEqual(pvNoopSamePack.updatedSchemes.length, 0, '规则完全相同且仅分享包带 enabled:true 时，合并预览不得误报开关变更');
  const mergedSame = mod.importConfigData(incomingSameName, cfgWestClosed, { mode: 'merge' }).config;
  assert.strictEqual(mergedSame.customSchemes.filter(s => s.name === '西幻').length, 1);
  const mergedWest = mod.getCustomScheme(mergedSame, westId);
  assert.strictEqual(mergedWest.enabled, false, 'merge 单方案分享包时不得强制翻开用户本地已关闭的同名方案');
  assert.strictEqual(mergedWest.rules.length, 2, '应保留本地 schemeId 并将新规则合并进去');
  assert.strictEqual(mergedWest.rules[0].id, westOrigRuleId, '同签名规则合并应保留本地 rule id');
  assert.strictEqual(mergedWest.rules[0].name, '驿车改马车（新版）');
  assert.strictEqual(mergedWest.rules[0].enabled, false);
  assert.deepStrictEqual(mergedSame.whitelist, ['白银城'], '局部单方案合并导入绝不得触碰用户原有白名单');

  // 局部方案包误选 replace 覆盖模式时，预览应准确列出被移除的白名单与其他方案
  const pvReplacePack = mod.previewImportConfigData(incomingSameName, cfg, { mode: 'replace' });
  assert.strictEqual(pvReplacePack.sourceKind, 'scheme-pack');
  assert.strictEqual(pvReplacePack.removedWhitelist.includes('白银城'), true);
  assert.strictEqual(pvReplacePack.removedSchemes.some(s => s.name === '现代都市'), true);

  // 4. moveCustomRulesToScheme 边界与同签名去重测试
  const badTargetMove = mod.moveCustomRulesToScheme(cfg, [westOrigRuleId], 'cs_nonexistent');
  assert.strictEqual(badTargetMove.changed, false);
  assert.ok(badTargetMove.error.includes('不存在'));
  const emptyMove = mod.moveCustomRulesToScheme(cfg, [], '');
  assert.strictEqual(emptyMove.changed, false);
  const sameSchemeMove = mod.moveCustomRulesToScheme(cfg, [westOrigRuleId], westId);
  assert.strictEqual(sameSchemeMove.changed, false);
  assert.strictEqual(sameSchemeMove.skippedCount, 1);
  const dupTargetCfg = mod.appendCustomRuleToScheme(cfg, modId, { name: '重复驿车', find: '驿车', replace: '马车', isRegex: false }).config;
  const dupMove = mod.moveCustomRulesToScheme(dupTargetCfg, [westOrigRuleId], modId);
  assert.strictEqual(dupMove.changed, true);
  assert.strictEqual(dupMove.movedCount, 1);
  assert.strictEqual(dupMove.duplicateCount, 1);
  assert.strictEqual(mod.getCustomScheme(dupMove.config, westId).rules.length, 0);
  assert.strictEqual(mod.getCustomScheme(dupMove.config, modId).rules.length, 2, '目标方案已有同签名规则时不应重复堆积');

  // 5. 全链路打通：AI 扫描重叠检测（customRules 为空但方案启用）+ 隔离区转正到指定方案 + 方案内规则误杀反推与原地修补
  const schemeOnlyCfg = mod.normalizeConfig({
    ...mod.DEFAULT_CONFIG,
    builtinEnabled: false,
    customEnabled: true,
    customRules: [],
    customSchemes: [
      {
        id: 'cs_fantasy',
        name: '西幻',
        enabled: true,
        rules: [{ id: 'r_f1', name: '正则覆盖舟子', find: '/舟子|船家/g', replace: '船夫', isRegex: true, enabled: true }]
      }
    ]
  });
  const scanOver = mod.parseAndValidateAiScanCandidates(
    '[{"word":"舟子","replace":"船夫","context":"那舟子摇船","narrow":true}]',
    '那舟子摇船过来。',
    schemeOnlyCfg
  );
  assert.strictEqual(scanOver.ok, true);
  assert.strictEqual(scanOver.candidates[0].customOverlap, true, 'customRules 为空但附加方案启用时仍须精准识别 customOverlap');
  assert.strictEqual(scanOver.candidates[0].checked, false);

  const poolItem = [{ id: 'p_w1', sourceWord: '告示', sourceReplace: '公告', find: '告示', isRegex: false, narrowFind: '/(?<=旧)告示/g', snippet: '旧告示', n: 1 }];
  const promToScheme = mod.promotePatrolPoolItems(schemeOnlyCfg, poolItem, ['p_w1'], 'cs_fantasy');
  assert.strictEqual(promToScheme.added.length, 1);
  assert.strictEqual(promToScheme.config.customRules.length, 0, '指定目标方案转正时不得污染「通用」customRules');
  assert.strictEqual(mod.getCustomScheme(promToScheme.config, 'cs_fantasy').rules.some(r => r.find === '告示'), true);

  // 方案内宽规则误杀反推 + mutateCustomRuleById 原地追加负向排除环视
  const schemeMistakeCfg = mod.appendCustomRuleToScheme(schemeOnlyCfg, 'cs_fantasy', {
    name: '西幻宽词在下',
    find: '在下',
    replace: '我',
    isRegex: false
  }).config;
  const diffRes = mod.analyzeMistakeDiff('外面我雨了', '外面在下雨了', schemeMistakeCfg);
  const hitInScheme = diffRes.hunks[0].hitRules.find(h => h.source === 'custom' && h.schemeId === 'cs_fantasy');
  assert.ok(hitInScheme, '正文调教必须能反推命中附加方案里的自定义规则');
  assert.strictEqual(hitInScheme.schemeName, '西幻');
  const patchSug = hitInScheme.suggestions.find(s => s.nextFindRegex === '/在下(?!雨)/g');
  assert.ok(patchSug);
  const patchedCfg = mod.mutateCustomRuleById(schemeMistakeCfg, hitInScheme.ruleId, r => ({
    ...r,
    find: patchSug.nextFindRegex,
    isRegex: true
  })).config;
  assert.strictEqual(mod.applyAntiArchaic('外面在下雨了', patchedCfg).text, '外面在下雨了', '原地修补方案规则后不应再误杀');

  // 6. Mock DOM 端到端点击流（真实解析 .aa-custom-chk / .aa-custom-grp-chk 与委托事件）
  const prevDoc23 = globalThis.document;
  let rt23 = null;
  try {
    const nodes23 = new Map();
    const toasts23 = [];
    let overlay23 = null;
    let parsedCustomChks = [];
    let parsedGroupChks = [];
    const mk = (tag, opts = {}) => {
      const ls = new Map();
      const cls = new Set(opts.classes || []);
      const attrs = { ...(opts.attrs || {}) };
      let htmlVal = '';
      const n = {
        tagName: String(tag || 'div').toUpperCase(),
        id: opts.id || '',
        value: opts.value ?? '',
        checked: Boolean(opts.checked),
        indeterminate: false,
        disabled: false,
        textContent: opts.textContent || '',
        get innerHTML() { return htmlVal; },
        set innerHTML(v) {
          htmlVal = String(v || '');
          if (n.id === 'aa-custom-list') {
            parsedCustomChks = [];
            parsedGroupChks = [];
            const itemRe = /<input[^>]*class="aa-custom-chk"[^>]*data-aa-cid="([^"]+)"([^>]*)>/g;
            let m;
            while ((m = itemRe.exec(htmlVal)) !== null) {
              parsedCustomChks.push(mk('input', { classes: ['aa-custom-chk'], attrs: { 'data-aa-cid': m[1] }, checked: /\bchecked\b/.test(m[2]) }));
            }
            const grpRe = /<input[^>]*class="aa-custom-grp-chk"[^>]*data-aa-gkey="([^"]+)"([^>]*)>/g;
            while ((m = grpRe.exec(htmlVal)) !== null) {
              parsedGroupChks.push(mk('input', { classes: ['aa-custom-grp-chk'], attrs: { 'data-aa-gkey': m[1] }, checked: /\bchecked\b/.test(m[2]) }));
            }
          }
        },
        scrollTop: 0,
        style: { setProperty() {} },
        isConnected: true,
        classList: {
          add: (...a) => a.forEach(x => cls.add(x)),
          remove: (...a) => a.forEach(x => cls.delete(x)),
          toggle: (x, f) => (f === undefined ? (cls.has(x) ? cls.delete(x) : cls.add(x)) : f ? cls.add(x) : cls.delete(x)),
          contains: x => cls.has(x)
        },
        getAttribute: k => (k in attrs ? attrs[k] : null),
        setAttribute: (k, v) => { attrs[k] = String(v); },
        closest: sel => (sel === '[data-aa-action]' && attrs['data-aa-action'] ? n : null),
        contains: el => el === n,
        focus() {},
        click() { if (overlay23) overlay23.dispatch('click', { target: n }); },
        addEventListener: (ev, fn) => {
          if (!ls.has(ev)) ls.set(ev, []);
          ls.get(ev).push(fn);
        },
        removeEventListener: () => {},
        dispatch: async (ev, payload = {}) => {
          const evObj = { preventDefault() {}, stopPropagation() {}, target: n, ...payload };
          for (const fn of ls.get(ev) || []) await fn(evObj);
        },
        remove: () => { n.isConnected = false; }
      };
      return n;
    };
    const get23 = sel => {
      if (!nodes23.has(sel)) nodes23.set(sel, mk('div', { id: sel.replace(/^#/, '') }));
      return nodes23.get(sel);
    };
    globalThis.document = {
      activeElement: null,
      defaultView: { addEventListener() {}, removeEventListener() {} },
      getElementById: () => null,
      createElement: tag => {
        const n = mk(tag);
        n.querySelector = sel => (sel.startsWith('#') ? get23(sel) : null);
        n.querySelectorAll = sel => {
          if (sel === '#aa-custom-list .aa-custom-chk') return parsedCustomChks;
          if (sel === '#aa-custom-list .aa-custom-grp-chk') return parsedGroupChks;
          return [];
        };
        return n;
      },
      documentElement: { appendChild: n => { overlay23 = n; } }
    };
    const mem23 = new Map([
      [
        'anti_archaic_helper_update_cache_v4',
        JSON.stringify({ checkedAt: Date.now(), result: { status: 'up-to-date', hasUpdate: false, currentVersion: mod.SCRIPT_VERSION } })
      ]
    ]);
    let failNextWrite23 = false;
    const store23 = {
      getItem: k => (mem23.has(k) ? mem23.get(k) : null),
      setItem: (k, v) => {
        if (failNextWrite23) {
          failNextWrite23 = false;
          throw new Error('QuotaExceededError');
        }
        mem23.set(k, String(v));
      },
      removeItem: k => mem23.delete(k)
    };
    rt23 = mod.initTavernHelper({
      hasTavernHelper: true,
      localStorage: store23,
      tavern_events: { MESSAGE_RECEIVED: 'm_r' },
      eventOn: () => ({ stop() {} }),
      getChatMessages: () => [],
      setChatMessages: async () => {},
      toastr: {
        info: m => toasts23.push(['info', m]),
        success: m => toasts23.push(['success', m]),
        warning: m => toasts23.push(['warning', m]),
        error: m => toasts23.push(['error', m])
      }
    });
    rt23.openPanel('custom');
    const click23 = (action, extra = {}) =>
      overlay23.dispatch('click', { target: mk('button', { attrs: { 'data-aa-action': action, ...extra } }) });

    await click23('scheme-create-open');
    get23('#aa-scheme-name-input').value = '西幻专属';
    await click23('scheme-inline-save');
    assert.strictEqual(rt23.getConfig().customSchemes.length, 1);
    const createdId = rt23.getConfig().customSchemes[0].id;
    assert.strictEqual(
      get23('#aa-scheme-hint').innerHTML.includes('aa-scheme-pill is-active') &&
        get23('#aa-scheme-hint').innerHTML.includes('当前生效方案：通用 + 西幻专属'),
      true,
      '多方案同时启用时应以生效胶囊明确提示当前生效方案组合'
    );

    // 关闭「西幻专属」后再借用「杀客官」：验证字段一致、不生效提示与重复借用拦截
    get23('#aa-scheme-enabled').checked = false;
    await get23('#aa-scheme-enabled').dispatch('change');
    assert.strictEqual(mod.getCustomScheme(rt23.getConfig(), createdId).enabled, false);
    const baseKeguan = mod.RAW_RULES.find(r => r[1] === '杀客官');
    await click23('builtin-copy-to-scheme', { 'data-aa-name': '杀客官' });
    const borrowed = mod.getCustomScheme(rt23.getConfig(), createdId).rules;
    assert.strictEqual(borrowed.length, 1);
    assert.strictEqual(borrowed[0].name, '[借用] 杀客官');
    assert.strictEqual(borrowed[0].find, `/${baseKeguan[2]}/${baseKeguan[3]}`);
    assert.strictEqual(borrowed[0].replace, baseKeguan[4]);
    assert.strictEqual(borrowed[0].isRegex, true);
    assert.strictEqual(rt23.getConfig().customRules.length, 0, '借用应进入当前选中方案而非污染「通用」');
    assert.strictEqual(toasts23.some(([t, m]) => t === 'success' && m.includes('暂不生效')), true, '借用到已关闭方案应给出暂不生效提醒');
    await click23('builtin-copy-to-scheme', { 'data-aa-name': '杀客官' });
    assert.strictEqual(mod.getCustomScheme(rt23.getConfig(), createdId).rules.length, 1, '重复借用同一规则应去重拦截');

    // 点击「仅用此项」后，「通用」被关、「西幻专属」开启
    await click23('scheme-use-only');
    assert.strictEqual(rt23.getConfig().defaultSchemeEnabled, false);
    assert.strictEqual(mod.getCustomScheme(rt23.getConfig(), createdId).enabled, true);
    assert.strictEqual(
      get23('#aa-scheme-hint').innerHTML.includes('当前生效方案：西幻专属') &&
        !get23('#aa-scheme-hint').innerHTML.includes('通用 + 西幻专属'),
      true,
      '单开后胶囊提示应更新为仅当前方案生效'
    );

    // 7. 添加 2 条同核心词 [AI] 规则，实测分组复选框半选(indeterminate)与整组勾选 + 筛选所见即所移 + 写盘失败回滚
    const aiRule1 = { name: '[AI] 「避驿车」局部修正：驿车→马车', find: '/(?<=避)驿车/g', replace: '马车', isRegex: true };
    const aiRule2 = { name: '[AI] 「乘驿车」局部修正：驿车→马车', find: '/(?<=乘)驿车/g', replace: '马车', isRegex: true };
    for (const r of [aiRule1, aiRule2]) {
      get23('#aa-cf-name').value = r.name;
      get23('#aa-cf-find').value = r.find;
      get23('#aa-cf-replace').value = r.replace;
      get23('#aa-cf-regex').checked = true;
      await click23('custom-submit');
    }
    const westRulesBefore = mod.getCustomScheme(rt23.getConfig(), createdId).rules;
    assert.strictEqual(westRulesBefore.length, 3);
    await click23('custom-batch-toggle');
    assert.strictEqual(get23('#aa-custom-batch-bar').style.display, 'block');
    assert.strictEqual(parsedGroupChks.length, 1, '2 条同核心词 [AI] 规则在批量模式下应渲染分组复选框');
    // 展开该 [AI] 分组以渲染内部 2 条单选复选框
    const gkey = parsedGroupChks[0].getAttribute('data-aa-gkey');
    await click23('toggle-ai-group', { 'data-aa-gkey': gkey });
    assert.strictEqual(parsedCustomChks.length, 3);
    // 勾选分组内第 1 条 [AI] 规则 -> 分组复选框应进入半选态 indeterminate=true, checked=false
    const firstAiId = westRulesBefore.find(r => r.find === aiRule1.find).id;
    const firstAiChk = parsedCustomChks.find(c => c.getAttribute('data-aa-cid') === firstAiId);
    firstAiChk.checked = true;
    await get23('#aa-custom-list').dispatch('change', { target: firstAiChk });
    assert.strictEqual(get23('#aa-custom-batch-count').textContent, '1');
    assert.strictEqual(parsedGroupChks[0].indeterminate, true, '分组部分选中时应为半选态');
    assert.strictEqual(parsedGroupChks[0].checked, false);
    // 勾选分组复选框 -> 整组 2 条全部选中，indeterminate=false, checked=true
    parsedGroupChks[0].checked = true;
    await get23('#aa-custom-list').dispatch('change', { target: parsedGroupChks[0] });
    assert.strictEqual(get23('#aa-custom-batch-count').textContent, '2');
    assert.strictEqual(parsedGroupChks[0].indeterminate, false);
    assert.strictEqual(parsedGroupChks[0].checked, true);

    // 筛选态下不可见的已选项自动清空（P2-2 所见即所移）
    get23('#aa-custom-search').value = '杀客官';
    await get23('#aa-custom-search').dispatch('input');
    assert.strictEqual(get23('#aa-custom-batch-count').textContent, '0', '筛选隐藏掉已勾选规则时应自动清空不可见勾选');
    await click23('custom-clear-search');

    // 全选后模拟写盘失败 -> 内存回滚不丢规则、不退出批量模式
    await click23('custom-batch-select-all');
    assert.strictEqual(get23('#aa-custom-batch-count').textContent, '3');
    failNextWrite23 = true;
    await click23('custom-batch-move');
    assert.strictEqual(mod.getCustomScheme(rt23.getConfig(), createdId).rules.length, 3, '写盘失败时必须完整回滚内存态');
    assert.strictEqual(rt23.getConfig().customRules.length, 0);
    assert.strictEqual(get23('#aa-custom-batch-bar').style.display, 'block');

    // 正常写盘 -> 3 条全部移入「通用」且保留原 id，自动退出批量模式
    const expectedIds = westRulesBefore.map(r => r.id);
    await click23('custom-batch-move');
    assert.strictEqual(mod.getCustomScheme(rt23.getConfig(), createdId).rules.length, 0);
    assert.deepStrictEqual(rt23.getConfig().customRules.map(r => r.id), expectedIds, '移动后应保留全部原规则 id 与顺序');
    assert.strictEqual(get23('#aa-custom-batch-bar').style.display, 'none');

    // 8. P1-3 回归：编辑中规则被外部删除后再点保存修改，绝不得复活或误写入「通用」
    const editTargetId = expectedIds[0];
    await click23('custom-edit', { 'data-aa-id': editTargetId });
    // 模拟另一标签页直接从 localStorage 删除该规则
    const rawSaved = JSON.parse(mem23.get('anti_archaic_helper_config_v1'));
    rawSaved.customRules = rawSaved.customRules.filter(r => r.id !== editTargetId);
    mem23.set('anti_archaic_helper_config_v1', JSON.stringify(rawSaved));
    get23('#aa-cf-find').value = '复活测试';
    get23('#aa-cf-replace').value = '不该出现';
    get23('#aa-cf-regex').checked = false;
    await click23('custom-submit');
    assert.strictEqual(
      rt23.getConfig().customRules.some(r => r.find === '复活测试'),
      false,
      '编辑中规则被外部删除后提交修改绝不得静默复活为新规则'
    );
    assert.strictEqual(toasts23.some(([t, m]) => t === 'warning' && m.includes('已被删除')), true);

    // 9. 手动新增重复规则不误报绿色成功 + scheme-pack 覆盖/合并模式强断言
    const beforeDupCount = rt23.getConfig().customRules.length;
    const beforeSuccessLen = toasts23.filter(([t]) => t === 'success').length;
    get23('#aa-cf-name').value = '重复测试';
    get23('#aa-cf-find').value = aiRule1.find;
    get23('#aa-cf-replace').value = aiRule1.replace;
    get23('#aa-cf-regex').checked = true;
    await click23('custom-submit');
    assert.strictEqual(rt23.getConfig().customRules.length, beforeDupCount, '手动提交重复规则不得重复入库');
    assert.strictEqual(toasts23.filter(([t]) => t === 'success').length, beforeSuccessLen, '手动提交重复规则绝不得弹出绿色成功提示');
    assert.strictEqual(toasts23.some(([t, m]) => t === 'info' && m.includes('已存在')), true);

    get23('#aa-import-text').value = JSON.stringify(incomingSameName);
    get23('#aa-import-mode').value = 'merge';
    await click23('import-preview');
    assert.strictEqual(
      get23('#aa-import-preview-box').innerHTML.includes('选择覆盖模式会清空'),
      false,
      '合并模式下不应显示覆盖模式高危警示'
    );
    get23('#aa-import-mode').value = 'replace';
    await click23('import-preview');
    assert.strictEqual(
      get23('#aa-import-preview-box').innerHTML.includes('aa-pv-card del') &&
        get23('#aa-import-preview-box').innerHTML.includes('选择覆盖模式会清空'),
      true,
      '局部方案包在覆盖导入预览下必须显示红色防误覆盖警示卡片'
    );

    // reset-all 彻底清空方案并复位
    const rst = mk('button', { attrs: { 'data-aa-action': 'reset-all' }, textContent: '恢复出厂默认设置' });
    await overlay23.dispatch('click', { target: rst });
    await overlay23.dispatch('click', { target: rst });
    assert.strictEqual(rt23.getConfig().customSchemes.length, 0);
    assert.strictEqual(rt23.getConfig().defaultSchemeEnabled, true);
  } finally {
    if (rt23) rt23.destroy();
    globalThis.document = prevDoc23;
  }
});

(async () => {
  let pass = 0;
  let fail = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  [PASS] ${t.name}`);
      pass++;
    } catch (err) {
      console.error(`  [FAIL] ${t.name}\n         ${err.stack || err.message}`);
      fail++;
    }
  }
  console.log(`\n[SCRIPTS-TEST] pass=${pass} fail=${fail}`);
  if (fail > 0) process.exit(1);
})();
