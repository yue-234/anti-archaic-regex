// 设置面板 SVG 图标表与 HTML 骨架模板
import panelCss from './panel.css';
import { PANEL_ID, SCRIPT_VERSION, RULE_COUNT, escHtml } from '../constants.js';

export const PANEL_ICONS = {
  logo: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z"/><path d="M9.5 12.5l1.8 1.8 3.7-4.3"/></svg>',
  close: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  home: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  wand: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5"/></svg>',
  list: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  sync: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 1-15.4 6.4L3 16M3 12a9 9 0 0 1 15.4-6.4L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/></svg>',
  undo: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>',
  play: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  sparkle: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 3v4M21 5h-4"/></svg>',
  wrench: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>'
};

export function buildPanelHtml() {
  const ic = PANEL_ICONS;
  const scopedCss = PANEL_ID === 'anti-archaic-helper-modal'
    ? panelCss
    : panelCss.replaceAll('anti-archaic-helper-modal', PANEL_ID);
  return `
    <style>
${scopedCss}
    </style>
  <div class="aa-box">
    <div class="aa-head">
      <div class="aa-brand">
        <div class="aa-logo">${ic.logo}</div>
        <div class="aa-title-wrap">
          <div class="aa-title-row">
            <span class="aa-title">古法杀古风</span>
            <span class="aa-badge">${escHtml(SCRIPT_VERSION)}</span>
          </div>
          <div id="aa-summary-badge" class="aa-subtitle"></div>
        </div>
      </div>
      <div class="aa-head-right">
        <span id="aa-saved-pill" class="aa-saved-pill">✓ 已自动保存</span>
        <button type="button" class="aa-icon-btn" id="aa-btn-settings" data-aa-action="toggle-settings" title="AI 接口、提示词与高级运行设置">${ic.wrench}</button>
        <label class="aa-master-toggle" title="点击开启或暂停自动杀古风">
          <span id="aa-master-label">运行中</span>
          <span class="aa-switch"><input type="checkbox" id="aa-enabled" /><span class="aa-slider"></span></span>
        </label>
        <button type="button" class="aa-close-btn" data-aa-action="close" title="关闭面板 (Esc)">${ic.close}</button>
      </div>
    </div>

    <div class="aa-tabs-wrap">
      <div class="aa-tabs">
        <button type="button" class="aa-tab" data-aa-tab="general">${ic.home}<span>概览与记录</span></button>
        <button type="button" class="aa-tab" data-aa-tab="ai">${ic.sparkle}<span>AI 调教</span><span class="aa-tab-cnt scan" id="aa-tab-scan-cnt" style="display:none;"></span></button>
        <button type="button" class="aa-tab" data-aa-tab="mistake">${ic.wand}<span>正文调教</span></button>
        <button type="button" class="aa-tab" data-aa-tab="builtin">${ic.list}<span>内置规则</span><span class="aa-tab-cnt" id="aa-tab-builtin-cnt">${RULE_COUNT}</span></button>
        <button type="button" class="aa-tab" data-aa-tab="custom">${ic.plus}<span>自定义</span><span class="aa-tab-cnt" id="aa-tab-custom-cnt">0</span><span class="aa-tab-cnt patrol" id="aa-tab-patrol-cnt" style="display:none;"></span></button>
        <button type="button" class="aa-tab" data-aa-tab="io">${ic.sync}<span>同步与备份</span><span id="aa-update-dot" class="aa-red-dot" title="发现新版本或规则变更"></span></button>
      </div>
    </div>

    <div id="aa-prompt-upgrade-banner" class="aa-prompt-upgrade-banner" style="display:none;"></div>

    <div class="aa-body">
      <div class="aa-sec aa-sec-split" data-aa-sec="general">
        <div class="aa-gen-top">
          <div class="aa-switch-grid">
            <label class="aa-switch-card" title="关闭后将一键停用全部内置规则，仅保留自定义规则生效（原有的单条禁用、改写与历史记录均完好保留）">
              <span class="aa-switch-label">启用内置规则</span>
              <span class="aa-switch"><input type="checkbox" id="aa-builtin-enabled" /><span class="aa-slider"></span></span>
            </label>
            <label class="aa-switch-card" title="关闭后将一键停用全部自定义规则（原有各条自定义规则的单独启用/禁用状态均完好保留）">
              <span class="aa-switch-label">启用自定义规则</span>
              <span class="aa-switch"><input type="checkbox" id="aa-custom-enabled" /><span class="aa-slider"></span></span>
            </label>
            <label class="aa-switch-card" title="同步净化当前楼层变量（MVU/楼层变量）与 <JSONPatch> 的文本值，仅改字符串值，绝不改键名与路径">
              <span class="aa-switch-label">同步净化变量 <span id="aa-chat-var-warn-badge" class="aa-badge warn" style="display:none;margin-left:3px;">含聊天级</span></span>
              <span class="aa-switch"><input type="checkbox" id="aa-sanitize-vars" /><span class="aa-slider"></span></span>
            </label>
            <label class="aa-switch-card" title="默认关闭！必须先在右上角 🔧 设置页配置 API；开启后每来 1 楼新 AI 回复会在后台静默巡检 1 次并消耗 API 次数与额度（仅亮角标，不擅自改正文）">
              <span class="aa-switch-label">AI 后台自动巡检<br><span class="aa-muted" style="font-size:10.5px;font-weight:400;">需配 API · 消耗额度</span></span>
              <span class="aa-switch"><input type="checkbox" id="aa-auto-patrol" /><span class="aa-slider"></span></span>
            </label>
          </div>
          <div id="aa-patrol-confirm-bar" class="aa-subbox" style="display:none;margin-top:0;border-color:rgba(251,191,36,0.45);background:rgba(251,191,36,0.09);font-size:12px;"></div>

          <div class="aa-item" style="margin-bottom:0;padding:10px 12px;">
            <div class="aa-row" style="justify-content:space-between;margin-bottom:7px;">
              <span class="aa-sec-title" style="font-size:12.5px;">保护白名单 <span class="aa-muted" style="font-weight:400;">（命中的专有名词/角色名原样保留，改完自动生效）</span></span>
              <div class="aa-row" style="gap:6px;">
                <input id="aa-wl-input" class="aa-input" style="width:170px;padding:4px 9px;font-size:12px;" type="text" placeholder="输入词按回车添加..." />
                <button type="button" class="aa-btn sm primary" data-aa-action="add-wl-chip">添加</button>
              </div>
            </div>
            <div id="aa-wl-chips" class="aa-chip-box"></div>
            <details id="aa-ex-details" class="aa-tech-details" style="margin-top:8px;padding-top:7px;border-top:1px solid rgba(255,255,255,0.06);">
              <summary id="aa-ex-summary">高级排除项（自定义排除标签/正则块 · 排除变量名）</summary>
              <div style="margin-top:8px;display:flex;flex-direction:column;gap:8px;">
                <div>
                  <div class="aa-row" style="justify-content:space-between;margin-bottom:5px;">
                    <span class="aa-muted" style="font-size:11.5px;color:#cbd5e1;"><b>排除标签 / 块</b>（填标签名如 <code>summary</code>、<code>小剧场</code> 或 <code>/正则/</code>，整块原样跳过）</span>
                    <div class="aa-row" style="gap:6px;">
                      <input id="aa-exblock-input" class="aa-input" style="width:190px;padding:3px 8px;font-size:11.5px;" type="text" placeholder="标签名或 /正则/ 回车..." />
                      <button type="button" class="aa-btn sm" data-aa-action="add-exblock-chip">添加</button>
                    </div>
                  </div>
                  <div id="aa-exblock-chips" class="aa-chip-box"></div>
                </div>
                <div>
                  <div class="aa-row" style="justify-content:space-between;margin-bottom:5px;">
                    <span class="aa-muted" style="font-size:11.5px;color:#cbd5e1;"><b>排除变量名 / 路径</b>（支持键名如 <code>地点</code>、通配如 <code>sys_*</code>、路径如 <code>群像助手.*.地点</code>，同步保护 MVU 与 <code>&lt;JSONPatch&gt;</code>；已内置跳过 <code>VOID*</code>）</span>
                    <div class="aa-row" style="gap:6px;">
                      <input id="aa-exvar-input" class="aa-input" style="width:210px;padding:3px 8px;font-size:11.5px;" type="text" placeholder="键名或路径如 地点 / 群像助手.*.地点" />
                      <button type="button" class="aa-btn sm" data-aa-action="add-exvar-chip">添加</button>
                    </div>
                  </div>
                  <div id="aa-exvar-chips" class="aa-chip-box"></div>
                </div>
              </div>
            </details>
          </div>

          <div class="aa-row" style="justify-content:space-between;">
            <div class="aa-row">
              <button type="button" class="aa-btn primary" data-aa-action="run-latest">${ic.sync} 重配最新回复</button>
              <button type="button" class="aa-btn" id="aa-btn-sanitize-vars" data-aa-action="sanitize-vars" title="立刻扫描并净化当前楼层变量中的古风词（默认不碰聊天级变量，仅改文本值，不动键名与结构），并刷新状态栏显示">${ic.wand} 净化当前变量</button>
              <button type="button" class="aa-btn danger" data-aa-action="revert">${ic.undo} 撤回上次替换</button>
            </div>
            <div class="aa-row" style="flex:1;min-width:240px;justify-content:flex-end;">
              <input id="aa-test-input" class="aa-input" style="flex:1;min-width:150px;max-width:340px;padding:6px 10px;" type="text" placeholder="快速试跑：贴一句正文按回车..." />
              <button type="button" class="aa-btn" data-aa-action="test">${ic.play} 试跑</button>
            </div>
          </div>
          <div id="aa-action-feedback" class="aa-subbox" style="display:none;margin-top:0;font-size:12px;line-height:1.5;"></div>
          <div id="aa-test-output" class="aa-test-scroll" style="display:none;"></div>
        </div>

        <div class="aa-gen-logs">
          <div class="aa-row" style="justify-content:space-between;margin-bottom:8px;flex-shrink:0;">
            <span class="aa-sec-title">本轮精准替换记录 <span class="aa-muted" style="font-weight:400;">（仅展示最新 1 楼，点击展开每一处改前/改后对比）</span></span>
          </div>
          <div id="aa-history" class="aa-scroll-pane"></div>
        </div>
      </div>

      <div class="aa-sec" data-aa-sec="ai">
        <div id="aa-tune-flow-banner" class="aa-subbox" style="margin-top:0;margin-bottom:10px;font-size:12px;"></div>

        <div class="aa-item">
          <div class="aa-row" style="justify-content:space-between;margin-bottom:8px;">
            <span class="aa-sec-title">AI 手动扫描漏网古风词（后台巡检发现的新词会自动暂存至「自定义」微黄隔离区）</span>
            <div class="aa-row" style="gap:6px;">
              <button type="button" class="aa-btn sm" data-aa-action="toggle-settings" title="前往右上角 🔧 设置页配置 AI 接口与提示词">${ic.wrench} <span id="aa-scan-quick-badge">接口与提示词</span></button>
            </div>
          </div>
          <div class="aa-row" style="margin-bottom:8px;">
            <button type="button" class="aa-btn sm primary" id="aa-btn-scan-latest" data-aa-action="ai-scan-latest">${ic.wand} 一键扫描最新 1 楼 AI 正文</button>
            <button type="button" class="aa-btn sm" id="aa-btn-scan-load" data-aa-action="ai-scan-load-latest">${ic.sync} 载入最新 1 楼正文</button>
            <button type="button" class="aa-btn sm" id="aa-btn-scan-text" data-aa-action="ai-scan-text">扫描下方正文</button>
            <button type="button" class="aa-btn sm danger" id="aa-btn-scan-cancel" data-aa-action="ai-scan-cancel" style="display:none;">取消扫描</button>
          </div>
          <textarea id="aa-scan-source" class="aa-textarea" rows="4" placeholder="点「一键扫描最新 1 楼 AI 正文」自动读取、先用现有规则预清洗再只扫漏网词，或直接粘贴任意正文扫描..."></textarea>
          <div class="aa-row" style="margin-top:6px;">
            <input id="aa-scan-extra-note" class="aa-input" style="flex:1;min-width:180px;" type="text" maxlength="200" placeholder="可选附加要求（自动填入提示词 {{附加要求}}，例：保留武侠招式名）" />
          </div>
          <div id="aa-scan-status" class="aa-muted" style="margin-top:6px;">仅在你点击时调用一次 API（或开启首页后台巡检）；支持关闭窗口后台运行，发送前先用现有生效规则预清洗，AI 仅定位 1~4 字漏网词并由本地生成最窄环视正则。</div>
          <details class="aa-tech-details" id="aa-scan-debug-details" style="display:none;margin-top:6px;">
            <summary id="aa-scan-debug-summary">查看本次扫描详情（发送字数 / AI 原始返回）</summary>
            <div id="aa-scan-debug-body" class="aa-tech-body mono" style="max-height:180px;overflow-y:auto;white-space:pre-wrap;"></div>
          </details>
          <div id="aa-scan-results" style="display:none;margin-top:10px;"></div>
        </div>
      </div>

      <div class="aa-sec" data-aa-sec="mistake">
        <div class="aa-item">
          <div class="aa-row" style="justify-content:space-between;margin-bottom:8px;">
            <span class="aa-sec-title">对照改句生成正则 / 误杀反推（支持一句改多处 · 双向通吃）</span>
            <button type="button" class="aa-btn sm" data-aa-action="clear-mistake-inputs">清空短句</button>
          </div>
          <div id="aa-mk-recent-hits" style="margin-bottom:10px;"></div>
          <div class="aa-muted" style="margin-bottom:6px;font-size:12px;">
            左贴原句、右改成想要的样子（<b>支持一句话同时改多处</b>）：没杀干净的自动拆出每处窄正则供选，被误杀的自动反推定位内置/自定义规则修补：
          </div>
          <div class="aa-grid-2">
            <div>
              <div class="aa-muted" style="margin-bottom:4px;font-size:11.5px;">改前句子（原句 / 被误杀的句子）：</div>
              <textarea id="aa-mk-mistaken" class="aa-textarea" rows="6" style="min-height:132px;resize:vertical;" placeholder="例：我归时正逢梅子黄时雨（或贴被误杀的那一句）"></textarea>
            </div>
            <div>
              <div class="aa-muted" style="margin-bottom:4px;font-size:11.5px;">改后句子（你想改成的样子）：</div>
              <textarea id="aa-mk-expected" class="aa-textarea" rows="6" style="min-height:132px;resize:vertical;" placeholder="例：我回来时正好遇到梅子黄时雨（支持一次改多处）"></textarea>
            </div>
          </div>
          <div class="aa-row" style="margin-top:8px;">
            <button type="button" class="aa-btn primary" data-aa-action="analyze-mistake">${ic.wand} 生成正则 / 反推误杀方案</button>
          </div>
          <div id="aa-mk-preview-bar" class="aa-muted" style="display:none;margin-top:8px;font-size:11.5px;"></div>
          <div id="aa-mk-preview" class="aa-subbox aa-muted aa-diff-view" style="display:none;margin-top:4px;"></div>
          <div id="aa-mk-candidates" class="aa-subbox" style="display:none;"></div>
          <div id="aa-mk-analysis" class="aa-muted" style="margin-top:10px;">左贴原句、右改成目标句后点击「生成正则 / 反推误杀方案」，或点上方本轮替换明细里的「误杀修补」一步出方案。</div>
        </div>
      </div>

      <div class="aa-sec aa-sec-split" data-aa-sec="builtin">
        <div style="flex-shrink:0;">
          <div class="aa-row" style="margin-bottom:8px;">
            <input id="aa-builtin-search" class="aa-input" style="flex:1;min-width:160px;" type="text" placeholder="搜索规则名、正则或替换词..." />
            <select id="aa-builtin-filter" class="aa-select" style="width:auto;">
              <option value="all">全部内置规则</option>
              <option value="enabled">仅看已启用</option>
              <option value="disabled">仅看已禁用</option>
              <option value="modified">仅看已修改</option>
              <option value="has-history">仅看有修改历史</option>
            </select>
            <button type="button" class="aa-btn danger" id="aa-btn-toggle-all-builtin" data-aa-action="toggle-all-builtin">一键关闭内置规则</button>
          </div>
          <div id="aa-builtin-closed-banner" class="aa-subbox" style="display:none;margin-top:0;margin-bottom:8px;border-color:rgba(251,191,36,0.36);background:rgba(251,191,36,0.09);color:#fde68a;font-size:12px;">
            <div class="aa-row" style="justify-content:space-between;">
              <span id="aa-builtin-closed-text">当前已一键关闭全部内置规则，仅保留「自定义」规则生效（原有的单条禁用、改写与历史记录均完好保留）。</span>
              <button type="button" class="aa-btn sm primary" data-aa-action="toggle-all-builtin">恢复开启内置规则</button>
            </div>
          </div>
          <div id="aa-builtin-stats" class="aa-muted" style="margin-bottom:6px;"></div>
        </div>
        <div id="aa-builtin-list" class="aa-scroll-pane"></div>
      </div>

      <div class="aa-sec" data-aa-sec="custom">
        <div class="aa-item" style="margin-bottom:10px;padding:10px 14px;">
          <div style="margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid var(--aa-border);">
            <div class="aa-row" style="justify-content:space-between;gap:6px;">
              <div class="aa-row" style="gap:6px;flex:1;min-width:190px;">
                <select id="aa-scheme-select" class="aa-select sm" style="width:auto;min-width:130px;max-width:210px;" title="切换当前查看与写入的自定义规则方案"></select>
                <label class="aa-switch-card" style="padding:3px 8px;gap:6px;" title="独立开关当前方案（受首页「启用自定义规则」总闸控制）">
                  <span class="aa-switch-label" style="font-size:11.5px;">启用本方案</span>
                  <span class="aa-switch"><input type="checkbox" id="aa-scheme-enabled" /><span class="aa-slider"></span></span>
                </label>
              </div>
              <div class="aa-row" style="gap:5px;">
                <button type="button" class="aa-btn sm" id="aa-btn-scheme-only" data-aa-action="scheme-use-only" style="display:none;" title="仅开启当前方案、其余方案一键关闭（1 步切题材）">仅用此项</button>
                <button type="button" class="aa-btn sm" data-aa-action="scheme-create-open">+ 新建</button>
                <button type="button" class="aa-btn sm" id="aa-btn-scheme-rename" data-aa-action="scheme-rename-open" style="display:none;">改名</button>
                <button type="button" class="aa-btn sm" data-aa-action="scheme-export" title="导出当前方案为独立分享包 JSON（群友合并导入即自动建方案）">导出本方案</button>
                <button type="button" class="aa-btn sm danger" id="aa-btn-scheme-delete" data-aa-action="scheme-delete" style="display:none;">删除</button>
              </div>
            </div>
            <div id="aa-scheme-hint" class="aa-muted" style="margin-top:6px;font-size:11.5px;line-height:1.45;"></div>
          </div>
          <div id="aa-scheme-inline-form" style="display:none;margin-bottom:8px;padding:8px 10px;border-radius:9px;background:rgba(0,0,0,0.22);border:1px solid var(--aa-border);">
            <div class="aa-row" style="gap:6px;">
              <input id="aa-scheme-name-input" class="aa-input sm" style="flex:1;min-width:150px;" type="text" placeholder="输入方案名称，例如：西幻 / 现代都市..." />
              <button type="button" class="aa-btn sm primary" data-aa-action="scheme-inline-save">保存</button>
              <button type="button" class="aa-btn sm" data-aa-action="scheme-inline-cancel">取消</button>
            </div>
            <div id="aa-scheme-inline-err" class="aa-muted" style="margin-top:4px;font-size:11.5px;color:#fca5a5;"></div>
          </div>
          <div class="aa-row" style="justify-content:space-between;">
            <details class="aa-tech-details" id="aa-custom-form-details" style="margin-top:0;flex:1;">
              <summary style="font-size:13px;font-weight:600;color:#f1f5f9;" id="aa-custom-form-title">+ 手动新增自定义规则</summary>
              <div style="margin-top:10px;">
                <div class="aa-grid-2" style="margin-bottom:8px;">
                  <div>
                    <div class="aa-muted" style="margin-bottom:4px;">匹配词或正则（如 <code>九转金丹</code> 或 <code>/炼丹炉|丹炉/g</code>）</div>
                    <input id="aa-cf-find" class="aa-input mono" type="text" placeholder="必填" />
                  </div>
                  <div>
                    <div class="aa-muted" style="margin-bottom:4px;">替换词（留空表示删除该词）</div>
                    <input id="aa-cf-replace" class="aa-input" type="text" placeholder="例：高阶魔药" />
                  </div>
                </div>
                <div class="aa-row" style="margin-bottom:10px;">
                  <input id="aa-cf-name" class="aa-input" style="flex:1;min-width:160px;" type="text" placeholder="规则名称（可选，留空自动生成）" />
                  <label class="aa-switch-card" style="padding:5px 10px;">
                    <span class="aa-switch-label">正则模式</span>
                    <span class="aa-switch"><input type="checkbox" id="aa-cf-regex" /><span class="aa-slider"></span></span>
                  </label>
                </div>
                <div class="aa-row">
                  <button type="button" class="aa-btn primary" data-aa-action="custom-submit" id="aa-cf-submit-btn">添加自定义规则</button>
                  <button type="button" class="aa-btn" data-aa-action="custom-cancel" id="aa-cf-cancel-btn" style="display:none;">取消编辑</button>
                  <span id="aa-cf-msg" class="aa-muted"></span>
                </div>
              </div>
            </details>
            <button type="button" class="aa-btn sm danger" id="aa-btn-toggle-all-custom" data-aa-action="toggle-all-custom" style="align-self:flex-start;">一键关闭自定义规则</button>
          </div>
        </div>
        <div id="aa-custom-closed-banner" class="aa-subbox" style="display:none;margin-top:0;margin-bottom:10px;border-color:rgba(251,191,36,0.36);background:rgba(251,191,36,0.09);color:#fde68a;font-size:12px;">
          <div class="aa-row" style="justify-content:space-between;">
            <span>当前已一键关闭全部自定义规则（原有的单条启用/禁用状态均完好保留）。</span>
            <button type="button" class="aa-btn sm primary" data-aa-action="toggle-all-custom">恢复开启自定义规则</button>
          </div>
        </div>
        <div id="aa-custom-mode-banner" class="aa-subbox" style="display:none;margin-top:0;margin-bottom:10px;border-color:rgba(52,211,153,0.32);background:rgba(52,211,153,0.09);color:#6ee7b7;font-size:12px;">
          <div class="aa-row" style="justify-content:space-between;">
            <span id="aa-custom-mode-text">当前仅运行自定义规则（全部 ${RULE_COUNT} 条内置规则已关闭）</span>
            <button type="button" class="aa-btn sm primary" data-aa-action="toggle-all-builtin">恢复开启内置规则</button>
          </div>
        </div>
        <div id="aa-quarantine-box" class="aa-quarantine-box" style="display:none;"></div>
        <div class="aa-row" style="margin-bottom:8px;">
          <input id="aa-custom-search" class="aa-input" style="flex:1;min-width:160px;" type="text" placeholder="搜索规则名、匹配词/正则或替换词..." />
          <select id="aa-custom-filter" class="aa-select" style="width:auto;">
            <option value="all">全部自定义规则</option>
            <option value="enabled">仅看已启用</option>
            <option value="disabled">仅看已禁用</option>
            <option value="regex">仅看正则模式</option>
            <option value="literal">仅看字面量</option>
          </select>
          <button type="button" class="aa-btn" id="aa-custom-clear-search" data-aa-action="custom-clear-search" style="display:none;">清空筛选</button>
          <button type="button" class="aa-btn" id="aa-btn-custom-batch" data-aa-action="custom-batch-toggle" style="display:none;" title="多选当前方案中的规则并批量移动到其他方案">批量移动</button>
        </div>
        <div id="aa-custom-stats" class="aa-muted" style="margin-bottom:6px;"></div>
        <div id="aa-custom-batch-bar" class="aa-subbox" style="display:none;margin-top:0;margin-bottom:8px;padding:8px 10px;border-color:rgba(96,165,250,0.38);background:rgba(59,130,246,0.09);">
          <div class="aa-row" style="justify-content:space-between;gap:6px;">
            <div class="aa-row" style="gap:6px;">
              <span style="font-size:12px;color:#bfdbfe;">已选 <b id="aa-custom-batch-count">0</b> 条</span>
              <button type="button" class="aa-btn sm" data-aa-action="custom-batch-select-all">全选当前</button>
              <button type="button" class="aa-btn sm" data-aa-action="custom-batch-select-none">清空勾选</button>
            </div>
            <div class="aa-row" style="gap:6px;">
              <span class="aa-muted" style="font-size:12px;">移至</span>
              <select id="aa-custom-move-target" class="aa-select sm" style="width:auto;min-width:120px;max-width:190px;"></select>
              <button type="button" class="aa-btn sm primary" id="aa-btn-custom-batch-move" data-aa-action="custom-batch-move" disabled>确认移动</button>
              <button type="button" class="aa-btn sm" data-aa-action="custom-batch-toggle">取消</button>
            </div>
          </div>
        </div>
        <div id="aa-custom-list"></div>
      </div>

      <div class="aa-sec" data-aa-sec="io">
        <div class="aa-item">
          <div class="aa-sec-title" style="margin-bottom:8px;">版本与规则库热更新 <span class="aa-muted" style="font-weight:400;">（5 分钟冷却缓存）</span></div>
          <div id="aa-update-summary" class="aa-muted" style="margin-bottom:10px;">当前脚本：${escHtml(SCRIPT_VERSION)} ｜ 正在后台静默检查远端版本与规则库...</div>
          <div class="aa-row">
            <button type="button" class="aa-btn" data-aa-action="check-update">${ic.sync} 强制检查更新与规则差异</button>
            <button type="button" class="aa-btn primary" data-aa-action="copy-update-import" id="aa-btn-copy-import" style="display:none;">复制新版 import 代码</button>
            <button type="button" class="aa-btn" data-aa-action="hot-reload-update" id="aa-btn-hot-reload" style="display:none;">立即热更新并固定新版</button>
            <button type="button" class="aa-btn primary" data-aa-action="sync-host-script" id="aa-btn-sync-host-script" style="display:none;">将当前 ${escHtml(SCRIPT_VERSION)} 固定到酒馆脚本</button>
            <button type="button" class="aa-btn" data-aa-action="toggle-rule-diff" id="aa-btn-toggle-diff" style="display:none;">展开规则增删改明细</button>
          </div>
          <div id="aa-update-hint" class="aa-muted" style="margin-top:8px;"></div>
          <div id="aa-update-diff-box" class="aa-subbox" style="display:none;"></div>
        </div>

        <div class="aa-item">
          <div class="aa-sec-title" style="margin-bottom:6px;">导出备份与分享</div>
          <div class="aa-muted" style="margin-bottom:10px;">一键打包你的开关、白名单、内置规则改写/历史栈以及全部自定义规则。</div>
          <div class="aa-row">
            <button type="button" class="aa-btn primary" data-aa-action="export-file">导出为 .json 文件</button>
            <button type="button" class="aa-btn" data-aa-action="export-copy">复制配置 JSON</button>
          </div>
        </div>

        <div class="aa-item">
          <div class="aa-sec-title" style="margin-bottom:8px;">导入配置 <span class="aa-muted" style="font-weight:400;">（选文件自动生成白话变更清单，确认后再写入）</span></div>
          <div class="aa-row" style="margin-bottom:8px;">
            <input type="file" id="aa-import-file" accept=".json" style="display:none;" />
            <button type="button" class="aa-btn primary" data-aa-action="pick-import-file">选择 .json 文件并预览</button>
            <select id="aa-import-mode" class="aa-select" style="width:auto;">
              <option value="merge">合并导入（保留现有白名单与自定义规则）</option>
              <option value="replace">覆盖导入（完全替换为导入配置）</option>
            </select>
            <button type="button" class="aa-btn sm" data-aa-action="toggle-import-raw" id="aa-toggle-import-raw">粘贴 / 查看源码</button>
            <span id="aa-import-file-tag" class="aa-file-tag" style="display:none;"></span>
          </div>
          <div id="aa-import-raw-wrap" style="display:none;margin-bottom:8px;">
            <textarea id="aa-import-text" class="aa-textarea mono" rows="4" placeholder="在此粘贴配置 JSON（同时兼容本地工作台分享补丁），粘贴后点击下方「解析并预览差异」..."></textarea>
            <div class="aa-row" style="margin-top:6px;">
              <button type="button" class="aa-btn sm" data-aa-action="import-preview">解析并预览差异</button>
              <span class="aa-muted">原始 JSON 源码仅供粘贴或排查，解析后会自动收起。</span>
            </div>
          </div>
          <div id="aa-import-preview-box" class="aa-subbox" style="display:none;"></div>
          <div class="aa-row" style="margin-top:10px;">
            <button type="button" class="aa-btn primary" data-aa-action="import-confirm" id="aa-import-confirm-btn" style="display:none;" disabled>确认并应用以上导入变更</button>
            <span id="aa-import-msg" class="aa-muted">选择导出文件或分享补丁后，将用清晰的白话展示每项改动，确认无误再应用。</span>
          </div>
        </div>

        <div class="aa-item" style="border-color:rgba(248,113,113,0.28);">
          <div class="aa-sec-title" style="margin-bottom:6px;color:#fca5a5;">恢复出厂默认</div>
          <div class="aa-row">
            <button type="button" class="aa-btn danger" data-aa-action="reset-all" id="aa-reset-btn">恢复出厂默认设置</button>
            <span class="aa-muted">两步确认防误触：将清空白名单、自定义规则与内置规则改写。</span>
          </div>
        </div>
      </div>

      <div class="aa-sec" data-aa-sec="settings">
        <div class="aa-row" style="justify-content:space-between;margin-bottom:10px;">
          <span class="aa-sec-title">${ic.wrench} 设置与 AI 提示词</span>
          <button type="button" class="aa-btn sm" data-aa-action="toggle-settings">返回主视图</button>
        </div>

        <div class="aa-item">
          <div class="aa-row" style="justify-content:space-between;margin-bottom:10px;">
            <span class="aa-sec-title">AI 接口</span>
            <span class="aa-badge ok" id="aa-scan-mode-badge">酒馆当前 API</span>
          </div>
          <select id="aa-scan-mode" style="display:none;">
            <option value="tavern">tavern</option>
            <option value="custom">custom</option>
          </select>
          <div class="aa-api-cards">
            <button type="button" class="aa-api-card" id="aa-api-card-custom" data-aa-action="select-scan-mode" data-aa-mode="custom">
              <span class="aa-api-radio"></span>
              <div>
                <div style="font-size:13px;font-weight:700;color:#f8fafc;">外部 AI 接口</div>
                <div class="aa-muted" style="margin-top:2px;font-size:11.5px;">自行填写地址、密钥与模型（OpenAI 兼容，可挂便宜小模型）</div>
              </div>
            </button>
            <button type="button" class="aa-api-card" id="aa-api-card-tavern" data-aa-action="select-scan-mode" data-aa-mode="tavern">
              <span class="aa-api-radio"></span>
              <div>
                <div style="font-size:13px;font-weight:700;color:#f8fafc;">酒馆当前 API</div>
                <div class="aa-muted" style="margin-top:2px;font-size:11.5px;">使用酒馆正在连接的 API 与模型，无需另填</div>
              </div>
            </button>
          </div>
          <div id="aa-scan-custom-cfg" style="display:none;">
            <div class="aa-api-form-row">
              <span class="aa-muted">接口地址</span>
              <input id="aa-scan-api-url" class="aa-input mono" type="text" placeholder="例：https://api.deepseek.com 或 https://api.xxx.com/v1" autocomplete="off" />
            </div>
            <div class="aa-api-form-row">
              <span class="aa-muted">API 密钥</span>
              <input id="aa-scan-api-key" class="aa-input mono" type="password" placeholder="sk-..." autocomplete="off" />
            </div>
            <div class="aa-api-form-row">
              <span class="aa-muted">模型</span>
              <div>
                <div class="aa-row" style="flex-wrap:nowrap;">
                  <input id="aa-scan-model" class="aa-input mono" style="flex:1;min-width:0;" type="text" placeholder="例：deepseek-chat / gemini-2.5-flash" autocomplete="off" />
                  <button type="button" class="aa-btn" id="aa-btn-fetch-models" data-aa-action="ai-scan-fetch-models">获取模型</button>
                </div>
                <div id="aa-model-fetch-msg" class="aa-muted" style="margin-top:4px;font-size:11.5px;"></div>
                <div id="aa-model-picker-wrap" class="aa-model-dropdown" style="display:none;">
                  <div class="aa-row" style="justify-content:space-between;flex-wrap:nowrap;">
                    <input id="aa-model-filter" class="aa-input" style="padding:5px 9px;font-size:12px;" type="text" placeholder="输入关键词筛选模型..." />
                    <button type="button" class="aa-btn sm" data-aa-action="ai-scan-close-models">收起</button>
                  </div>
                  <div id="aa-model-list" class="aa-model-list"></div>
                </div>
              </div>
            </div>
            <div class="aa-api-form-row">
              <span class="aa-muted">思考强度</span>
              <div>
                <select id="aa-scan-reasoning-effort" class="aa-select" style="width:100%;">
                  <option value="low">低思考（low · 默认推荐）</option>
                  <option value="medium">中思考（medium）</option>
                  <option value="high">高思考（high）</option>
                  <option value="">不传（由接口默认决定）</option>
                </select>
                <div class="aa-muted" style="margin-top:4px;font-size:11.5px;line-height:1.45;">
                  默认开启低思考（low），已兼顾长文抓词质量与耗时/额度，<b>一般不推荐修改</b>；若所用模型不支持此参数报 HTTP 400，会自动去掉该参数无感重试一次。
                </div>
              </div>
            </div>
            <div class="aa-row" style="justify-content:flex-end;margin-top:8px;gap:6px;">
              <button type="button" class="aa-btn sm primary" data-aa-action="ai-scan-save-settings">保存接口配置</button>
              <button type="button" class="aa-btn sm danger" data-aa-action="ai-scan-clear-settings" id="aa-scan-clear-btn">清空本机 Key</button>
            </div>
            <div class="aa-muted" style="margin-top:8px;font-size:11.5px;line-height:1.5;">
              兼容 OpenAI 格式。如果连接失败，请检查地址或询问你的 AI 该 API 是否开启跨域（CORS），也可切换上方「酒馆当前 API」使用。地址、密钥与模型只保存在本设备浏览器独立存储中，绝不随规则配置导出；「清空本机 Key」不会删除下方提示词条目。
            </div>
          </div>
          <div id="aa-settings-api-status" class="aa-muted" style="margin-top:6px;font-size:12px;"></div>
        </div>

        <div class="aa-item">
          <div class="aa-row" style="justify-content:space-between;margin-bottom:6px;">
            <span class="aa-sec-title">提示词</span>
            <span class="aa-badge ok" id="aa-prompt-summary">默认 · 启用 6/6 条</span>
          </div>
          <div class="aa-muted" style="margin-bottom:10px;line-height:1.55;">
            发给 AI 的内容由下列条目按顺序拼成，可以像预设条目一样开关、编辑、调整顺序、新建、导入与导出；相邻同角色条目会合并成一条消息。支持 <code>{{正文}}</code> 与 <code>{{附加要求}}</code>（无条目含 <code>{{正文}}</code> 时自动附在末尾）。修改只保存在本设备浏览器。
          </div>
          <div id="aa-prompt-list"></div>
          <div class="aa-row" style="margin-top:10px;">
            <input type="file" id="aa-prompt-import-file" accept=".json" style="display:none;" />
            <button type="button" class="aa-btn sm" data-aa-action="prompt-add">新建条目</button>
            <button type="button" class="aa-btn sm" data-aa-action="prompt-import">导入</button>
            <button type="button" class="aa-btn sm" data-aa-action="prompt-export">导出</button>
            <button type="button" class="aa-btn sm danger" id="aa-prompt-reset-btn" data-aa-action="prompt-reset">恢复默认</button>
            <button type="button" class="aa-btn sm primary" id="aa-prompt-preview-btn" data-aa-action="prompt-preview">预览发送内容</button>
          </div>
          <div id="aa-prompt-msg" class="aa-muted" style="margin-top:6px;font-size:12px;"></div>
          <div id="aa-prompt-preview-box" class="aa-subbox mono" style="display:none;max-height:260px;overflow-y:auto;white-space:pre-wrap;font-size:11.5px;line-height:1.55;"></div>
        </div>

        <div class="aa-item">
          <details class="aa-tech-details" id="aa-scan-manual-details" style="margin-top:0;">
            <summary style="font-size:12.5px;font-weight:600;color:#e2e8f0;">无 API / 遇跨域？手动复制脱敏 Prompt 与粘贴 JSON 兜底</summary>
            <div class="aa-tech-body">
              <div class="aa-row" style="margin-bottom:6px;">
                <button type="button" class="aa-btn sm" data-aa-action="ai-scan-copy-prompt">一键复制脱敏扫描 Prompt</button>
                <span class="aa-muted">按上方启用的提示词条目拼装，发给外部 AI 后把返回的 JSON 数组贴到下方即可解析到「正文调教」。</span>
              </div>
              <textarea id="aa-scan-manual-json" class="aa-textarea mono" rows="2" placeholder='粘贴 AI 返回的 JSON，例如：[{"word":"归","replace":"回来","context":"我归时","narrow":true}]'></textarea>
              <div class="aa-row" style="margin-top:6px;">
                <button type="button" class="aa-btn sm primary" data-aa-action="ai-scan-parse-manual">解析 JSON 并前往 AI 调教</button>
              </div>
            </div>
          </details>
        </div>

        <div class="aa-item">
          <div class="aa-sec-title" style="margin-bottom:8px;">高级运行选项 <span class="aa-muted" style="font-weight:400;">（日常默认已最优，一般无需改动）</span></div>
          <div class="aa-switch-grid" style="margin-bottom:8px;">
            <label class="aa-switch-card" title="自动保护 Markdown 代码块、状态栏 HTML 标签与样式不被替换（建议始终开启）">
              <span class="aa-switch-label">保护代码与标签<br><span class="aa-muted" style="font-size:10.5px;">建议常开</span></span>
              <span class="aa-switch"><input type="checkbox" id="aa-protect" /><span class="aa-slider"></span></span>
            </label>
            <label class="aa-switch-card" title="左右切换 AI 回复分支（Swipe）时自动检查并处理（建议始终开启）">
              <span class="aa-switch-label">切分支自动处理<br><span class="aa-muted" style="font-size:10.5px;">建议常开</span></span>
              <span class="aa-switch"><input type="checkbox" id="aa-swipe" /><span class="aa-slider"></span></span>
            </label>
            <label class="aa-switch-card" title="跳过 <think>/<thinking>/<thought>/<reasoning>/<cot>/<思考>/<思维链> 等思考过程，仅处理正式正文">
              <span class="aa-switch-label">跳过思考链</span>
              <span class="aa-switch"><input type="checkbox" id="aa-think" /><span class="aa-slider"></span></span>
            </label>
            <label class="aa-switch-card" title="替换发生后在角落弹出简洁替换提示">
              <span class="aa-switch-label">替换轻提示</span>
              <span class="aa-switch"><input type="checkbox" id="aa-toast" /><span class="aa-slider"></span></span>
            </label>
            <label class="aa-switch-card" title="关闭面板后，AI 扫描、AI 挑选或后台巡检运行期间在屏幕外层显示可拖拽状态胶囊">
              <span class="aa-switch-label">运行状态胶囊<br><span class="aa-muted" style="font-size:10.5px;">后台任务浮窗</span></span>
              <span class="aa-switch"><input type="checkbox" id="aa-capsule" /><span class="aa-slider"></span></span>
            </label>
          </div>
          <label class="aa-switch-card aa-warn-card" style="width:100%;" title="强烈不建议开启：聊天级变量常被预设/扩展用作提示词或控制变量，正文生成后再修改通常无意义且存在误伤风险">
            <div style="padding-right:10px;">
              <div class="aa-switch-label" style="color:#fecaca;">含聊天级变量 <span class="aa-badge off" style="margin-left:4px;">不建议开启</span></div>
              <div class="aa-muted" style="font-size:11px;margin-top:3px;color:#fca5a5;">聊天级变量多为预设提示词或控制标记，在正文生成后再修改通常无意义且容易误伤预设；仅极少数旧角色卡把状态栏文案存在聊天级变量里时才需开启。</div>
            </div>
            <span class="aa-switch"><input type="checkbox" id="aa-sanitize-chat-vars" /><span class="aa-slider"></span></span>
          </label>
        </div>
      </div>
    </div>
  </div>
  `;
}
