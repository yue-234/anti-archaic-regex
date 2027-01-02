# 更新日志（CHANGELOG）

本文件记录「古法杀古风（anti-archaic-regex）」正则规则集、本地工作台与酒馆助手单文件版的重要变更。

版本号遵循三段式语义化规范（`v大版本.小版本.维护号`）：
- **大版本（Major）**：架构大改或配置数据结构不兼容升级
- **小版本（Minor）**：内置正则规则集（`regex-*.json`）有增删改
- **维护号（Patch）**：仅脚本、前端交互或工具修复，规则集零变动

> 尚未正式发版打 Tag 前的阶段性变更统一记录于 `Unreleased`。

---

## [v1.3.12] - 2027-01-02

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；彻底根治「重配最新回复」与「撤回上次替换」跨存档/切分支/手改正文串写旧文章的严重 Bug，支持「AI 调教」手动扫描后台运行并新增外部可拖拽悬浮状态胶囊（附设置页「运行状态胶囊」开关）。

### 修复跨存档 / 切分支重配与撤回串文严重缺陷
- **彻底根治「重配最新回复」与「撤回上次替换」跨存档/切分支/手改正文时串写旧文章的严重 Bug**（[tavern-helper/src/runtime.js](tavern-helper/src/runtime.js)、[tavern-helper/src/env.js](tavern-helper/src/env.js)、[tavern-helper/src/ui/panel.js](tavern-helper/src/ui/panel.js)、[tavern-helper/src/ui/tab-general.js](tavern-helper/src/ui/tab-general.js)）：
  - 修复 `trackRawOrigin` 与 `recordHistory` 在楼层号碰撞时错误沿用旧 `prev.rawText` 的缓存毒化漏洞：当新存档、新 Swipe 分支、删楼重生成或用户手工改写正文后的同一楼层被处理时，不再把上个档的原文与新档改后正文绑定成“同源基准”，彻底消除点击「重配最新回复」把上个档文章覆写进当前档的问题。
  - 引入聊天存档唯一指纹（`chatKey`，结合 `getCurrentChatId` / `SillyTavern.getContext()` 角色与群聊上下文）与 `swipe_id` 校验：`CHAT_CHANGED` 切换对话时立即清空内存中的楼层原文缓存、替换历史与 `sessionStorage` 会话快照并实时同步刷新已打开面板的记录区；同时在读写入口增加 `ensureCurrentChatContext()` 自动纠偏，即使宿主漏发切档事件也能瞬间隔离。
  - 跨档重载或页面刷新恢复 `sessionStorage` 快照时强制比对 `chatKey`，不匹配直接丢弃；`processMessage`、`processLatestAssistant`、`sanitizeVariablesNow` 与 `revertLast` 全链路加入 `chatSessionEpoch` 异步切档竞态守卫，且「撤回上次替换」写入前强制重读校验目标楼层内容与 `swipe_id` 一致性并防连点重入，避免覆盖已变动楼层或跨档串写；同步补齐 [tests/02-helper-core.test.js](tests/02-helper-core.test.js) 12 项端到端回归测试。

### 「AI 调教」手动扫描支持后台运行 & 新增外部可拖拽状态胶囊指示器
- **「AI 调教」手动扫描下沉至运行时支持后台继续运行**（[tavern-helper/src/runtime.js](tavern-helper/src/runtime.js)、[tavern-helper/src/ui/panel.js](tavern-helper/src/ui/panel.js)、[tavern-helper/src/ui/tab-ai.js](tavern-helper/src/ui/tab-ai.js)、[tavern-helper/src/ui/tab-custom.js](tavern-helper/src/ui/tab-custom.js)、[tavern-helper/src/ui/tab-settings.js](tavern-helper/src/ui/tab-settings.js)）：
  - 手动扫描任务状态、取消控制器、原正文、目标楼层、候选列表、调试详情与状态文案整体上提至运行时 `manualScanState`，关闭设置面板不再中断请求；后台扫描期间遇到 `Swipe` 或切换聊天对话时不再粗暴中止请求浪费额度，改为温和解绑旧楼补洗目标防止串楼。
  - 重新打开面板时自动完整还原原正文、扫描候选列表、调试详情及运行态，确保切窄环视/整词或手改规则时命中数与上下文片段准确无损；「AI 调教」标签同步新增 `扫描中` / 待处理候选数角标（[tavern-helper/src/ui/panel-template.js](tavern-helper/src/ui/panel-template.js)、[tavern-helper/src/ui/panel.css](tavern-helper/src/ui/panel.css)）。
- **新增外部可拖拽悬浮状态胶囊指示器**（[tavern-helper/src/ui/capsule.js](tavern-helper/src/ui/capsule.js)、[tavern-helper/src/constants.js](tavern-helper/src/constants.js)、[tavern-helper/src/runtime.js](tavern-helper/src/runtime.js)）：
  - 统一接管三大耗时 AI 后台任务（**AI 手动扫描**、**AI 挑选**、**AI 后台自动巡检**）：未运行时完全不显示；打开设置面板时自动隐藏、关闭面板后立即现身；运行中左侧展示旋转圆盘、右侧支持一键「取消」真中止当前任务（多任务并发时按优先级展示并附 `+1` 轻提示，取消高优后无缝切至剩余任务）。
  - 运行完毕左侧圆盘平滑切换为绿色 `✓`：有待处理成果（手动扫描扫出候选、AI 挑选完成、后台巡检发现新词）时常驻不自动消失，右侧切为小 `×` 可随时手动关闭，点击胶囊本体直接打开面板跳转对应页处理；无待处理项（0 漏网词/0 发现）与用户主动任务失败红 `✕` 停留 5 秒后原地淡出消失，后台自动巡检失败继续遵守静默原则直接收起不打扰。
  - 支持桌面鼠标与手机触屏自由拖动并持久化保存新位置（`anti_archaic_capsule_pos_v1`），后续显示、完成态切换与淡出均严格按新位置执行并自动约束在视口安全区内；并在右上角 🔧 设置页「高级运行选项」新增**「运行状态胶囊」**开关（`showCapsule`，默认开启，支持配置导入导出预览与实时启停）；同步补齐 [tests/05-helper-two-step-and-ai.test.js](tests/05-helper-two-step-and-ai.test.js) 全链路回归测试。

---

## [v1.3.11] - 2026-12-29

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；经跨模型（Gemini Neon / Helium / DeepSeek-V4.1-Flash）6,086 字超长文 18 场加赛复核，内置一审默认提示词切换为抗长文过载与跨模型泛化更稳的 S8 冠军 / S9 0.2 分亚军——**「语料池引力拔除流」**（`DEFAULT_SCANNER_PROMPT_REV: 5 → 6`），未手动修改过旧默认提示词的用户升级后自动静默切换。

### 一审默认提示词切换为跨模型稳王「语料池引力拔除流」（S8 冠军 / S9 0.2 分亚军）
- **升级内置一审默认提示词（`DEFAULT_SCANNER_PROMPT_REV: 5 → 6`）**（[tavern-helper/src/ai-config.js](tavern-helper/src/ai-config.js)、[tavern-helper/src/constants.js](tavern-helper/src/constants.js)）：
  - 在 S8 + S9 双干净赛季共 42 场实测全勤、真实 0 误杀的基础上，经跨三模型 6,086 字超长文 18 场加赛验证：`p03 V7`（语料池引力拔除流）在多模型长文扫描下具备更强泛化召回与抗超时/防分裂稳定性，且在 S9_E5 纯净防误杀考验中保持绝对零误杀。
  - 采用「首句快扫 + 八类泛化引力源 + 三类白名单 + 三条硬规则（限 1~4 字、零包含重叠、禁反向古风）」结构，全面覆盖修仙江湖、古风公文量词、饮食器物、建筑色历、四字定式成语、文言连副、方言儿化与称代动作，同时坚决放行西幻魔导、全国通行现代口语与现代商业词汇。
  - 收编 `v1.3.10`（rev 5）精确指纹 `b6ff3cdc6936ebea` 至 `LEGACY_DEFAULT_PROMPT_HASHES`，保持未改动旧默认提示词的静默无缝升级与自定义用户的温和横幅二选一机制，同步补齐 [tests/05-helper-two-step-and-ai.test.js](tests/05-helper-two-step-and-ai.test.js) 与 [tests/06-helper-dev4-and-schemes.test.js](tests/06-helper-dev4-and-schemes.test.js) 回归测试。

---

## [v1.3.10] - 2026-12-29

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；内置一审默认提示词正式升级为「古法杀古风杯」9 赛季 2,229 场盲测角逐总冠军——**总编辑线性过耳终审版**（`DEFAULT_SCANNER_PROMPT_REV: 4 → 5`），未手动修改过旧默认提示词的用户升级后自动静默切换。

### 一审默认提示词升级为「总编辑线性过耳终审版」（S9 盲测锦标赛总冠军）
- **升级内置一审默认提示词（`DEFAULT_SCANNER_PROMPT_REV: 4 → 5`）**（[tavern-helper/src/ai-config.js](tavern-helper/src/ai-config.js)、[tavern-helper/src/constants.js](tavern-helper/src/constants.js)）：
  - 经 9 赛季 2,229 次真机 `low` 思考盲测角逐，落地 S9 总决赛总冠军 `p08_chief_editor_gut`（金标 97.4%、盲词 96.7%、3,800 字超长文头/中/尾 96.5%/100%/98.2% 零衰减、非纯净卷陷阱 0 误杀）。
  - 全面强化古风量词（`一尊/一纸/一册/一柄`）、旧公文官场（`按律/印信/举荐/道别/公章/委任状/蜡封印章/卷宗`）、土味滑坡与儿化（`靠山/后台/油水/长衣/青烟/身法` 及北方俗语儿化）、修仙器物与四字成语大白话短词改写（禁止成语换成语）；严格锁定西幻礼仪魔导、全国通行现代口语与现代日常科技三类真白名单。
  - 收编 `v1.3.9`（rev 4）精确指纹 `b2ce6f07564848bf` 至 `LEGACY_DEFAULT_PROMPT_HASHES`，未手动修改默认提示词的用户升级后自动静默切换，自定义提示词用户按既有温和横幅二选一处理，同步补齐 [tests/05-helper-two-step-and-ai.test.js](tests/05-helper-two-step-and-ai.test.js) 与 [tests/06-helper-dev4-and-schemes.test.js](tests/06-helper-dev4-and-schemes.test.js) 回归测试。

---

## [v1.3.9] - 2026-12-29

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；待审隔离区「AI 挑选」支持关闭面板后后台自动运行，一审与二审同步升级至高精度单行管道协议并落地反向古风化/边界复读/截断防写等多重本地硬护栏，新增内置提示词随版本智能升级、外部接口「思考强度（`reasoning_effort`）」控制（默认 `low`）及自定义规则窄环视一键单向「转整词」。

### 待审隔离区「AI 挑选」支持关闭面板后后台自动运行与反向古风化防护
- **「AI 挑选」任务生命周期上提至运行时级，关闭界面不中断挑选**（[tavern-helper/src/runtime.js](tavern-helper/src/runtime.js)、[tavern-helper/src/ui/panel.js](tavern-helper/src/ui/panel.js)、[tavern-helper/src/ui/tab-custom.js](tavern-helper/src/ui/tab-custom.js)、[tavern-helper/src/ui/tab-ai.js](tavern-helper/src/ui/tab-ai.js)、[tavern-helper/src/ui/tab-settings.js](tavern-helper/src/ui/tab-settings.js)）：
  - 将「AI 挑选」运行状态、取消控制器与进度/汇总提示由面板局部状态上提至运行时（对齐后台自动巡检机制）；运行期间点右上角 `×`、点遮罩或按 `Esc` 关闭面板不再中止请求，并弹出轻提示告知已转入后台继续运行。
  - 后台挑选完成、失败或超时后照常合并最新隔离池写盘（保留期间后台巡检新入队词条）并弹出酒馆 Toast 通知；期间若重开面板，仍保持锁定态、显示「取消挑选」按钮及与「AI 扫描」的跨重开双向互斥，可随时手动中止；挑选完成后重开面板可直接查看汇总提示与词条挑选理由；仅在手动点「取消挑选」、设置页「恢复出厂默认设置」、脚本卸载/热更新 `destroy()` 或超时时中止任务，同步补齐 [tests/05-helper-two-step-and-ai.test.js](tests/05-helper-two-step-and-ai.test.js) 回归测试。
- **修复一审/二审把西幻合理词反向改成中式市井词（如 `侍者→伙计`）的问题并新增反向古风化硬护栏**（[tavern-helper/src/ai-config.js](tavern-helper/src/ai-config.js)、[tavern-helper/src/ai-scanner.js](tavern-helper/src/ai-scanner.js)、[tavern-helper/src/runtime.js](tavern-helper/src/runtime.js)）：
  - 升级一审为「语源类推变种猎手版」单行管道格式「`原词=>新词 | 简短原文`」与双示例校准（[ai-config.js](tavern-helper/src/ai-config.js)、[ai-scanner.js](tavern-helper/src/ai-scanner.js)、[constants.js](tavern-helper/src/constants.js)）：经多轮真机 `low` 思考 6 卷盲测与长文 3 轮决胜验证，全面覆盖中式滑坡触发器（东亚花树、铜瓷漆玉锦、宅院构件、传统色名、熏香酒名、玉加身体描写）、公文凭证变种与中式传统时辰/更漏/历法词，在保持现代/科幻零误杀的同时大幅提升长文漏网词检出率与稳定性；同步收编 `rev 3` 旧指纹并递增 `DEFAULT_SCANNER_PROMPT_REV` 至 `4`；本地解析器原生支持 `原词=>新词 | 原文片段`（含精确上下文定位、同词去重、空删虚词及 `{原词=>新词} | 片段`/全角竖线兼容），并 100% 向下兼容 `{原词=>新词}` 挑句行内标注、极简 `w/r/c` JSON 与旧版全字段 JSON 数组。
  - 升级「AI 挑选」二审为终审主编语感 5 列管道协议（`id|ok|m|nr|why` 与 `__DEL__` 空删标记）并全面对齐新版滑坡/凭证/传统时间口径（[ai-scanner.js](tavern-helper/src/ai-scanner.js)）：经 6 流派 4 考卷（含 60 条满载池）真机 `low` 思考盲测，三套盲测卷全满分且 60 条满载速度提升近 5 倍、积分近减半、`w/n` 分流准确率与纠偏合规率全面领先；本地解析器原生支持逐行抗截断抢救、全角竖线与多余竖线容错，并 100% 向下兼容旧版 JSON 数组回复。
  - 新增第 6 重本地硬护栏 `inspectReverseArchaicReplace`（一审/二审双接入）：无条件拦截被纯净内置规则改回原词的反向古风化（如 `侍者→伙计→侍者`），并按当前全部生效规则（内置 + 已启用自定义方案）拦截会触发二次改写冲突的替换词；同步补齐转正入库阶段的本批链式互撞拦截（留池提示）、已有启用整词覆盖窄环视去重（同词同替换自动移池，同词不同替换及用户手改豁免不静默删卡），以及手动放入隔离区继承未勾选态。
- **新增内置 AI 扫描提示词随版本智能升级机制（未改静默升 / 已改弹横幅询问）**（[tavern-helper/src/constants.js](tavern-helper/src/constants.js)、[tavern-helper/src/ai-config.js](tavern-helper/src/ai-config.js)、[tavern-helper/src/ui/panel-template.js](tavern-helper/src/ui/panel-template.js)、[tavern-helper/src/ui/panel.js](tavern-helper/src/ui/panel.js)、[tavern-helper/src/ui/tab-settings.js](tavern-helper/src/ui/tab-settings.js)、[tavern-helper/src/runtime.js](tavern-helper/src/runtime.js)）：
  - 基于历代内置默认提示词精确指纹（v1.3.4~v1.3.8 及 rev 3）实现未改动自动静默迁至新版默认，并在用户把提示词改回与当前默认一致时自动清理本地快照以保持后续自动跟随。
  - 对真正自定义过提示词的玩家，当版本升级包含内置提示词迭代（`DEFAULT_SCANNER_PROMPT_REV` 递增）时，在面板顶部温和展示一次询问横幅，支持一键「替换为新版默认」或「保留我的自定义」（表态后不再重复打扰，跨标签页实时同步），同步补齐 [tests/06-helper-dev4-and-schemes.test.js](tests/06-helper-dev4-and-schemes.test.js) 回归测试。
- **外部 AI 接口配置新增「思考强度（`reasoning_effort`）」可选开关**（[tavern-helper/src/constants.js](tavern-helper/src/constants.js)、[tavern-helper/src/ai-config.js](tavern-helper/src/ai-config.js)、[tavern-helper/src/ai-scanner.js](tavern-helper/src/ai-scanner.js)、[tavern-helper/src/runtime.js](tavern-helper/src/runtime.js)、[tavern-helper/src/ui/panel-template.js](tavern-helper/src/ui/panel-template.js)、[tavern-helper/src/ui/panel.js](tavern-helper/src/ui/panel.js)、[tavern-helper/src/ui/tab-settings.js](tavern-helper/src/ui/tab-settings.js)、[tavern-helper/src/ui/tab-ai.js](tavern-helper/src/ui/tab-ai.js)）：
  - 在「外部 AI 接口」设置下新增思考强度下拉选项（`low·默认推荐` / `medium` / `high` / `不传`，切换即时落盘仅存本机浏览器），默认使用 `low` 兼顾长文抓词质量与耗时/额度（说明标注一般不推荐修改），并移除会丢弃 `reasoning_effort` 的「经由酒馆助手转发聊天请求」勾选项；外部接口统一优先浏览器直连（遇跨域自动尝试酒馆同源 `/proxy/` 原样透传，遇不支持该参数的模型返回 HTTP 400 自动去掉参数无感重试一次；仍跨域失败时明确提示询问 AI 该 API 是否开启跨域），并在运行中提示条标注当前思考档位；同步补齐紧邻边界 ≥2 字重叠防复读病句硬拦截（如防「少拿我」+「开涮→拿我打趣」拼出「少拿我拿我打趣」）及 [tests/05-helper-two-step-and-ai.test.js](tests/05-helper-two-step-and-ai.test.js) 回归断言。
- **自定义规则列表新增窄环视一键单向「转整词」按钮**（[tavern-helper/src/config.js](tavern-helper/src/config.js)、[tavern-helper/src/ui/tab-custom.js](tavern-helper/src/ui/tab-custom.js)、[tavern-helper/src/ui/panel.css](tavern-helper/src/ui/panel.css)）：
  - 对已入库的正向窄环视正则（≥2 字、非空删、纯 `g` 标志，排除单字/空删/负向排除环视及复杂手写正则），在规则卡片徽章栏直接提供单向「转整词」胶囊按钮，一键去掉前后环视改为字面量整词规则并自动简化「局部修正 / 仅…前后」自动前缀名；若同方案已存在相同整词则自动合并去重，若存在同词不同替换的整词则拦截保护并提醒，同步补齐 [tests/05-helper-two-step-and-ai.test.js](tests/05-helper-two-step-and-ai.test.js) 回归测试。

---

## [v1.3.8] - 2026-12-27

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；校准待审隔离区「AI 挑选」二审提示词并与一审 6 类口径对齐解决过度否决问题，新增受控原地修正偏意/重复替换词及 5 重本地安全护栏（含手改保护锁、防撞键吞条、紧邻叠字拦截与空删锁窄环视）。

### 待审隔离区「AI 挑选」口径校准与可选修正偏意替换词
- **校准「AI 挑选」二审提示词并与一审 6 类口径对齐，彻底解决过度否决问题**（[tavern-helper/src/ai-scanner.js](tavern-helper/src/ai-scanner.js)）：
  - 移除此前易诱发全盘否决的高压措辞（如「宁放勿错改」「拿不准一律判 ok=0」「职责与一审相反」），明确要求保留半文言高频词（如 `闻声`、`见状`）、中式市井行话（如 `刮一笔`）与重度北方儿化旧白话（如 `底儿`），严禁以“正常书面语”“替换略长”“市井口语”为由误毙真出戏词；同步以 4 留 3 杀均衡示范划清中性现代口语、西幻合理器物（如 `石柱`、`羽毛笔`）、专名与链式冲突的取消边界。
- **支持受控原地修正偏意/重复替换词及 5 重本地硬护栏**（[tavern-helper/src/ai-scanner.js](tavern-helper/src/ai-scanner.js)、[tavern-helper/src/ui/tab-custom.js](tavern-helper/src/ui/tab-custom.js)、[tavern-helper/src/ui/panel.css](tavern-helper/src/ui/panel.css)）：
  - 当原词确实出戏但一审给出的替换词偏意或与语境重复（如 `刮一笔→罚一笔`、`底儿→锅底`）时，二审可保持勾选并输出更自然的新替换词 `nr` 原地修正，在卡片下方以淡紫色 `AI 修替换：原「X」→「Y」` 标示（本已通顺的替换词严禁多余改写）。
  - 落地 5 重本地安全护栏：用户手动编辑保存的词条自动写入 `manualEdit` 保护锁免被 AI 覆写（未改字保存不误打标）；抽离共享替换词校验拦截换行/超长/含原词/池内撞键防吞条及紧邻上下文叠字（如 `还剩+剩汤`）；空删改写强制锁窄环视；未过校验静默回退原词并在汇总栏透明提示，同步补齐 [tests/05-helper-two-step-and-ai.test.js](tests/05-helper-two-step-and-ai.test.js) 回归测试。

---

## [v1.3.7] - 2026-12-27

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；待审隔离区新增「AI 挑选」单次全量二次严审、一句话挑选理由与取消勾选态随隔离池暂存、截断抢救与竞态守卫，并将全部 AI 请求超时上限统一放宽至 600 秒以兼容高延迟渠道与慢思考模型。

### 待审隔离区新增「AI 挑选」二次严审与超时适配
- **待审隔离区新增「AI 挑选」高精度复审按钮**（[tavern-helper/src/ai-scanner.js](tavern-helper/src/ai-scanner.js)、[tavern-helper/src/ui/tab-custom.js](tavern-helper/src/ui/tab-custom.js)、[tavern-helper/src/ui/panel.js](tavern-helper/src/ui/panel.js)、[tavern-helper/src/ui/panel.css](tavern-helper/src/ui/panel.css)、[tavern-helper/src/ui/tab-ai.js](tavern-helper/src/ui/tab-ai.js)）：
  - 在待审隔离区工具栏「一键确定已勾选」左侧新增「AI 挑选」按钮（运行中切换为「取消挑选」），直接复用现有 AI 接口设置与三通道请求能力，对当前已勾选词条采用极简短序号（`1..N`）**单次全量发送**（上限 60 条仅消耗 1 次 API 调用，兼顾按次计费用户并保留完整语境视图）。
  - 内置与一审互补的「宁放勿错改」高精度复审提示词与字符级状态机截断抢救解析器：自动识别过度审查、西幻/架空合理器物（如羽毛笔、炭火盆）及改后语义崩坏/不通顺词条并**取消勾选**；对成立词条复核全局误杀风险（如多义词 `死活→怎么也不肯` 与易粘连 2 字词切回**窄环视**，无歧义典型古风专词切为**整词**），并严格遵守单字/空删规则的窄环视硬锁、绝不自动删词、绝不自动转正、绝不重勾用户已手动取消的项。
  - 卡片下方新增随隔离池词条一起暂存的一句话 AI 挑选理由与取消勾选态（关面板重开依然保留，手动改动/删除/转正自动清除且绝不带入正式规则），运行期间锁定隔离区高危操作并与「AI 扫描」互斥，回写前重读最新隔离池防止覆写并发后台巡检新入队词条，折叠/重绘保留汇总状态，并补齐 [tests/05-helper-two-step-and-ai.test.js](tests/05-helper-two-step-and-ai.test.js) 全链路回归测试。
- **统一放宽全部 AI 请求超时上限至 600 秒**（[tavern-helper/src/constants.js](tavern-helper/src/constants.js)、[tavern-helper/src/ai-config.js](tavern-helper/src/ai-config.js)、[tavern-helper/src/ui/tab-custom.js](tavern-helper/src/ui/tab-custom.js)）：
  - 将 AI 调教手动扫描、后台自动巡检、待审隔离区「AI 挑选」以及设置页拉取模型列表超时统一放宽为 `600000ms`（600 秒），兼容高延迟中转渠道与慢思考推理模型（同时保留随时可手动中止的取消按钮）。

---

## [v1.3.6] - 2026-12-26

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；升级 AI 调教默认扫描提示词为高召回严格版（放开行动选项扫描、扩充 6 类词锚点与跨词粘连自检），修复 2 字古风专词被强制锁死窄环视导致漏替换的问题，新增淡橙 `2字整词` UI 提醒徽章，并清理后台巡检开启提示中的废弃文案。

### AI 调教扫描提示词升级（高召回严格版）与 2 字专词默认整词修复
- **修复 2 字古风专词被强制锁死双边环视导致同楼选项卡/跨句漏替换的问题**（[tavern-helper/src/ai-scanner.js](tavern-helper/src/ai-scanner.js)）：
  - `buildAiScanRuleOptions` 取消此前对 `word.length <= 2` 一刀切强制 `preferNarrowFirst` 的覆盖，改为尊重 AI 明确返回的 `narrow: false`（如 `货郎`/`伍长`/`铁匣`/`皮袄`/`大牢` 等明确 2 字古风专词默认优先全局整词，通杀正文、`<summary>`、`<options>` 及后续新楼层，同时下拉与隔离区仍保留窄环视切换）；1 字词、空删、AI 标 `narrow: true` 及省略 `narrow` 字段的 2 字词继续安全默认走窄环视；在「AI 调教」与「待审隔离区」中对 2 字整词候选统一标注淡橙 **`2字整词`** 提醒徽章（无隐形黑名单，透明防跨词粘连），并同步补齐 [tests/05-helper-two-step-and-ai.test.js](tests/05-helper-two-step-and-ai.test.js) 与 [tests/06-helper-dev4-and-schemes.test.js](tests/06-helper-dev4-and-schemes.test.js) 回归断言。
- **升级内置默认 AI 扫描提示词口径**（[tavern-helper/src/ai-config.js](tavern-helper/src/ai-config.js)）：
  - 鉴于扫描结果仅进入候选/隔离区复核、不会直接篡改正文，将默认 4 条核心系统提示词从偏保守的停机口径升级为「高召回、宁严勿漏」策略，放开行动选项（如 `<options>` 编号选项）内的叙事扫描，避免模型把中式旧白话当现代俗语或编号选项放跑；
  - 词类锚点由原先 3 类扩充为 6 类全覆盖，新增**中式市井/江湖行话与旧商贸词**（如 `货郎`/`小哥`/`掌眼`/`过明路`/`土法子`）、**中式古代军制/衙门文书**（如 `伍长`/`大牢`/`字据`/`公文`）、**传统器物/服饰/传统色名**（如 `铁匣`/`匣子`/`皮袄`/`赭红`）、**中国历史典故穿帮词**（如 `楚河汉界`/`鸿门宴`）以及**同词根多形态分列提示**；同时在 `narrow` 自检中加入**跨词粘连与现代双义测试**（点名 `在下`/`小生`/`来人`/`内人`/`足下`/`道长`/`便是`/`大人`/`小人` 等典型反例必须设 `narrow:true`）。
- **清理后台巡检开启提示中的废弃文案**（[tavern-helper/src/ui/tab-settings.js](tavern-helper/src/ui/tab-settings.js)）：
  - 移除外部接口开启后台巡检提示条中已下线的「自动收编模式 / 补洗当楼」说明。

---

## [v1.3.5] - 2026-12-26

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；修复 `<JSONPatch>` 绕过变量排除与内置保护键的问题，升级 `excludeVarKeys` 支持路径通配与跨作用域对齐，本轮替换明细新增一键「+ 排除「变量键」」快捷按钮，并将酒馆助手源码与测试套件完成 `esbuild` 模块化拆分。

### 变量净化误杀防护与 `<JSONPatch>` 排除路径修复
- **修复 `<JSONPatch>` 净化绕过排除变量名与内置保护键的缺陷**（[tavern-helper/src/engine.js](tavern-helper/src/engine.js)）：
  - `sanitizeJsonPatchBlocksInMessage` 在清洗每条 `opItem.value` 前先解析 RFC 6901 `opItem.path`，统一经由变量跳过判定器校验 `excludeVarKeys` 与内置保护键（`schema`、`$meta`、`VOID*` 等），并向嵌套对象/数组透传 `baseSegments`，消除此前纯字符串 `value` 绕过排除列表导致地址/地点等变量被误杀的问题。
- **升级 `excludeVarKeys` 支持路径通配与跨作用域对齐**（[tavern-helper/src/engine.js](tavern-helper/src/engine.js)）：
  - 在 100% 兼容旧版单键与前缀通配的基础上，新增前后/多段通配（如 `*地点`）及路径级规则（支持 `.` / `/` 分隔与 `*` / `**` 跨层通配，如 `群像助手.*.地点`、`事件/群像助手/*`）；`mvu.stat_data.*`、`msg.stat_data.*` 与 `patch:/*` 自动对称跨作用域对齐，`chat.*` 严格隔离，兼容字面含 `.`/`/` 及 RFC 6901 `~1` 转义键名，且拦截纯 `*`/`**`/`**/*` 误配。
- **本轮替换明细新增一键「+ 排除「变量键」」快捷按钮**（[tavern-helper/src/ui/tab-general.js](tavern-helper/src/ui/tab-general.js)、[tavern-helper/src/ui/panel-template.js](tavern-helper/src/ui/panel-template.js)）：
  - 针对带 `varPath` 的变量替换记录自动剥离数组下标与 `(json)` 标记提取末级键名（如 `地点`），点击即可直接加入「排除变量名 / 路径」而不污染正文全局白名单，且与高级排除项增删芯片及试跑区同键按钮实时同步；同步补充 [tests/03-helper-mvu-variables.test.js](tests/03-helper-mvu-variables.test.js) 与 [tests/05-helper-two-step-and-ai.test.js](tests/05-helper-two-step-and-ai.test.js) 回归单测。

### 源码模块化重构与测试分片（零功能变更、产物与导出 100% 兼容）
- **酒馆助手源码由 1.3 万行单文件拆分为模块化架构**（`tavern-helper/src/` + [build-tavern-helper.js](build-tavern-helper.js) + [package.json](package.json)）：
  - 引入唯一开发构建依赖 `esbuild`（零外部运行时依赖），编译产物 [dist/anti-archaic.js](dist/anti-archaic.js) 继续保持单文件 ESM 与全部 84 个公开导出 100% 不变，并在构建末尾保留顶层 `export const SCRIPT_VERSION = "vX.Y.Z";` 声明以 100% 兼容线上老版本 `validateHotReloadSource()` 热更新正则校验。
  - 将原 `tavern-helper/runtime.js`（13,250 行）按零循环依赖 DAG 拆分为 21 个独立模块（单文件 174 ~ 1,715 行）：
    - 纯逻辑核心层（10 个文件）：`constants.js`、`config.js`、`import-export.js`、`engine.js`、`diff.js`、`mistake-analyzer.js`、`ai-config.js`、`ai-scanner.js`、`updater.js`、`env.js`；
    - 运行时与 UI 层（11 个文件）：`runtime.js`、`index.js`、`ui/panel.css`、`ui/panel-template.js`、`ui/panel.js` 及按 6 个标签页拆分的 `ui/tab-general.js`、`ui/tab-builtin.js`、`ui/tab-custom.js`、`ui/tab-mistake.js`、`ui/tab-ai.js`、`ui/tab-settings.js`（统一经由显式 `rt` 运行时桥接与 `ctx.state` / `ctx.views` 协作，消除 5,700 行大闭包耦合）。
- **测试套件分片化**（[test-scripts.js](test-scripts.js) + `tests/01-*.test.js` ~ `06-*.test.js` + `tests/helpers.js`）：
  - 将原 4,920 行单文件测试拆分为 6 个独立功能分片，保留 `node test-scripts.js` 全量入口兼容，并支持按分片或单文件独立运行；在 `tests/02-helper-core.test.js` 补齐打包产物老版本热更新正则自检断言。

---

## [v1.3.4] - 2026-12-26

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；酒馆助手升级为 6 标签 + 顶栏 `🔧` 设置页极简架构，新增双通道「AI 调教」与预设条目式提示词管理、免跨域一键拉取模型、持久化微黄「待审隔离区」与受控后台巡检、双向「正文调教」、轻量「自定义多方案」（含淡绿生效胶囊、单方案分享导出、批量多选跨方案移动）及内置规则单条「借用」。

### 酒馆助手架构重构、AI 调教与多方案体系
- **顶栏新增 `🔧` 设置页与首页大瘦身**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：
  - 顶栏在「运行中」开关左侧新增 `🔧` 扳手图标按钮（复用主视图容器、窄屏下隐藏空闲保存胶囊防折行），收纳「AI 接口、预设条目式提示词管理、手动兜底与高级运行选项」；主标签页拆为 6 Tab（手机端采用 3×2 上三下三对称网格，独立出「AI 调教」与「正文调教」）。
  - 首页「概览与记录」由 8 开关精简为 1 排 4 个真选择开关（`启用内置规则`、`启用自定义规则`、`同步净化变量`、`AI 后台自动巡检`）；`保护代码与标签`、`切分支自动处理`、`跳过思考链`、`替换轻提示` 及 `含聊天级变量`（附醒目「不建议开启」警告）迁入 `🔧` 高级选项，底层字段与 DOM ID 100% 兼容旧配置。
- **双卡片 AI 接口 + 一键获取模型 + 预设条目式提示词管理器**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：
  - AI 接口升级为「外部 AI 接口 / 酒馆当前 API」双大卡片单选，新增「获取模型」按钮（优先调用酒馆助手原生 `getModelList({ apiurl, key })` 免跨域拉取，自动降级兼容浏览器直连与酒馆 `/proxy/` 兜底、异构 `/models` 响应解析、带实时搜索过滤的限高模型下拉、Azure/原生 Gemini 路径友好提示及全密钥字面量脱敏）。
  - 新增预设条目式提示词管理器（存独立本机存储键 `anti_archaic_prompt_items_v1`，与 `anti_archaic_scanner_secret_v1` 彻底解耦，清空 Key 绝不误删提示词），内置 6 条可自由编辑与一键还原的默认条目（含提炼自 `Prime-2.4.2` 的默认开启「内置轻量破甲」、词级定位与三类筛选口径），支持勾选开关、展开编辑标题/角色/正文、`↑`/`↓` 调序、相邻同角色合并、单遍 `{{正文}}`/`{{附加要求}}` 替换、独立 Schema JSON 导入/导出（拒绝误导完整酒馆预设且绝不含 API Key）、预览发送内容及非侵入拒答轻提示。
- **独立「AI 调教」与双向「正文调教」页 & 打通自定义规则反推**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：
  - 「AI 调教」独立成页，集成顶部双流派切换条（内置 298 条打底 + AI 补漏 vs 纯 AI 极窄养成流）、扫前按当前启用规则预清洗、`customOverlap` 重叠提示、同批 `A→B→C` 冲突与同分句造重复词硬拦截、可折叠扫描调试详情及「全部放入隔离区」快捷入口。
  - 「正文调教」升级为双向「对照改句生成正则 / 误杀反推」：取消整楼灌框，改为本轮真实替换清单一步「误杀修补」（首页明细同步直达）+ 宽敞 6 行短句双框，并升级 `analyzeMistakeDiff` 基于 `buildInlineDiffSegments` 支持一句话同时改多处自动拆出多 hunk 逐处生成防误杀窄正则或定位误杀；`analyzeMistakeDiff` 同步纳入启用的 `customRules`（纯字面量/简单正则支持追加负向排除，AI 窄环视/复杂正则直接一键禁用或删除）。
- **「自定义」页持久化微黄隔离区、勾选批量启用与 `[AI]` 分组折叠**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：
  - 彻底移除高风险且复用率低的自动补洗模式，后台自动巡检改为静默累计写入独立本机存储键 `anti_archaic_patrol_pool_v1`（物理隔离于 `customRules` 与分享导出，最多保留 60 条 FIFO，同词去重累加计数，切聊/关窗绝不丢词），并在顶部「自定义」标签页亮微黄 `+N` 角标。
  - 「自定义」顶部新增物理隔离的微黄「待审隔离区」（暂未生效）：每条词条前置勾选框（默认全部打 `√`，点击取消勾选不丢滚动位置），固定置顶工具栏（不随下方限高滚动词条列表滚动）提供「全选 / 全不选」与「一键确定已勾选 (N)」，单条卡片同时保留原句语境预览、一键切换「整词 / 窄环视」胶囊（单字/空删锁死窄环视）、`确定使用`、行内微调与**免确认一键删除**。
  - 移除原置顶 AI 扫描卡片，手动新增表单默认折叠（编辑时自动展开）；同目标词的 2 条及以上 `[AI]` 窄规则在界面自动分组折叠展示（搜索命中自动展开），底层规则保持独立、零 Schema 改动。
- **默认关闭的顶层「AI 后台自动巡检」**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：
  - 脱离面板闭包独立运行，开启前对外部未配接口直接拦截、对酒馆当前 API 弹二次确认防误烧主模型；挂载于 `MESSAGE_RECEIVED`/`MESSAGE_SWIPED` 后 2.5 秒防抖与去噪后 ≥120 字门槛，宿主生成中自动避让，永不擅自修改正文或弹 Toast 打扰阅读。
- **吸收社区灵感的轻量「自定义多方案」、单方案分享导出、批量跨方案移动与内置规则借用**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：
  - 在严守首页 4 开关极简布局与旧版 `v1.3.x` / 工作台补丁 100% 兼容的前提下，新增 `defaultSchemeEnabled` 与 `customSchemes`（支持「通用 + 西幻/现代/日轻等题材方案」多方案叠加或一键「仅用此项」切题材）；方案栏单行收敛于「自定义」页顶部，下方以淡绿胶囊+亮绿字实时标出「当前生效方案」并附叠加与下拉职责说明，支持新建、改名、独立开关、两步确认删除及「导出本方案」标准局部 JSON 分享包（合并导入按归一化方案名去重，绝不生重名双方案，且局部包误选覆盖模式时给出醒目警告）。
  - 自定义列表新增轻量「批量移动」多选整理模式（仅在存在多个方案时按需显示，支持单条勾选、`[AI]` 分组整组勾选、当前筛选一键全选及写盘失败自动回滚），方便将「通用」中积累的规则批量归类到指定题材方案。
  - 通过统一遍历/修改器（`iterCustomRules` / `mutateCustomRuleById` / `appendCustomRuleToScheme` / `moveCustomRulesToScheme`）一次性打通 `applyAntiArchaic`、`parseAndValidateAiScanCandidates`（全方案去重 + 启用方案重叠检测）、AI 调教入库、隔离区批量/单条转正、正文调教双向误杀反推与替换明细 `schemeId` 精准跳转；搜索当前方案时自动在统计行尾提示其他方案匹配数。
  - 内置规则列表新增轻量「借用」按钮，关闭全部内置 298 条时可直接把常用单条复制到当前题材方案复用，彻底规避把 298 条写入 `disabledRules` 的污染与升级漏网问题。
- **回归测试补齐**（[test-scripts.js](test-scripts.js)）：新增测试组 22、23，覆盖提示词编排/隔离/导入导出、模型拉取（含 `getModelList` 优先通道）与全密钥脱敏、带下划线 XML 标签剥离、扫前预清洗与同批/同分句防冲突、自定义规则误杀反推、`[AI]` 分组折叠、持久化隔离池（写盘失败保池与内存回滚/勾选批量转正/不污染导出）、后台巡检、多方案叠加/小字动态提示/仅用此项/批量多选跨方案移动/同名合并/单方案分享包/全链路联动及内置借用端到端 Mock DOM 点击流强断言。

### 酒馆助手新增功能与长尾加固（早期迭代）
- **「自定义」页新增手动触发「AI 扫描漏网古风词」双通道功能**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：
  - 支持双通道接入：默认复用酒馆助手原生 `generateRaw`（零配置开箱、走酒馆后端免浏览器 CORS），并可选配「独立自定义 API（OpenAI 兼容，支持经由酒馆助手 `custom_api` 后端转发避跨域或浏览器直连 `fetch`）」，另附「一键复制脱敏 Prompt / 粘贴 JSON 解析」手动兜底。
  - **API 凭据物理隔离**：独立 API 地址、模型与 Key 仅保存在本机浏览器独立存储键 `anti_archaic_scanner_secret_v1`（配套两步确认「清空本机 Key」），绝不进入 `DEFAULT_CONFIG` 与 `exportConfigData()` 可分享配置包。
  - **贯彻「宁窄勿宽、极致防误杀」**：入口以默认折叠卡片置入「自定义」标签页顶部（不新增 Tab、与误杀反推状态解耦），支持一键扫描最新 1 楼 AI 正文或粘贴任意正文；发送前自动剥离代码块、思维链、`<JSONPatch>`、排除块及未闭合思考/变量标签（不泄露私用区哨兵符）并安全截断；AI 仅负责定位 1~4 字精准古风词（严禁改写长句或手写正则），由本地 `buildContextualNewRuleSuggestions` 引擎确定性生成「最窄双边环视（如 `/(?<=我)归(?=时)/g`） / 单边环视 / 整词绑定 / 全局整词」多档安全规则；候选卡片支持一键切换最窄环视与直接微调、结合上下文与 `builtinEnabled` 标注内置重叠、二次白名单校验、按 `uid` 精准移除后一键置顶入库并可选顺手增量补洗当前楼层；接入 `generation_id` + `stopGenerationById`、60 秒超时中止、HTTP 报错密钥脱敏、`CHAT_CHANGED`/`MESSAGE_SWIPED` 竞态防误洗及跨标签页 `SCANNER_SECRET_KEY` 同步。
- **自定义窄规则长尾缓存扩容**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：将 `REGEX_CACHE` 上限由 `500` 扩至 `2000` 并由全量清空改为单键 FIFO 淘汰，支撑数百条窄规则稳定运行。
- **回归测试补齐**（[test-scripts.js](test-scripts.js)）：新增 AI 扫描凭据零泄密、URL 归一化、正文去噪、候选硬校验（含 `/.../` 绕过与幻觉拦截）、长短词入库顺序、双通道请求适配、面板点击流补洗及 Swipe 竞态取消全链路回归测试。

---

## [v1.3.3] - 2026-12-22

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；为酒馆助手面板「保护白名单」、高级排除项词条删除及「覆盖导入」配置操作补齐两步防误触确认，并加固跨标签页/外部存储同步与重绘竞态防护。

### 酒馆助手体验优化与防护加固
- **为保护白名单、高级排除项与覆盖导入补齐两步防误触确认**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：
  - 保护白名单、自定义排除标签/正则块与排除变量名的词条移除按钮（`×`）改为两步确认：首次点击后芯片边框变红、按钮高亮切换为「确认删除」（支持窄屏不折行），3.5 秒内再次点击同一按钮才执行移除，超时自动复原。
  - 导入配置在「覆盖导入（`replace`）」模式下，确认按钮自动标红并显示「覆盖现有配置（共 N 项变更）」，首次点击进入确认态（「再次点击确认覆盖现有配置」），二次点击才覆盖本地配置；合并导入（`merge`）保持预览后一键生效。切换导入模式、修改粘贴源码、重新预览、同页恢复出厂默认或剪贴板回退覆写文本框时均自动撤防复位。
  - 抽出可复用的 `createTwoStepController()` 控制器，绑定具体按钮 DOM 节点防止列表重绘后残留旧确认态引发误删；并在覆盖确认入口前置 `syncConfigFromStorage()` 拦截跨标签页/同源 iframe 外部写入造成的 TOCTOU 竞态覆盖。
  - 在 [test-scripts.js](test-scripts.js) 补齐控制器状态机、面板点击流（含特殊字符严格 HTML 转义）、重绘防误删与 TOCTOU 竞态拦截回归测试。

---

## [v1.3.2] - 2026-12-13

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；酒馆助手「自定义」页新增即时搜索与五档筛选、独立总开关「一键关闭自定义规则」（`customEnabled`）、替换明细直达定位及双总关全链路体验与文案一致性优化。

### 酒馆助手新增功能
- **「自定义」标签页新增搜索、筛选与「一键关闭自定义规则」总开关**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：
  - 在「自定义」管理面板列表上方新增即时搜索框（按规则名、匹配词/正则、替换词匹配，大小写不敏感且支持正则元字符字面检索）、状态/类型筛选下拉（全部、仅看已启用、仅看已禁用、仅看正则模式、仅看字面量）、统计计数条与一键「清空筛选」按钮。
  - 新增导出纯函数 `filterCustomRules()` 并在 [test-scripts.js](test-scripts.js) 补齐回归测试；同步支持「概览与记录」替换明细中自定义规则条目一键跳转定位、搜索状态下新增/编辑规则未命中当前筛选时的温和提示，以及列表长距点「编辑」自动回滚表单到视野。
  - 将「自定义」页表单右上角按钮调整为「一键关闭自定义规则 / 恢复开启自定义规则」，并在配置中新增对称的 `customEnabled` 开关与「概览与记录」开关卡片；停用后完整保留各条自定义规则的单独启用/禁用状态，同步联动顶部摘要、标签栏角标、提示条、正文/变量净化与配置导入差异预览。

---

## [v1.3.1] - 2026-12-12

> 维护版本更新（Patch）：内置 **298 条**正则规则集零变动；酒馆助手新增「一键关闭全部内置规则，仅保留自定义规则」功能，全面修复游玩过程中禁用规则与白名单偶发回退及写失败静默吞错问题，并优化手机端顶部标签栏两排自适应显示。

### 酒馆助手修复
- **修复游玩过程中禁用规则（关闭的词）与白名单/排除项偶发自动失效或被重置的问题**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：
  - 引入运行期配置同步 `syncConfigFromStorage()` 与原子读-改-写 `mutateConfig()`，并在非隔离环境下监听跨标签页 `storage` 事件；每次处理消息、净化变量、打开面板或写入任意单项设置前均先与 `localStorage` 最新状态对齐，按操作字段增量合并写回，彻底避免多标签页/旧面板残留的旧快照整包抹平其他配置。
  - 移除「立即重配最新 AI 楼层」(`run-latest`) 与「立即净化变量」(`sanitize-vars`) 按钮的无条件整包回写，并将「确认导入」(`import-confirm`) 改为基于最新已落盘配置重新按 `merge`/`replace` 模式计算，防止导入预览期间新加的白名单或禁用规则被旧快照覆盖。
  - 修复 `saveConfigDetailed()` 写入失败（如 `localStorage` 5MB 配额溢出或无痕/受限模式）时不再静默吞错或误闪 `✓ 已自动保存`，改为明确弹出 warning 告警；`loadConfigDetailed()` 遇到配置 JSON 损坏时自动备份原串至 `anti_archaic_helper_config_v1_corrupt_backup` 并给出面板提醒。
  - 调整 `normalizeConfig()` / `normalizeRuleOverrides()` / `normalizeRuleHistory()` 在跨版本切换时保留未知内置规则名称与合法历史/改写记录，不再静默洗掉新版规则禁用记录；同步修正面板顶部摘要的 `BUILTIN_MAP` 有效统计计数。
  - 接通 `initTavernHelper(customEnv)` 的 `customEnv.localStorage` 注入路径，并在 [test-scripts.js](test-scripts.js) 补齐跨实例防覆写同步、写失败告警、损坏备份、跨版本透传、导入并发合并及 `builtinEnabled: false` 兼容 6 组回归测试。
- **优化手机端顶部标签栏可见性**（[tavern-helper/runtime.js](tavern-helper/runtime.js)）：将 `.aa-mobile .aa-tabs` 由隐藏滚动条的横向单排滑动改为自动换行居中排版（窄屏两排全展开），避免右侧「自定义」与「同步与备份」（及更新红点）被裁切导致玩家忽略。

### 酒馆助手新增功能
- **一键关闭全部内置规则，仅保留自定义规则**：
  - 在 [tavern-helper/runtime.js](tavern-helper/runtime.js) 的配置中新增 `builtinEnabled`（默认 `true`），停用后正文替换、`<JSONPatch>` / 变量树净化、`scanSuspectsInText` 与 `analyzeMistakeDiff` 均不再触发任何内置规则及内置覆写，仅执行已启用的自定义规则；原有单条禁用（`disabledRules`）、单条改写（`ruleOverrides`）与历史栈（`ruleHistory`）完整保留，随时恢复即可无缝还原。
  - 在酒馆助手管理面板的「概览与记录」（开关卡片）、**「内置规则」顶部工具栏**及**「自定义」顶部操作栏**同步新增「一键关闭内置规则 / 恢复开启内置规则」联动按钮与状态提示条，顶部摘要、标签页徽章、行内编辑草稿/滚动保护、「误杀反推」切页联动、重配恢复原文反馈及配置导入差异预览/单开关片段识别/旧配置合并兼容均已同步适配。

---

## [v1.3.0] - 2026-12-03

> 小版本更新（Minor）：内置正则规则集扩充至 **298 条**（新增 5 条、西幻化润色 6 条茶系规则，1057 条回归用例 100% 覆盖）；酒馆助手新增扩展思维链跳过、自定义排除标签/正则块与排除变量键名、聊天级变量默认安全收口（彻底防误伤 `chat.VOID2` 等预设槽位）、多层嵌套同源窗口爬升及国内四节点 jsDelivr CDN 轮询与节点记忆。

### 规则集更新（293 → 298 条）
- **新增 5 条去古风正则规则**并补充正反例回归用例（全库 `1057` 条用例，`298/298` 规则 100% 触发覆盖）：
  - [regex-杀雕花→雕纹.json](regex-杀雕花→雕纹.json)：将建筑、器物装饰性“雕花”替换为西幻通顺词「雕纹」，避开“雕花纹样 / 雕花纹理”叠字及“萝卜雕花 / 糖霜雕花 / 奶油雕花 / 冰雕花 / 木雕花架 / 石雕花盆”等食材与工艺复合词；
  - [regex-杀贵妃榻→躺椅.json](regex-杀贵妃榻→躺椅.json)：将中式家具“贵妃榻”替换为「躺椅」；
  - [regex-杀闭关（接动词）→闭门.json](regex-杀闭关（接动词）→闭门.json) 与 [regex-杀闭关→闭门研习.json](regex-杀闭关→闭门研习.json)：双档互斥设计，接副词/动作词时替换成「闭门」（如“闭关潜心研究 / 闭关修炼 / 闭关不出 → 闭门潜心研究 / 闭门修炼 / 闭门不出”），独立使用时替换成「闭门研习」（如“宣布闭关三年 → 宣布闭门研习三年”），并严格保护“闭关锁国 / 闭关自守 / 闭关政策 / 关闭关卡 / 紧闭关口”等现代词汇；
  - [regex-杀分堂_堂口→分部.json](regex-杀分堂_堂口→分部.json)：响应玩家反馈，将公会/教会等组织的“分堂 / 堂口”统一替换为「分部」（如“炼金公会分堂 / 圣灵教会堂口 / 东区分堂区域 → ……分部”），并严格避开“部分堂食 / 十分堂皇 / 区分堂区 / 教堂口 / 殿堂口 / 食堂口 / 大堂口”等日常表达。
- **放行西幻高频「茶」系贵族用法并润色 6 条旧规则**（避免出现“贵族小姐在咖啡会上”“庄园咖啡店”等反西幻违和表达）：
  - [regex-杀茶宴_奉茶等→咖啡.json](regex-杀茶宴_奉茶等→咖啡.json)：彻底放行「茶会」，仅将中式古风「茶宴 / 茶席」替换为「宴席」；
  - [regex-杀茶馆→咖啡店.json](regex-杀茶馆→咖啡店.json)：移出「茶室」（保留西幻庄园/城堡茶室），仅替换街头中式茶馆/茶肆等；
  - [regex-杀茶话会→咖啡聚会.json](regex-杀茶话会→咖啡聚会.json)：替换词由「咖啡聚会」改为更契合西幻的「茶会」；
  - [regex-杀茶点_茶食→甜点.json](regex-杀茶点_茶食→甜点.json)：放行西幻下午茶常用词「茶点」，仅替换中式「茶食 → 甜点」；
  - [regex-杀茶马古道→咖啡商道.json](regex-杀茶马古道→咖啡商道.json) 改为「古老商道」，[regex-杀茶钱等→咖啡钱.json](regex-杀茶钱等→咖啡钱.json) 改为「饮品费」。

### 酒馆助手优化与审查加固
- **思维链跳过扩充与自定义排除接口（标签/正则块 + 变量键名）**：
  - 扩充「跳过思考链」内置覆盖范围至 `<think>` / `<thinking>` / `<thought>` / `<thoughts>` / `<reasoning>` / `<reflection>` / `<cot>` / `<scratchpad>` / `<思考>` / `<思维链>`，改用命名捕获组并基于捕获组判定 `JSONPatch` 净化队列（用户显式排除 `JSONPatch` 时真正生效）；自定义排除正则优先于注释/代码块执行，并禁止 `y` 粘连标志防静默失效；
  - 新增「高级排除项」折叠配置区及导入预览明细卡片（支持导入导出、合并与覆盖）：可自定义**排除标签 / 正则块**与**排除变量名 / 前缀**；修复合并导入旧版缺字段配置时误重置本地开关的兼容性隐患。
- **变量净化安全收口（修复误伤 `chat.VOID2` 等预设聊天级变量的问题）**：
  - `sanitizeVariablesNow` 默认仅净化当前楼层变量（MVU / 楼层变量），新增默认关闭的「含聊天级变量（`sanitizeChatVariables`）」开关，防止预设通过 `{{setvar}}` 存入聊天级变量的反古风提示词被误洗；
  - 即使显式开启聊天级变量，变量净化引擎仍内置跳过 `VOID` / `VOID1` / `VOID2` 等预设隐藏槽位键名（`/^VOID\d*$/i`），并支持自定义排除变量键名/前缀。
- **多层嵌套同源窗口爬升（兼容移动端壳 / TauriTavern / 套娃反代）**：[tavern-helper/runtime.js](tavern-helper/runtime.js) 新增 `resolveTopSameOriginWindow()`，沿 `cur.parent` 循环爬升至最高可访问同源窗口，统一供 `getStorage`、`getSessionStorage`、`getUiDocument`、`resolveTavernEnv` 与 `hostGlobal` 使用。
- **国内四节点 jsDelivr CDN 轮询与节点记忆**：新增 `buildCdnCandidateUrls()` 与 `extractJsDelivrHost()`，远端基线检查、热更新与内嵌源码拉取统一支持 `gcore` / `testingcf` / `fastly` / `cdn` 四节点轮询（`@main` 严格排除 `gcore` 防脏缓存）并记忆上次成功节点至 `localStorage`，在 [test-scripts.js](test-scripts.js) 补齐单元测试；同时同步 [README.md](README.md) 版本与规则计数说明。

---

## [v1.2.3] - 2026-12-01

> 维护更新（Patch）：内置正则规则集零变动。精简「本轮精准替换记录」仅展示最新 1 楼释放面板空间，并完成两轮全链路代码审查加固（修复内嵌源码热更新、禁止持久化 `raw.githubusercontent.com`、跨作用域防误改、实例级祖先链卸载监听及多楼层变量撤回防回弹）。

### 酒馆助手体验优化与全链路加固
- **「本轮精准替换记录」精简为仅保留与展示最新 1 楼**：[tavern-helper/runtime.js](tavern-helper/runtime.js) 将 `historyList` 改为仅存当前最新 1 回合（`MAX_HISTORY_RECORDS = 1`），移除面板中多余的「全部展开 / 全部收起」按钮，彻底释放底部空间并大幅降低 `sessionStorage` 序列化开销；同时后台楼层原文缓存（`rawOriginMap`）与撤回签名表（`revertedSignatures`）均严格限定最近 6 楼（`MAX_FLOOR_CACHE = 6`，不对外展示）并对旧会话超长快照自动裁剪。
- **热更新持久化与跨 iframe 防残留加固**：
  - 修复内嵌完整源码版脚本（含史前无 `SCRIPT_VERSION` 老版本）因文件顶部注释包含 `@main` URL 导致 `rewriteScriptImportContent` 仅改写注释、无法真正升级内嵌源码及只读检测漏报的问题，支持 `detectOnly` 检测与完整源码替换；
  - 新增 `pickPersistableModuleUrl`，禁止将 `raw.githubusercontent.com`（`text/plain` + `nosniff`）持久化写入宿主 ES Module `import` 或用于 CSP 回退加载（`@main` 统一走 `cdn.jsdelivr.net`，并剥离 `?query`/`#hash`），热更新源码拉取统一加上 8 秒超时；
  - 新增跨作用域两阶段扫描（`scanHostScopes`）：先在 `global`/`character`/`preset` 三作用域按当前 `scriptId` 精确锁定所属作用域，绝不误改或误报其他作用域里的旧版/禁用副本；兜底模式自动跳过 `enabled: false` 的禁用脚本；
  - 将单例注册扩展至宿主页顶层/父级窗口并赋予 `destroy()` 幂等守卫；将 `MutationObserver` 提升为实例级祖先链直接子节点监听（不开 `subtree: true`，既零流式输出开销又全生命周期捕获卸载），同时清理 `#aa-action-feedback` 定时器、`withTimeout` 悬空计时器及全部同 ID 残留遮罩；
  - 补充热更新与固定宿主脚本异步拉取后的 `destroyed` 守卫与防双击禁用，避免实例已销毁后误弹成功提示。
- **多楼层变量净化与撤回一致性修复**：
  - `sanitizeVariablesNow` 在同楼层 MVU 已成功净化后仅跳过 MVU 专属顶层键（`stat_data`/`display_data`/`delta_data`），既杜绝双计次又不漏杀同楼层平级非 MVU 变量；将 `vars:chat` 锁缩小至聊天变量读写段，避免不同楼层并发净化互相阻塞；统一 `await` 异步读取并在多楼层场景标注 `mvu#<id>` / `msg#<id>`；
  - `revertLast` 锁定并刷新全部受影响楼层（包含仅聊天变量兜底刷新），还原变量期间屏蔽 `VARIABLE_UPDATE_ENDED` 防止撤回后立刻回弹复洗，还原完成后再移出记录防异常丢栈，并为 `clonePlainData` 补充防环、防抛错 getter 深拷贝兜底；
  - 清理已废弃面板分支与多余状态集合，缓存单次面板打开期间的旧宿主检测结果，并在 [test-scripts.js](test-scripts.js) 中补齐对应强断言回归测试。

---

## [v1.2.2] - 2026-12-01

> 紧急维护更新（Patch）：内置正则规则集零变动，彻底修复 `v1.2.1` 更新后因启动写库与死遮罩残留导致的界面卡死故障，支持热更新前主动清理遮罩及手动将老版本宿主脚本固定到最新版。

### 酒馆助手修复
- **紧急修复 `v1.2.1` 更新后界面卡死的问题**：
  - 移除脚本初始化阶段对 `updateScriptTreesWith` 的自动调用，改为仅在「同步与备份」面板内只读检测（`detectOlderHostScript`），并在发现旧版宿主脚本时提供手动「将当前版本固定到酒馆脚本」按钮，彻底避免启动阶段触发宿主重装脚本引发卡死或死循环；
  - 在点击「立即热更新并固定新版」/「将当前版本固定到酒馆脚本」前先关闭模态框（`closePanel()`），新增超时保护，并在 `initTavernHelper` 入口、iframe `pagehide`/`beforeunload` 与宿主 `MutationObserver` 上全面清理残留遮罩，彻底消除因脚本 iframe 被宿主重构而在顶层留下死掉全屏毛玻璃遮罩导致整个酒馆页面不可点击的故障。

---

## [v1.2.1] - 2026-12-01

> 维护更新（Patch）：内置正则规则集零变动，修复酒馆助手热更新仅内存生效导致刷新页面回退老版本的问题，并支持老版本热加载进入 `v1.2.1` 后自动升级固定宿主脚本地址。

### 酒馆助手修复
- **修复热更新刷新页面后回退老版本的问题**：在 [tavern-helper/runtime.js](tavern-helper/runtime.js) 中接入酒馆助手 `getScriptId` / `getIframeName` / `getScriptTrees` / `updateScriptTreesWith` / `replaceScriptTrees` 接口，新增 `rewriteScriptImportContent`、`rewriteAntiArchaicInScriptTrees` 与 `persistScriptUpdate`：
  - 点击「立即热更新并固定新版」时，先安全验身并自动改写当前脚本在酒馆 `global` / `character` / `preset` 脚本库中的远程 `import` 地址（兼容 `jsDelivr`/`raw.githubusercontent.com`/内嵌源码与文件夹嵌套），再原地热加载，确保刷新页面后保持新版不回退；
  - 正式版启动时若检测到宿主脚本仍停留在更旧的 `@vX.Y.Z`（例如从 `v1.1.0`/`v1.2.0` 旧逻辑热加载上来），会自动将旧版本号升级为当前正式版（严守只升不降且不改动 `@main` 分支订阅）。

---

## [v1.2.0] - 2026-12-01

> 正则防误杀扩充与安全变量同步净化升级：新增支持 MVU/酒馆变量与 `<JSONPatch>` 仅值净化及状态栏自动刷新（兼容跨 iframe 变量对象与一键撤回），放行「白石修道院」等西幻与现代建筑行政地名后缀（293 条规则，1050 条用例 100% 触发覆盖）。

### 规则集更新（Minor）
- **放行「白石修道院」等西幻/现代建筑与行政地名**：扩充 [regex-杀白石_青石.json](regex-杀白石_青石.json) 的地名保护后缀，新增「修道院、教堂、神殿、学院、广场、庄园、城堡、营地、要塞、区/县/市/郡/领/桥/矿/林」等常见地名与机构建筑后缀，保留对普通“白石/青石”（如“青石板”“捡起白石”）的替换，并补充回归用例。

### 酒馆助手新功能
- **安全变量同步净化与 `<JSONPatch>` 保护（方案 A）**：
  - 在「保护代码与标签」中新增 `<JSONPatch>...</JSONPatch>` 与 `<UpdateVariable>...</UpdateVariable>`（反向引用防嵌套截断）、EJS `<% ... %>` 与酒馆宏 `{{...}}` 安全区保护，并在左到右扫描下彻底隔离 `<think>` 与 Markdown 代码块示例中的 `<JSONPatch>`。
  - 新增「**同步净化变量**」开关与「**净化当前变量**」按钮：开启或手动触发时，通过 `sanitizeVariableTree` / `sanitizeJsonPatchBlocksInMessage` 递归清洗当前楼层变量（优先兼容 `Mvu.getMvuData` / `replaceMvuData`）、聊天变量（`type: 'chat'`）、嵌套序列化 JSON 字符串以及消息体内 `<JSONPatch>` 操作项中的自然语言 **`value` 值**，**严格保护全部键名、`/path` 路径、`op: "test"` 断言值、相对资源路径/URI、数字、布尔值、非 Plain 对象（如 `Map`/`Date`）、DAG 共享引用与 MVU 系统元数据（`initialized_lorebooks`、`schema` 等）**。
  - 净化后自动轻量刷新当前楼层前端状态栏显示（`setChatMessages(..., { refresh: 'affected' })`），联动监听 `Mvu.events.VARIABLE_UPDATE_ENDED` 避免异步竞争漏杀，并将变量字段变更、多作用域最早备份（`varBackups`）与会话持久化完整接入「精准替换记录」及先还原变量再刷 UI 的「撤回上次替换」还原栈；同时修复 `isPlainObjectOrArray` 对跨 iframe/Realm 变量对象的误跳过，支持 `Mvu` + `getVariables` + `ChatMessage.data` 多层兜底与面板内联结果提示（避免被模态框毛玻璃遮挡）。

---

## [v1.1.0] - 2026-11-30

> 重要交互与稳定性升级：酒馆助手面板全面现代化重构、白话化导入差异卡片预览、Patience 长文精准红绿 Diff、热更新不可变 SHA + 源码预检防降级、替换记录与原文会话持久化，以及正则集放行「午后茶会 / 下午茶会」（293 条规则，1047 条用例 100% 触发覆盖）。

### 规则集更新（Minor）
- **放行「午后茶会 / 下午茶会」**：更新 [regex-杀茶宴_奉茶等→咖啡.json](regex-杀茶宴_奉茶等→咖啡.json) 为 `/茶(?=[宴席])|(?<!午后|下午)茶(?=会)/g`，避免误杀西幻/现代高频与固有变量名词「午后茶会 / 下午茶会」，同步补充回归用例（1047 条全绿通过）。

### 酒馆助手体验升级
- **现代化深色玻璃拟态 UI**：新增品牌徽章顶栏与即时总开关（支持 `Esc` 关闭与「已自动保存」状态微标）、内联 SVG 分段胶囊导航、全套 Switch 滑动开关（改完自动保存）、可视化白名单胶囊标签（回车批量添加、点 `×` 即删）及 PC 端自适应紧凑高度（日志收起时紧凑贴合、展开时撑开独立滚动）。
- **白话化导入差异预览与零代码交互**：默认收起原始 JSON 源码框（提供「粘贴 / 查看源码」按需展开），选 `.json` 文件自动触发预览、切换合并/覆盖模式实时刷新；新增自然语言规则翻译引擎（`describeRuleHuman` / `describeRuleDiffHuman`），将复杂环视正则翻译为易懂大白话（如「新增放行『即便是』」），原始正则折叠进「查看正则细节」。
- **Git 风格红绿内联 Diff 与 Patience 长文算法**：在「误杀反推」、「实时试跑」与「精准替换记录」上下文统一采用红删绿增内联对比；底层升级为 Patience 锚点分治 Diff，彻底避免数千字多行/XML 长文退化为全文红删绿增；载入本会话替换过的楼层时直接展示真实替换 Diff，点击任意差异块可一键还原或加白名单。

### 稳定性与防降级修复
- **根治热更新版本倒退与 CDN `@main` 脏缓存**：[build-tavern-helper.js](build-tavern-helper.js) 对领先于正式 Tag 的开发构建自动标记 `vX.Y.Z+dev`；更新检测仅在远端存在严格更高的正式 Tag 时指向该 Tag，否则优先解析 GitHub `commits/main` 最新不可变 SHA（回退 `@main` 时自动跳过 `gcore` 改走 `cdn.jsdelivr.net` + GitHub Raw）；热加载前新增源码预检验身（`validateHotReloadSource`）并通过 `Blob` 模块执行，物理拦截任何史前缓存或降级版本。
- **精准替换记录与原文双层持久化**：`historyList`、`rawOriginMap` 与 `revertedSignatures` 新增 `sessionStorage`（配额自适应降级）+ 热更新内存接力双层持久化，热加载或刷新页面后替换明细、自动回溯原文重配与一键撤回仍完整可用；修复 `processMessage` 写回前未拷贝原始正文字符串在可变对象引用环境下的潜在覆盖问题。

---

## [v1.0.0] - 2026-11-30

> 首个正式版本发布：包含 293 条全量回归通过的去古风正则集（1046 条用例 100% 触发覆盖）、酒馆助手零依赖单文件版（含一键导入脚本壳与 5 标签管理面板），以及本地角色卡部署与误杀反推工作台。

### 新增（酒馆助手单文件版）
- **响应式与独立滚动 UI 优化**：修复酒馆助手面板在手机端视口偏移/顶栏裁切与被其他插件悬浮球遮挡问题（`z-index` 提至 `2147483000`、`visualViewport` 动态适配安全全屏、单行横滑标签栏与单列响应式表单）；PC 端将「常规 & 替换记录」与「内置规则」改为上半区固定、下方精准替换记录与规则列表独立滚动布局。
- **零依赖单文件构建与一键导入壳**：新增 [tavern-helper/runtime.js](tavern-helper/runtime.js) 与 [build-tavern-helper.js](build-tavern-helper.js)，编译全部 293 条启用规则为单个 ESM 脚本 [dist/anti-archaic.js](dist/anti-archaic.js)，并同步生成可直接拖入酒馆助手的 [⭐导入这个-古法杀古风酒馆助手脚本.json](⭐导入这个-古法杀古风酒馆助手脚本.json) 及 CDN 缓存刷新脚本 [tools/purge-cdn.mjs](tools/purge-cdn.mjs)；已与 [snapshot-rules.js](snapshot-rules.js) 联动自动重建。
- **精准可展开的替换明细记录**：替换引擎支持捕获组模板展开，并逐处精准记录 `原词 → 替换后结果`、所属规则与前后上下文；面板「常规 & 替换记录」支持单楼/全部完全展开查看，每条明细均提供一键 `+ 白名单` 与 `查看规则` 快捷跳转，Toast 提示直接列出实际替换词对。
- **自动撤回重配最新 AI 楼层**：保留楼层原始正文基准（`rawOriginMap`），调整白名单、禁用或覆写规则后点击「立即重配最新 AI 楼层」会自动先回溯原文再按最新配置重算；若用户手动编辑过正文则不覆盖手改内容。
- **正文误杀抓取与原句反推面板**：在酒馆助手内置「误杀反推」标签页，支持一键载入最新 AI 楼层、扫描高亮可疑替换词、正向验证反推“可能原句”、差异定位命中规则并一键应用排除环视补丁；未直接命中内置规则时（如单字删空或拼接叠字 `老老板 → 老板`），自动补全上下文生成整词/环视防误杀自定义规则（严禁生成裸单字删空），并联动检测源头拼接规则提供一键治本升级。
- **内置 293 条规则管理与单条历史栈**：支持按名称/文件名/正则/替换词即时搜索与状态筛选（全部/已启用/已禁用/已修改/有历史），支持单条启用禁用、原地编辑正则与替换词、查看单条历史栈一键回退，以及两步确认还原默认。
- **自定义规则管理与两步删除防误触**：支持可视化表单增删改、单条开关、字面量与 `/正则/g` 自动校验，以及两步内联确认删除。
- **配置导入导出（先预览冲突再二次确认）**：支持导出 `.json` 或复制剪贴板，导入前先展示新增/覆盖/冲突差异预览再二次确认应用，并兼容本地工作台导出的 `anti-archaic-patch-v1` 分享补丁。
- **三段式版本更新与远端规则库差异红点**：打开面板后台静默检查 GitHub Tags（失败自动回退 jsDelivr，带 5 分钟本地缓存冷却），同步拉取远端 `审核基线.json` 精准对比新增/修改/删除规则数与本地冲突，发现新版或规则变动时页签右上角亮起红点（不弹窗打扰），支持展开明细、复制新版 `import` 代码与本次会话热加载。

### 规则集与语料探针优化（265 → 293 条）
- **防拼接叠字修复**：更新 [regex-杀掌柜的_掌柜.json](regex-杀掌柜的_掌柜.json) 为 `/老?掌柜的|老?掌柜/g → 老板`，避免“老掌柜 / 老掌柜的”被替换后拼接成“老老板”，同步补充回归用例（1046 条用例全过）。
- **三级语料探针深化**（`5962111`）：落地 L1/L2 误杀边界修复，放行西幻货币与魔药师等高频词，调整玉簪→发饰、玉佩→吊坠，新增 22 条隐性古风规则（全库增至 293 条，1045 条用例 100% 触发覆盖）。
- **双 DeepSeek 探针与边界审查**（`9e9d189`）：修复 7 处误杀边界，新增 6 条高纯度古风规则，并在 [杀古风正则-误杀风险审查.md](杀古风正则-误杀风险审查.md) 补充高风险观察词记录。

### 本地工作台与角色卡工具链
- **独立安全与状态机审查修复**（`8db1666`、`79534d9`）：
  - 新增零外部依赖单元测试与 HTTP 端到端安全测试套件 [test-scripts.js](test-scripts.js)；
  - 修复 `card-studio.js` XSS 转义、移除全部内联 `onclick` 改为事件委托，加入 `Host` / `Origin` / `Content-Type` 防 DNS Rebinding 与 CSRF 校验；
  - 修复 `card-lib.js` PNG `tEXt`/`zTXt`/`iTXt` 全格式读写、IEND 完整性校验、环视与括号剥离算法以及 `repo` 模式失败全量回滚；
  - 修复 `local-store.js` 路径穿越校验、还原后 `base` 继承状态机缺陷、以及 `runCaseSuite` 单规则与链式用例 `replaceString` 字段读取错误；
  - 加固 `rules-common.js`（自触发二次命中检查）与 `test-regex.js`（默认强制 100% 规则触发覆盖）。
- **手动新增正则工作流**（`ad66e71`）：本地工作台新增手动添加新正则表单、试跑预检与 1045+ 条全量回归门禁。
- **官方正则包热更新**（`fc9edf4`）：本地工作台加入 5 分钟冷却缓存、GitHub/jsDelivr CDN 自动回退、静默红点提醒与热拉取。
- **正文原句反推与本地存档优先**（`817a65d`）：工作台新增正文可疑词高亮、原句反推、本地覆盖存档优先（`local-overrides.json`）、单规则历史栈、三方冲突裁决与可分享补丁导入导出。
- **角色卡一键部署与剔除**（`c8573fc`）：新增 [card-lib.js](card-lib.js)、[card-tool.js](card-tool.js) 与 [card-studio.js](card-studio.js)，支持 PNG (V2/V3) 与 JSON 角色卡一键部署/剔除杀古风正则。

### 初始化
- **正则集与审计门禁基线**（`7b5b003`）：初始化 265 条去古风正则集、13 字段静态校验、单轮正逆序无冲突全量回归测试（[test-regex.js](test-regex.js)）及基线快照工具（[snapshot-rules.js](snapshot-rules.js) / [check-new-rules.js](check-new-rules.js)）。
