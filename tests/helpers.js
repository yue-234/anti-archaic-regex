/**
 * 工具脚本与酒馆助手集成测试共享夹具与辅助函数
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { buildTavernHelper } = require('../build-tavern-helper');
const { loadRuleFiles, validateRules } = require('../rules-common');
const {
  assertSafeRuleFileName,
  getEffectiveState,
  saveLocalOverride,
  restoreSingleRule,
  toggleRuleRemoved,
  resolveRuleConflict,
  exportSharePatch,
  previewImportPatch,
  applyImportPatch,
  previewNewRule,
  createNewRule
} = require('../local-store');
const {
  readCardFromBuffer,
  writeCardToBuffer,
  deployToCardBuffer,
  removeFromCardBuffer,
  backupFile,
  expandPatternToSamples,
  buildBranchPatchOptions,
  analyzeMistakes,
  applyRuleFixes
} = require('../card-lib');
const { createServer } = require('../card-studio');

const REPO_ROOT = path.resolve(__dirname, '..');
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function makeSyntheticPng(textChunks = [], includeIend = true) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const parts = [PNG_SIG, makePngChunk('IHDR', ihdr), ...textChunks];
  if (includeIend) parts.push(makePngChunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(parts);
}

function makeRule(scriptName, findRegex, replaceString, id = crypto.randomUUID()) {
  return {
    id,
    scriptName,
    disabled: false,
    runOnEdit: true,
    findRegex,
    trimStrings: [],
    replaceString,
    placement: [2],
    substituteRegex: 0,
    minDepth: null,
    maxDepth: null,
    markdownOnly: true,
    promptOnly: true
  };
}

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anti-archaic-test-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function withTempDirAsync(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anti-archaic-test-'));
  try {
    return await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function setupMiniRepo(dir, extraRules = {}, cases = null) {
  const r1 = makeRule('杀大侠→骑士', '/大侠/g', '骑士', '11111111-1111-4111-8111-111111111111');
  const r2 = makeRule('杀江湖→大陆', '/江湖/g', '大陆', '22222222-2222-4222-8222-222222222222');
  fs.writeFileSync(path.join(dir, 'regex-杀大侠→骑士.json'), JSON.stringify(r1, null, 4) + '\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'regex-杀江湖→大陆.json'), JSON.stringify(r2, null, 4) + '\n', 'utf8');
  for (const [name, obj] of Object.entries(extraRules)) {
    fs.writeFileSync(path.join(dir, name), JSON.stringify(obj, null, 4) + '\n', 'utf8');
  }
  const defaultCases = cases || [
    ['大侠测试', '__ALL__', '那位大侠走遍江湖', '那位骑士走遍大陆'],
    ['单规则大侠', 'regex-杀大侠→骑士.json', '那位大侠', '那位骑士'],
    ['链式大侠江湖', ['regex-杀大侠→骑士.json', 'regex-杀江湖→大陆.json'], '大侠在江湖', '骑士在大陆']
  ];
  fs.writeFileSync(path.join(dir, 'test-cases.json'), JSON.stringify(defaultCases, null, 2) + '\n', 'utf8');
}

function httpRequest({ port, method = 'GET', reqPath = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      method,
      path: reqPath,
      headers
    }, res => {
      const chunks = [];
      res.on('data', d => chunks.push(d));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(text); } catch { /* non-json */ }
        resolve({ status: res.statusCode, headers: res.headers, text, json });
      });
    });
    req.on('error', reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

async function runSuiteList(suiteRegistrars, filterKeyword = '') {
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  for (const reg of suiteRegistrars) {
    reg(test);
  }
  const kw = String(filterKeyword || '').trim().toLowerCase();
  const selected = kw ? tests.filter(t => t.name.toLowerCase().includes(kw)) : tests;
  if (kw && selected.length === 0) {
    console.error(`[SCRIPTS-TEST] 未匹配到任何测试用例：filter=${JSON.stringify(filterKeyword)}`);
    process.exit(1);
  }
  let pass = 0;
  let fail = 0;
  for (const t of selected) {
    try {
      await t.fn();
      console.log(`  [PASS] ${t.name}`);
      pass++;
    } catch (err) {
      console.error(`  [FAIL] ${t.name}\n         ${err.stack || err.message}`);
      fail++;
    }
  }
  console.log(`\n[SCRIPTS-TEST] pass=${pass} fail=${fail}`);
  if (fail > 0) process.exit(1);
  return { pass, fail };
}

module.exports = {
  assert,
  fs,
  os,
  path,
  http,
  zlib,
  crypto,
  execFileSync,
  pathToFileURL,
  buildTavernHelper,
  loadRuleFiles,
  validateRules,
  assertSafeRuleFileName,
  getEffectiveState,
  saveLocalOverride,
  restoreSingleRule,
  toggleRuleRemoved,
  resolveRuleConflict,
  exportSharePatch,
  previewImportPatch,
  applyImportPatch,
  previewNewRule,
  createNewRule,
  readCardFromBuffer,
  writeCardToBuffer,
  deployToCardBuffer,
  removeFromCardBuffer,
  backupFile,
  expandPatternToSamples,
  buildBranchPatchOptions,
  analyzeMistakes,
  applyRuleFixes,
  createServer,
  REPO_ROOT,
  PNG_SIG,
  crc32,
  makePngChunk,
  makeSyntheticPng,
  makeRule,
  withTempDir,
  withTempDirAsync,
  setupMiniRepo,
  httpRequest,
  runSuiteList
};
