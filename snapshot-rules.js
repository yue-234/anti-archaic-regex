const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { loadRuleFiles, pickBaselineFields, validateRules } = require('./rules-common');
const { buildTavernHelper } = require('./build-tavern-helper');

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log('用法: node snapshot-rules.js [--skip-tests]');
  console.log('说明: 校验全部规则并通过 test-regex.js 门禁后，更新 审核基线.json 与 已审核规则清单.md。');
  console.log('  --skip-tests  跳过回归测试（仍执行 JSON 与 13 字段静态校验）');
  process.exit(0);
}

const skipTests = process.argv.includes('--skip-tests');
const { files, parsed, jsonErrors } = loadRuleFiles(__dirname);

if (jsonErrors.length > 0) {
  for (const err of jsonErrors) {
    console.error('[JSON FAIL]', err.file, err.message);
  }
  process.exit(1);
}

const { errorsByFile } = validateRules(parsed);
if (errorsByFile.size > 0) {
  console.error(`[RULE ERRORS] ${errorsByFile.size} 条规则不符合规范，拒绝更新基线：`);
  for (const [file, errs] of errorsByFile.entries()) {
    console.error(`  ${file}: ${errs.join(' ; ')}`);
  }
  process.exit(1);
}

if (!skipTests) {
  console.log('[GATE] 运行回归测试 node test-regex.js ...');
  try {
    execFileSync(process.execPath, [path.join(__dirname, 'test-regex.js')], {
      cwd: __dirname,
      stdio: 'inherit'
    });
  } catch {
    console.error('[ABORT] 回归测试未通过，拒绝更新基线。');
    process.exit(1);
  }
}

const rules = {};
for (const { file, obj } of parsed) {
  rules[file] = pickBaselineFields(obj);
}

const baseline = {
  generatedAt: new Date().toISOString(),
  count: files.length,
  rules
};
fs.writeFileSync(path.join(__dirname, '审核基线.json'), JSON.stringify(baseline, null, 2) + '\n', 'utf8');

const esc = s => String(s == null ? '' : s)
  .replace(/\r?\n/g, ' ')
  .replace(/\|/g, '\\|')
  .replace(/`/g, '\\`');

const mdLines = [
  '# 已审核规则清单',
  '',
  `> 生成时间：${baseline.generatedAt}`,
  `> 规则数量：${baseline.count}（全部通过 13 字段规范与去重/冲突静态校验）`,
  '> 用途：新增或修改 `regex-*.json` 后，运行 `node check-new-rules.js` 对比基线并按 [新正则审核指南](新正则审核指南.md) 审核。',
  '',
  '| # | 文件名 | scriptName | findRegex | replaceString |',
  '|---:|---|---|---|---|'
];

files.forEach((f, idx) => {
  const r = rules[f];
  mdLines.push(
    `| ${idx + 1} | \`${esc(f)}\` | ${esc(r.scriptName)} | \`${esc(r.findRegex)}\` | ${esc(r.replaceString === '' ? '（空）' : r.replaceString)} |`
  );
});

fs.writeFileSync(path.join(__dirname, '已审核规则清单.md'), mdLines.join('\n') + '\n', 'utf8');
const built = buildTavernHelper(__dirname);
console.log(
  `[SNAPSHOT] 已更新 审核基线.json、已审核规则清单.md 与 ${path.relative(__dirname, built.outPath)}（共 ${baseline.count} 条规则，${(built.bytes / 1024).toFixed(1)} KB）`
);
