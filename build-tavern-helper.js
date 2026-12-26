/**
 * 将根目录全部 regex-*.json 与 tavern-helper/src/ 模块化源码编译打包为：
 *   1. dist/anti-archaic.js（酒馆助手单文件 ESM 脚本，零外部运行时依赖）
 *   2. ⭐导入这个-古法杀古风酒馆助手脚本.json（可直接导入酒馆助手的远程加载脚本壳）
 *
 * 玩家在酒馆助手中导入该 .json，或新建 1 条脚本写入一行即可使用：
 *   import 'https://gcore.jsdelivr.net/gh/yue-234/anti-archaic-regex@main/dist/anti-archaic.js'
 *
 * 用法：
 *   node build-tavern-helper.js [--out dist/anti-archaic.js] [--version v1.0.0] [--no-wrapper]
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { loadRuleFiles, validateRules } = require('./rules-common');

const DEFAULT_REPO = 'yue-234/anti-archaic-regex';
const WRAPPER_FILENAME = '⭐导入这个-古法杀古风酒馆助手脚本.json';
const WRAPPER_SCRIPT_ID = '8b2f6c1e-4a7d-4e92-9f31-5a6c8e1d4b09';
const DEFAULT_ENTRY_PATH = path.join(__dirname, 'tavern-helper', 'src', 'index.js');

function loadEsbuild() {
  if (process.env.ESBUILD_PATH && fs.existsSync(process.env.ESBUILD_PATH)) {
    return require(process.env.ESBUILD_PATH);
  }
  try {
    return require('esbuild');
  } catch {
    throw new Error('未找到 esbuild，请先运行 npm install 或设置环境变量 ESBUILD_PATH');
  }
}

function buildBannerComment({ version, repo, ruleCount }) {
  return [
    '/**',
    ' * 古法杀古风 · 酒馆助手（Tavern Helper / JS-Slash-Runner）单文件脚本',
    ` * 仓库：https://github.com/${repo}`,
    ` * 版本：${version}（三段式版本规范：v大版本.小版本.维护号）`,
    ` * 内置规则：${ruleCount} 条（由 build-tavern-helper.js 自动编译，请勿手动编辑 dist 产物）`,
    ' *',
    ' * 用法（酒馆助手新建 1 条脚本，仅写这一行）：',
    ` *   import 'https://gcore.jsdelivr.net/gh/${repo}@main/dist/anti-archaic.js'`,
    ' */'
  ].join('\n');
}

/**
 * 保证打包产物保留 `export const SCRIPT_VERSION = "vX.Y.Z";` 顶层声明，
 * 以 100% 兼容线上老版本 validateHotReloadSource / rewriteScriptImportContent 的版本提取正则。
 */
function ensureInlineScriptVersionExport(code, scriptVersion) {
  const declRe = /^var\s+SCRIPT_VERSION\s*=\s*(['"][^'"]+['"]);/m;
  if (!declRe.test(code)) {
    throw new Error('打包产物缺少 var SCRIPT_VERSION 声明，无法保持老版本热更新正则兼容');
  }
  let out = code.replace(declRe, 'export const SCRIPT_VERSION = $1;');
  // 从末尾聚合 export { ... }; 中剔除 SCRIPT_VERSION，避免重复导出语法错误
  const tailExportIdx = out.lastIndexOf('\nexport {');
  if (tailExportIdx < 0) {
    throw new Error('打包产物缺少末尾聚合 export 块');
  }
  const head = out.slice(0, tailExportIdx);
  const rawTail = out.slice(tailExportIdx);
  const tail = rawTail.replace(/\r?\n[ \t]*SCRIPT_VERSION,?(?=\r?\n)/, '');
  if (tail === rawTail) {
    throw new Error('未能在末尾 export 块中找到并移除 SCRIPT_VERSION，存在重复导出风险');
  }
  out = head + tail;

  const verifyMatch = /export\s+const\s+SCRIPT_VERSION\s*=\s*['"]([^'"]+)['"]/.exec(out);
  if (!verifyMatch || verifyMatch[1] !== scriptVersion) {
    throw new Error(`打包产物 SCRIPT_VERSION 校验失败：期望 ${scriptVersion}，实际 ${verifyMatch ? verifyMatch[1] : '缺失'}`);
  }
  return out;
}

function detectCurrentVersion(repoDir) {
  try {
    const exact = execFileSync('git', ['describe', '--tags', '--exact-match'], {
      cwd: repoDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    if (/^v?\d+\.\d+\.\d+(?:[-+].+)?$/.test(exact)) {
      return exact.startsWith('v') ? exact : `v${exact}`;
    }
  } catch {
    // 当前提交不在精确 Tag 上，继续查找最近正式 Tag 并标记 +dev
  }
  try {
    const out = execFileSync('git', ['describe', '--tags', '--abbrev=0'], {
      cwd: repoDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    if (/^v?\d+\.\d+\.\d+(?:[-+].+)?$/.test(out)) {
      const normalized = out.startsWith('v') ? out : `v${out}`;
      return /^v\d+\.\d+\.\d+$/.test(normalized) ? `${normalized}+dev` : normalized;
    }
  } catch {
    // 仓库尚未打正式 Tag 时回退到开发版本号
  }
  return 'v0.0.0-dev';
}

function buildRuntimeSource(
  packedRules,
  {
    version = 'v0.0.0-dev',
    repo = DEFAULT_REPO,
    templatePath = null,
    entryPath = DEFAULT_ENTRY_PATH
  } = {}
) {
  const scriptVersion = version.startsWith('v') ? version : `v${version}`;
  const rulesJson = JSON.stringify(packedRules);
  const ruleCount = packedRules.length;

  // 兼容显式传入单文件模板路径的旧调用方式
  if (templatePath) {
    const template = fs.readFileSync(templatePath, 'utf8');
    const replacements = [
      ['__VERSION_REPO_RAW__', repo],
      ['__SCRIPT_VERSION_RAW__', scriptVersion],
      ['__SCRIPT_VERSION__', JSON.stringify(scriptVersion)],
      ['__VERSION_REPO__', JSON.stringify(repo)],
      ['__RULE_COUNT__', String(ruleCount)],
      ['__RAW_RULES__', rulesJson]
    ];

    let code = template;
    for (const [token, value] of replacements) {
      if (!code.includes(token)) {
        throw new Error(`运行时模板缺少占位符: ${token}`);
      }
      code = code.split(token).join(value);
    }
    return code;
  }

  const esbuild = loadEsbuild();
  const resolvedEntry = path.resolve(entryPath);
  if (!fs.existsSync(resolvedEntry)) {
    throw new Error(`缺少酒馆助手模块入口文件: ${resolvedEntry}`);
  }
  const result = esbuild.buildSync({
    entryPoints: [resolvedEntry],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    charset: 'utf8',
    write: false,
    legalComments: 'inline',
    loader: {
      '.css': 'text'
    },
    define: {
      __SCRIPT_VERSION__: JSON.stringify(scriptVersion),
      __VERSION_REPO__: JSON.stringify(repo),
      __RULE_COUNT__: String(ruleCount),
      __RAW_RULES__: rulesJson
    },
    banner: {
      js: buildBannerComment({ version: scriptVersion, repo, ruleCount })
    }
  });
  const outputFile = result.outputFiles && result.outputFiles[0];
  if (!outputFile) {
    throw new Error('esbuild 未产出单文件构建内容');
  }
  return ensureInlineScriptVersionExport(outputFile.text, scriptVersion);
}

function buildWrapperScriptJson({ version = 'v0.0.0-dev', repo = DEFAULT_REPO } = {}) {
  const stableMatch = /^(v\d+\.\d+\.\d+)(?:\+dev)?$/.exec(version);
  const ref = stableMatch ? stableMatch[1] : 'main';
  return {
    type: 'script',
    enabled: true,
    name: '古法杀古风',
    id: WRAPPER_SCRIPT_ID,
    content: `import 'https://gcore.jsdelivr.net/gh/${repo}@${ref}/dist/anti-archaic.js'`,
    info: '古法杀古风（酒馆助手单文件版）：内置全部去古风正则、代码块与HTML安全区保护、白名单、精准替换明细、误杀原句反推、单条规则历史栈与配置导入导出。',
    button: {
      enabled: true,
      buttons: []
    },
    data: {},
    export_with: {
      data: true,
      button: true
    }
  };
}

function buildTavernHelper(
  repoDir = __dirname,
  outPath = path.join(repoDir, 'dist', 'anti-archaic.js'),
  options = {}
) {
  const { parsed, jsonErrors } = loadRuleFiles(repoDir);
  if (jsonErrors.length > 0) {
    throw new Error(`存在无效规则 JSON: ${jsonErrors.map(e => e.file).join(', ')}`);
  }

  const { errorsByFile, compiled } = validateRules(parsed);
  if (errorsByFile.size > 0) {
    const detail = [...errorsByFile.entries()].map(([f, errs]) => `${f}: ${errs.join('; ')}`).join('\n');
    throw new Error(`规则静态校验未通过，拒绝构建酒馆助手脚本:\n${detail}`);
  }

  const packedRules = compiled
    .filter(r => !r.obj.disabled)
    .map(r => [r.file, r.obj.scriptName, r.re.source, r.re.flags, r.obj.replaceString]);

  const version = options.version || detectCurrentVersion(repoDir);
  const code = buildRuntimeSource(packedRules, {
    version,
    templatePath: options.templatePath || null,
    entryPath: options.entryPath || DEFAULT_ENTRY_PATH
  });
  const resolvedOut = path.resolve(outPath);
  fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
  fs.writeFileSync(resolvedOut, code, 'utf8');

  let wrapperPath = null;
  if (options.writeWrapper !== false && path.resolve(repoDir) === path.resolve(__dirname) && !options.outExplicit) {
    wrapperPath = path.join(repoDir, WRAPPER_FILENAME);
    const wrapperObj = buildWrapperScriptJson({ version });
    fs.writeFileSync(wrapperPath, JSON.stringify(wrapperObj, null, 2) + '\n', 'utf8');
  }

  return {
    outPath: resolvedOut,
    wrapperPath,
    version,
    ruleCount: packedRules.length,
    bytes: Buffer.byteLength(code, 'utf8')
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('用法: node build-tavern-helper.js [--out dist/anti-archaic.js] [--version v1.0.0] [--no-wrapper]');
    process.exit(0);
  }
  const outIdx = args.indexOf('--out');
  let outPath = path.join(__dirname, 'dist', 'anti-archaic.js');
  let outExplicit = false;
  if (outIdx >= 0) {
    const rawOut = args[outIdx + 1];
    if (!rawOut || rawOut.startsWith('--')) {
      console.error('[ERROR] 参数 --out 缺少输出路径');
      process.exit(1);
    }
    outPath = path.resolve(rawOut);
    outExplicit = true;
  }
  const verIdx = args.indexOf('--version');
  let version;
  if (verIdx >= 0) {
    const rawVer = args[verIdx + 1];
    if (!rawVer || rawVer.startsWith('--')) {
      console.error('[ERROR] 参数 --version 缺少版本号（如 v1.0.0）');
      process.exit(1);
    }
    version = rawVer;
  }
  const writeWrapper = !args.includes('--no-wrapper');

  try {
    const res = buildTavernHelper(__dirname, outPath, { version, writeWrapper, outExplicit });
    console.log(
      `[BUILD] 已生成酒馆助手单文件脚本: ${res.outPath}（版本 ${res.version}，${res.ruleCount} 条规则，${(res.bytes / 1024).toFixed(1)} KB）`
    );
    if (res.wrapperPath) {
      console.log(`[BUILD] 已同步一键导入脚本壳: ${res.wrapperPath}`);
    }
  } catch (e) {
    console.error(`[ERROR] ${e.message}`);
    process.exit(1);
  }
}

module.exports = {
  buildTavernHelper,
  buildRuntimeSource,
  buildWrapperScriptJson,
  detectCurrentVersion,
  ensureInlineScriptVersionExport,
  WRAPPER_FILENAME
};
