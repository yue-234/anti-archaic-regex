/**
 * 刷新 jsDelivr CDN 缓存（用于推送 main 或打正式 Tag 后立即消除旧缓存）
 * 用法：
 *   node tools/purge-cdn.mjs            # 默认刷新 @main
 *   node tools/purge-cdn.mjs --ref v1.0.0
 */

const REPO = 'yue-234/anti-archaic-regex';
const args = process.argv.slice(2);
const refIdx = args.indexOf('--ref');
const ref = refIdx >= 0 && args[refIdx + 1] ? args[refIdx + 1].trim() : 'main';

const targets = [
  `/gh/${REPO}@${ref}/dist/anti-archaic.js`,
  `/gh/${REPO}@${ref}/${encodeURIComponent('审核基线.json')}`
];

async function purgeOne(relPath) {
  const url = `https://purge.jsdelivr.net${relPath}`;
  const res = await fetch(url);
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  console.log(`[PURGE OK] ${url} -> ${text.trim().slice(0, 160)}`);
}

(async () => {
  console.log(`[PURGE] 目标引用: ${REPO}@${ref}`);
  let failed = 0;
  for (const t of targets) {
    try {
      await purgeOne(t);
    } catch (e) {
      failed++;
      console.error(`[PURGE FAIL] ${t}: ${e.message}`);
    }
  }
  if (failed > 0) process.exit(1);
})();
