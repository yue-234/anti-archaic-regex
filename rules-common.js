const fs = require('fs');
const path = require('path');

/**
 * SillyTavern 正则规则 JSON 必须包含的 13 个规范字段（固定顺序）。
 */
const REQUIRED_FIELDS = [
  'id',
  'scriptName',
  'disabled',
  'runOnEdit',
  'findRegex',
  'trimStrings',
  'replaceString',
  'placement',
  'substituteRegex',
  'minDepth',
  'maxDepth',
  'markdownOnly',
  'promptOnly'
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RULE_FILE_RE = /^regex-.*\.json$/;

/**
 * 严格解析 `/pattern/flags` 字面量，并强制要求包含全局标志 `g`。
 */
function parseRegexLiteral(str) {
  if (typeof str !== 'string') {
    throw new Error('findRegex 必须是字符串');
  }
  const m = /^\/([\s\S]*)\/([a-z]*)$/.exec(str);
  if (!m) {
    throw new Error(`findRegex 必须是 /pattern/flags 字面量: ${str}`);
  }
  if (!m[2].includes('g')) {
    throw new Error(`findRegex 必须包含全局标志 g: ${str}`);
  }
  return new RegExp(m[1], m[2]);
}

/**
 * 按固定键序提取全部 13 个基线字段，保证 JSON 序列化与对比稳定。
 */
function pickBaselineFields(obj) {
  const out = {};
  for (const key of REQUIRED_FIELDS) {
    out[key] = obj[key];
  }
  return out;
}

/**
 * 读取并按文件名排序加载目录下的所有 `regex-*.json` 规则文件。
 */
function loadRuleFiles(dir) {
  const files = fs.readdirSync(dir).filter(f => RULE_FILE_RE.test(f)).sort();
  const parsed = [];
  const jsonErrors = [];

  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8').replace(/^\uFEFF/, '');
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
        jsonErrors.push({ file, message: 'JSON 根节点必须是对象' });
        continue;
      }
      parsed.push({ file, obj });
    } catch (e) {
      jsonErrors.push({ file, message: e.message });
    }
  }
  return { files, parsed, jsonErrors };
}

/**
 * 校验全部规则的字段规范、UUID 唯一性、正则编译与去重冲突，并收集非阻断警告。
 */
function validateRules(parsed) {
  const errorsByFile = new Map();
  const warningsByFile = new Map();

  const addError = (file, msg) => {
    if (!errorsByFile.has(file)) errorsByFile.set(file, []);
    errorsByFile.get(file).push(msg);
  };
  const addWarning = (file, msg) => {
    if (!warningsByFile.has(file)) warningsByFile.set(file, []);
    warningsByFile.get(file).push(msg);
  };

  const ids = new Map();
  const exactMap = new Map();
  const regexMap = new Map();
  const compiled = [];

  for (const { file, obj } of parsed) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      addError(file, '规则数据不是合法对象');
      continue;
    }
    for (const k of REQUIRED_FIELDS) {
      if (!(k in obj)) addError(file, `缺少必填字段 ${k}`);
    }

    if (typeof obj.id !== 'string' || !UUID_RE.test(obj.id)) {
      addError(file, `id 不是合法 UUID: ${JSON.stringify(obj.id)}`);
    } else if (ids.has(obj.id)) {
      addError(file, `id 与 ${ids.get(obj.id)} 重复`);
    } else {
      ids.set(obj.id, file);
    }

    if (typeof obj.scriptName !== 'string' || !obj.scriptName.trim()) {
      addError(file, 'scriptName 不能为空');
    } else if (obj.scriptName.includes('|') && obj.replaceString && obj.scriptName.endsWith('|' + obj.replaceString)) {
      addWarning(file, `scriptName 疑似用 "|" 代替了 "→": ${obj.scriptName}`);
    }

    if (file.includes('→')) {
      const fileTarget = file.replace(/^regex-/, '').replace(/\.json$/, '').split('→').pop();
      if (fileTarget !== obj.replaceString && !(fileTarget === '空' && obj.replaceString === '')) {
        addWarning(file, `文件名替换词 "${fileTarget}" 与 replaceString ${JSON.stringify(obj.replaceString)} 不一致`);
      }
    }

    if (obj.disabled !== false) addError(file, `disabled 应为 false，实际为 ${JSON.stringify(obj.disabled)}`);
    if (obj.runOnEdit !== true) addError(file, `runOnEdit 应为 true，实际为 ${JSON.stringify(obj.runOnEdit)}`);
    if (obj.markdownOnly !== true) addError(file, `markdownOnly 应为 true，实际为 ${JSON.stringify(obj.markdownOnly)}`);
    if (obj.promptOnly !== true) addError(file, `promptOnly 应为 true，实际为 ${JSON.stringify(obj.promptOnly)}`);
    if (JSON.stringify(obj.placement) !== '[2]') {
      addError(file, `placement 应为 [2]，实际为 ${JSON.stringify(obj.placement)}`);
    }
    if (JSON.stringify(obj.trimStrings) !== '[]') {
      addError(file, `trimStrings 应为 []，实际为 ${JSON.stringify(obj.trimStrings)}`);
    }
    if (obj.substituteRegex !== 0) {
      addError(file, `substituteRegex 应为 0，实际为 ${JSON.stringify(obj.substituteRegex)}`);
    }
    if (obj.minDepth !== null) addError(file, `minDepth 应为 null，实际为 ${JSON.stringify(obj.minDepth)}`);
    if (obj.maxDepth !== null) addError(file, `maxDepth 应为 null，实际为 ${JSON.stringify(obj.maxDepth)}`);
    if (typeof obj.replaceString !== 'string') {
      addError(file, `replaceString 应为字符串，实际为 ${typeof obj.replaceString}`);
    }

    try {
      const re = parseRegexLiteral(obj.findRegex);
      if (re.test('')) {
        addError(file, `正则能匹配空字符串: ${obj.findRegex}`);
      }
      compiled.push({ file, obj, re });
    } catch (e) {
      addError(file, e.message);
    }

    const exactKey = `${obj.findRegex}\0${obj.replaceString}`;
    if (exactMap.has(exactKey)) {
      addError(file, `与 ${exactMap.get(exactKey)} 完全重复`);
    } else {
      exactMap.set(exactKey, file);
    }

    if (regexMap.has(obj.findRegex)) {
      const prev = regexMap.get(obj.findRegex);
      if (prev.replaceString !== obj.replaceString) {
        addError(file, `与 ${prev.file} 的 findRegex 相同但 replaceString 冲突 (${JSON.stringify(prev.replaceString)} vs ${JSON.stringify(obj.replaceString)})`);
      }
    } else {
      regexMap.set(obj.findRegex, { file, replaceString: obj.replaceString });
    }
  }

  // 检查替换词本身是否会被自身或其他规则二次命中（防链式或 runOnEdit 重复叠加）
  for (const a of compiled) {
    if (!a.obj.replaceString) continue;
    for (const b of compiled) {
      b.re.lastIndex = 0;
      if (b.re.test(a.obj.replaceString)) {
        const targetLabel = a.file === b.file ? '自身正则（会导致重复叠加）' : b.file;
        addError(a.file, `replaceString ${JSON.stringify(a.obj.replaceString)} 会二次命中 ${targetLabel}`);
      }
    }
  }

  return { errorsByFile, warningsByFile, compiled };
}

/**
 * 模拟 SillyTavern 单轮顺序执行全部启用规则（支持正序或逆序）。
 */
function applyPassOnce(compiled, input, reverse = false) {
  let cur = input;
  const list = reverse ? [...compiled].reverse() : compiled;
  for (const r of list) {
    if (r.obj.disabled) continue;
    r.re.lastIndex = 0;
    cur = cur.replace(r.re, r.obj.replaceString);
  }
  return cur;
}

module.exports = {
  REQUIRED_FIELDS,
  parseRegexLiteral,
  pickBaselineFields,
  loadRuleFiles,
  validateRules,
  applyPassOnce
};
