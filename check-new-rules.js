const fs = require('fs');
const path = require('path');
const { loadRuleFiles, pickBaselineFields, validateRules } = require('./rules-common');

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log('用法: node check-new-rules.js [--strict]');
  console.log('说明: 对比 审核基线.json 与当前 regex-*.json，校验 13 个规范字段与去重冲突。');
  console.log('  --strict  将命名不一致等警告也视为失败（非零退出码）');
  process.exit(0);
}

const strict = process.argv.includes('--strict');
const baselinePath = path.join(__dirname, '审核基线.json');

if (!fs.existsSync(baselinePath)) {
  console.error('[ERROR] 缺少 审核基线.json，请先运行 node snapshot-rules.js');
  process.exit(1);
}

const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8').replace(/^\uFEFF/, ''));
const { files, parsed, jsonErrors } = loadRuleFiles(__dirname);

for (const err of jsonErrors) {
  console.error('[JSON FAIL]', err.file, err.message);
}

const current = {};
for (const { file, obj } of parsed) {
  current[file] = pickBaselineFields(obj);
}

const brokenSet = new Set(jsonErrors.map(e => e.file));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const added = files.filter(f => current[f] && !baseline.rules[f]);
const removed = Object.keys(baseline.rules).filter(f => !current[f] && !brokenSet.has(f));
const modified = files.filter(f => baseline.rules[f] && current[f] && !same(baseline.rules[f], current[f]));

console.log(`[BASELINE] ${baseline.count} rules @ ${baseline.generatedAt}`);
console.log(`[CURRENT]  ${files.length} files (${parsed.length} valid, ${jsonErrors.length} invalid)`);
console.log(`[DIFF]     added=${added.length} modified=${modified.length} removed=${removed.length}`);

for (const f of added) {
  console.log(`\n--- ADDED: ${f}`);
  console.log(JSON.stringify(current[f], null, 2));
}

for (const f of modified) {
  console.log(`\n--- MODIFIED: ${f}`);
  console.log('before:', JSON.stringify(baseline.rules[f]));
  console.log('after :', JSON.stringify(current[f]));
}

for (const f of removed) {
  console.log(`\n--- REMOVED: ${f}`);
  console.log('before:', JSON.stringify(baseline.rules[f]));
}

const { errorsByFile, warningsByFile } = validateRules(parsed);

if (warningsByFile.size > 0) {
  console.log(`\n[WARNINGS] ${warningsByFile.size} files:`);
  for (const [file, warns] of warningsByFile.entries()) {
    console.log(`  ${file}: ${warns.join(' ; ')}`);
  }
}

if (errorsByFile.size > 0) {
  console.error(`\n[RULE ERRORS] ${errorsByFile.size} files failed validation:`);
  for (const [file, errs] of errorsByFile.entries()) {
    console.error(`  ${file}: ${errs.join(' ; ')}`);
  }
}

const hasError = jsonErrors.length > 0 || errorsByFile.size > 0 || (strict && warningsByFile.size > 0);
if (!hasError && added.length === 0 && modified.length === 0 && removed.length === 0) {
  console.log('\n[OK] 基线一致且全部规则合规。');
}

process.exit(hasError ? 1 : 0);
