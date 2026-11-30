const fs = require('fs');
const path = require('path');
const {
  inspectCardBuffer,
  deployToCardBuffer,
  removeFromCardBuffer,
  backupFile
} = require('./card-lib');

function printHelp() {
  console.log('用法:');
  console.log('  node card-tool.js inspect <角色卡.png|json>');
  console.log('  node card-tool.js deploy  <角色卡.png|json> [--no-backup] [--out <输出路径>]');
  console.log('  node card-tool.js remove  <角色卡.png|json> [--no-backup] [--id-only] [--out <输出路径>]');
  console.log('  node card-tool.js studio  [--port 3456]');
  console.log('');
  console.log('说明:');
  console.log('  inspect  查看角色卡内原正则数量与杀古风正则数量');
  console.log('  deploy   一键部署/同步最新杀古风正则到角色卡（保留卡自带其他正则，同步更新 PNG V2/V3）');
  console.log('  remove   一键从角色卡彻底剔除杀古风正则（不伤原卡自带正则）');
  console.log('  studio   启动本地 Web 工作台（拖拽改卡 + 长文本误杀一键修正）');
}

const args = process.argv.slice(2);
const cmd = args[0];

if (!cmd || cmd === '--help' || cmd === '-h') {
  printHelp();
  process.exit(0);
}

if (cmd === 'studio') {
  const portIdx = args.indexOf('--port');
  const port = portIdx >= 0 && args[portIdx + 1] ? Number(args[portIdx + 1]) : 3456;
  const { startStudio } = require('./card-studio');
  startStudio(port);
  return;
}

const targetFile = args[1];
if (!targetFile) {
  console.error('[ERROR] 请指定角色卡路径 (.png 或 .json)');
  process.exit(1);
}

const resolvedTarget = path.resolve(targetFile);
if (!fs.existsSync(resolvedTarget)) {
  console.error(`[ERROR] 文件不存在: ${resolvedTarget}`);
  process.exit(1);
}

const noBackup = args.includes('--no-backup');
const idOnly = args.includes('--id-only');
const outIdx = args.indexOf('--out');
const outPath = outIdx >= 0 && args[outIdx + 1] ? path.resolve(args[outIdx + 1]) : resolvedTarget;

const buf = fs.readFileSync(resolvedTarget);

if (cmd === 'inspect') {
  const info = inspectCardBuffer(buf, path.basename(resolvedTarget), __dirname);
  console.log(JSON.stringify(info, null, 2));
  process.exit(0);
}

if (cmd === 'deploy') {
  if (!noBackup && outPath === resolvedTarget) {
    const bak = backupFile(resolvedTarget);
    console.log(`[BACKUP] 已备份原卡: ${bak}`);
  }
  const { buffer, summary } = deployToCardBuffer(buf, path.basename(outPath), __dirname, {
    includeFingerprint: !idOnly
  });
  fs.writeFileSync(outPath, buffer);
  console.log(`[DEPLOY] 已部署到 ${outPath}`);
  console.log(
    `[SUMMARY] 角色="${summary.cardName}" 格式=${summary.format}(${summary.chunkKeys.join('+')}) 原生正则=${summary.nativeRegexCount} 杀古风=${summary.antiArchaicByIdCount}/${summary.repoTotalCount}`
  );
  process.exit(0);
}

if (cmd === 'remove') {
  if (!noBackup && outPath === resolvedTarget) {
    const bak = backupFile(resolvedTarget);
    console.log(`[BACKUP] 已备份原卡: ${bak}`);
  }
  const { buffer, removedCount, summary } = removeFromCardBuffer(buf, path.basename(outPath), __dirname, {
    includeFingerprint: !idOnly
  });
  fs.writeFileSync(outPath, buffer);
  console.log(`[REMOVE] 已从 ${outPath} 剔除 ${removedCount} 条杀古风正则`);
  console.log(
    `[SUMMARY] 角色="${summary.cardName}" 剩余原生正则=${summary.nativeRegexCount} 剩余杀古风=${summary.antiArchaicByIdCount + summary.antiArchaicLegacyCount}`
  );
  process.exit(0);
}

console.error(`[ERROR] 未知命令: ${cmd}`);
printHelp();
process.exit(1);
