const http = require('http');
const fs = require('fs');
const path = require('path');
const {
  inspectCardBuffer,
  deployToCardBuffer,
  removeFromCardBuffer,
  analyzeMistakes,
  applyRuleFixes,
  backupFile
} = require('./card-lib');
const {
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
  pullUpstreamUpdates,
  previewNewRule,
  createNewRule
} = require('./local-store');

const HTML_PAGE = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>古法杀古风 · 角色卡部署、误杀原句反推与本地工作台</title>
<style>
  :root {
    --bg: #0f1419;
    --panel: #161d24;
    --panel-2: #1d2630;
    --border: #2a3644;
    --text: #e6edf3;
    --muted: #8b949e;
    --accent: #58a6ff;
    --green: #3fb950;
    --amber: #d29922;
    --red: #f85149;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    background: var(--bg);
    color: var(--text);
    line-height: 1.55;
  }
  header {
    padding: 14px 24px;
    border-bottom: 1px solid var(--border);
    background: var(--panel);
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
  }
  header h1 { margin: 0; font-size: 17px; font-weight: 600; }
  .tabs { display: flex; gap: 8px; flex-wrap: wrap; }
  .tab-btn {
    background: var(--panel-2);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 7px 13px;
    border-radius: 8px;
    cursor: pointer;
    font-size: 13px;
  }
  .tab-btn.active { background: var(--accent); color: #081018; border-color: var(--accent); font-weight: 600; }
  main { max-width: 1160px; margin: 18px auto; padding: 0 20px 56px; }
  .section { display: none; }
  .section.active { display: block; }
  .card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 18px;
    margin-bottom: 16px;
  }
  .card h2 { margin: 0 0 12px; font-size: 16px; }
  .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
  .col { flex: 1; min-width: 280px; }
  .dropzone {
    border: 2px dashed var(--border);
    border-radius: 10px;
    padding: 24px;
    text-align: center;
    cursor: pointer;
    background: var(--panel-2);
  }
  .dropzone.drag { border-color: var(--accent); }
  textarea, input[type="text"], select {
    width: 100%;
    background: #0b1015;
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 9px 11px;
    font-family: Consolas, "Cascadia Code", "Microsoft YaHei", monospace;
    font-size: 13px;
  }
  textarea { min-height: 120px; resize: vertical; }
  button.btn {
    background: var(--panel-2);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 7px 13px;
    border-radius: 8px;
    cursor: pointer;
    font-size: 13px;
  }
  button.btn.sm { padding: 4px 9px; font-size: 12px; }
  button.btn.primary { background: var(--accent); color: #081018; border-color: var(--accent); font-weight: 600; }
  button.btn.danger { background: #3b1818; color: #ff9492; border-color: #6e2b2b; }
  button.btn.danger.arming { background: #9e2222; color: #fff; border-color: #ff6b6b; font-weight: 600; }
  button.btn.success { background: #163322; color: #7ee787; border-color: #26593a; }
  button.btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 12px;
    border: 1px solid var(--border);
    background: var(--panel-2);
  }
  .badge.ok { color: var(--green); border-color: #26593a; }
  .badge.warn { color: var(--amber); border-color: #694c14; }
  .badge.err { color: var(--red); border-color: #6e2b2b; }
  .suspect-box {
    background: #0b1015;
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 12px;
    min-height: 70px;
    white-space: pre-wrap;
    word-break: break-all;
    font-size: 14px;
    line-height: 1.75;
  }
  mark.suspect {
    cursor: pointer;
    padding: 1px 4px;
    border-radius: 4px;
    transition: transform .1s;
  }
  mark.suspect.high {
    background: rgba(210, 153, 34, 0.28);
    color: #ffd369;
    border-bottom: 2px solid var(--amber);
  }
  mark.suspect.normal {
    background: rgba(139, 148, 158, 0.18);
    color: var(--text);
    border-bottom: 1px dashed var(--muted);
  }
  mark.suspect:hover { outline: 1px solid var(--accent); }
  .hunk-card {
    background: var(--panel-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 14px;
    margin-top: 12px;
  }
  .sug-item {
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 10px 12px;
    margin-top: 8px;
    background: #10161d;
  }
  .cand-btn {
    margin: 4px 6px 4px 0;
    background: #101923;
    color: var(--text);
    border: 1px solid var(--border);
    padding: 5px 10px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 13px;
  }
  .cand-btn:hover { border-color: var(--accent); }
  code { font-family: Consolas, "Cascadia Code", monospace; font-size: 12px; word-break: break-all; }
  .muted { color: var(--muted); font-size: 13px; }
  .status-line { margin-top: 10px; font-size: 13px; }
  .rule-row {
    background: var(--panel-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 12px;
    margin-top: 10px;
  }
  .history-box {
    margin-top: 8px;
    padding: 8px 10px;
    background: #0b1015;
    border: 1px solid var(--border);
    border-radius: 6px;
  }
  .tab-btn { position: relative; }
  .red-dot {
    position: absolute;
    top: -4px;
    right: -4px;
    min-width: 10px;
    height: 10px;
    padding: 0 4px;
    border-radius: 999px;
    background: var(--red);
    color: #fff;
    font-size: 10px;
    line-height: 14px;
    font-weight: 700;
    box-shadow: 0 0 0 2px var(--panel);
  }
</style>
</head>
<body>
<header>
  <h1>古法杀古风 · 角色卡与本地覆盖工作台 <span id="headerSummary" class="badge">加载中...</span></h1>
  <div class="tabs">
    <button class="tab-btn active" data-tab="card-tab">1. 角色卡部署 / 剔除</button>
    <button class="tab-btn" data-tab="fix-tab">2. 误杀抓取 &amp; 原句反推</button>
    <button class="tab-btn" data-tab="rules-tab">3. 本地规则 &amp; 历史还原</button>
    <button class="tab-btn" data-tab="sync-tab">4. 冲突 / 热更新 / 分享 <span id="conflictBadge" class="badge warn" style="display:none;">0</span><span id="updateDot" class="red-dot" style="display:none;"></span></button>
  </div>
</header>

<main>
  <section id="card-tab" class="section active">
    <div class="card">
      <h2>方式 A：拖入或选择角色卡（自动按“官方 + 本地覆盖优先”合并后部署或剔除）</h2>
      <div id="dropzone" class="dropzone">
        <div>点击选择或拖入 SillyTavern 角色卡（<code>.png</code> / <code>.json</code>）</div>
        <div class="muted" style="margin-top:6px;">同步兼容 PNG V2 (chara) 与 V3 (ccv3)，绝不损伤原卡自带正则</div>
        <input id="cardFileInput" type="file" accept=".png,.json" style="display:none" />
      </div>
      <div id="cardInfoBox" class="status-line"></div>
      <div class="row" style="margin-top:12px;">
        <button id="btnDeployBlob" class="btn primary" disabled>一键部署 / 同步最新杀古风并下载</button>
        <button id="btnRemoveBlob" class="btn danger" disabled>一键剔除杀古风</button>
      </div>
    </div>

    <div class="card">
      <h2>方式 B：直接按本地路径原地处理（自动生成 .bak 备份）</h2>
      <div class="row">
        <input id="localCardPath" type="text" placeholder="输入本地角色卡绝对路径，例如 F:\\cards\\alice.png" style="flex:1;" />
        <button id="btnInspectPath" class="btn">检查</button>
        <button id="btnDeployPath" class="btn primary">原地部署</button>
        <button id="btnRemovePath" class="btn danger">原地剔除</button>
      </div>
      <div id="localPathStatus" class="status-line"></div>
    </div>
  </section>

  <section id="fix-tab" class="section">
    <div class="card">
      <h2>1. 复制长正文（自动抓取可疑替换词，点击可疑词直接看“可能的原句”）</h2>
      <div class="row">
        <div class="col">
          <div class="muted" style="margin-bottom:6px;">贴入酒馆正文（含正常词、正常杀及多处误杀）：</div>
          <textarea id="mistakenText" placeholder="例：我今天我面钓了一条鱼，但是鱼很大，我我，拉不起来。"></textarea>
        </div>
        <div class="col">
          <div class="muted" style="margin-bottom:6px;">右侧为修正后期望正文（可点下方高亮词直接点选原句，也可手动修改）：</div>
          <textarea id="correctedText" placeholder="点下方“扫描正文”后点击高亮词选原句，或直接在此框把误杀改对..."></textarea>
        </div>
      </div>
      <div class="row" style="margin-top:10px;">
        <button id="btnScanText" class="btn">扫描正文并提示可能原句</button>
        <button id="btnAnalyze" class="btn primary">分析差异并生成正则补丁</button>
      </div>
      <div style="margin-top:12px;">
        <div class="muted" style="margin-bottom:4px;">可交互正文预览（<b>橙色=高可疑搭配，点击即看“可能原句”</b>；灰底=常见单字）：</div>
        <div id="suspectPreview" class="suspect-box">等待输入正文并点击“扫描正文”...</div>
      </div>
      <div id="originalPromptPanel" class="hunk-card" style="display:none;"></div>
    </div>

    <div class="card">
      <h2>2. 溯源结果与修复应用</h2>
      <div id="analysisResult" class="muted">先扫描正文点选原句或修改右侧期望文本，再点击“分析差异并生成正则补丁”。</div>
      <div class="row" style="margin-top:14px;">
        <select id="saveModeSelect" style="width:auto;">
          <option value="local">保存到本地存档（推荐：更新上游时不丢失，优先本地）</option>
          <option value="repo">直接写回仓库规则并更新基线（作者维护模式）</option>
        </select>
        <label class="muted"><input id="chkAddCases" type="checkbox" checked /> 加入回归测试用例</label>
        <button id="btnApplyFixes" class="btn success" disabled>应用选中修复</button>
      </div>
      <div id="applyStatus" class="status-line"></div>
    </div>
  </section>

  <section id="rules-tab" class="section">
    <div class="card">
      <h2>手动新增正则（自动包装 /.../g、生成 13 字段与 UUID，提交前自动过回归门禁）</h2>
      <div class="row">
        <div class="col">
          <div class="muted" style="margin-bottom:4px;">匹配词或完整正则（如 <code>丹炉|炼丹炉</code> 或 <code>/丹炉/g</code>）：</div>
          <input id="newRuleRegex" type="text" placeholder="例：丹炉|炼丹炉" />
        </div>
        <div class="col">
          <div class="muted" style="margin-bottom:4px;">替换词（留空表示删除匹配词）：</div>
          <input id="newRuleReplace" type="text" placeholder="例：炼金炉" />
        </div>
      </div>
      <div class="row" style="margin-top:8px;">
        <div class="col">
          <div class="muted" style="margin-bottom:4px;">规则名称（可选，留空自动生成 <code>杀原词→替换词</code>）：</div>
          <input id="newRuleName" type="text" placeholder="例：杀丹炉|炼丹炉→炼金炉" />
        </div>
        <div class="col">
          <div class="muted" style="margin-bottom:4px;">自测句子（推荐填写，用于预览并自动加入回归测试）：</div>
          <input id="newRuleSample" type="text" placeholder="例：法师站在炼丹炉前调配魔药" />
        </div>
      </div>
      <div class="row" style="margin-top:10px;">
        <select id="newRuleMode" style="width:auto;">
          <option value="local">保存到本地存档（推荐：更新不丢失、可分享、可删除）</option>
          <option value="repo">直接新建到仓库文件并更新基线（作者模式，需填自测句）</option>
        </select>
        <button id="btnPreviewNewRule" class="btn">试跑预检</button>
        <button id="btnCreateNewRule" class="btn primary">确认添加正则</button>
      </div>
      <div id="newRuleStatus" class="status-line"></div>
    </div>

    <div class="card">
      <h2>本地规则管理（单条一键还原 / 查看与回退历史 / 两步点击屏蔽剔除）</h2>
      <div class="row" style="margin-bottom:10px;">
        <input id="ruleSearch" type="text" placeholder="搜索文件名、scriptName、正则或替换词..." style="flex:1;" />
        <select id="ruleFilter" style="width:auto;">
          <option value="modified">仅看本地改过 / 冲突 / 已屏蔽</option>
          <option value="all">显示全部规则</option>
        </select>
        <button id="btnRefreshRules" class="btn">刷新</button>
      </div>
      <div id="rulesListBox" class="muted">加载中...</div>
    </div>
  </section>

  <section id="sync-tab" class="section">
    <div class="card">
      <h2>冲突列表（本地优先生效，需人工裁决的三方/跨规则冲突）</h2>
      <div id="conflictsBox" class="muted">暂无冲突。</div>
    </div>

    <div class="card">
      <h2>官方正则包热更新（后台静默检查 + 5 分钟冷却缓存，拉取后即时热生效）</h2>
      <div id="updateSummaryBar" class="status-line muted" style="margin-bottom:10px;">正在检查官方最新正则包...</div>
      <div class="row">
        <button id="btnCheckUpdates" class="btn">强制检查官方更新</button>
        <button id="btnPullUpdates" class="btn primary" style="display:none;">一键拉取最新正则包并热生效</button>
      </div>
      <div id="updatesPreviewBox" class="status-line muted"></div>
    </div>

    <div class="card">
      <h2>导入 / 导出（分享补丁包与全量合集，导入含预览 + 二次确认）</h2>
      <div class="row">
        <input id="exportAuthorNote" type="text" placeholder="导出分享备注（如：修正西方奇幻常见误杀）" style="flex:1;" />
        <label class="muted"><input id="chkExportHistory" type="checkbox" /> 含历史记录</label>
        <button id="btnExportPatch" class="btn primary">导出分享补丁 (.json)</button>
        <button id="btnExportFull" class="btn">导出全量合并规则 (.json)</button>
      </div>
      <div class="row" style="margin-top:14px;">
        <input id="importPatchInput" type="file" accept=".json" style="display:none" />
        <button id="btnPickImport" class="btn">选择别人分享的补丁包 (.json) 并预览</button>
      </div>
      <div id="importPreviewBox" class="status-line"></div>
    </div>
  </section>
</main>

<script>
const $ = id => document.getElementById(id);
let currentCardBase64 = null;
let currentCardName = '';
let selectedPatches = new Map();
let pendingNewCases = [];
let cachedState = null;
let lastOriginalPrompts = [];
let pendingImportObj = null;

function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function twoStepConfirm(btn, defaultLabel, armedLabel, onConfirmed) {
  if (btn.dataset.armed === '1') {
    clearTimeout(Number(btn.dataset.timer || 0));
    btn.dataset.armed = '0';
    btn.classList.remove('arming');
    btn.textContent = defaultLabel;
    onConfirmed();
    return;
  }
  btn.dataset.armed = '1';
  btn.classList.add('arming');
  btn.textContent = armedLabel;
  btn.dataset.timer = String(setTimeout(() => {
    btn.dataset.armed = '0';
    btn.classList.remove('arming');
    btn.textContent = defaultLabel;
  }, 3500));
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    $(btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'rules-tab' || btn.dataset.tab === 'sync-tab') refreshState();
  };
});

async function api(url, body = null) {
  const opts = body === null
    ? { method: 'GET' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const res = await fetch(url, opts);
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || '请求失败');
    err.detail = data.detail;
    throw err;
  }
  return data;
}

function downloadJson(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2) + '\\n'], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

function downloadBase64(b64, fileName) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes]);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

// ---------------- 角色卡部署 / 剔除 ----------------
function renderCardInfo(info) {
  return \`<span class="badge ok">\${escHtml(info.format.toUpperCase())} (\${escHtml(info.chunkKeys.join('+'))})</span>
    角色：<b>\${escHtml(info.cardName)}</b> ｜ 原生正则：<b>\${info.nativeRegexCount}</b> ｜ 杀古风：<b>\${info.antiArchaicByIdCount}/\${info.repoTotalCount}</b> ｜ 旧残留：<b>\${info.antiArchaicLegacyCount}</b>\`;
}

async function handleSelectedFile(file) {
  currentCardName = file.name;
  currentCardBase64 = arrayBufferToBase64(await file.arrayBuffer());
  $('cardInfoBox').innerHTML = '<span class="muted">解析中...</span>';
  try {
    const info = await api('/api/card/inspect', { base64: currentCardBase64, fileName: currentCardName });
    $('cardInfoBox').innerHTML = renderCardInfo(info);
    $('btnDeployBlob').disabled = false;
    $('btnRemoveBlob').disabled = false;
  } catch (e) {
    $('cardInfoBox').innerHTML = '<span class="badge err">' + escHtml(e.message) + '</span>';
    $('btnDeployBlob').disabled = true;
    $('btnRemoveBlob').disabled = true;
  }
}

$('dropzone').onclick = () => $('cardFileInput').click();
$('cardFileInput').onchange = e => e.target.files[0] && handleSelectedFile(e.target.files[0]);
$('dropzone').ondragover = e => { e.preventDefault(); $('dropzone').classList.add('drag'); };
$('dropzone').ondragleave = () => $('dropzone').classList.remove('drag');
$('dropzone').ondrop = e => {
  e.preventDefault();
  $('dropzone').classList.remove('drag');
  if (e.dataTransfer.files[0]) handleSelectedFile(e.dataTransfer.files[0]);
};

$('btnDeployBlob').onclick = async () => {
  try {
    const data = await api('/api/card/deploy', { base64: currentCardBase64, fileName: currentCardName });
    downloadBase64(data.base64, 'deployed-' + currentCardName);
    $('cardInfoBox').innerHTML = renderCardInfo(data.summary) + ' <span class="badge ok">已部署并下载</span>';
  } catch (e) {
    $('cardInfoBox').innerHTML = '<span class="badge err">' + escHtml(e.message) + '</span>';
  }
};

$('btnRemoveBlob').onclick = () => {
  twoStepConfirm($('btnRemoveBlob'), '一键剔除杀古风', '确认彻底剔除？(再点执行)', async () => {
    try {
      const data = await api('/api/card/remove', { base64: currentCardBase64, fileName: currentCardName });
      downloadBase64(data.base64, 'cleaned-' + currentCardName);
      $('cardInfoBox').innerHTML = renderCardInfo(data.summary) + ' <span class="badge ok">已剔除 ' + data.removedCount + ' 条并下载</span>';
    } catch (e) {
      $('cardInfoBox').innerHTML = '<span class="badge err">' + escHtml(e.message) + '</span>';
    }
  });
};

async function runPathOp(endpoint) {
  const filePath = $('localCardPath').value.trim();
  if (!filePath) return;
  try {
    const data = await api(endpoint, { filePath });
    const info = data.summary || data;
    let extra = '';
    if (data.backupPath) extra = ' <span class="badge ok">已备份 ' + escHtml(data.backupPath) + '</span>';
    if (typeof data.removedCount === 'number') extra += ' <span class="badge ok">剔除 ' + data.removedCount + ' 条</span>';
    $('localPathStatus').innerHTML = renderCardInfo(info) + extra;
  } catch (e) {
    $('localPathStatus').innerHTML = '<span class="badge err">' + escHtml(e.message) + '</span>';
  }
}

$('btnInspectPath').onclick = () => runPathOp('/api/card/inspect');
$('btnDeployPath').onclick = () => runPathOp('/api/card/deploy');
$('btnRemovePath').onclick = () => {
  twoStepConfirm($('btnRemovePath'), '原地剔除', '确认删除卡内正则？', () => runPathOp('/api/card/remove'));
};

// ---------------- 误杀抓取 & 原句反推 ----------------
function renderInteractivePreview(text, prompts) {
  if (!text) return '<span class="muted">等待输入正文...</span>';
  if (!prompts || !prompts.length) return escHtml(text);
  let html = '';
  let pos = 0;
  prompts.forEach((p, idx) => {
    if (p.start < pos) return;
    if (p.start > pos) html += escHtml(text.slice(pos, p.start));
    html += \`<mark class="suspect \${p.suspicion}" data-pidx="\${idx}" title="点击查看可能的原句 (\${p.candidates.length} 个候选)">\${escHtml(text.slice(p.start, p.end))}</mark>\`;
    pos = p.end;
  });
  if (pos < text.length) html += escHtml(text.slice(pos));
  return html;
}

function showOriginalCandidates(idx) {
  const item = lastOriginalPrompts[idx];
  const panel = $('originalPromptPanel');
  if (!item) return;
  panel.style.display = 'block';
  if (!item.candidates.length) {
    panel.innerHTML = \`<div>已选中 <code>\${escHtml(item.replaceString)}</code>：暂无可直接反推的原词（可直接在右框手工改写）。</div>\`;
    return;
  }
  panel.innerHTML = \`<div><b>疑似替换点：</b><code>\${escHtml(item.ctxBefore)}</code><b>[\${escHtml(item.replaceString)}]</b><code>\${escHtml(item.ctxAfter)}</code>
    <span class="muted">（点选下方任一可能的原句，自动填入右框并分析修复）</span></div>
    <div style="margin-top:8px;">\` +
    item.candidates.map((c, cIdx) =>
      \`<button class="cand-btn" data-pidx="\${idx}" data-cidx="\${cIdx}">
        \${escHtml(item.ctxBefore)}<b style="color:#7ee787;">\${escHtml(c.originalWord)}</b>\${escHtml(item.ctxAfter)}
        <span class="muted">(\${escHtml(c.ruleFile.replace(/^regex-|\\.json$/g, ''))})</span>
      </button>\`
    ).join('') + '</div>';

  panel.querySelectorAll('.cand-btn').forEach(btn => {
    btn.onclick = () => {
      const p = lastOriginalPrompts[Number(btn.dataset.pidx)];
      const cand = p.candidates[Number(btn.dataset.cidx)];
      const baseText = $('correctedText').value || $('mistakenText').value;
      // 尽量按原文位置或前后文上下文精确替换到右框
      const targetSlice = p.ctxBefore + p.replaceString + p.ctxAfter;
      const replaceSlice = p.ctxBefore + cand.originalWord + p.ctxAfter;
      if (baseText.includes(targetSlice)) {
        $('correctedText').value = baseText.replace(targetSlice, replaceSlice);
      } else {
        const orig = $('mistakenText').value;
        $('correctedText').value = orig.slice(0, p.start) + cand.originalWord + orig.slice(p.end);
      }
      $('btnAnalyze').click();
    };
  });
}

$('btnScanText').onclick = async () => {
  const txt = $('mistakenText').value;
  if (!$('correctedText').value.trim()) $('correctedText').value = txt;
  $('originalPromptPanel').style.display = 'none';
  try {
    const data = await api('/api/analyze', { mistakenText: txt, correctedText: txt });
    lastOriginalPrompts = data.originalPrompts || [];
    $('suspectPreview').innerHTML = renderInteractivePreview(txt, lastOriginalPrompts);
    $('suspectPreview').querySelectorAll('mark.suspect').forEach(mk => {
      mk.onclick = () => showOriginalCandidates(Number(mk.dataset.pidx));
    });
    const firstHigh = lastOriginalPrompts.findIndex(x => x.suspicion === 'high' && x.candidates.length > 0);
    if (firstHigh >= 0) showOriginalCandidates(firstHigh);
  } catch (e) {
    $('suspectPreview').textContent = e.message;
  }
};

$('btnAnalyze').onclick = async () => {
  const mistakenText = $('mistakenText').value;
  const correctedText = $('correctedText').value;
  selectedPatches = new Map();
  pendingNewCases = [];
  $('btnApplyFixes').disabled = true;
  $('applyStatus').innerHTML = '';

  try {
    const data = await api('/api/analyze', { mistakenText, correctedText });
    lastOriginalPrompts = data.originalPrompts || [];
    $('suspectPreview').innerHTML = renderInteractivePreview(mistakenText, lastOriginalPrompts);
    $('suspectPreview').querySelectorAll('mark.suspect').forEach(mk => {
      mk.onclick = () => showOriginalCandidates(Number(mk.dataset.pidx));
    });

    if (data.mode === 'search-only') {
      $('analysisResult').innerHTML = data.reverseMatches.length
        ? '<div class="muted">左右文本相同。你可以直接点击上方正文中的橙色词挑选原句，或直接修改右框后再点分析。</div>' +
          data.reverseMatches.map(r => \`<div class="hunk-card"><b>\${escHtml(r.file)}</b> <code>\${escHtml(r.findRegex)}</code></div>\`).join('')
        : '<span class="badge warn">左右文本相同且未命中非空替换词；如属删空型误杀请在右框补上被删掉的字再分析。</span>';
      return;
    }

    if (!data.hunks.length) {
      $('analysisResult').innerHTML = '<span class="badge warn">两段文本一致。</span>';
      return;
    }

    let html = '';
    data.hunks.forEach((h, hIdx) => {
      html += \`<div class="hunk-card">
        <div><b>改动 #\${hIdx + 1}</b>：<code>\${escHtml(h.oldPart || '(空)')}</code> → <code>\${escHtml(h.newPart || '(空)')}</code>
          <span class="muted">（上下文：...\${escHtml(h.ctxBefore)}[ ]\${escHtml(h.ctxAfter)}...）</span></div>\`;

      if (h.hitRules.length === 0) {
        html += '<div class="status-line"><span class="badge warn">修改后未命中现有规则（可能是手动改写成了另一个新词）。</span></div></div>';
        return;
      }

      const fullWindowInput = h.ctxBefore + h.newPart + h.ctxAfter;
      pendingNewCases.push(['自修复-' + (h.newPart || h.oldPart).slice(0, 10), '__ALL__', fullWindowInput, fullWindowInput]);

      h.hitRules.forEach((hr, rIdx) => {
        const key = hIdx + ':' + rIdx;
        html += \`<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border);">
          <div>命中规则：<b>\${escHtml(hr.file)}</b> <span class="badge">匹配: \${escHtml(hr.matchedText)}</span> <span class="badge">替换为: \${escHtml(hr.replaceString || '空')}</span></div>
          <div class="muted" style="margin:4px 0;">当前正则：<code>\${escHtml(hr.findRegex)}</code></div>\`;

        hr.suggestions.forEach((sug, sIdx) => {
          const checked = sIdx === 0 ? 'checked' : '';
          if (sIdx === 0) {
            selectedPatches.set(key, { file: hr.file, findRegex: sug.nextFindRegex, replaceString: hr.replaceString, note: sug.label });
            $('btnApplyFixes').disabled = false;
          }
          const badge = sug.regressionOk
            ? \`<span class="badge ok">回归 \${sug.pass}/\${sug.pass + sug.fail} 全过</span>\`
            : \`<span class="badge err">回归冲突 fail=\${sug.fail}</span>\`;
          html += \`<label class="sug-item" style="display:block;cursor:pointer;">
            <div><input type="radio" name="pick-\${key}" value="\${sIdx}" \${checked} data-key="\${key}" data-file="\${escHtml(hr.file)}" data-regex="\${escHtml(sug.nextFindRegex)}" data-rep="\${escHtml(hr.replaceString)}" data-note="\${escHtml(sug.label)}" />
              <b>\${escHtml(sug.label)}</b> \${badge}</div>
            <div class="muted" style="margin-top:4px;">\${escHtml(sug.desc)}</div>
            <div style="margin-top:4px;"><code>\${escHtml(sug.nextFindRegex)}</code></div>
          </label>\`;
        });

        html += \`<div style="margin-top:8px;">
          <div class="muted">或手动微调 findRegex：</div>
          <input type="text" class="manual-regex" data-key="\${key}" data-file="\${escHtml(hr.file)}" data-rep="\${escHtml(hr.replaceString)}" value="\${escHtml(hr.suggestions[0]?.nextFindRegex || hr.findRegex)}" />
        </div></div>\`;
      });

      html += '</div>';
    });

    $('analysisResult').innerHTML = html;

    document.querySelectorAll('input[type="radio"][data-key]').forEach(radio => {
      radio.onchange = () => {
        const key = radio.dataset.key;
        selectedPatches.set(key, { file: radio.dataset.file, findRegex: radio.dataset.regex, replaceString: radio.dataset.rep, note: radio.dataset.note });
        const manual = document.querySelector(\`.manual-regex[data-key="\${key}"]\`);
        if (manual) manual.value = radio.dataset.regex;
      };
    });

    document.querySelectorAll('.manual-regex').forEach(inp => {
      inp.oninput = () => {
        const key = inp.dataset.key;
        const val = inp.value.trim();
        if (val) {
          selectedPatches.set(key, { file: inp.dataset.file, findRegex: val, replaceString: inp.dataset.rep, note: '手动微调' });
        } else {
          selectedPatches.delete(key);
        }
        $('btnApplyFixes').disabled = selectedPatches.size === 0;
      };
    });
  } catch (e) {
    $('analysisResult').innerHTML = '<span class="badge err">' + escHtml(e.message) + '</span>';
  }
};

$('btnApplyFixes').onclick = async () => {
  const byFile = new Map();
  for (const p of selectedPatches.values()) {
    if (byFile.has(p.file) && byFile.get(p.file).findRegex !== p.findRegex) {
      $('applyStatus').innerHTML = \`<span class="badge err">同一文件 \${escHtml(p.file)} 命中了多处修改，请把多个排除合到一条输入框再应用。</span>\`;
      return;
    }
    byFile.set(p.file, p);
  }
  try {
    $('applyStatus').innerHTML = '<span class="muted">正在跑全量回归校验并保存...</span>';
    const res = await api('/api/apply-fixes', {
      patches: [...byFile.values()],
      mode: $('saveModeSelect').value,
      addTestCases: $('chkAddCases').checked ? pendingNewCases : []
    });
    $('applyStatus').innerHTML = \`<span class="badge ok">已保存到 \${res.mode === 'local' ? '本地存档' : '仓库'}：\${escHtml(res.updatedFiles.join(', '))}｜新增用例 \${res.addedCaseCount}｜回归 \${res.pass} 全过</span>\`;
    refreshState();
  } catch (e) {
    let extra = '';
    if (e.detail?.failedCases?.length) extra = '（冲突用例：' + e.detail.failedCases.map(c => c.name).slice(0, 5).join(', ') + '）';
    $('applyStatus').innerHTML = '<span class="badge err">' + escHtml(e.message + extra) + '</span>';
  }
};

// ---------------- 本地规则管理 & 冲突列表 ----------------
async function refreshState() {
  try {
    cachedState = await api('/api/state');
    const cCount = cachedState.conflicts.length;
    const customCount = cachedState.ruleEntries.filter(r => r.status !== 'upstream').length;
    $('headerSummary').textContent = \`生效 \${cachedState.effectiveCount} 条 ｜ 本地定制/屏蔽 \${customCount} 条\`;
    const badge = $('conflictBadge');
    if (cCount > 0) {
      badge.style.display = 'inline-block';
      badge.textContent = String(cCount);
    } else {
      badge.style.display = 'none';
    }
    renderRulesList();
    renderConflicts();
  } catch (e) {
    $('headerSummary').textContent = '状态加载失败';
  }
}

function renderRulesList() {
  if (!cachedState) return;
  const kw = $('ruleSearch').value.trim().toLowerCase();
  const filter = $('ruleFilter').value;
  let list = cachedState.ruleEntries;
  if (filter === 'modified') {
    list = list.filter(r => r.status !== 'upstream' || r.history.length > 0);
  }
  if (kw) {
    list = list.filter(r =>
      r.file.toLowerCase().includes(kw) ||
      (r.obj.scriptName || '').toLowerCase().includes(kw) ||
      (r.obj.findRegex || '').toLowerCase().includes(kw) ||
      (r.obj.replaceString || '').toLowerCase().includes(kw)
    );
  }
  if (!list.length) {
    $('rulesListBox').innerHTML = '<div class="muted">当前筛选下没有匹配的规则（本地还没有自定义改动的规则时可切换到“显示全部规则”）。</div>';
    return;
  }

  $('rulesListBox').innerHTML = list.slice(0, 120).map(r => {
    const statusMap = {
      upstream: '<span class="badge">官方原版</span>',
      customized: '<span class="badge ok">本地优先覆盖</span>',
      conflict: '<span class="badge err">三方冲突(本地生效)</span>',
      disabled: '<span class="badge warn">本地已屏蔽删除</span>',
      'conflict-disabled': '<span class="badge err">已屏蔽但官方有更新</span>',
      custom: '<span class="badge ok">本地新增</span>'
    };
    const isDisabled = r.status === 'disabled' || r.status === 'conflict-disabled';
    const histHtml = r.history.length
      ? \`<div class="history-box" style="display:none;">
          <div class="muted">单条修改历史（点击即可一键切回该版本）：</div>
          \${r.history.map((h, idx) => \`<div class="row" style="margin-top:6px;">
            <span class="muted">\${escHtml(h.at.slice(0, 19).replace('T', ' '))} [\${escHtml(h.note || '')}]</span>
            <code style="flex:1;">\${escHtml(h.findRegex)} → \${escHtml(h.replaceString)}</code>
            <button class="btn sm" data-action="revert" data-file="\${escHtml(r.file)}" data-idx="\${idx}">切回此版本</button>
          </div>\`).join('')}
        </div>\`
      : '';

    return \`<div class="rule-row">
      <div class="row" style="justify-content:space-between;">
        <div><b>\${escHtml(r.file)}</b> \${statusMap[r.status] || ''} <span class="muted">\${escHtml(r.obj.scriptName)}</span></div>
        <div class="row">
          \${r.history.length ? \`<button class="btn sm" data-action="toggle-hist">历史 (\${r.history.length})</button>\` : ''}
          \${r.status !== 'upstream' ? \`<button class="btn sm" data-action="restore" data-file="\${escHtml(r.file)}">一键还原默认</button>\` : ''}
          \${isDisabled
            ? \`<button class="btn sm success" data-action="enable" data-file="\${escHtml(r.file)}">从官方恢复</button>\`
            : \`<button class="btn sm danger" data-action="delete" data-file="\${escHtml(r.file)}">✕</button>\`}
        </div>
      </div>
      <div style="margin-top:6px;"><code>\${escHtml(r.obj.findRegex)}</code> → <b>\${escHtml(r.obj.replaceString || '(空)')}</b></div>
      \${histHtml}
    </div>\`;
  }).join('');
}

$('rulesListBox').addEventListener('click', async e => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const file = btn.dataset.file;
  try {
    if (action === 'toggle-hist') {
      const box = btn.closest('.rule-row')?.querySelector('.history-box');
      if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
      return;
    }
    if (action === 'restore') {
      await api('/api/rule/restore', { file });
      await refreshState();
      return;
    }
    if (action === 'revert') {
      await api('/api/rule/revert', { file, historyIndex: Number(btn.dataset.idx) });
      await refreshState();
      return;
    }
    if (action === 'enable') {
      await api('/api/rule/toggle-remove', { file, removeFlag: false });
      await refreshState();
      return;
    }
    if (action === 'delete') {
      twoStepConfirm(btn, '✕', '确认删除', async () => {
        try {
          await api('/api/rule/toggle-remove', { file, removeFlag: true });
          await refreshState();
        } catch (err) {
          $('newRuleStatus').innerHTML = '<span class="badge err">' + escHtml(err.message) + '</span>';
        }
      });
    }
  } catch (err) {
    $('newRuleStatus').innerHTML = '<span class="badge err">' + escHtml(err.message) + '</span>';
  }
});

$('ruleSearch').oninput = renderRulesList;
$('ruleFilter').onchange = renderRulesList;
$('btnRefreshRules').onclick = refreshState;

function collectNewRulePayload() {
  return {
    findRegex: $('newRuleRegex').value.trim(),
    replaceString: $('newRuleReplace').value,
    scriptName: $('newRuleName').value.trim(),
    sampleInput: $('newRuleSample').value.trim(),
    mode: $('newRuleMode').value
  };
}

function renderNewRulePreviewHtml(res) {
  const errParts = [];
  if (res.staticErrors && res.staticErrors.length) {
    errParts.push('静态校验失败：' + res.staticErrors.map(e => e.file + '(' + e.errs.join(';') + ')').join(' | '));
  }
  if (res.regressionFail > 0) {
    errParts.push('回归失败 ' + res.regressionFail + ' 条：' + (res.failedCases || []).map(c => c.name).slice(0, 5).join(', '));
  }
  let sampleHtml = '';
  if (res.samplePreview) {
    const sp = res.samplePreview;
    sampleHtml = \`<div style="margin-top:6px;">自测预览：\${sp.matchedByNewRule ? '<span class="badge ok">已触发新规则</span>' : '<span class="badge warn">未触发新规则</span>'}
      <code>\${escHtml(sp.input)}</code> → <b><code>\${escHtml(sp.outputFwd)}</code></b>
      \${sp.orderConsistent ? '' : '<span class="badge err">正逆序结果不一致</span>'}</div>\`;
  }
  return \`<div class="hunk-card">
    <div>将生成：<b>\${escHtml(res.file)}</b> ｜ <code>\${escHtml(res.ruleObj.findRegex)}</code> → <b>\${escHtml(res.ruleObj.replaceString || '(空)')}</b></div>
    <div class="status-line">\${res.ok
      ? \`<span class="badge ok">✓ 预检通过（静态 0 错，回归 \${res.regressionPass} 条全过）</span>\`
      : \`<span class="badge err">✗ \${escHtml(errParts.join('；') || res.reason || '未通过')}</span>\`}</div>
    \${sampleHtml}
  </div>\`;
}

$('btnPreviewNewRule').onclick = async () => {
  $('newRuleStatus').innerHTML = '<span class="muted">正在跑静态校验与全量回归预检...</span>';
  try {
    const res = await api('/api/rule/preview-new', collectNewRulePayload());
    $('newRuleStatus').innerHTML = renderNewRulePreviewHtml(res);
  } catch (e) {
    $('newRuleStatus').innerHTML = '<span class="badge err">' + escHtml(e.message) + '</span>';
  }
};

$('btnCreateNewRule').onclick = async () => {
  $('newRuleStatus').innerHTML = '<span class="muted">正在校验并创建新规则...</span>';
  try {
    const res = await api('/api/rule/create', collectNewRulePayload());
    $('newRuleStatus').innerHTML = \`<span class="badge ok">✓ 已添加到\${res.mode === 'local' ? '本地存档' : '仓库并同步基线'}：\${escHtml(res.file)}（当前生效 \${res.effectiveCount} 条）</span>\`;
    $('newRuleRegex').value = '';
    $('newRuleReplace').value = '';
    $('newRuleName').value = '';
    $('newRuleSample').value = '';
    refreshState();
  } catch (e) {
    const extra = e.detail ? renderNewRulePreviewHtml(e.detail) : '';
    $('newRuleStatus').innerHTML = '<span class="badge err">' + escHtml(e.message) + '</span>' + extra;
  }
};

function renderConflicts() {
  if (!cachedState || !cachedState.conflicts.length) {
    $('conflictsBox').innerHTML = '<span class="badge ok">当前无三方冲突或跨规则碰撞</span>';
    return;
  }
  $('conflictsBox').innerHTML = cachedState.conflicts.map(c => {
    if (c.type === 'cross-rule') {
      return \`<div class="rule-row">
        <div><span class="badge err">跨规则冲突</span> <b>\${escHtml(c.file)}</b></div>
        <div class="status-line">\${escHtml(c.reason)}</div>
      </div>\`;
    }
    return \`<div class="rule-row">
      <div><span class="badge err">三方更新冲突</span> <b>\${escHtml(c.file)}</b> <span class="muted">\${escHtml(c.reason)}</span></div>
      <div class="status-line">
        <div>基准(旧)：<code>\${escHtml(c.base?.findRegex || '')}</code></div>
        <div>本地(优先)：<code style="color:#7ee787;">\${c.local?.disabledLocally ? '[本地已屏蔽]' : escHtml(c.local?.findRegex || '')}</code></div>
        <div>官方(新版)：<code style="color:#ffd369;">\${escHtml(c.upstream?.findRegex || '')}</code></div>
      </div>
      <div class="row" style="margin-top:8px;">
        <button class="btn sm primary" data-action="resolve" data-file="\${escHtml(c.file)}" data-choice="keep-local">继续保留本地（消除提示）</button>
        <button class="btn sm" data-action="resolve" data-file="\${escHtml(c.file)}" data-choice="use-upstream">放弃本地改用官方新版</button>
      </div>
    </div>\`;
  }).join('');
}

$('conflictsBox').addEventListener('click', async e => {
  const btn = e.target.closest('button[data-action="resolve"]');
  if (!btn) return;
  try {
    await api('/api/conflict/resolve', { file: btn.dataset.file, choice: btn.dataset.choice });
    await refreshState();
  } catch (err) {
    $('conflictsBox').insertAdjacentHTML('afterbegin', '<div class="status-line"><span class="badge err">' + escHtml(err.message) + '</span></div>');
  }
});

// ---------------- 官方热更新预览 & 拉取（支持静默红点 + 5分钟缓存） ----------------
function renderUpdateResult(res) {
  const dot = $('updateDot');
  const sumBar = $('updateSummaryBar');
  const pullBtn = $('btnPullUpdates');

  const verInfo = res.latestTag
    ? \`最新版本：<b>\${escHtml(res.latestTag)}</b>\`
    : (res.headSha ? \`提交：<code>\${escHtml(res.headSha)}</code> → <code>\${escHtml(res.remoteSha)}</code>\` : '');
  const cacheTag = res.fromCache ? '<span class="badge">5分钟缓存</span>' : \`<span class="badge">通道: \${escHtml(res.source)}</span>\`;

  if (res.upToDate && !res.hasScriptUpdates) {
    dot.style.display = 'none';
    pullBtn.style.display = 'none';
    sumBar.innerHTML = \`本地官方正则：<b>\${res.localTotalCount} 条</b>（远端最新：<b>\${res.remoteTotalCount} 条</b>）<span class="badge ok">✓ 已是最新</span> \${verInfo} \${cacheTag}\`;
    $('updatesPreviewBox').innerHTML = '';
    return;
  }

  // 有新增/修改/移除正则或脚本更新 -> 静默亮起页签右上角红点
  dot.style.display = 'inline-block';
  if (res.addedCount > 0) {
    dot.textContent = '+' + res.addedCount;
    dot.style.height = '15px';
  } else {
    dot.textContent = '';
    dot.style.height = '10px';
  }

  pullBtn.style.display = 'inline-block';
  const diffBadges = [
    res.addedCount ? \`<span class="badge ok">新增 +\${res.addedCount}</span>\` : '',
    res.modifiedCount ? \`<span class="badge warn">修改 ~\${res.modifiedCount}</span>\` : '',
    res.removedCount ? \`<span class="badge err">移除 -\${res.removedCount}</span>\` : '',
    res.hasScriptUpdates ? \`<span class="badge warn">含脚本更新(\${res.changedScripts.length})</span>\` : ''
  ].filter(Boolean).join(' ');

  sumBar.innerHTML = \`本地官方正则：<b>\${res.localTotalCount} 条</b> ｜ 远端最新：<b>\${res.remoteTotalCount} 条</b> \${diffBadges} \${verInfo} \${cacheTag}\`;

  let detailHtml = '';
  if (res.hasScriptUpdates) {
    detailHtml += \`<div class="muted" style="margin-bottom:6px;">注意：本次还包含工具文件更新（\${escHtml(res.changedScripts.join(', '))}），拉取后建议重启工作台；纯正则包变动则即时热生效。</div>\`;
  }
  detailHtml += res.changes.map(ch => \`<div class="rule-row">
    <span class="badge \${ch.status === 'removed' ? 'err' : (ch.status === 'added' ? 'ok' : 'warn')}">\${escHtml(ch.status)}</span>
    <b>\${escHtml(ch.file)}</b> <span class="muted">\${escHtml(ch.scriptName || '')}</span>
    \${ch.willConflictWithLocal ? '<span class="badge err">与本地定制冲突(拉取后仍优先本地)</span>' : '<span class="badge ok">可安全合并</span>'}
  </div>\`).join('');
  $('updatesPreviewBox').innerHTML = detailHtml;
}

async function runUpdateCheck(force = false) {
  if (force) $('updateSummaryBar').innerHTML = '<span class="muted">正在强制联网检查官方更新...</span>';
  try {
    const res = await api('/api/upstream/check', { force });
    renderUpdateResult(res);
  } catch (e) {
    if (force) $('updateSummaryBar').innerHTML = '<span class="badge err">检查失败: ' + escHtml(e.message) + '</span>';
  }
}

$('btnCheckUpdates').onclick = () => runUpdateCheck(true);

$('btnPullUpdates').onclick = () => {
  twoStepConfirm($('btnPullUpdates'), '一键拉取最新正则包并热生效', '确认拉取并热生效？', async () => {
    $('updatesPreviewBox').innerHTML = '<span class="muted">正在热拉取官方规则包并保留本地覆盖...</span>';
    try {
      const pulled = await api('/api/upstream/pull', {});
      $('updateDot').style.display = 'none';
      $('btnPullUpdates').style.display = 'none';
      $('updateSummaryBar').innerHTML = \`<span class="badge ok">✓ 热更新完成！共同步 \${pulled.pulledChanges} 项，当前生效 \${pulled.effectiveCount} 条（本地定制已优先保留）</span>\`;
      $('updatesPreviewBox').innerHTML = pulled.conflicts.length
        ? '<span class="badge warn">注意：检测到 ' + pulled.conflicts.length + ' 项冲突，请查看上方“冲突列表”。</span>'
        : '<span class="badge ok">零冲突，已即时热生效（无需重启工作台）。</span>';
      refreshState();
    } catch (e) {
      $('updatesPreviewBox').innerHTML = '<span class="badge err">' + escHtml(e.message) + '</span>';
    }
  });
};

// ---------------- 导入导出（带预览 + 二次确认） ----------------
$('btnExportPatch').onclick = async () => {
  try {
    const patch = await api('/api/export/patch', {
      includeHistory: $('chkExportHistory').checked,
      authorNote: $('exportAuthorNote').value.trim()
    });
    downloadJson(patch, 'anti-archaic-patch.json');
  } catch (err) {
    $('importPreviewBox').innerHTML = '<span class="badge err">' + escHtml(err.message) + '</span>';
  }
};

$('btnExportFull').onclick = async () => {
  try {
    const full = await api('/api/export/full', {});
    downloadJson(full, 'anti-archaic-merged-rules.json');
  } catch (err) {
    $('importPreviewBox').innerHTML = '<span class="badge err">' + escHtml(err.message) + '</span>';
  }
};

$('btnPickImport').onclick = () => $('importPatchInput').click();
$('importPatchInput').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    pendingImportObj = JSON.parse(await f.text());
    const prev = await api('/api/import/preview', { patch: pendingImportObj });
    const regOk = prev.validation.regressionFail === 0 && prev.validation.conflicts.length === 0;
    $('importPreviewBox').innerHTML = \`<div class="hunk-card">
      <div><b>导入预览：</b>安全可导入 <b>\${prev.summary.safeCount}</b> ｜ 与本地冲突 <b>\${prev.summary.conflictCount}</b> ｜ 相同跳过 <b>\${prev.summary.identicalCount}</b> ｜ 附带用例 <b>\${prev.customCaseCount}</b></div>
      <div class="status-line">\${regOk ? \`<span class="badge ok">安全校验与回归 \${prev.validation.regressionPass} 条全过</span>\` : \`<span class="badge err">回归失败 \${prev.validation.regressionFail} 条 / 跨规则冲突 \${prev.validation.conflicts.length} 个</span>\`}</div>
      <div class="muted" style="margin-top:6px;">\${prev.authorNote ? '分享备注：' + escHtml(prev.authorNote) : ''}</div>
      \${prev.items.map(it => \`<div style="margin-top:6px;">
        <span class="badge \${it.kind === 'conflict' ? 'err' : 'ok'}">\${escHtml(it.kind)}</span>
        <b>\${escHtml(it.file)}</b> → <code>\${escHtml(it.incoming.current?.findRegex || '')}</code>
      </div>\`).join('')}
      <div class="row" style="margin-top:12px;">
        <select id="importConflictStrategy" style="width:auto;">
          <option value="keep-local">冲突项保留我自己的本地版本</option>
          <option value="overwrite-local">冲突项用导入补丁覆盖本地（原版进历史）</option>
        </select>
        <button id="btnConfirmImport" class="btn primary">确认导入到本地存档</button>
      </div>
    </div>\`;

    $('btnConfirmImport').onclick = async () => {
      try {
        const res = await api('/api/import/apply', {
          patch: pendingImportObj,
          conflictStrategy: $('importConflictStrategy').value
        });
        $('importPreviewBox').innerHTML = \`<span class="badge ok">导入完成：生效 \${res.applied} 项，跳过冲突 \${res.skippedConflicts} 项。</span>\`;
        await refreshState();
      } catch (err) {
        $('importPreviewBox').insertAdjacentHTML('beforeend', '<div class="status-line"><span class="badge err">' + escHtml(err.message) + '</span></div>');
      }
    };
  } catch (err) {
    $('importPreviewBox').innerHTML = '<span class="badge err">' + escHtml(err.message) + '</span>';
  }
  e.target.value = '';
};

refreshState();
// 打开面板时后台静默检查一次热更新（5 分钟冷却缓存，不弹窗打扰）
runUpdateCheck(false);
</script>
</body>
</html>
`;

class HttpError extends Error {
  constructor(status, message, detail = null) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

const ALLOWED_LOCAL_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

function isAllowedHostHeader(hostHeader) {
  if (!hostHeader || typeof hostHeader !== 'string') return false;
  try {
    const u = new URL(`http://${hostHeader}`);
    return ALLOWED_LOCAL_HOSTNAMES.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function isAllowedOriginHeader(originHeader) {
  if (!originHeader) return true;
  try {
    const u = new URL(originHeader);
    return (u.protocol === 'http:' || u.protocol === 'https:') &&
      ALLOWED_LOCAL_HOSTNAMES.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function requireNonEmptyString(val, fieldName) {
  if (typeof val !== 'string' || !val.trim()) {
    throw new HttpError(400, `缺少有效字段: ${fieldName}`);
  }
  return val.trim();
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', c => {
      total += c.length;
      if (total > 64 * 1024 * 1024) {
        reject(new HttpError(413, '请求体过大（超过 64 MB）'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        if (!raw) {
          resolve({});
          return;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new HttpError(400, '请求体必须是 JSON 对象'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new HttpError(400, '请求体不是合法的 JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function getCardBufferFromBody(body) {
  if (typeof body.filePath === 'string' && body.filePath.trim()) {
    const resolved = path.resolve(body.filePath.trim());
    return {
      isPath: true,
      resolved,
      buf: fs.readFileSync(resolved),
      name: path.basename(resolved)
    };
  }
  if (typeof body.base64 === 'string' && body.base64.trim()) {
    return {
      isPath: false,
      resolved: null,
      buf: Buffer.from(body.base64, 'base64'),
      name: typeof body.fileName === 'string' && body.fileName.trim() ? body.fileName.trim() : 'card'
    };
  }
  throw new HttpError(400, '必须提供非空的 filePath 或 base64');
}

function createServer(repoDir = __dirname) {
  return http.createServer(async (req, res) => {
    try {
      // 防 DNS Rebinding：仅接受本机 Host
      if (!isAllowedHostHeader(req.headers.host)) {
        sendJson(res, 403, { error: 'Forbidden Host' });
        return;
      }

      const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;

      if (req.method === 'GET' && pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(HTML_PAGE);
        return;
      }

      if (req.method === 'GET' && pathname === '/api/state') {
        const st = getEffectiveState(repoDir);
        sendJson(res, 200, {
          effectiveCount: st.effectiveParsed.length,
          ruleEntries: st.ruleEntries,
          conflicts: st.conflicts
        });
        return;
      }

      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'Method Not Allowed' });
        return;
      }

      // 防跨站 CSRF：校验 Origin 与 Content-Type
      if (!isAllowedOriginHeader(req.headers.origin)) {
        sendJson(res, 403, { error: 'Forbidden Origin' });
        return;
      }
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (!contentType.startsWith('application/json')) {
        sendJson(res, 415, { error: 'Content-Type 必须为 application/json' });
        return;
      }

      const body = await readJsonBody(req);

      if (pathname === '/api/card/inspect') {
        const src = getCardBufferFromBody(body);
        sendJson(res, 200, inspectCardBuffer(src.buf, src.name, repoDir));
        return;
      }

      if (pathname === '/api/card/deploy') {
        const src = getCardBufferFromBody(body);
        const { buffer, summary } = deployToCardBuffer(src.buf, src.name, repoDir);
        if (src.isPath) {
          // 仅在角色卡解析与重写完全成功后再生成备份并落盘
          const backupPath = backupFile(src.resolved);
          fs.writeFileSync(src.resolved, buffer);
          sendJson(res, 200, { summary, backupPath });
          return;
        }
        sendJson(res, 200, { summary, base64: buffer.toString('base64') });
        return;
      }

      if (pathname === '/api/card/remove') {
        const src = getCardBufferFromBody(body);
        const { buffer, removedCount, summary } = removeFromCardBuffer(src.buf, src.name, repoDir);
        if (src.isPath) {
          const backupPath = backupFile(src.resolved);
          fs.writeFileSync(src.resolved, buffer);
          sendJson(res, 200, { summary, removedCount, backupPath });
          return;
        }
        sendJson(res, 200, { summary, removedCount, base64: buffer.toString('base64') });
        return;
      }

      if (pathname === '/api/analyze') {
        sendJson(res, 200, analyzeMistakes(
          typeof body.mistakenText === 'string' ? body.mistakenText : '',
          typeof body.correctedText === 'string' ? body.correctedText : '',
          repoDir
        ));
        return;
      }

      if (pathname === '/api/apply-fixes') {
        if (!Array.isArray(body.patches) || body.patches.length === 0) {
          throw new HttpError(400, 'patches 必须是非空数组');
        }
        const result = applyRuleFixes(repoDir, body.patches, {
          mode: body.mode === 'repo' ? 'repo' : 'local',
          addTestCases: Array.isArray(body.addTestCases) ? body.addTestCases : [],
          runSnapshot: body.mode === 'repo'
        });
        if (!result.ok) {
          sendJson(res, 400, { error: result.reason, detail: result });
          return;
        }
        sendJson(res, 200, result);
        return;
      }

      if (pathname === '/api/rule/restore') {
        const file = requireNonEmptyString(body.file, 'file');
        const st = restoreSingleRule(repoDir, file);
        sendJson(res, 200, { effectiveCount: st.effectiveParsed.length, conflicts: st.conflicts });
        return;
      }

      if (pathname === '/api/rule/revert') {
        const file = requireNonEmptyString(body.file, 'file');
        if (!Number.isInteger(body.historyIndex) || body.historyIndex < 0) {
          throw new HttpError(400, 'historyIndex 必须是非负整数');
        }
        const st = revertRuleToHistory(repoDir, file, body.historyIndex);
        sendJson(res, 200, { effectiveCount: st.effectiveParsed.length, conflicts: st.conflicts });
        return;
      }

      if (pathname === '/api/rule/toggle-remove') {
        const file = requireNonEmptyString(body.file, 'file');
        const st = toggleRuleRemoved(repoDir, file, body.removeFlag !== false);
        sendJson(res, 200, { effectiveCount: st.effectiveParsed.length, conflicts: st.conflicts });
        return;
      }

      if (pathname === '/api/rule/preview-new') {
        sendJson(res, 200, previewNewRule(repoDir, body));
        return;
      }

      if (pathname === '/api/rule/create') {
        const resObj = createNewRule(repoDir, body);
        if (!resObj.ok) {
          sendJson(res, 400, { error: resObj.reason, detail: resObj });
          return;
        }
        sendJson(res, 200, resObj);
        return;
      }

      if (pathname === '/api/conflict/resolve') {
        const file = requireNonEmptyString(body.file, 'file');
        const choice = requireNonEmptyString(body.choice, 'choice');
        const st = resolveRuleConflict(repoDir, file, choice, body.findRegex, body.replaceString);
        sendJson(res, 200, { effectiveCount: st.effectiveParsed.length, conflicts: st.conflicts });
        return;
      }

      if (pathname === '/api/upstream/check') {
        sendJson(res, 200, await checkUpstreamUpdates(repoDir, { force: Boolean(body.force) }));
        return;
      }

      if (pathname === '/api/upstream/pull') {
        sendJson(res, 200, await pullUpstreamUpdates(repoDir));
        return;
      }

      if (pathname === '/api/export/patch') {
        sendJson(res, 200, exportSharePatch(repoDir, body));
        return;
      }

      if (pathname === '/api/export/full') {
        sendJson(res, 200, exportFullBundle(repoDir));
        return;
      }

      if (pathname === '/api/import/preview') {
        if (!body.patch || typeof body.patch !== 'object') {
          throw new HttpError(400, '缺少有效的 patch 对象');
        }
        sendJson(res, 200, previewImportPatch(repoDir, body.patch, {
          conflictStrategy: body.conflictStrategy || 'keep-local',
          importCases: body.importCases !== false
        }));
        return;
      }

      if (pathname === '/api/import/apply') {
        if (!body.patch || typeof body.patch !== 'object') {
          throw new HttpError(400, '缺少有效的 patch 对象');
        }
        sendJson(res, 200, applyImportPatch(repoDir, body.patch, {
          conflictStrategy: body.conflictStrategy || 'keep-local',
          importCases: body.importCases !== false
        }));
        return;
      }

      sendJson(res, 404, { error: 'Not Found' });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      const payload = { error: e.message };
      if (e.detail) payload.detail = e.detail;
      sendJson(res, status, payload);
    }
  });
}

function startStudio(port = 3456, repoDir = __dirname) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`无效端口号（必须为 1-65535 的整数）: ${port}`);
  }
  const server = createServer(repoDir);
  server.listen(port, '127.0.0.1', () => {
    console.log(`[STUDIO] 古法杀古风工作台已启动: http://127.0.0.1:${port}`);
    console.log('[STUDIO] 在浏览器打开上面地址即可使用全部功能，按 Ctrl+C 退出。');
  });
  return server;
}

if (require.main === module) {
  const portIdx = process.argv.indexOf('--port');
  let port = 3456;
  if (portIdx >= 0) {
    const rawPort = process.argv[portIdx + 1];
    if (!rawPort || rawPort.startsWith('--') || !/^\d+$/.test(rawPort)) {
      console.error('参数错误: --port 必须跟有效整数端口号 (1-65535)');
      process.exit(1);
    }
    port = Number(rawPort);
  }
  try {
    startStudio(port);
  } catch (err) {
    console.error(`启动失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = { createServer, startStudio };
