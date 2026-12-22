# 古法杀古风（西方奇幻 · SillyTavern 去古风正则集）

面向 **SillyTavern** 的纯正则去古风与词风替换规则集（当前共 **298** 条规则），用于在西方奇幻、现代或异世界叙事中拦截并替换东方古风、修仙、中式官制及文言高频穿帮词，并同步通过提示词负反馈纠正模型文风。

> 项目仓库：[yue-234/anti-archaic-regex](https://github.com/yue-234/anti-archaic-regex) ｜ 当前正式版本：**`v1.3.3`**（见 [CHANGELOG.md](CHANGELOG.md)）

---

## 快速使用（推荐：酒馆助手单行脚本，告别 298 个文件刷屏）

如果已安装 **酒馆助手（Tavern Helper / JS-Slash-Runner）**，无需导入 298 个正则文件，任选下面一种方式即可启用全部 **298** 条规则：

1. **直接导入脚本文件**：下载 [⭐导入这个-古法杀古风酒馆助手脚本.json](⭐导入这个-古法杀古风酒馆助手脚本.json)（或从 GitHub Releases 下载），在酒馆助手脚本库中直接导入即可；
2. **手动粘贴一行代码**：在酒馆助手新建 **1 条脚本**，正文粘贴下面这一行（锁定稳定版 `v1.3.3`）：

```js
import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@v1.3.3/dist/anti-archaic.js'
```

> 建议优先锁定正式版本 Tag（如 `@v1.3.3`，不可变地址永无脏缓存）；后续有新正式版本时，面板内红点会自动提醒并支持一键复制新版代码或安全验身热加载。

**酒馆助手版自带能力：**
- **仅占 1 条脚本位**：不污染原生正则面板，所有 298 条规则打包于 `dist/anti-archaic.js`。
- **自动拦截 AI 回复与 Swipe**：仅作用于 `assistant` 楼层，不改动用户输入。
- **安全区自动保护与变量同步净化**：默认保护 Markdown 代码块、行内代码、`<style>` / `<script>`、HTML 标签属性、EJS `<% ... %>`、酒馆宏 `{{...}}` 与 `<JSONPatch>` / `<UpdateVariable>` 更新指令；支持扩充思考链跳过与自定义排除标签/正则块及排除变量键名；可选开启「同步净化变量」或随时点击「净化当前变量」（默认仅净化当前楼层 MVU/楼层变量，不碰聊天级变量且内置跳过 `VOID*` 预设槽位，仅替换自然语言 `value` 值并支持一键撤回）。
- **单按钮五标签管理面板（`古法杀古风`）**：
  - **常规 & 替换记录**：总开关、白名单防误杀、**立即重配最新 AI 楼层（自动先回溯原文再按最新配置重跑）**、一键撤回上次替换、实时试跑排查，以及**精简本轮精准替换记录**（仅展示最新 1 楼，逐处显示实际 `原词 → 替换结果` 与上下文，支持一键加白名单或跳转对应规则）；
  - **误杀反推**：一键载入最新 AI 楼层正文、扫描高亮可疑词、反推可能原句、差异定位规则并一键应用防误杀环视补丁；未命中内置规则时自动结合上下文生成安全整词/环视新规则并联动源头拼接规则治本；
  - **内置规则（298 条）**：按名称/文件名/正则/替换词搜索与筛选，支持单条禁用/启用、原地修改正则与替换词、**单条修改历史栈一键回退**与两步确认还原默认；
  - **自定义规则**：支持按名称/匹配词/替换词即时搜索与五档状态筛选、可视化表单增删改、单条开关与**一键关闭全部自定义规则**（完整保留单条开关状态）、自动校验正则语法，删除带两步确认防误触；
  - **导入 / 导出 / 更新**：导出 `.json` 或复制配置；导入前**先预览差异与冲突再二次确认**（兼容工作台 `anti-archaic-patch-v1` 补丁）；内置三段式版本检查与远端 `审核基线.json` 规则增删改明细对比（优先 GitHub Tags、失败回退 jsDelivr、5 分钟缓存冷却、静默红点提醒、支持复制新版 `import` 或本次会话热加载）与两步确认重置。

---

## 目录说明

| 文件 / 目录 | 用途 |
|---|---|
| `⭐导入这个-古法杀古风酒馆助手脚本.json` | 酒馆助手一键导入脚本壳（自动引用远程 `dist/anti-archaic.js`） |
| `dist/anti-archaic.js` | 酒馆助手单文件脚本产物（包含全部 298 条规则与 5 标签管理面板，由 `build-tavern-helper.js` 自动生成） |
| `tavern-helper/runtime.js` | 酒馆助手运行时独立源码 |
| `build-tavern-helper.js` | 从根目录 `regex-*.json` 编译生成 `dist/anti-archaic.js` 与一键导入壳的零依赖构建脚本 |
| `tools/purge-cdn.mjs` | 刷新 jsDelivr CDN 缓存的轻量脚本（`node tools/purge-cdn.mjs [--ref vX.Y.Z]`） |
| `CHANGELOG.md` | 完整项目更新日志 |
| `regex-*.json` | 298 条 SillyTavern 正则规则（仅作用于 AI 输出 `placement: [2]`，供纯原生正则导入使用） |
| [rules-common.js](rules-common.js) | 公共规则加载、13 字段静态审计、去重/冲突检测与单轮正逆序执行库 |
| [card-lib.js](card-lib.js) | PNG (V2 `chara`/V3 `ccv3`) 与 JSON 角色卡读写、部署/剔除、正文原句反推、Diff 溯源与自动修补库 |
| [local-store.js](local-store.js) | 本地覆盖存档（`local-overrides.json`）、历史栈回退、三方冲突裁决、分享补丁导入导出与官方更新检查 |
| [card-tool.js](card-tool.js) | 角色卡一键部署、剔除与状态检查 CLI |
| [card-studio.js](card-studio.js) | 零依赖本地 Web 工作台（拖卡部署/两步剔除、正文原句提示、历史还原、冲突列表、静默红点热更新与分享导入导出） |
| [check-new-rules.js](check-new-rules.js) | 对比 `审核基线.json` 与当前规则，拦截不合规新增/修改 |
| [test-regex.js](test-regex.js) & [test-cases.json](test-cases.json) | 全量回归测试与规则覆盖率检查（1057 条用例，298/298 全覆盖） |
| [snapshot-rules.js](snapshot-rules.js) | 通过静态校验与回归测试门禁后，生成 `审核基线.json` 与 `已审核规则清单.md` |
| [审核基线.json](审核基线.json) | 机器可读的全量规则 13 字段基线快照 |
| [已审核规则清单.md](已审核规则清单.md) | 全部已审核规则的人可读汇总表 |
| [新正则审核指南.md](新正则审核指南.md) | 新增/修改正则的字段、命名、防误杀与顺序无关编写规范 |
| [杀古风正则-误杀风险审查.md](杀古风正则-误杀风险审查.md) | 现行取舍原则、已知可接受代价及复杂规则边界决策 |
| [人设-古风终结者.md](人设-古风终结者.md) | 配套人设参考文本 |

---

## 常用校验命令

```bat
:: 1. 检查与基线差异及 13 字段静态合规（--strict 同时拦截命名警告）
node check-new-rules.js

:: 2. 运行全量回归测试与单轮正逆序无冲突检查（--verbose 打印全部通过用例）
node test-regex.js

:: 3. 审核通过后更新审核基线、清单并同步构建酒馆助手单文件脚本
node snapshot-rules.js

:: 4. 单独重新构建酒馆助手单文件脚本（dist/anti-archaic.js）
node build-tavern-helper.js

:: 5. 启动角色卡部署与误杀快速修复工作台（或使用 CLI 操作单卡）
node card-studio.js
node card-tool.js deploy "角色卡路径.png"
node card-tool.js remove "角色卡路径.png"
```

---

## 导入说明

- **仅导入 `regex-*.json`** 到 SillyTavern 正则面板即可。
- `*.js`、`test-cases.json`、`审核基线.json` 与 `*.md` 均为维护与审计工具，**不要导入 SillyTavern**。
- 所有规则均已消除单轮执行顺序依赖，无论在 SillyTavern 中如何排列顺序，替换结果保持一致。
