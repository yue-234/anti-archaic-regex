# 项目协作规范

这是「古法杀古风（anti-archaic-regex）」SillyTavern 去古风正则集维护仓库。

## 核心结构

- **规则本体**：根目录下的 `regex-*.json`（298 条），统一遵循 13 个规范字段、`placement: [2]`、`/pattern/g`。
- **静态审计与测试工具**：
  - [rules-common.js](rules-common.js)：13 字段校验、UUID 唯一性、空串匹配、完全重复与同正则冲突、`replaceString` 二次命中检查、单轮正逆序引擎。
  - [check-new-rules.js](check-new-rules.js)：对比 [审核基线.json](审核基线.json) 变更并校验全量规则。
  - [test-regex.js](test-regex.js) + [test-cases.json](test-cases.json)：全量单轮正逆序回归测试与覆盖率统计。
  - [test-scripts.js](test-scripts.js) + `tests/*.test.js`：工具脚本单元测试、工作台 HTTP 安全端到端测试与酒馆助手分片集成测试（`node test-scripts.js` 全量运行，或 `node test-scripts.js 04` 按分片筛选）。
  - [snapshot-rules.js](snapshot-rules.js)：先跑 `test-regex.js` 门禁，通过后才更新 [审核基线.json](审核基线.json)、[已审核规则清单.md](已审核规则清单.md) 与 [dist/anti-archaic.js](dist/anti-archaic.js)。
- **酒馆助手单文件构建与交付**：
  - `tavern-helper/src/`（12 个核心/运行时模块 + `ui/` 9 个样式/模板/6 标签视图模块）+ [build-tavern-helper.js](build-tavern-helper.js)（`esbuild` 构建） -> [dist/anti-archaic.js](dist/anti-archaic.js) & [⭐导入这个-古法杀古风酒馆助手脚本.json](⭐导入这个-古法杀古风酒馆助手脚本.json)：零运行时依赖编译全部 298 条启用规则为单个 ESM 脚本及酒馆助手一键导入壳，内置精准替换明细展开、原文回溯重配、正文误杀原句反推、单条规则历史栈、两步确认防误触、导入差异预览二次确认及远端版本与规则库红点热更新。
  - [tools/purge-cdn.mjs](tools/purge-cdn.mjs)：发版或推送 `main` 后按需刷新 jsDelivr CDN 缓存。
- **角色卡部署与本地覆盖工作台**：
  - [card-lib.js](card-lib.js) + [local-store.js](local-store.js) + [card-tool.js](card-tool.js) + [card-studio.js](card-studio.js)：提供 PNG (V2/V3) 与 JSON 角色卡一键部署/剔除、正文可疑词原句反推、本地覆盖存档优先（`local-overrides.json`，已忽略）、单正则历史与还原、三方冲突裁决、官方更新预览拉取以及可分享补丁导入导出能力。
- **规范、日志与决策文档**：[CHANGELOG.md](CHANGELOG.md)、[新正则审核指南.md](新正则审核指南.md)、[杀古风正则-误杀风险审查.md](杀古风正则-误杀风险审查.md)。

## 规则改动铁律

1. 每次新增、修改或删除 `regex-*.json` 时，必须在 [test-cases.json](test-cases.json) 中保证 `"__ALL__"` 单轮正序与逆序结果一致，且维持 `298/298`（100%）规则触发覆盖。
2. 所有规则改动后必须依次执行：
   - `node test-regex.js`（必须 `0 invalid`、`fail=0`）
   - `node snapshot-rules.js`（同步基线与清单）
   - `node check-new-rules.js`（确认与基线完全一致）

## 提交、日志、打包与发版约定（重要）

- **更新日志必更**：重要功能、规则调整或问题修复必须同步记录到 [CHANGELOG.md](CHANGELOG.md)（未正式发版前记录在 `Unreleased` 下）。
- **日常阶段性提交**：验证通过后直接提交并推送至远端 `main` 分支，Git 提交信息默认使用中文。
- **三段式版本号规范（正式发版时遵循）**：采用 `v大版本.小版本.维护号`（如 `v1.2.3`）并在发版时同步构建 `dist/anti-archaic.js`（`node build-tavern-helper.js --version vX.Y.Z`）与打同名 Git Tag：
  - **大版本（Major）**：架构大改或配置数据结构不兼容升级（`v1.0.0` → `v2.0.0`）。
  - **小版本（Minor）**：内置正则规则集 `regex-*.json` 有增删改（`v1.1.3` → `v1.2.0`，末位归零）。
  - **维护号（Patch）**：仅更新脚本前端/交互/修 Bug，内置正则规则集零变动（`v1.2.0` → `v1.2.1`）。
- **每次修改完必出双版测试 `.json` 脚本**：每次完成酒馆助手相关修改并重新构建 `dist/anti-archaic.js` 后，均需同步输出两个 `.local.json` 测试导入脚本（受 `.gitignore` 中 `*.local.json` 忽略、不污染仓库，且使用独立测试 `id` 不覆盖线上正式版 [⭐导入这个-古法杀古风酒馆助手脚本.json](⭐导入这个-古法杀古风酒馆助手脚本.json)）：
  - **远程端测试版**：`古法杀古风-酒馆助手远程测试版.local.json`（通过 `import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@<当前分支>/dist/anti-archaic.js'` 远程加载，用于验证远程加载与更新链路）；
  - **离线测试版**：`古法杀古风-酒馆助手本地测试版.local.json`（完整内联最新 `dist/anti-archaic.js` 源码，免网络/免 CDN 缓存延迟，即装即测）。
- **严禁私自打包与发版**：**不要擅自打 Zip 压缩包交付物（`*.zip` 已加入 `.gitignore`）、不要擅自升版本号或打 Git Tag**。仅在 lili 明确确认进入发版打包阶段时，再统一打包发布（且正则交付包仅包含 `regex-*.json`）。
- **对外玩家更新公告模版规范（对齐《群像助手》模版）**：正式发版输出面向玩家的更新公告时，严格遵循以下约定并提供**标准公告版**与**QQ 群简短版**两种风格：
  - **公共铁律**：按 `重要更新 → 优化 → 修复 → 其他` 顺序排列（当次无面向玩家对应内容的分类直接省略）；**不写升级提示**（不写兼容警告或要求重新导入/更新脚本的提示）；**不写面向开发者的内容**（仅用普通玩家自然语言说明更新了什么，绝不出现源码拆分、构建流程、单测、内部变量名或底层字段名）。
  - **标准公告风格（长帖 / 频道公告）**：大标题用 1 个 `#`（如 `# 古法杀古风 vX.Y.Z 更新公告`），分类小标题用 `##`（`## 重要更新` / `## 优化` / `## 修复` / `## 其他`），具体条目与细节用 `-` 分点展开。
  - **QQ 群 / 小公告风格（群内简短公告）**：大标题用 1 个 `#`，**不使用 `##`，也不嵌套子列表**，直接每条用 `- **【分类】功能名**：一句话说清更新内容与体验变化。` 一次交代清楚。
