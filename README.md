# 古法杀古风（西方奇幻 · SillyTavern 去古风正则集）

面向 **SillyTavern** 的纯正则去古风与词风替换规则集（当前共 **293** 条规则），用于在西方奇幻、现代或异世界叙事中拦截并替换东方古风、修仙、中式官制及文言高频穿帮词，并同步通过提示词负反馈纠正模型文风。

> 项目仓库：[yue-234/anti-archaic-regex](https://github.com/yue-234/anti-archaic-regex)

---

## 快速使用（推荐：酒馆助手单行脚本，告别 293 个文件刷屏）

如果已安装 **酒馆助手（Tavern Helper / JS-Slash-Runner）**，无需导入 293 个正则文件，只需新建 **1 条脚本**，正文粘贴下面这一行即可启用全部 **293** 条规则：

```js
import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js'
```

> 如需锁定特定发布版本，可将 `@main` 替换为对应 Tag（例如 `@v1.0.0`）。

**酒馆助手版自带能力：**
- **仅占 1 条脚本位**：不污染原生正则面板，所有 293 条规则打包于 `dist/anti-archaic.js`。
- **自动拦截 AI 回复与 Swipe**：仅作用于 `assistant` 楼层，不改动用户输入。
- **安全区自动保护**：默认保护 Markdown 代码块、行内代码、`<style>` / `<script>` 与 HTML 标签属性，避免破坏状态栏排版；可选跳过 `<think>` 思维链。
- **单按钮四标签管理面板（`古法杀古风`）**：
  - **常规 & 试跑**：总开关、白名单防误杀、实时试跑排查、**立即重配最新 AI 楼层（自动先回溯原文再按最新白名单/规则重跑）**、一键撤回上次替换与最近替换记录；
  - **内置规则（293 条）**：按名称/正则/替换词搜索与筛选（全部/已启用/已禁用/已修改），支持单条启用禁用、原地修改正则与替换词、一键还原默认；
  - **自定义规则**：可视化表单增删改、单条开关，支持普通字面量与 `/正则/g` 模式并自动校验语法；
  - **导入 / 导出 / 更新**：一键导出 `.json` 或复制配置，支持合并/覆盖导入（兼容工作台 `anti-archaic-patch-v1` 分享补丁），内置三段式版本号静默更新检查（优先 GitHub Tags、失败回退 jsDelivr、5 分钟缓存冷却、有新版时页签右上角亮红点不弹窗打扰，支持一键复制新版 `import` 或本次会话热加载）与两步确认重置。

---

## 目录说明

| 文件 / 目录 | 用途 |
|---|---|
| `dist/anti-archaic.js` | 酒馆助手单文件脚本产物（包含全部 293 条规则、安全区保护、白名单与设置面板，由 `build-tavern-helper.js` 自动生成） |
| `build-tavern-helper.js` | 从根目录 `regex-*.json` 编译生成 `dist/anti-archaic.js` 的零依赖构建脚本 |
| `regex-*.json` | 293 条 SillyTavern 正则规则（仅作用于 AI 输出 `placement: [2]`，供纯原生正则导入使用） |
| [rules-common.js](rules-common.js) | 公共规则加载、13 字段静态审计、去重/冲突检测与单轮正逆序执行库 |
| [card-lib.js](card-lib.js) | PNG (V2 `chara`/V3 `ccv3`) 与 JSON 角色卡读写、部署/剔除、正文原句反推、Diff 溯源与自动修补库 |
| [local-store.js](local-store.js) | 本地覆盖存档（`local-overrides.json`）、历史栈回退、三方冲突裁决、分享补丁导入导出与官方更新检查 |
| [card-tool.js](card-tool.js) | 角色卡一键部署、剔除与状态检查 CLI |
| [card-studio.js](card-studio.js) | 零依赖本地 Web 工作台（拖卡部署/两步剔除、正文原句提示、历史还原、冲突列表、静默红点热更新与分享导入导出） |
| [check-new-rules.js](check-new-rules.js) | 对比 `审核基线.json` 与当前规则，拦截不合规新增/修改 |
| [test-regex.js](test-regex.js) & [test-cases.json](test-cases.json) | 全量回归测试与规则覆盖率检查（1045 条用例，293/293 全覆盖） |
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
