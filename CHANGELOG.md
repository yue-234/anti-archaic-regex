# 更新日志（CHANGELOG）

本文件记录「古法杀古风（anti-archaic-regex）」正则规则集、本地工作台与酒馆助手单文件版的重要变更。

版本号遵循三段式语义化规范（`v大版本.小版本.维护号`）：
- **大版本（Major）**：架构大改或配置数据结构不兼容升级
- **小版本（Minor）**：内置正则规则集（`regex-*.json`）有增删改
- **维护号（Patch）**：仅脚本、前端交互或工具修复，规则集零变动

> 尚未正式发版打 Tag 前的阶段性变更统一记录于 `Unreleased`。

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
