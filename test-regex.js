const fs = require('fs');
const path = require('path');
const { loadRuleFiles, parseRegexLiteral, validateRules, applyPassOnce } = require('./rules-common');

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log('用法: node test-regex.js [--verbose] [--strict] [--allow-untested]');
  console.log('说明: 执行全量规则静态审计与 test-cases.json 回归测试（ALL 用例要求单轮正逆序一致，默认要求 100% 规则触发覆盖）。');
  console.log('  --verbose         打印每条通过用例');
  console.log('  --strict          将命名警告也视为测试失败');
  console.log('  --allow-untested  允许存在未触发规则而不返回非零退出码');
  process.exit(0);
}

const verbose = process.argv.includes('--verbose');
const strict = process.argv.includes('--strict');
const allowUntested = process.argv.includes('--allow-untested');
const casesPath = path.join(__dirname, 'test-cases.json');

if (!fs.existsSync(casesPath)) {
  console.error('[ERROR] 缺少 test-cases.json');
  process.exit(1);
}

const { files, parsed, jsonErrors } = loadRuleFiles(__dirname);
for (const err of jsonErrors) {
  console.error('[JSON FAIL]', err.file, err.message);
}
console.log(`[JSON] ${files.length} files, ${jsonErrors.length} invalid`);

const { errorsByFile, warningsByFile, compiled } = validateRules(parsed);
for (const [file, errs] of errorsByFile.entries()) {
  console.error('[RULE FAIL]', file, errs.join(' ; '));
}
console.log(`[STATIC] ${parsed.length} rules checked, ${errorsByFile.size} invalid, ${warningsByFile.size} warnings`);

if (strict && warningsByFile.size > 0) {
  for (const [file, warns] of warningsByFile.entries()) {
    console.error('[WARN FAIL]', file, warns.join(' ; '));
  }
}

const ruleMap = new Map(compiled.map(r => [r.file, r]));

function applySingle(file, input) {
  const r = ruleMap.get(file);
  if (!r) throw new Error(`找不到或无效的规则文件: ${file}`);
  if (r.obj.disabled) throw new Error(`规则已禁用 (disabled=true): ${file}`);
  r.re.lastIndex = 0;
  return input.replace(r.re, r.obj.replaceString);
}

function applyChain(chainFiles, input) {
  return chainFiles.reduce((acc, f) => applySingle(f, acc), input);
}

const cases = JSON.parse(fs.readFileSync(casesPath, 'utf8').replace(/^\uFEFF/, ''));
const triggeredRules = new Set();
let pass = 0;
let fail = 0;

for (const [name, target, input, expected] of cases) {
  for (const r of compiled) {
    r.re.lastIndex = 0;
    if (r.re.test(input)) triggeredRules.add(r.file);
  }

  if (target === '__ALL__') {
    const fwd = applyPassOnce(compiled, input, false);
    const rev = applyPassOnce(compiled, input, true);
    if (fwd === expected && rev === expected) {
      pass++;
      if (verbose) console.log(`[PASS] ${name}: ${input} => ${fwd}`);
    } else {
      fail++;
      console.error(`[FAIL] ${name}: ${input} => fwd=${JSON.stringify(fwd)} | rev=${JSON.stringify(rev)} (expected ${JSON.stringify(expected)})`);
    }
  } else {
    try {
      const actual = Array.isArray(target) ? applyChain(target, input) : applySingle(target, input);
      if (actual === expected) {
        pass++;
        if (verbose) console.log(`[PASS] ${name}: ${input} => ${actual}`);
      } else {
        fail++;
        console.error(`[FAIL] ${name}: ${input} => ${JSON.stringify(actual)} (expected ${JSON.stringify(expected)})`);
      }
    } catch (e) {
      fail++;
      console.error(`[FAIL] ${name}: ${e.message}`);
    }
  }
}

const untested = compiled.filter(r => !triggeredRules.has(r.file)).map(r => r.file);
console.log(`[COVERAGE] ${triggeredRules.size}/${compiled.length} rules triggered (${untested.length} untested)`);
if (untested.length > 0) {
  console.log(`[UNTESTED] ${untested.join(', ')}`);
}
console.log(`[RESULT] pass=${pass} fail=${fail}`);

const staticFailed = jsonErrors.length > 0 || errorsByFile.size > 0 || (strict && warningsByFile.size > 0);
const coverageFailed = !allowUntested && untested.length > 0;
process.exit(fail === 0 && !staticFailed && !coverageFailed ? 0 : 1);
