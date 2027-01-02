// 正文调教页：原句对比反推、可疑词扫描、排除补丁与上下文新规
import {
  escHtml
} from '../constants.js';
import {
  parseRulePattern,
  mutateCustomRuleById,
  appendCustomRuleToScheme,
  applyBuiltinOverrideWithHistory
} from '../config.js';
import {
  buildInlineDiffSegments
} from '../diff.js';
import {
  scanSuspectsInText,
  analyzeMistakeDiff
} from '../mistake-analyzer.js';
import {
  prepareTextForAiScan
} from '../ai-scanner.js';

export function setupMistakeTab(ctx) {
  const { rt, overlay, state, views, armTwoStep, renderAll } = ctx;
  const {
    g,
    historyList,
    notify,
    mutateConfig,
    findLatestAssistantMessage
  } = rt;

  const renderInlineDiffHtml = (beforeText, afterText, interactive = false) => {
    const segs = buildInlineDiffSegments(beforeText, afterText);
    if (interactive) state.lastDiffSegments = segs;
    return segs
      .map((seg, idx) => {
        if (seg.type === 'same') return escHtml(seg.text);
        const delHtml = seg.oldText ? `<del class="aa-diff-del">${escHtml(seg.oldText)}</del>` : '';
        const insHtml = seg.newText ? `<ins class="aa-diff-ins">${escHtml(seg.newText)}</ins>` : '';
        if (interactive) {
          return `<span class="aa-diff-pair" data-aa-action="pick-diff" data-aa-didx="${idx}" title="点击处理此处的替换差异">${delHtml}${insHtml}</span>`;
        }
        return `<span class="aa-diff-pair" style="cursor:default;">${delHtml}${insHtml}</span>`;
      })
      .join('');
  };

  const renderMistakeRecentHits = () => {
    const box = overlay.querySelector('#aa-mk-recent-hits');
    if (!box) return;
    const latestRec = historyList[0];
    const details = latestRec && Array.isArray(latestRec.details)
      ? latestRec.details.filter(d => d && d.from && !d.varPath)
      : [];
    if (details.length === 0) {
      box.innerHTML =
        '<div class="aa-subbox aa-muted" style="margin-top:0;font-size:12px;">当前会话暂无本轮正文替换记录（刚导入脚本或最新楼未触发替换）。若发现旧楼有误杀，直接在下方粘贴<b>出问题的那一小句</b>即可，无需贴整楼。</div>';
      return;
    }
    const rows = details
      .slice(0, 30)
      .map((d, idx) => {
        const toLabel = d.to === '' ? '（删除）' : d.to;
        const ctxHtml =
          d.contextBefore || d.contextAfter
            ? `<div class="aa-muted" style="font-size:11.5px;margin-top:3px;word-break:break-word;">${escHtml(d.contextBefore || '')}<del class="aa-diff-del">${escHtml(d.from)}</del><ins class="aa-diff-ins">${escHtml(toLabel)}</ins>${escHtml(d.contextAfter || '')}</div>`
            : '';
        const customTagPrefix = d.schemeId && d.schemeName ? d.schemeName : '自定义';
        return `
          <div class="aa-detail-row" style="${idx === 0 ? 'border-top:none;padding-top:2px;' : ''}">
            <div style="flex:1;min-width:200px;">
              <del class="aa-diff-del">${escHtml(d.from)}</del> → <ins class="aa-diff-ins">${escHtml(toLabel)}</ins>
              <span class="aa-badge ${d.isCustom ? 'warn' : ''}" style="margin-left:5px;">${escHtml(d.isCustom ? `${customTagPrefix}:${d.rule}` : d.rule)}</span>
              ${ctxHtml}
            </div>
            <div class="aa-row" style="gap:5px;">
              <button type="button" class="aa-btn sm primary" data-aa-action="fix-recent-hit" data-aa-hidx="${idx}">误杀修补</button>
              <button type="button" class="aa-btn sm" data-aa-action="quick-whitelist" data-aa-word="${escHtml(d.from)}">加白名单</button>
            </div>
          </div>`;
      })
      .join('');
    box.innerHTML = `
      <div class="aa-subbox" style="margin-top:0;">
        <div class="aa-muted" style="margin-bottom:6px;font-size:12px;color:#dbeafe;">
          <b>本轮真实替换清单</b>（第 #${escHtml(latestRec.messageId)} 楼共 ${details.length} 处 · 看到误杀直接点「误杀修补」一步出方案，无需改全文）：
        </div>
        <div class="aa-scroll-pane" style="max-height:220px;">${rows}</div>
      </div>`;
  };

  const runMistakeAnalysis = () => {
    const mistaken = String(overlay.querySelector('#aa-mk-mistaken')?.value || '');
    const expected = String(overlay.querySelector('#aa-mk-expected')?.value || '');
    const outBox = overlay.querySelector('#aa-mk-analysis');
    if (!outBox) return;
    state.lastAnalysis = analyzeMistakeDiff(mistaken, expected, rt.config);
    if (!state.lastAnalysis.hunks.length) {
      outBox.innerHTML = '<div class="aa-muted">两框句子完全一致或为空：请在左框贴入原句、右框改成目标句，或点上方某条「误杀修补」。</div>';
      return;
    }

    const multi = state.lastAnalysis.hunks.length > 1;
    const blocks = [];
    if (multi) {
      blocks.push(
        `<div class="aa-muted" style="margin-bottom:6px;color:#dbeafe;">共拆出 <b>${state.lastAnalysis.hunks.length}</b> 处独立改动，逐处提供安全正则或误杀修补方案：</div>`
      );
    }

    state.lastAnalysis.hunks.forEach((hunk, hIdx) => {
      const hunkTitleHtml = multi
        ? `<div style="margin-bottom:6px;font-size:12.5px;color:#f1f5f9;"><b>改动 #${hIdx + 1}：</b><span class="aa-from">${escHtml(hunk.oldPart || '(空)')}</span> → <span class="aa-to">${escHtml(hunk.newPart || '（删除）')}</span></div>`
        : '';

      if (hunk.hitRules.length > 0) {
        blocks.push(
          hunk.hitRules
            .map((hr, rIdx) => {
              const isCustom = hr.source === 'custom';
              const jumpAction = isCustom ? 'jump-custom' : 'jump-builtin';
              const patchAction = isCustom ? 'apply-custom-mistake-patch' : 'apply-mistake-patch';
              const customNarrowHtml =
                isCustom && hr.suggestions.length === 0
                  ? `<div class="aa-row" style="justify-content:space-between;padding:6px 0;border-top:1px solid #1e2833;">
                      <span class="aa-muted">该自定义规则为窄环视或复杂正则，建议直接停用或删除而非套娃叠加环视。</span>
                      <div class="aa-row" style="gap:6px;">
                        <button type="button" class="aa-btn sm" data-aa-action="disable-mistake-custom" data-aa-id="${escHtml(hr.ruleId || '')}">一键禁用</button>
                        <button type="button" class="aa-btn sm danger" data-aa-action="delete-mistake-custom" data-aa-id="${escHtml(hr.ruleId || '')}">删除规则</button>
                      </div>
                    </div>`
                  : '';
              return `
            <div class="aa-subbox">
              ${rIdx === 0 ? hunkTitleHtml : ''}
              <div style="margin-bottom:6px;">
                检测到命中现有规则（疑似误杀）：<b>${escHtml(hr.ruleName)}</b>
                ${isCustom ? `<span class="aa-badge warn" style="margin-left:4px;">${escHtml(hr.schemeId && hr.schemeName ? `方案:${hr.schemeName}` : '自定义规则')}</span>` : '<span class="aa-badge" style="margin-left:4px;">内置规则</span>'}
                <span class="aa-from" style="margin-left:4px;">${escHtml(hr.matchedText)}</span> → <span class="aa-to">${escHtml(hr.replaceString || '空')}</span>
              </div>
              <div class="aa-row" style="margin-bottom:6px;">
                <button type="button" class="aa-btn sm" data-aa-action="quick-whitelist" data-aa-word="${escHtml(hr.whitelistCandidate)}">直接加白名单「${escHtml(hr.whitelistCandidate)}」</button>
                <button type="button" class="aa-btn sm" data-aa-action="${jumpAction}" ${isCustom ? `data-aa-scheme-id="${escHtml(hr.schemeId || '')}"` : ''} data-aa-name="${escHtml(hr.ruleName)}">跳去手动编辑规则</button>
              </div>
              ${hr.suggestions
                .map(
                  (s, sIdx) => `
                <div class="aa-row" style="justify-content:space-between;padding:4px 0;border-top:1px solid #1e2833;">
                  <div style="flex:1;min-width:220px;">
                    <div>${escHtml(s.label)}</div>
                    <code>${escHtml(s.nextFindRegex)}</code>
                  </div>
                  <button type="button" class="aa-btn primary sm" data-aa-action="${patchAction}" data-aa-hidx="${hIdx}" data-aa-ridx="${rIdx}" data-aa-sidx="${sIdx}">应用此补丁</button>
                </div>`
                )
                .join('')}
              ${customNarrowHtml}
            </div>`;
            })
            .join('')
        );
      }

      if (hunk.adjacentSourceRules && hunk.adjacentSourceRules.length > 0) {
        blocks.push(`
          <div class="aa-subbox" style="border-color:#6c511d;">
            ${hunk.hitRules.length === 0 ? hunkTitleHtml : ''}
            <div style="margin-bottom:6px;color:#f2cc60;"><b>检测到源头规则拼接叠字 / 畸变：</b></div>
            ${hunk.adjacentSourceRules
              .map(
                (sr, srIdx) => `
              <div class="aa-row" style="justify-content:space-between;padding:4px 0;border-top:1px solid #1e2833;">
                <div style="flex:1;min-width:220px;">
                  <div>${escHtml(sr.label)}</div>
                  <code>${escHtml(sr.nextFindRegex)}</code> → <b>${escHtml(sr.replaceString)}</b>
                </div>
                <button type="button" class="aa-btn primary sm" data-aa-action="apply-source-patch" data-aa-hidx="${hIdx}" data-aa-sridx="${srIdx}">一键升级源头规则</button>
              </div>`
              )
              .join('')}
          </div>
        `);
      }

      if (!hunk.hitRules.length) {
        const sugList = hunk.newRuleSuggestions || [];
        const firstSug = sugList[0] || null;
        const idAttr = hIdx === 0;
        blocks.push(`
          <div class="aa-subbox aa-mk-manual-box" data-aa-hidx="${hIdx}">
            <div style="margin-bottom:6px;">
              ${multi ? `<b>改动 #${hIdx + 1}：</b>` : '差异：'}<span class="aa-from">${escHtml(hunk.oldPart || '(空)')}</span> → <span class="aa-to">${escHtml(hunk.newPart || '（删除）')}</span>
              <span class="aa-muted" style="margin-left:6px;">已自动结合上下文生成可选防误杀正则：</span>
            </div>
            ${
              sugList.length > 0
                ? sugList
                    .map(
                      (s, idx) => `
                  <div class="aa-row" style="justify-content:space-between;padding:5px 0;border-top:1px solid #1e2833;">
                    <div style="flex:1;min-width:220px;">
                      <div>${escHtml(s.label)} <span class="aa-badge">${s.isRegex ? '正则' : '整词'}</span></div>
                      <code>${escHtml(s.find)}</code> → <b>${escHtml(s.replace === '' ? '（删除）' : s.replace)}</b>
                    </div>
                    <button type="button" class="aa-btn primary sm" data-aa-action="add-suggested-custom" data-aa-hidx="${hIdx}" data-aa-nidx="${idx}">添加为自定义规则</button>
                  </div>`
                    )
                    .join('')
                : '<div class="aa-muted">缺少足够上下文字符以安全自动生成规则，请在下方手动微调（建议至少绑定 2 个上下文字符防止误杀）。</div>'
            }
            <details class="aa-tech-details" style="margin-top:8px;padding-top:6px;border-top:1px solid #1e2833;">
              <summary>需要微调正则？展开手动修改并添加</summary>
              <div style="margin-top:6px;">
                <div class="aa-grid-2" style="margin-bottom:6px;">
                  <input ${idAttr ? 'id="aa-mk-custom-find"' : ''} class="aa-input mono aa-mk-custom-find" type="text" value="${escHtml(firstSug ? firstSug.find : '')}" placeholder="匹配词或 /正则/g" />
                  <input ${idAttr ? 'id="aa-mk-custom-rep"' : ''} class="aa-input aa-mk-custom-rep" type="text" value="${escHtml(firstSug ? firstSug.replace : hunk.newPart)}" placeholder="替换词（留空为删除）" />
                </div>
                <div class="aa-row">
                  <label style="display:flex;gap:5px;align-items:center;font-size:12px;cursor:pointer;">
                    <input type="checkbox" ${idAttr ? 'id="aa-mk-custom-regex"' : ''} class="aa-mk-custom-regex" ${firstSug && firstSug.isRegex ? 'checked' : ''} /> 正则模式
                  </label>
                  <button type="button" class="aa-btn sm primary" data-aa-action="add-manual-mistake-custom" data-aa-hidx="${hIdx}">确认添加到自定义规则</button>
                  <span ${idAttr ? 'id="aa-mk-custom-err"' : ''} class="aa-muted aa-mk-custom-err" style="color:#ff8b84;"></span>
                </div>
              </div>
            </details>
          </div>
        `);
      }
    });

    outBox.innerHTML = blocks.join('');
  };

  const renderSuspectPreview = () => {
    const mistaken = String(overlay.querySelector('#aa-mk-mistaken')?.value || '');
    const expected = String(overlay.querySelector('#aa-mk-expected')?.value || '');
    const box = overlay.querySelector('#aa-mk-preview');
    const bar = overlay.querySelector('#aa-mk-preview-bar');
    const candBox = overlay.querySelector('#aa-mk-candidates');
    if (candBox) candBox.style.display = 'none';
    if (!box) return;
    if (!mistaken.trim()) {
      if (bar) {
        bar.style.display = 'none';
        bar.textContent = '';
      }
      box.style.display = 'none';
      box.textContent = '';
      return;
    }

    const hasEditDiff = Boolean(expected && expected !== mistaken);
    if (hasEditDiff) {
      if (bar) {
        bar.style.display = 'block';
        bar.innerHTML = '短句红绿对比（<span class="aa-diff-del">红色 = 被改坏</span>　<span class="aa-diff-ins">绿色 = 期望正确</span>）：';
      }
      box.style.display = 'block';
      box.classList.remove('aa-muted');
      box.innerHTML = renderInlineDiffHtml(mistaken, expected, false);
      return;
    }

    // 仅填了左框时，先剥离 HTML/XML 标签再扫描这一小句里的可疑替换词，避免标签壳乱亮
    const stripped = prepareTextForAiScan(mistaken, rt.config, Math.max(mistaken.length + 100, 1000)).text;
    if (!stripped) {
      if (bar) bar.style.display = 'none';
      box.style.display = 'none';
      return;
    }
    state.lastSuspects = scanSuspectsInText(stripped, rt.config);
    if (state.lastSuspects.length === 0) {
      if (bar) bar.style.display = 'none';
      box.style.display = 'none';
      return;
    }
    if (bar) {
      bar.style.display = 'block';
      bar.textContent = '在左框句子中发现疑似被替换过的词（点高亮词可一键选回原词并自动生成修复方案）：';
    }
    box.style.display = 'block';
    box.classList.remove('aa-muted');
    let html = '';
    let cursor = 0;
    state.lastSuspects.forEach((s, idx) => {
      if (s.start > cursor) html += escHtml(stripped.slice(cursor, s.start));
      const cls = s.highSuspicion ? 'aa-suspect' : 'aa-suspect low';
      html += `<mark class="${cls}" data-aa-action="pick-suspect" data-aa-idx="${idx}">${escHtml(stripped.slice(s.start, s.end))}</mark>`;
      cursor = s.end;
    });
    if (cursor < stripped.length) html += escHtml(stripped.slice(cursor));
    box.innerHTML = html;
  };

  const refreshLoadedMistakePreview = () => {
    renderMistakeRecentHits();
    renderSuspectPreview();
  };

  Object.assign(views, {
    renderInlineDiffHtml,
    renderMistakeRecentHits,
    runMistakeAnalysis,
    renderSuspectPreview,
    refreshLoadedMistakePreview
  });

  overlay.querySelector('#aa-mk-expected').addEventListener('input', () => {
    if (state.mistakeInputTimer) clearTimeout(state.mistakeInputTimer);
    state.mistakeInputTimer = setTimeout(() => {
      state.mistakeInputTimer = null;
      if (overlay.isConnected && overlay.querySelector('#aa-mk-mistaken')?.value) {
        state.mistakePreviewMode = 'auto';
        renderSuspectPreview();
      }
    }, 220);
  });

  overlay.querySelector('#aa-mk-mistaken').addEventListener('input', () => {
    const val = overlay.querySelector('#aa-mk-mistaken')?.value || '';
    if (state.loadedDiffBase && state.loadedDiffBase.replacedText !== val) state.loadedDiffBase = null;
    if (state.mistakeInputTimer) clearTimeout(state.mistakeInputTimer);
    state.mistakeInputTimer = setTimeout(() => {
      state.mistakeInputTimer = null;
      if (overlay.isConnected) {
        state.mistakePreviewMode = 'auto';
        renderSuspectPreview();
      }
    }, 220);
  });

  const actionHandlers = {
    'fix-recent-hit': async (btn, ev) => {
  const hIdx = Number(btn.getAttribute('data-aa-hidx'));
  const latestRec = historyList[0];
  const details = latestRec && Array.isArray(latestRec.details)
    ? latestRec.details.filter(d => d && d.from && !d.varPath)
    : [];
  const d = details[hIdx];
  if (!d) return;
  const ctxBefore = String(d.contextBefore || '').replace(/^\.\.\.|^…/, '');
  const ctxAfter = String(d.contextAfter || '').replace(/\.\.\.$|…$/, '');
  const mistakenSnippet = `${ctxBefore}${d.to ?? ''}${ctxAfter}`;
  const expectedSnippet = `${ctxBefore}${d.from}${ctxAfter}`;
  const mkM = overlay.querySelector('#aa-mk-mistaken');
  const mkE = overlay.querySelector('#aa-mk-expected');
  if (mkM) mkM.value = mistakenSnippet;
  if (mkE) mkE.value = expectedSnippet;
  renderSuspectPreview();
  runMistakeAnalysis();
  overlay.querySelector('#aa-mk-analysis')?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  return;
    },
    'clear-mistake-inputs': async (btn, ev) => {
  const mkM = overlay.querySelector('#aa-mk-mistaken');
  const mkE = overlay.querySelector('#aa-mk-expected');
  const mkA = overlay.querySelector('#aa-mk-analysis');
  if (mkM) mkM.value = '';
  if (mkE) mkE.value = '';
  state.lastAnalysis = null;
  renderSuspectPreview();
  if (mkA) mkA.innerHTML = '点上方「误杀修补」一步直出方案，或在左右框贴入出问题的那一小句后点击「分析差异并生成防误杀方案」。';
  return;
    },
    'load-latest-mistake': async (btn, ev) => {
  if (rt.manualScanState && rt.manualScanState.running) {
    notify('warning', '后台 AI 扫描正在进行中，请稍候再载入最新正文');
    return;
  }
  const latest = await findLatestAssistantMessage();
  if (rt.destroyed || !overlay.isConnected || (rt.manualScanState && rt.manualScanState.running)) return;
  if (!latest || !latest.message) {
    notify('warning', '未找到可载入的最新 AI 楼层');
    return;
  }
  const scanSrcEl = overlay.querySelector('#aa-scan-source');
  if (scanSrcEl) scanSrcEl.value = latest.message;
  if (rt.manualScanState) {
    rt.manualScanState.sourceText = latest.message;
    rt.manualScanState.targetMessageId = latest.messageId;
    rt.manualScanState.targetChatKey = typeof rt.ensureCurrentChatContext === 'function'
      ? (rt.ensureCurrentChatContext() || rt.getCurrentChatKey?.() || null)
      : null;
  }
  views.syncScanReprocessUi();
  renderMistakeRecentHits();
  views.setScanStatus(
    'info',
    `已载入第 #${latest.messageId} 楼 AI 正文（${latest.message.length} 字）用于扫描；如需修补误杀请点下方替换清单或粘贴出问题的那一小句。`
  );
  return;
    },
    'scan-mistake': async (btn, ev) => {
  renderSuspectPreview();
  return;
    },
    'toggle-mistake-view': async (btn, ev) => {
  renderSuspectPreview();
  return;
    },
    'pick-suspect': async (btn, ev) => {
  const idx = Number(btn.getAttribute('data-aa-idx'));
  const item = state.lastSuspects[idx];
  const candBox = overlay.querySelector('#aa-mk-candidates');
  if (!item || !candBox) return;
  candBox.style.display = 'block';
  candBox.innerHTML = `
    <div style="margin-bottom:6px;">疑似替换点：<code>${escHtml(item.ctxBefore)}</code><b>[${escHtml(item.replaceString)}]</b><code>${escHtml(item.ctxAfter)}</code>（点选原词自动回填并出修补方案）：</div>
    <div class="aa-row">
      ${item.candidates
        .map(
          (c, cIdx) =>
            `<button type="button" class="aa-btn sm" data-aa-action="apply-candidate" data-aa-sidx="${idx}" data-aa-cidx="${cIdx}">${escHtml(c.preview)} <span class="aa-muted">(${escHtml(c.ruleName)})</span></button>`
        )
        .join('')}
    </div>
  `;
  return;
    },
    'apply-candidate': async (btn, ev) => {
  const sIdx = Number(btn.getAttribute('data-aa-sidx'));
  const cIdx = Number(btn.getAttribute('data-aa-cidx'));
  const item = state.lastSuspects[sIdx];
  const cand = item && item.candidates[cIdx];
  if (!item || !cand) return;
  const expEl = overlay.querySelector('#aa-mk-expected');
  const curText = expEl.value || overlay.querySelector('#aa-mk-mistaken').value;
  const targetSlice = item.ctxBefore + item.replaceString + item.ctxAfter;
  const nextSlice = item.ctxBefore + cand.word + item.ctxAfter;
  if (curText.includes(targetSlice)) {
    expEl.value = curText.replace(targetSlice, nextSlice);
  } else {
    expEl.value = curText.slice(0, item.start) + cand.word + curText.slice(item.end);
  }
  renderSuspectPreview();
  runMistakeAnalysis();
  return;
    },
    'analyze-mistake': async (btn, ev) => {
  runMistakeAnalysis();
  return;
    },
    'apply-mistake-patch': async (btn, ev) => {
  const hIdx = Number(btn.getAttribute('data-aa-hidx') || 0);
  const rIdx = Number(btn.getAttribute('data-aa-ridx'));
  const sIdx = Number(btn.getAttribute('data-aa-sidx'));
  const hr = state.lastAnalysis?.hunks?.[hIdx]?.hitRules?.[rIdx];
  const sug = hr?.suggestions?.[sIdx];
  if (!hr || !sug || hr.source === 'custom') return;
  try {
    const res = mutateConfig(latest =>
      applyBuiltinOverrideWithHistory(latest, hr.ruleName, sug.nextFindRegex, hr.replaceString, `误杀反推:${sug.label}`)
    );
    renderAll();
    if (res.saved) {
      notify('success', `已为「${hr.ruleName}」应用防误杀补丁并留存历史（可点重配最新楼层立即生效）`);
    }
  } catch (e) {
    notify('warning', e.message);
  }
  return;
    },
    'apply-custom-mistake-patch': async (btn, ev) => {
  const hIdx = Number(btn.getAttribute('data-aa-hidx') || 0);
  const rIdx = Number(btn.getAttribute('data-aa-ridx'));
  const sIdx = Number(btn.getAttribute('data-aa-sidx'));
  const hr = state.lastAnalysis?.hunks?.[hIdx]?.hitRules?.[rIdx];
  const sug = hr?.suggestions?.[sIdx];
  if (!hr || !sug || hr.source !== 'custom' || !hr.ruleId) return;
  const parsed = parseRulePattern(sug.nextFindRegex, true);
  if (!parsed.ok) {
    notify('warning', parsed.error || '补丁正则无效');
    return;
  }
  const res = mutateConfig(
    latest => mutateCustomRuleById(latest, hr.ruleId, r => ({ ...r, find: parsed.normalizedRegex, isRegex: true })).config
  );
  renderAll();
  if (res.saved) {
    notify('success', `已为自定义规则「${hr.ruleName}」追加防误杀排除环视（可点重配最新楼层立即生效）`);
  }
  return;
    },
    'disable-mistake-custom': async (btn, ev) => {
  const id = String(btn.getAttribute('data-aa-id') || '');
  if (!id) return;
  const res = mutateConfig(latest => mutateCustomRuleById(latest, id, r => ({ ...r, enabled: false })).config);
  renderAll();
  if (res.saved) notify('info', '已停用该自定义规则（可点重配最新楼层立即还原）');
  return;
    },
    'delete-mistake-custom': async (btn, ev) => {
  const id = String(btn.getAttribute('data-aa-id') || '');
  if (!id) return;
  armTwoStep(`del-mistake-custom:${id}`, btn, '删除规则', '确认删除', () => {
    if (state.editingCustomId === id) views.resetCustomForm();
    const res = mutateConfig(latest => mutateCustomRuleById(latest, id, () => null).config);
    renderAll();
    if (res.saved) notify('info', '已删除该自定义规则');
  });
  return;
    },
    'apply-source-patch': async (btn, ev) => {
  const hIdx = Number(btn.getAttribute('data-aa-hidx') || 0);
  const srIdx = Number(btn.getAttribute('data-aa-sridx'));
  const sr = state.lastAnalysis?.hunks?.[hIdx]?.adjacentSourceRules?.[srIdx];
  if (!sr) return;
  try {
    const res = mutateConfig(latest =>
      applyBuiltinOverrideWithHistory(latest, sr.ruleName, sr.nextFindRegex, sr.replaceString, `防拼接叠字:${sr.combinedDisplay}`)
    );
    renderAll();
    if (res.saved) {
      notify('success', `已升级源头规则「${sr.ruleName}」并留存历史（点重配最新 AI 楼层立即生效）`);
    }
  } catch (e) {
    notify('warning', e.message);
  }
  return;
    },
    'add-suggested-custom': async (btn, ev) => {
  const hIdx = Number(btn.getAttribute('data-aa-hidx') || 0);
  const nIdx = Number(btn.getAttribute('data-aa-nidx'));
  const sug = state.lastAnalysis?.hunks?.[hIdx]?.newRuleSuggestions?.[nIdx];
  if (!sug) return;
  const targetScheme = views.resolveActiveScheme();
  let appendRes = null;
  const res = mutateConfig(latest => {
    appendRes = appendCustomRuleToScheme(latest, targetScheme.id, {
      name: sug.name,
      find: sug.find,
      replace: sug.replace,
      isRegex: Boolean(sug.isRegex),
      enabled: true
    });
    return appendRes.config;
  });
  renderAll();
  if (appendRes && appendRes.duplicate) {
    notify('info', `规则「${sug.name}」已存在于「${appendRes.schemeName}」`);
  } else if (res.saved && appendRes && appendRes.added) {
    const offNote = views.getSchemeInactiveSuffix(targetScheme.id);
    notify('success', `已添加规则「${sug.name}」至「${appendRes.schemeName}」（点重配最新 AI 楼层立即生效）${offNote}`);
  }
  return;
    },
    'add-manual-mistake-custom': async (btn, ev) => {
  const scope = (btn.closest && btn.closest('.aa-mk-manual-box')) || overlay;
  const find = String((scope.querySelector('.aa-mk-custom-find') || overlay.querySelector('#aa-mk-custom-find'))?.value || '').trim();
  const replace = String((scope.querySelector('.aa-mk-custom-rep') || overlay.querySelector('#aa-mk-custom-rep'))?.value ?? '');
  const looksLikeLiteral = find.startsWith('/') && find.lastIndexOf('/') > 0;
  const isRegex = Boolean((scope.querySelector('.aa-mk-custom-regex') || overlay.querySelector('#aa-mk-custom-regex'))?.checked) || looksLikeLiteral;
  const errBox = scope.querySelector('.aa-mk-custom-err') || overlay.querySelector('#aa-mk-custom-err');
  const parsed = parseRulePattern(find, isRegex);
  if (!parsed.ok) {
    if (errBox) errBox.textContent = parsed.error;
    return;
  }
  if (errBox) errBox.textContent = '';
  const name = `${find.slice(0, 18)}→${replace === '' ? '空' : replace.slice(0, 12)}`;
  const targetScheme = views.resolveActiveScheme();
  let appendRes = null;
  const res = mutateConfig(latest => {
    appendRes = appendCustomRuleToScheme(latest, targetScheme.id, {
      name,
      find,
      replace,
      isRegex,
      enabled: true
    });
    return appendRes.config;
  });
  renderAll();
  if (appendRes && appendRes.duplicate) {
    notify('info', `规则「${name}」已存在于「${appendRes.schemeName}」`);
  } else if (res.saved && appendRes && appendRes.added) {
    const offNote = views.getSchemeInactiveSuffix(targetScheme.id);
    notify('success', `已添加规则「${name}」至「${appendRes.schemeName}」${offNote}`);
  }
  return;
    }
  };

  return {
    handleAction: async (action, btn, ev) => {
      const fn = actionHandlers[action];
      if (!fn) return false;
      await fn(btn, ev);
      return true;
    }
  };
}
