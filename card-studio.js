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

const HTML_PAGE = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>古法杀古风 · 角色卡部署与误杀修复工作台</title>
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
    padding: 16px 24px;
    border-bottom: 1px solid var(--border);
    background: var(--panel);
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
  }
  header h1 { margin: 0; font-size: 18px; font-weight: 600; }
  .tabs { display: flex; gap: 8px; }
  .tab-btn {
    background: var(--panel-2);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 7px 14px;
    border-radius: 8px;
    cursor: pointer;
    font-size: 14px;
  }
  .tab-btn.active { background: var(--accent); color: #081018; border-color: var(--accent); font-weight: 600; }
  main { max-width: 1120px; margin: 20px auto; padding: 0 20px 48px; }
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
  .row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
  .col { flex: 1; min-width: 280px; }
  .dropzone {
    border: 2px dashed var(--border);
    border-radius: 10px;
    padding: 26px;
    text-align: center;
    cursor: pointer;
    background: var(--panel-2);
    transition: border-color .15s;
  }
  .dropzone.drag { border-color: var(--accent); }
  textarea, input[type="text"] {
    width: 100%;
    background: #0b1015;
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 10px 12px;
    font-family: Consolas, "Cascadia Code", "Microsoft YaHei", monospace;
    font-size: 13px;
  }
  textarea { min-height: 130px; resize: vertical; }
  button.btn {
    background: var(--panel-2);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 8px 14px;
    border-radius: 8px;
    cursor: pointer;
    font-size: 13px;
  }
  button.btn.primary { background: var(--accent); color: #081018; border-color: var(--accent); font-weight: 600; }
  button.btn.danger { background: #3b1818; color: #ff9492; border-color: #6e2b2b; }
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
    padding: 10px 12px;
    min-height: 70px;
    white-space: pre-wrap;
    word-break: break-all;
    font-size: 13px;
  }
  mark.suspect {
    background: rgba(210, 153, 34, 0.25);
    color: #ffd369;
    border-bottom: 1px dashed var(--amber);
    padding: 0 2px;
    border-radius: 3px;
  }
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
  .sug-item.selected { border-color: var(--accent); }
  code { font-family: Consolas, "Cascadia Code", monospace; font-size: 12px; word-break: break-all; }
  .muted { color: var(--muted); font-size: 13px; }
  .status-line { margin-top: 10px; font-size: 13px; }
</style>
</head>
<body>
<header>
  <h1>古法杀古风 · 角色卡部署与误杀修复工作台</h1>
  <div class="tabs">
    <button class="tab-btn active" data-tab="card-tab">角色卡部署 / 剔除</button>
    <button class="tab-btn" data-tab="fix-tab">误杀反查 &amp; 一键修正则</button>
  </div>
</header>

<main>
  <section id="card-tab" class="section active">
    <div class="card">
      <h2>方式 A：拖入或选择角色卡（处理后直接下载）</h2>
      <div id="dropzone" class="dropzone">
        <div>点击选择或拖入 SillyTavern 角色卡（<code>.png</code> / <code>.json</code>）</div>
        <div class="muted" style="margin-top:6px;">同步兼容 PNG V2 (chara) 与 V3 (ccv3)，绝不损伤原卡自带正则</div>
        <input id="cardFileInput" type="file" accept=".png,.json" style="display:none" />
      </div>
      <div id="cardInfoBox" class="status-line"></div>
      <div class="row" style="margin-top:12px;">
        <button id="btnDeployBlob" class="btn primary" disabled>一键部署 / 同步最新杀古风并下载</button>
        <button id="btnRemoveBlob" class="btn danger" disabled>一键彻底剔除杀古风并下载</button>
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
      <h2>1. 贴入含误杀的长文本（可混有正常词、正常杀及双误杀）</h2>
      <div class="row">
        <div class="col">
          <div class="muted" style="margin-bottom:6px;">误杀文本（从酒馆直接复制的一整段）：</div>
          <textarea id="mistakenText" placeholder="例：他站在翠水晶之塔下，说道：我今天我面钓了一条鱼，老夫我拉不起来。"></textarea>
        </div>
        <div class="col">
          <div class="muted" style="margin-bottom:6px;">右侧把需要保留的误杀词直接改对（正常杀不用动）：</div>
          <textarea id="correctedText" placeholder="先点“复制到右框并标亮”，然后在里面把翠水晶之塔改成翠玉之塔、我面改成在下面..."></textarea>
        </div>
      </div>
      <div class="row" style="margin-top:10px;">
        <button id="btnCopyAndHighlight" class="btn">复制到右框并标亮疑似替换词</button>
        <button id="btnAnalyze" class="btn primary">分析改动并生成正则补丁</button>
      </div>
      <div style="margin-top:12px;">
        <div class="muted" style="margin-bottom:4px;">疑似被规则替换的位置高亮（橙色仅作辅助提示）：</div>
        <div id="suspectPreview" class="suspect-box">等待输入文本...</div>
      </div>
    </div>

    <div class="card">
      <h2>2. 自动溯源结果与修复方案</h2>
      <div id="analysisResult" class="muted">修改右侧期望文本后点击“分析改动并生成正则补丁”。（若未改右框，也会自动按替换词反向检索疑似规则。）</div>
      <div class="row" style="margin-top:14px;">
        <label class="muted"><input id="chkAddCases" type="checkbox" checked /> 同时把本次修正作为回归用例加入 test-cases.json</label>
        <button id="btnApplyFixes" class="btn success" disabled>应用选中修复并更新基线</button>
      </div>
      <div id="applyStatus" class="status-line"></div>
    </div>
  </section>
</main>

<script>
const $ = id => document.getElementById(id);
let currentCardBase64 = null;
let currentCardName = '';
let selectedPatches = new Map();
let pendingNewCases = [];

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    $(btn.dataset.tab).classList.add('active');
  };
});

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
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

async function api(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || '请求失败');
    err.detail = data.detail;
    throw err;
  }
  return data;
}

function renderCardInfo(info) {
  return \`<span class="badge ok">\${escHtml(info.format.toUpperCase())} (\${escHtml(info.chunkKeys.join('+'))})</span>
    角色：<b>\${escHtml(info.cardName)}</b> ｜ 原生正则：<b>\${info.nativeRegexCount}</b> ｜ 杀古风(UUID)：<b>\${info.antiArchaicByIdCount}/\${info.repoTotalCount}</b> ｜ 旧版残留(指纹)：<b>\${info.antiArchaicLegacyCount}</b>\`;
}

async function handleSelectedFile(file) {
  currentCardName = file.name;
  const buf = await file.arrayBuffer();
  currentCardBase64 = arrayBufferToBase64(buf);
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

$('btnRemoveBlob').onclick = async () => {
  try {
    const data = await api('/api/card/remove', { base64: currentCardBase64, fileName: currentCardName });
    downloadBase64(data.base64, 'cleaned-' + currentCardName);
    $('cardInfoBox').innerHTML = renderCardInfo(data.summary) + ' <span class="badge ok">已剔除 ' + data.removedCount + ' 条并下载</span>';
  } catch (e) {
    $('cardInfoBox').innerHTML = '<span class="badge err">' + escHtml(e.message) + '</span>';
  }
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
$('btnRemovePath').onclick = () => runPathOp('/api/card/remove');

function renderSuspects(text, hits) {
  if (!text) return '<span class="muted">等待输入文本...</span>';
  if (!hits || hits.length === 0) return escHtml(text);
  // 合并重叠区段避免渲染错位
  const merged = [];
  for (const h of hits) {
    const last = merged[merged.length - 1];
    if (last && h.start < last.end) {
      if (h.end > last.end) last.end = h.end;
      last.tips.push(...h.rules.map(r => r.file));
    } else {
      merged.push({ start: h.start, end: h.end, tips: h.rules.map(r => r.file) });
    }
  }
  let html = '';
  let pos = 0;
  for (const seg of merged) {
    if (seg.start > pos) html += escHtml(text.slice(pos, seg.start));
    const tip = [...new Set(seg.tips)].slice(0, 4).join(', ');
    html += \`<mark class="suspect" title="\${escHtml(tip)}">\${escHtml(text.slice(seg.start, seg.end))}</mark>\`;
    pos = seg.end;
  }
  if (pos < text.length) html += escHtml(text.slice(pos));
  return html;
}

$('btnCopyAndHighlight').onclick = async () => {
  const txt = $('mistakenText').value;
  if (!$('correctedText').value) $('correctedText').value = txt;
  else $('correctedText').value = txt;
  try {
    const data = await api('/api/analyze', { mistakenText: txt, correctedText: txt });
    $('suspectPreview').innerHTML = renderSuspects(txt, data.suspects);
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
    $('suspectPreview').innerHTML = renderSuspects(mistakenText, data.suspects);

    if (data.mode === 'search-only') {
      if (!data.reverseMatches.length) {
        $('analysisResult').innerHTML = '<span class="badge warn">未找到包含此替换词的规则。若属于删空型规则，请直接在右框补回被误删的字后再分析。</span>';
        return;
      }
      $('analysisResult').innerHTML = '<div class="muted">当前左右文本一致，列出可能是替换产物的规则（推荐在右框直接改回期望文本以自动生成补丁）：</div>' +
        data.reverseMatches.map(r => \`<div class="hunk-card">
          <div><b>\${escHtml(r.file)}</b> <span class="badge">替词: \${escHtml(r.replaceString)}</span></div>
          <div style="margin-top:6px;"><code>\${escHtml(r.findRegex)}</code></div>
        </div>\`).join('');
      return;
    }

    if (!data.hunks.length) {
      $('analysisResult').innerHTML = '<span class="badge warn">两段文本完全一致。</span>';
      return;
    }

    let html = '';
    data.hunks.forEach((h, hIdx) => {
      html += \`<div class="hunk-card">
        <div><b>改动 #\${hIdx + 1}</b>：<code>\${escHtml(h.oldPart || '(空)')}</code> → <code>\${escHtml(h.newPart || '(空)')}</code>
          <span class="muted">（上下文：...\${escHtml(h.ctxBefore)}[ ]\${escHtml(h.ctxAfter)}...）</span></div>\`;

      if (h.hitRules.length === 0) {
        html += '<div class="status-line"><span class="badge warn">修改后文本未命中任何现有规则（可能是手动改写为新词，而非保留原词）。</span></div>';
        if (h.fallbackCandidates.length) {
          html += '<div class="muted" style="margin-top:6px;">反向匹配到可能来源：' +
            h.fallbackCandidates.map(c => \`<code>\${escHtml(c.file)}</code>(\${escHtml(c.replaceString)})\`).join('、') + '</div>';
        }
        html += '</div>';
        return;
      }

      const fullWindowInput = h.ctxBefore + h.newPart + h.ctxAfter;
      pendingNewCases.push(['自修复-' + (h.newPart || h.oldPart).slice(0, 10), '__ALL__', fullWindowInput, fullWindowInput]);

      h.hitRules.forEach((hr, rIdx) => {
        const key = hIdx + ':' + rIdx;
        html += \`<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border);">
          <div>命中规则：<b>\${escHtml(hr.file)}</b> <span class="badge">匹配到: \${escHtml(hr.matchedText)}</span> <span class="badge">替换为: \${escHtml(hr.replaceString || '空')}</span></div>
          <div class="muted" style="margin:4px 0;">当前正则：<code>\${escHtml(hr.findRegex)}</code></div>\`;

        if (hr.suggestions.length === 0) {
          html += '<div class="muted">该分支结构较复杂，可在下方手动调整正则：</div>';
        } else {
          hr.suggestions.forEach((sug, sIdx) => {
            const checked = sIdx === 0 ? 'checked' : '';
            if (sIdx === 0) {
              selectedPatches.set(key, { file: hr.file, findRegex: sug.nextFindRegex, replaceString: hr.replaceString });
              $('btnApplyFixes').disabled = false;
            }
            const statusBadge = sug.regressionOk
              ? \`<span class="badge ok">回归 \${sug.pass}/\${sug.pass + sug.fail} 全过</span>\`
              : \`<span class="badge err">回归冲突 fail=\${sug.fail}</span>\`;
            html += \`<label class="sug-item" style="display:block;cursor:pointer;">
              <div><input type="radio" name="pick-\${key}" value="\${sIdx}" \${checked} data-key="\${key}" data-file="\${escHtml(hr.file)}" data-regex="\${escHtml(sug.nextFindRegex)}" data-rep="\${escHtml(hr.replaceString)}" />
                <b>\${escHtml(sug.label)}</b> \${statusBadge}</div>
              <div class="muted" style="margin-top:4px;">\${escHtml(sug.desc)}</div>
              <div style="margin-top:4px;"><code>\${escHtml(sug.nextFindRegex)}</code></div>
            </label>\`;
          });
        }

        html += \`<div style="margin-top:8px;">
          <div class="muted">或手动微调此条规则的 findRegex：</div>
          <input type="text" class="manual-regex" data-key="\${key}" data-file="\${escHtml(hr.file)}" data-rep="\${escHtml(hr.replaceString)}" value="\${escHtml(hr.suggestions[0]?.nextFindRegex || hr.findRegex)}" />
        </div></div>\`;
      });

      html += '</div>';
    });

    $('analysisResult').innerHTML = html;

    document.querySelectorAll('input[type="radio"][data-key]').forEach(radio => {
      radio.onchange = () => {
        const key = radio.dataset.key;
        selectedPatches.set(key, { file: radio.dataset.file, findRegex: radio.dataset.regex, replaceString: radio.dataset.rep });
        const manual = document.querySelector(\`.manual-regex[data-key="\${key}"]\`);
        if (manual) manual.value = radio.dataset.regex;
        $('btnApplyFixes').disabled = selectedPatches.size === 0;
      };
    });

    document.querySelectorAll('.manual-regex').forEach(inp => {
      inp.oninput = () => {
        const key = inp.dataset.key;
        selectedPatches.set(key, { file: inp.dataset.file, findRegex: inp.value.trim(), replaceString: inp.dataset.rep });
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
      $('applyStatus').innerHTML = \`<span class="badge err">文件 \${escHtml(p.file)} 同时命中了多处不同修改，请将多个排除项合并到该文件最后一条正则输入框后再点应用。</span>\`;
      return;
    }
    byFile.set(p.file, p);
  }
  const patches = [...byFile.values()];
  try {
    $('applyStatus').innerHTML = '<span class="muted">正在跑全量回归校验并更新基线...</span>';
    const res = await api('/api/apply-fixes', {
      patches,
      addTestCases: $('chkAddCases').checked ? pendingNewCases : []
    });
    $('applyStatus').innerHTML = \`<span class="badge ok">已保存 \${res.updatedFiles.join(', ')}｜新增用例 \${res.addedCaseCount}｜回归 \${res.pass} 全过并已同步基线</span>\`;
  } catch (e) {
    let extra = '';
    if (e.detail && e.detail.failedCases && e.detail.failedCases.length) {
      extra = '（冲突用例：' + e.detail.failedCases.map(c => c.name).slice(0, 5).join(', ') + '）';
    } else if (e.detail && e.detail.staticErrors && e.detail.staticErrors.length) {
      extra = '（校验失败：' + e.detail.staticErrors.map(s => s.file + ':' + s.errs.join(';')).join(' | ') + '）';
    }
    $('applyStatus').innerHTML = '<span class="badge err">' + escHtml(e.message + extra) + '</span>';
  }
};
</script>
</body>
</html>
`;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', c => {
      total += c.length;
      if (total > 64 * 1024 * 1024) {
        reject(new Error('请求体过大（超过 64 MB）'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function createServer(repoDir = __dirname) {
  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(HTML_PAGE);
        return;
      }

      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'Method Not Allowed' });
        return;
      }

      const body = await readJsonBody(req);

      if (req.url === '/api/card/inspect') {
        const buf = body.filePath
          ? fs.readFileSync(path.resolve(body.filePath))
          : Buffer.from(body.base64, 'base64');
        const name = body.filePath ? path.basename(body.filePath) : (body.fileName || 'card');
        sendJson(res, 200, inspectCardBuffer(buf, name, repoDir));
        return;
      }

      if (req.url === '/api/card/deploy') {
        if (body.filePath) {
          const resolved = path.resolve(body.filePath);
          const backupPath = backupFile(resolved);
          const { buffer, summary } = deployToCardBuffer(fs.readFileSync(resolved), path.basename(resolved), repoDir);
          fs.writeFileSync(resolved, buffer);
          sendJson(res, 200, { summary, backupPath });
          return;
        }
        const { buffer, summary } = deployToCardBuffer(Buffer.from(body.base64, 'base64'), body.fileName || 'card', repoDir);
        sendJson(res, 200, { summary, base64: buffer.toString('base64') });
        return;
      }

      if (req.url === '/api/card/remove') {
        if (body.filePath) {
          const resolved = path.resolve(body.filePath);
          const backupPath = backupFile(resolved);
          const { buffer, removedCount, summary } = removeFromCardBuffer(fs.readFileSync(resolved), path.basename(resolved), repoDir);
          fs.writeFileSync(resolved, buffer);
          sendJson(res, 200, { summary, removedCount, backupPath });
          return;
        }
        const { buffer, removedCount, summary } = removeFromCardBuffer(Buffer.from(body.base64, 'base64'), body.fileName || 'card', repoDir);
        sendJson(res, 200, { summary, removedCount, base64: buffer.toString('base64') });
        return;
      }

      if (req.url === '/api/analyze') {
        const result = analyzeMistakes(body.mistakenText || '', body.correctedText || '', repoDir);
        sendJson(res, 200, result);
        return;
      }

      if (req.url === '/api/apply-fixes') {
        const result = applyRuleFixes(repoDir, body.patches || [], {
          addTestCases: body.addTestCases || [],
          runSnapshot: true
        });
        if (!result.ok) {
          sendJson(res, 400, { error: result.reason, detail: result });
          return;
        }
        sendJson(res, 200, result);
        return;
      }

      sendJson(res, 404, { error: 'Not Found' });
    } catch (e) {
      sendJson(res, 500, { error: e.message });
    }
  });
}

function startStudio(port = 3456, repoDir = __dirname) {
  const server = createServer(repoDir);
  server.listen(port, '127.0.0.1', () => {
    console.log(`[STUDIO] 古法杀古风工作台已启动: http://127.0.0.1:${port}`);
    console.log('[STUDIO] 在浏览器打开上面地址即可拖入角色卡或粘贴长文本修正则，按 Ctrl+C 退出。');
  });
  return server;
}

if (require.main === module) {
  const portIdx = process.argv.indexOf('--port');
  const port = portIdx >= 0 && process.argv[portIdx + 1] ? Number(process.argv[portIdx + 1]) : 3456;
  startStudio(port);
}

module.exports = { createServer, startStudio };
