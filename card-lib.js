const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const {
  loadRuleFiles,
  validateRules,
  applyPassOnce
} = require('./rules-common');
const {
  assertSafeRuleFileName,
  getEffectiveState,
  loadLocalStore,
  saveLocalStore,
  saveLocalOverride
} = require('./local-store');

// ---------------------------------------------------------------------------
// PNG CRC32 与 Chunk 读写工具（不破坏图像数据，支持 V2 chara 与 V3 ccv3）
// ---------------------------------------------------------------------------

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function isPngBuffer(buf) {
  return buf.length >= 8 && buf.subarray(0, 8).equals(PNG_SIG);
}

function parsePngChunks(buf) {
  if (!isPngBuffer(buf)) {
    throw new Error('不是有效的 PNG 文件');
  }
  const chunks = [];
  let offset = 8;
  let sawIend = false;
  while (offset < buf.length) {
    if (offset + 12 > buf.length) {
      throw new Error('PNG 文件末尾存在截断的 chunk');
    }
    const len = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + len;
    if (dataEnd + 4 > buf.length) {
      throw new Error(`PNG chunk ${type} 长度越界`);
    }
    const data = buf.subarray(dataStart, dataEnd);
    chunks.push({ type, data: Buffer.from(data) });
    offset = dataEnd + 4;
    if (type === 'IEND') {
      sawIend = true;
      break;
    }
  }
  if (!sawIend) {
    throw new Error('PNG 文件不完整（缺少 IEND 结束块）');
  }
  return chunks;
}

function serializePngChunks(chunks) {
  const parts = [PNG_SIG];
  for (const ch of chunks) {
    const typeBuf = Buffer.from(ch.type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(ch.data.length, 0);
    const crcBuf = Buffer.alloc(4);
    const crcVal = crc32(Buffer.concat([typeBuf, ch.data]));
    crcBuf.writeUInt32BE(crcVal, 0);
    parts.push(lenBuf, typeBuf, ch.data, crcBuf);
  }
  return Buffer.concat(parts);
}

function parseTextChunk(type, data) {
  const nul = data.indexOf(0);
  if (nul < 0) return null;
  const keyword = data.subarray(0, nul).toString('latin1');
  if (type === 'tEXt') {
    const text = data.subarray(nul + 1).toString('latin1');
    return { type, keyword, text };
  }
  if (type === 'zTXt') {
    if (nul + 2 > data.length) return null;
    const compressionMethod = data[nul + 1];
    if (compressionMethod !== 0) return null;
    const text = zlib.inflateSync(data.subarray(nul + 2)).toString('latin1');
    return { type, keyword, text };
  }
  if (type === 'iTXt') {
    // keyword\0 compressionFlag(1) compressionMethod(1) langTag\0 translatedKeyword\0 text
    if (nul + 3 > data.length) return null;
    const compressionFlag = data[nul + 1];
    const compressionMethod = data[nul + 2];
    const langEnd = data.indexOf(0, nul + 3);
    if (langEnd < 0) return null;
    const transEnd = data.indexOf(0, langEnd + 1);
    if (transEnd < 0) return null;
    const langTag = data.subarray(nul + 3, langEnd);
    const translatedKeyword = data.subarray(langEnd + 1, transEnd);
    const rawText = data.subarray(transEnd + 1);
    let text;
    if (compressionFlag === 1) {
      if (compressionMethod !== 0) return null;
      text = zlib.inflateSync(rawText).toString('utf8');
    } else {
      text = rawText.toString('utf8');
    }
    return { type, keyword, text, compressionFlag, langTag, translatedKeyword };
  }
  return null;
}

function makeTextChunkData(meta, text) {
  if (meta.type === 'zTXt') {
    const compressed = zlib.deflateSync(Buffer.from(text, 'latin1'));
    return Buffer.concat([
      Buffer.from(meta.keyword, 'latin1'),
      Buffer.from([0, 0]),
      compressed
    ]);
  }
  if (meta.type === 'iTXt') {
    const raw = Buffer.from(text, 'utf8');
    const body = meta.compressionFlag === 1 ? zlib.deflateSync(raw) : raw;
    return Buffer.concat([
      Buffer.from(meta.keyword, 'latin1'),
      Buffer.from([0, meta.compressionFlag ? 1 : 0, 0]),
      meta.langTag || Buffer.alloc(0),
      Buffer.from([0]),
      meta.translatedKeyword || Buffer.alloc(0),
      Buffer.from([0]),
      body
    ]);
  }
  return Buffer.concat([
    Buffer.from(meta.keyword, 'latin1'),
    Buffer.from([0]),
    Buffer.from(text, 'latin1')
  ]);
}

function assertValidCardObject(card, label = '角色卡') {
  if (!card || typeof card !== 'object' || Array.isArray(card)) {
    throw new Error(`${label} JSON 必须是对象格式`);
  }
  return card;
}

function decodeCardJsonFromBase64(b64) {
  const jsonStr = Buffer.from(b64, 'base64').toString('utf8');
  return assertValidCardObject(JSON.parse(jsonStr), 'PNG 内嵌角色卡');
}

function encodeCardJsonToBase64(obj) {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64');
}

/**
 * 读取角色卡 Buffer（支持 PNG 的 tEXt/zTXt/iTXt 与 JSON）。
 */
function readCardFromBuffer(buf, fileName = 'card') {
  if (isPngBuffer(buf)) {
    const chunks = parsePngChunks(buf);
    const foundChunks = {};
    for (let i = 0; i < chunks.length; i++) {
      const t = chunks[i].type;
      if (t !== 'tEXt' && t !== 'zTXt' && t !== 'iTXt') continue;
      const parsed = parseTextChunk(t, chunks[i].data);
      if (parsed && (parsed.keyword === 'chara' || parsed.keyword === 'ccv3')) {
        foundChunks[parsed.keyword] = {
          index: i,
          meta: parsed,
          card: decodeCardJsonFromBase64(parsed.text)
        };
      }
    }
    const primaryKey = foundChunks.ccv3 ? 'ccv3' : (foundChunks.chara ? 'chara' : null);
    if (!primaryKey) {
      throw new Error('PNG 中未找到 SillyTavern 角色卡数据（缺少 chara / ccv3 chunk）');
    }
    return {
      format: 'png',
      fileName,
      primaryKey,
      chunkKeys: Object.keys(foundChunks),
      chunks,
      cardsByKey: Object.fromEntries(Object.entries(foundChunks).map(([k, v]) => [k, v.card])),
      card: foundChunks[primaryKey].card
    };
  }

  const text = buf.toString('utf8').replace(/^\uFEFF/, '');
  const card = assertValidCardObject(JSON.parse(text), 'JSON 角色卡');
  return {
    format: 'json',
    fileName,
    primaryKey: 'json',
    chunkKeys: ['json'],
    chunks: null,
    cardsByKey: { json: card },
    card
  };
}

/**
 * 将更新后的角色卡对象写回 Buffer（PNG 同时同步更新 chara 与 ccv3，不损伤图像数据）。
 */
function writeCardToBuffer(parsedCard) {
  if (parsedCard.format === 'json') {
    return Buffer.from(JSON.stringify(parsedCard.card, null, 2) + '\n', 'utf8');
  }

  const nextChunks = parsedCard.chunks.map(c => ({ type: c.type, data: Buffer.from(c.data) }));
  for (let i = 0; i < nextChunks.length; i++) {
    const tType = nextChunks[i].type;
    if (tType !== 'tEXt' && tType !== 'zTXt' && tType !== 'iTXt') continue;
    const t = parseTextChunk(tType, nextChunks[i].data);
    if (t && parsedCard.cardsByKey[t.keyword]) {
      const b64 = encodeCardJsonToBase64(parsedCard.cardsByKey[t.keyword]);
      nextChunks[i].data = makeTextChunkData(t, b64);
    }
  }
  return serializePngChunks(nextChunks);
}

// ---------------------------------------------------------------------------
// 角色卡局部正则读写、一键部署与一键剔除
// ---------------------------------------------------------------------------

function getRegexScripts(card) {
  if (card && card.data && card.data.extensions && Array.isArray(card.data.extensions.regex_scripts)) {
    return card.data.extensions.regex_scripts;
  }
  if (card && card.extensions && Array.isArray(card.extensions.regex_scripts)) {
    return card.extensions.regex_scripts;
  }
  return [];
}

function setRegexScripts(card, nextScripts) {
  if (card && card.data && typeof card.data === 'object') {
    if (!card.data.extensions || typeof card.data.extensions !== 'object') {
      card.data.extensions = {};
    }
    card.data.extensions.regex_scripts = nextScripts;
  }
  if (card && card.extensions && typeof card.extensions === 'object') {
    if (!card.data || Array.isArray(card.extensions.regex_scripts)) {
      card.extensions.regex_scripts = nextScripts;
    }
  }
  if ((!card.data || typeof card.data !== 'object') && (!card.extensions || typeof card.extensions !== 'object')) {
    card.extensions = { regex_scripts: nextScripts };
  }
}

function loadRepoRuleBundle(repoDir) {
  const { parsed: rawUpstream } = loadRuleFiles(repoDir);
  const { effectiveParsed } = getEffectiveState(repoDir);
  const rules = effectiveParsed.map(p => p.obj);

  const idSet = new Set([
    ...rawUpstream.map(p => p.obj.id),
    ...rules.map(r => r.id)
  ]);
  const fingerprintSet = new Set([
    ...rawUpstream.map(p => `${p.obj.findRegex}\0${p.obj.replaceString}`),
    ...rules.map(r => `${r.findRegex}\0${r.replaceString}`)
  ]);
  return { parsed: effectiveParsed, rules, idSet, fingerprintSet };
}

function isAntiArchaicEntry(entry, idSet, fingerprintSet, includeFingerprint = true) {
  if (!entry || typeof entry !== 'object') return false;
  if (entry.id && idSet.has(entry.id)) return true;
  if (includeFingerprint && fingerprintSet.has(`${entry.findRegex}\0${entry.replaceString}`)) return true;
  return false;
}

function inspectCardBuffer(buf, fileName, repoDir) {
  const parsedCard = readCardFromBuffer(buf, fileName);
  const { rules, idSet, fingerprintSet } = loadRepoRuleBundle(repoDir);
  const scripts = getRegexScripts(parsedCard.card);

  let matchedById = 0;
  let matchedByFingerprintOnly = 0;
  let nativeCount = 0;

  for (const s of scripts) {
    if (s && s.id && idSet.has(s.id)) {
      matchedById++;
    } else if (s && fingerprintSet.has(`${s.findRegex}\0${s.replaceString}`)) {
      matchedByFingerprintOnly++;
    } else {
      nativeCount++;
    }
  }

  const cardName = (parsedCard.card && (parsedCard.card.data?.name || parsedCard.card.name)) || path.basename(fileName);
  return {
    fileName,
    cardName,
    format: parsedCard.format,
    chunkKeys: parsedCard.chunkKeys,
    totalRegexCount: scripts.length,
    nativeRegexCount: nativeCount,
    antiArchaicByIdCount: matchedById,
    antiArchaicLegacyCount: matchedByFingerprintOnly,
    repoTotalCount: rules.length
  };
}

function deployToCardBuffer(buf, fileName, repoDir, options = {}) {
  const { includeFingerprint = true, position = 'after' } = options;
  const parsedCard = readCardFromBuffer(buf, fileName);
  const { rules, idSet, fingerprintSet } = loadRepoRuleBundle(repoDir);

  for (const key of parsedCard.chunkKeys) {
    const targetCard = parsedCard.cardsByKey[key];
    const existing = getRegexScripts(targetCard);
    const nativeOnly = existing.filter(s => !isAntiArchaicEntry(s, idSet, fingerprintSet, includeFingerprint));
    const clonedRules = rules.map(r => JSON.parse(JSON.stringify(r)));
    const nextScripts = position === 'before'
      ? [...clonedRules, ...nativeOnly]
      : [...nativeOnly, ...clonedRules];
    setRegexScripts(targetCard, nextScripts);
  }

  const outBuf = writeCardToBuffer(parsedCard);
  const summary = inspectCardBuffer(outBuf, fileName, repoDir);
  return { buffer: outBuf, summary };
}

function removeFromCardBuffer(buf, fileName, repoDir, options = {}) {
  const { includeFingerprint = true } = options;
  const parsedCard = readCardFromBuffer(buf, fileName);
  const { idSet, fingerprintSet } = loadRepoRuleBundle(repoDir);

  let removedCount = 0;
  for (const key of parsedCard.chunkKeys) {
    const targetCard = parsedCard.cardsByKey[key];
    const existing = getRegexScripts(targetCard);
    const nativeOnly = existing.filter(s => !isAntiArchaicEntry(s, idSet, fingerprintSet, includeFingerprint));
    if (key === parsedCard.primaryKey) {
      removedCount = existing.length - nativeOnly.length;
    }
    setRegexScripts(targetCard, nativeOnly);
  }

  const outBuf = writeCardToBuffer(parsedCard);
  const summary = inspectCardBuffer(outBuf, fileName, repoDir);
  return { buffer: outBuf, removedCount, summary };
}

function backupFile(filePath) {
  const bakPath = filePath + '.bak';
  if (!fs.existsSync(bakPath)) {
    fs.copyFileSync(filePath, bakPath);
    return bakPath;
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  let altPath = `${filePath}.${stamp}.bak`;
  let seq = 1;
  while (fs.existsSync(altPath)) {
    altPath = `${filePath}.${stamp}-${seq}.bak`;
    seq++;
  }
  fs.copyFileSync(filePath, altPath);
  return altPath;
}

// ---------------------------------------------------------------------------
// 长文本 Diff、疑似高亮、误杀精确溯源与正则自动修补
// ---------------------------------------------------------------------------

function compileRepoRules(repoDir) {
  return getEffectiveState(repoDir).compiled;
}

/**
 * 剥离环视断言后展开正则中的顶层分支，生成用于反推原句的原词样本集合。
 */
function expandPatternToSamples(findRegex, limit = 60) {
  const m = /^\/([\s\S]*)\/([a-z]*)$/.exec(findRegex || '');
  if (!m) return [];
  const pat = m[1];
  let stripped = '';
  let outerInClass = false;
  for (let i = 0; i < pat.length; i++) {
    if (pat[i] === '\\' && i + 1 < pat.length) {
      stripped += pat[i] + pat[i + 1];
      i++;
      continue;
    }
    if (pat[i] === '[' && !outerInClass) {
      outerInClass = true;
      stripped += pat[i];
      continue;
    }
    if (pat[i] === ']' && outerInClass) {
      outerInClass = false;
      stripped += pat[i];
      continue;
    }
    if (
      !outerInClass && (
        pat.slice(i, i + 3) === '(?!' ||
        pat.slice(i, i + 3) === '(?=' ||
        pat.slice(i, i + 4) === '(?<!' ||
        pat.slice(i, i + 4) === '(?<='
      )
    ) {
      let depth = 1;
      let inClass = false;
      i += pat[i + 2] === '<' ? 3 : 2;
      while (i < pat.length && depth > 0) {
        i++;
        if (i >= pat.length) break;
        if (pat[i] === '\\') { i++; continue; }
        if (pat[i] === '[' && !inClass) { inClass = true; continue; }
        if (pat[i] === ']' && inClass) { inClass = false; continue; }
        if (!inClass) {
          if (pat[i] === '(') depth++;
          else if (pat[i] === ')') depth--;
        }
      }
    } else {
      stripped += pat[i];
    }
  }

  const out = new Set();
  for (const branch of splitTopLevelAlternatives(stripped)) {
    if (out.size >= limit) break;
    let variants = [branch.trim()];
    const cls = /\[([^\]]+)\]/.exec(variants[0]);
    if (cls && !cls[1].startsWith('^')) {
      variants = [...cls[1]].slice(0, 6).map(
        c => variants[0].slice(0, cls.index) + c + variants[0].slice(cls.index + cls[0].length)
      );
    }
    const nextVariants = [];
    for (const v of variants) {
      const grp = /\(\?:([^()]+)\)|\(([^()]+)\)/.exec(v);
      if (grp) {
        for (const alt of (grp[1] || grp[2]).split('|').slice(0, 20)) {
          nextVariants.push(v.slice(0, grp.index) + alt + v.slice(grp.index + grp[0].length));
        }
      } else {
        nextVariants.push(v);
      }
    }
    for (const nv of nextVariants) {
      const clean = nv.replace(/[\\^$*+?(){}[\]|]/g, '').trim();
      if (clean) out.add(clean);
      if (out.size >= limit) break;
    }
  }
  return [...out];
}

/**
 * 直接从正文中抓取所有疑似替换点，并结合前后文验证给出“可能的原词 / 原句”提示。
 */
function scanAndSuggestOriginals(text, repoDir) {
  if (!text) return [];
  const compiled = compileRepoRules(repoDir);
  const hits = highlightSuspects(text, repoDir);

  // 按 (start, end) 精确合并同区段命中的规则，保留重叠/嵌套的不同长度命中
  const segBySpan = new Map();
  for (const h of hits) {
    const key = `${h.start}:${h.end}`;
    if (!segBySpan.has(key)) {
      segBySpan.set(key, { ...h, rules: [...h.rules] });
    } else {
      segBySpan.get(key).rules.push(...h.rules);
    }
  }
  const merged = [...segBySpan.values()].sort((a, b) => a.start - b.start || b.end - a.end);

  const compiledByFile = new Map(compiled.map(r => [r.file, r]));
  const sampleCache = new Map();
  const getSamples = (r) => {
    if (!sampleCache.has(r.file)) sampleCache.set(r.file, expandPatternToSamples(r.obj.findRegex, 60));
    return sampleCache.get(r.file);
  };

  const results = [];
  for (const seg of merged) {
    const rep = seg.replaceString;
    const ctxBefore = text.slice(Math.max(0, seg.start - 8), seg.start);
    const ctxAfter = text.slice(seg.end, seg.end + 8);
    const prevChar = seg.start > 0 ? text[seg.start - 1] : '';
    const nextChar = seg.end < text.length ? text[seg.end] : '';
    const isCjk = c => /[\u4e00-\u9fa5]/.test(c);

    // 单个常用日常单字如“我/手/石/茶/风/神/气”若孤立或普通搭配降为 normal，紧贴汉字产生怪词或特定替换词标为 high
    const commonSingle = new Set(['我', '手', '石', '茶', '风', '神', '气', '床', '笔', '酒', '乐', '餐']);
    const isHigh = !commonSingle.has(rep) || (isCjk(prevChar) || isCjk(nextChar));

    const candidates = [];
    const seenCand = new Set();
    const uniqueRuleFiles = [...new Set(seg.rules.map(x => x.file))];

    for (const f of uniqueRuleFiles) {
      const r = compiledByFile.get(f);
      if (!r) continue;
      for (const sample of getSamples(r)) {
        const testWindow = `${ctxBefore}${sample}${ctxAfter}`;
        const targetStart = ctxBefore.length;
        const targetEnd = targetStart + sample.length;
        r.re.lastIndex = 0;
        let matchedTarget = false;
        let m;
        while ((m = r.re.exec(testWindow)) !== null) {
          if (m[0].length === 0) {
            r.re.lastIndex++;
            continue;
          }
          if (m.index === targetStart && (m.index + m[0].length) === targetEnd) {
            matchedTarget = true;
            break;
          }
        }
        if (matchedTarget) {
          const singleReplaced = testWindow.slice(0, targetStart) + r.obj.replaceString + testWindow.slice(targetEnd);
          if (singleReplaced === `${ctxBefore}${rep}${ctxAfter}`) {
            const key = `${f}\0${sample}`;
            if (!seenCand.has(key)) {
              seenCand.add(key);
              candidates.push({
                ruleFile: f,
                scriptName: r.obj.scriptName,
                originalWord: sample,
                previewWindow: testWindow,
                replaceStart: seg.start,
                replaceEnd: seg.end
              });
            }
          }
        }
      }
    }

    results.push({
      start: seg.start,
      end: seg.end,
      replaceString: rep,
      ctxBefore,
      ctxAfter,
      suspicion: isHigh ? 'high' : 'normal',
      candidates: candidates.slice(0, 24)
    });
  }

  return results;
}

/**
 * 扫描文本中命中规则 replaceString 的区段，用于前端标亮疑似改写位置。
 */
function highlightSuspects(text, repoDir) {
  const compiled = compileRepoRules(repoDir);
  const repMap = new Map();
  for (const r of compiled) {
    if (!r.obj.replaceString) continue;
    const rep = r.obj.replaceString;
    if (!repMap.has(rep)) repMap.set(rep, []);
    repMap.get(rep).push({ file: r.file, scriptName: r.obj.scriptName });
  }

  const hits = [];
  const reps = [...repMap.keys()].sort((a, b) => b.length - a.length);
  for (const rep of reps) {
    let idx = text.indexOf(rep);
    while (idx !== -1) {
      hits.push({
        start: idx,
        end: idx + rep.length,
        replaceString: rep,
        rules: repMap.get(rep)
      });
      idx = text.indexOf(rep, idx + rep.length);
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  return hits;
}

/**
 * 字符级 LCS Diff：先裁去相同前后缀以提速，再提取相邻的改动 Hunk。
 */
function computeCharHunks(oldText, newText) {
  const a = Array.from(oldText);
  const b = Array.from(newText);
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) {
    prefix++;
  }
  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }

  const aMid = a.slice(prefix, a.length - suffix);
  const bMid = b.slice(prefix, b.length - suffix);
  if (aMid.length === 0 && bMid.length === 0) return [];

  const n = aMid.length;
  const m = bMid.length;
  // 若中间差异极大（超过 1500 字），直接整段作单 Hunk，防止内存过大
  if (n * m > 2_000_000) {
    return [{
      oldStart: prefix,
      oldEnd: a.length - suffix,
      newStart: prefix,
      newEnd: b.length - suffix,
      oldPart: aMid.join(''),
      newPart: bMid.join(''),
      ctxBefore: a.slice(Math.max(0, prefix - 12), prefix).join(''),
      ctxAfter: a.slice(a.length - suffix, a.length - suffix + 12).join('')
    }];
  }

  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = aMid[i] === bMid[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && aMid[i] === bMid[j]) {
      ops.push({ type: 'eq', ch: aMid[i], ai: prefix + i, bi: prefix + j });
      i++;
      j++;
    } else if (j < m && (i === n || dp[i][j + 1] >= dp[i + 1][j])) {
      ops.push({ type: 'ins', ch: bMid[j], ai: prefix + i, bi: prefix + j });
      j++;
    } else {
      ops.push({ type: 'del', ch: aMid[i], ai: prefix + i, bi: prefix + j });
      i++;
    }
  }

  const hunks = [];
  let cur = null;
  for (const op of ops) {
    if (op.type === 'eq') {
      if (cur) {
        hunks.push(cur);
        cur = null;
      }
      continue;
    }
    if (!cur) {
      cur = {
        oldStart: op.ai,
        oldEnd: op.ai,
        newStart: op.bi,
        newEnd: op.bi,
        oldChars: [],
        newChars: []
      };
    }
    if (op.type === 'del') {
      cur.oldChars.push(op.ch);
      cur.oldEnd = op.ai + 1;
    } else {
      cur.newChars.push(op.ch);
      cur.newEnd = op.bi + 1;
    }
  }
  if (cur) hunks.push(cur);

  // 合并间隔仅 1 个未改字符且相邻的碎片 Hunk（避免双字词拆裂）
  const merged = [];
  for (const h of hunks) {
    const prev = merged[merged.length - 1];
    if (prev && h.oldStart - prev.oldEnd <= 1 && h.newStart - prev.newEnd <= 1) {
      const gapOld = a.slice(prev.oldEnd, h.oldStart).join('');
      const gapNew = b.slice(prev.newEnd, h.newStart).join('');
      prev.oldChars.push(gapOld, ...h.oldChars);
      prev.newChars.push(gapNew, ...h.newChars);
      prev.oldEnd = h.oldEnd;
      prev.newEnd = h.newEnd;
    } else {
      merged.push(h);
    }
  }

  return merged.map(h => ({
    oldStart: h.oldStart,
    oldEnd: h.oldEnd,
    newStart: h.newStart,
    newEnd: h.newEnd,
    oldPart: h.oldChars.join(''),
    newPart: h.newChars.join(''),
    ctxBefore: a.slice(Math.max(0, h.oldStart - 12), h.oldStart).join(''),
    ctxAfter: a.slice(h.oldEnd, h.oldEnd + 12).join('')
  }));
}

/**
 * 按顶层 `|` 切分正则主体（尊重括号嵌套与字符类 `[...]`）。
 */
function splitTopLevelAlternatives(pat) {
  const parts = [];
  let depth = 0;
  let inClass = false;
  let start = 0;

  for (let i = 0; i < pat.length; i++) {
    const ch = pat[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '[' && !inClass) {
      inClass = true;
    } else if (ch === ']' && inClass) {
      inClass = false;
    } else if (!inClass) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === '|' && depth === 0) {
        parts.push(pat.slice(start, i));
        start = i + 1;
      }
    }
  }
  parts.push(pat.slice(start));
  return parts;
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 从上下文文本中提取连续汉字母词作为保护锚点（最多 take 字，遇标点/空格截断）。
 */
function pickCjkEdge(str, fromEnd, maxLen = 2) {
  if (!str) return '';
  const chars = Array.from(str);
  const picked = [];
  if (fromEnd) {
    for (let i = chars.length - 1; i >= 0 && picked.length < maxLen; i--) {
      if (!/[\u4e00-\u9fa5a-zA-Z0-9]/.test(chars[i])) break;
      picked.unshift(chars[i]);
    }
  } else {
    for (let i = 0; i < chars.length && picked.length < maxLen; i++) {
      if (!/[\u4e00-\u9fa5a-zA-Z0-9]/.test(chars[i])) break;
      picked.push(chars[i]);
    }
  }
  return picked.join('');
}

function isWrappedBySingleOuterParens(pat) {
  if (!/^\((?!\?)/.test(pat) || !pat.endsWith(')')) return false;
  let depth = 0;
  let inClass = false;
  for (let i = 0; i < pat.length; i++) {
    const ch = pat[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '[' && !inClass) { inClass = true; continue; }
    if (ch === ']' && inClass) { inClass = false; continue; }
    if (inClass) continue;
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      // 若在到达最后一个字符前深度归零，说明是 (A)(B) 这类并列分组，不能脱壳
      if (depth === 0 && i < pat.length - 1) return false;
    }
  }
  return depth === 0;
}

/**
 * 检查括号结构，判断某个顶层分支是否安全可读并生成 3 种自动修补建议。
 */
function buildBranchPatchOptions(ruleObj, matched, beforeCtx, afterCtx) {
  const m = /^\/([\s\S]*)\/([a-z]*)$/.exec(ruleObj.findRegex);
  if (!m) return [];
  const pat = m[1];
  const flags = m[2];

  // 仅当整个 pattern 确实被单个外层无量词括号包裹如 /(词A|词B)/ 时才脱壳
  let wrapped = false;
  let innerPat = pat;
  if (isWrappedBySingleOuterParens(pat)) {
    innerPat = pat.slice(1, -1);
    wrapped = true;
  }

  const branches = splitTopLevelAlternatives(innerPat);
  const fullCtx = `${beforeCtx}${matched}${afterCtx}`;
  const targetStart = beforeCtx.length;
  const targetEnd = targetStart + matched.length;
  const matchFlags = (flags.replace(/[gyd]/g, '') || '') + 'g';

  const hitIndices = [];
  branches.forEach((b, idx) => {
    try {
      const re = new RegExp(b, matchFlags);
      let bm;
      while ((bm = re.exec(fullCtx)) !== null) {
        if (bm[0].length === 0) {
          re.lastIndex++;
          continue;
        }
        if (bm.index === targetStart && (bm.index + bm[0].length) === targetEnd) {
          hitIndices.push(idx);
          break;
        }
        if (bm.index > targetStart) break;
      }
    } catch {
      /* 忽略不可独立编译分支 */
    }
  });

  if (hitIndices.length !== 1) {
    return [];
  }

  const branchIdx = hitIndices[0];
  const targetBranch = branches[branchIdx];
  const prev1 = pickCjkEdge(beforeCtx, true, 1);
  const prev2 = pickCjkEdge(beforeCtx, true, 2);
  const next1 = pickCjkEdge(afterCtx, false, 1);
  const next2 = pickCjkEdge(afterCtx, false, 2);

  const rebuild = (newBranch) => {
    const nextBranches = [...branches];
    nextBranches[branchIdx] = newBranch;
    const joined = nextBranches.join('|');
    return `/${wrapped ? `(${joined})` : joined}/${flags}`;
  };

  // 将前后顾追加到指定分支的合理位置（仅合并肯定字符类 [...]，排除否定字符类 [^...]）
  const addLookbehind = (branch, token) => {
    const escTok = escapeRegExp(token);
    const lbMatch = /^(\(\?<!)([^()]+)(\))([\s\S]*)$/.exec(branch);
    if (lbMatch) {
      const existing = lbMatch[2];
      if (/^\[(?!\^)[^\]]+\]$/.test(existing) && Array.from(token).length === 1) {
        return `${lbMatch[1]}[${existing.slice(1, -1)}${escTok}]${lbMatch[3]}${lbMatch[4]}`;
      }
      if (/^\[[^\]]+\]$/.test(existing)) {
        return `(?<!${escTok})${branch}`;
      }
      return `${lbMatch[1]}${existing}|${escTok}${lbMatch[3]}${lbMatch[4]}`;
    }
    return `(?<!${escTok})${branch}`;
  };

  const addLookahead = (branch, token) => {
    const escTok = escapeRegExp(token);
    const laMatch = /^([\s\S]*?)(\(\?!)([^()]+)(\))$/.exec(branch);
    if (laMatch) {
      const existing = laMatch[3];
      if (/^\[(?!\^)[^\]]+\]$/.test(existing) && Array.from(token).length === 1) {
        return `${laMatch[1]}${laMatch[2]}[${existing.slice(1, -1)}${escTok}]${laMatch[4]}`;
      }
      if (/^\[[^\]]+\]$/.test(existing)) {
        return `${branch}(?!${escTok})`;
      }
      return `${laMatch[1]}${laMatch[2]}${existing}|${escTok}${laMatch[4]}`;
    }
    return `${branch}(?!${escTok})`;
  };

  const suggestions = [];
  const seenRegex = new Set();
  const pushSuggestion = (id, label, desc, nextFindRegex) => {
    if (!nextFindRegex || nextFindRegex === ruleObj.findRegex || seenRegex.has(nextFindRegex)) return;
    seenRegex.add(nextFindRegex);
    suggestions.push({ id, label, desc, nextFindRegex });
  };

  // 策略 1：最窄整词双锚定保护（如 翠[玉]之塔 => 玉(?!(?<=翠玉)之塔)）
  if (prev1 && next2) {
    const escLeft = escapeRegExp(prev1 + matched);
    const escRight = escapeRegExp(next2);
    const condLookahead = `(?!(?<=${escLeft})${escRight})`;
    // 放在分支尾部所有 (?!...) 之前或直接挂到末尾
    const newBranch = `${targetBranch}${condLookahead}`;
    pushSuggestion(
      'exact-phrase',
      `最窄整词保护「${prev1}${matched}${next2}」`,
      `仅保护完整搭配“${prev1}${matched}${next2}”，其他含“${matched}”语境照常替换，零连带放过。`,
      rebuild(newBranch)
    );
  }

  // 策略 2：前缀排除（如 翠玉 => (?<!翠)玉）
  if (prev1) {
    const tok = prev2 && prev2.length > 1 ? prev2 : prev1;
    if (prev1) {
      pushSuggestion(
        'lookbehind-1',
        `前导排除「${prev1}${matched}」`,
        `只要前面是“${prev1}”就保留“${matched}”（${prev1}${matched}* 均不替换）。`,
        rebuild(addLookbehind(targetBranch, prev1))
      );
    }
    if (tok !== prev1) {
      pushSuggestion(
        'lookbehind-2',
        `双字前导排除「${tok}${matched}」`,
        `仅当前两字为“${tok}”时保留“${matched}”。`,
        rebuild(addLookbehind(targetBranch, tok))
      );
    }
  }

  // 策略 3：后缀排除（如 在下面 => 在下(?!面)）
  if (next1) {
    pushSuggestion(
      'lookahead-1',
      `后继排除「${matched}${next1}」`,
      `只要后面紧接“${next1}”就保留“${matched}”。`,
      rebuild(addLookahead(targetBranch, next1))
    );
    if (next2 && next2 !== next1) {
      pushSuggestion(
        'lookahead-2',
        `双字后继排除「${matched}${next2}」`,
        `仅当后两字为“${next2}”时保留“${matched}”。`,
        rebuild(addLookahead(targetBranch, next2))
      );
    }
  }

  return suggestions;
}

/**
 * 用模拟修改后的规则集运行 test-cases.json 全量回归及用户长文本回归。
 */
function simulatePatchVerification(repoDir, overridesMap, mistakenText, expectedFullText, options = {}) {
  const { pureRepo = false } = options;
  const casesPath = path.join(repoDir, 'test-cases.json');
  const baseCases = JSON.parse(fs.readFileSync(casesPath, 'utf8').replace(/^\uFEFF/, ''));

  let baseParsed;
  let cases;
  if (pureRepo) {
    const { parsed, jsonErrors } = loadRuleFiles(repoDir);
    if (jsonErrors.length > 0) {
      throw new Error(`存在无效规则 JSON: ${jsonErrors.map(e => e.file).join(', ')}`);
    }
    baseParsed = parsed;
    cases = baseCases;
  } else {
    const { effectiveParsed, store } = getEffectiveState(repoDir);
    baseParsed = effectiveParsed;
    cases = [...baseCases, ...(store.customCases || [])];
  }

  const patchedParsed = baseParsed.map(item => {
    const ov = overridesMap.get(item.file);
    if (!ov) return item;
    return {
      file: item.file,
      obj: {
        ...item.obj,
        findRegex: ov.findRegex ?? item.obj.findRegex,
        replaceString: ov.replaceString ?? item.obj.replaceString
      }
    };
  });

  const { errorsByFile, compiled } = validateRules(patchedParsed);
  const staticErrors = [];
  for (const [file, errs] of errorsByFile.entries()) {
    staticErrors.push({ file, errs });
  }

  const ruleMap = new Map(compiled.map(r => [r.file, r]));

  let pass = 0;
  let fail = 0;
  const failedCases = [];

  for (const [name, target, input, expected] of cases) {
    if (target === '__ALL__') {
      const fwd = applyPassOnce(compiled, input, false);
      const rev = applyPassOnce(compiled, input, true);
      if (fwd === expected && rev === expected) {
        pass++;
      } else {
        fail++;
        if (failedCases.length < 15) {
          failedCases.push({ name, input, expected, fwd, rev });
        }
      }
    } else {
      const runSingle = (f, s) => {
        const r = ruleMap.get(f);
        if (!r) return s;
        r.re.lastIndex = 0;
        return s.replace(r.re, r.obj.replaceString);
      };
      const actual = Array.isArray(target)
        ? target.reduce((acc, f) => runSingle(f, acc), input)
        : runSingle(target, input);
      if (actual === expected) {
        pass++;
      } else {
        fail++;
        if (failedCases.length < 15) {
          failedCases.push({ name, input, expected, actual });
        }
      }
    }
  }

  // 同时用“用户修改后的期望全文”测试一次，确保正常杀的词仍旧被杀、误杀不再出现
  let userTextCheck = null;
  if (typeof expectedFullText === 'string' && expectedFullText.length > 0) {
    const fullFwd = applyPassOnce(compiled, expectedFullText, false);
    const fullRev = applyPassOnce(compiled, expectedFullText, true);
    userTextCheck = {
      expected: expectedFullText,
      actualFwd: fullFwd,
      actualRev: fullRev,
      exactMatch: fullFwd === expectedFullText && fullRev === expectedFullText
    };
  }

  return {
    staticOk: staticErrors.length === 0,
    staticErrors,
    pass,
    fail,
    failedCases,
    userTextCheck,
    mistakenText
  };
}

/**
 * 主分析函数：输入（误杀文本, 用户修正后文本），自动拆解并精准溯源与生成修复建议。
 */
function analyzeMistakes(mistakenText, correctedText, repoDir) {
  const compiled = compileRepoRules(repoDir);
  const suspects = highlightSuspects(mistakenText, repoDir);
  const originalPrompts = scanAndSuggestOriginals(mistakenText, repoDir);

  // 情况 1：用户只填了误杀文本，尚未修改 correctedText，或两者完全相同 -> 进入正文抓取与原句反推
  if (!correctedText || correctedText === mistakenText) {
    const reverseMatches = [];
    for (const r of compiled) {
      const rep = r.obj.replaceString;
      if (rep && mistakenText.includes(rep)) {
        reverseMatches.push({
          file: r.file,
          scriptName: r.obj.scriptName,
          findRegex: r.obj.findRegex,
          replaceString: rep,
          hitType: 'replaceString-match'
        });
      }
    }
    return {
      mode: 'search-only',
      suspects,
      originalPrompts,
      hunks: [],
      reverseMatches
    };
  }

  // 情况 2：用户提供了修正文本 -> Diff 拆出每一处改动（支持正常杀混杂与双误杀）
  const hunks = computeCharHunks(mistakenText, correctedText);
  const analyzedHunks = [];

  for (const h of hunks) {
    const windowInput = `${h.ctxBefore}${h.newPart}${h.ctxAfter}`;
    const windowExpectedOld = `${h.ctxBefore}${h.oldPart}${h.ctxAfter}`;

    // 对“用户修正后片段”在全局规则中逐条执行，捕获是哪（几）条规则把它变成了误杀片段
    let cur = windowInput;
    let affectStart = h.ctxBefore.length;
    let affectEnd = cur.length - h.ctxAfter.length;
    const hitRules = [];
    for (const r of compiled) {
      r.re.lastIndex = 0;
      const matches = [];
      let m;
      while ((m = r.re.exec(cur)) !== null) {
        if (m[0].length === 0) {
          r.re.lastIndex++;
          continue;
        }
        matches.push({ index: m.index, text: m[0], end: m.index + m[0].length });
      }
      if (matches.length === 0) continue;

      r.re.lastIndex = 0;
      const next = cur.replace(r.re, r.obj.replaceString);
      if (next === cur) continue;

      const touchingMatches = [];
      let startShift = 0;
      let endShift = 0;

      for (const item of matches) {
        const delta = r.obj.replaceString.length - item.text.length;
        const touchesZeroGap = affectStart === affectEnd && item.index <= affectStart && item.end >= affectStart;
        const touchesSpan = affectStart < affectEnd && item.index < affectEnd && item.end > affectStart;

        if (touchesZeroGap || touchesSpan) {
          touchingMatches.push(item);
          endShift += delta;
        } else if (item.end <= affectStart) {
          startShift += delta;
          endShift += delta;
        }
      }

      for (const tm of touchingMatches) {
        const beforeCtx = cur.slice(0, tm.index);
        const afterCtx = cur.slice(tm.end);
        const suggestions = buildBranchPatchOptions(r.obj, tm.text, beforeCtx, afterCtx);
        const verifiedSuggestions = suggestions.map(sug => {
          const ov = new Map([[r.file, { findRegex: sug.nextFindRegex }]]);
          const sim = simulatePatchVerification(repoDir, ov, windowExpectedOld, windowInput);
          return {
            ...sug,
            regressionOk: sim.staticOk && sim.fail === 0 && (!sim.userTextCheck || sim.userTextCheck.exactMatch),
            pass: sim.pass,
            fail: sim.fail,
            staticErrors: sim.staticErrors,
            failedCases: sim.failedCases,
            windowCheck: sim.userTextCheck
          };
        });

        hitRules.push({
          file: r.file,
          scriptName: r.obj.scriptName,
          findRegex: r.obj.findRegex,
          replaceString: r.obj.replaceString,
          matchedText: tm.text,
          beforeCtx,
          afterCtx,
          suggestions: verifiedSuggestions
        });
      }

      affectStart += startShift;
      affectEnd += endShift;
      cur = next;
    }

    let fallbackCandidates = [];
    if (hitRules.length === 0) {
      for (const r of compiled) {
        const rep = r.obj.replaceString;
        if (rep && h.oldPart.includes(rep)) {
          fallbackCandidates.push({
            file: r.file,
            scriptName: r.obj.scriptName,
            findRegex: r.obj.findRegex,
            replaceString: rep
          });
        }
      }
    }

    analyzedHunks.push({
      ...h,
      reproducedOld: cur === windowExpectedOld,
      hitRules,
      fallbackCandidates
    });
  }

  return {
    mode: 'diff-repair',
    suspects,
    originalPrompts,
    hunks: analyzedHunks
  };
}

/**
 * 应用经过校验的正则修改：默认保存到本地覆盖存档 local-overrides.json（更新不丢失），
 * 也可传 mode='repo' 直接写回仓库文件并同步基线。
 */
function applyRuleFixes(repoDir, patches, options = {}) {
  const { addTestCases = [], mode = 'local', runSnapshot = true } = options;
  if (!Array.isArray(patches) || patches.length === 0) {
    throw new Error('patches 必须是非空数组');
  }
  const { effectiveParsed } = getEffectiveState(repoDir);
  const effectiveMap = new Map(effectiveParsed.map(p => [p.file, p.obj]));
  const overridesMap = new Map();

  for (const p of patches) {
    if (!p || typeof p !== 'object') {
      throw new Error('补丁项格式无效');
    }
    assertSafeRuleFileName(repoDir, p.file);
    const obj = effectiveMap.get(p.file);
    if (!obj) {
      throw new Error(`找不到有效规则: ${p.file}`);
    }
    overridesMap.set(p.file, {
      findRegex: p.findRegex ?? obj.findRegex,
      replaceString: p.replaceString ?? obj.replaceString
    });
  }

  // 先在内存跑全量静态校验与 1000+ 条回归测试（repo 模式额外按纯仓库基线校验）
  const sim = simulatePatchVerification(repoDir, overridesMap, null, null, { pureRepo: mode === 'repo' });
  if (!sim.staticOk || sim.fail > 0) {
    return {
      ok: false,
      reason: '静态校验或全量回归未通过，已拒绝写入',
      staticErrors: sim.staticErrors,
      failedCases: sim.failedCases,
      pass: sim.pass,
      fail: sim.fail
    };
  }

  let addedCaseCount = 0;

  if (mode === 'local') {
    for (const p of patches) {
      const ov = overridesMap.get(p.file);
      saveLocalOverride(repoDir, p.file, {
        findRegex: ov.findRegex,
        replaceString: ov.replaceString,
        note: p.note || '工作台误杀修复'
      });
    }
    if (addTestCases.length > 0) {
      const store = loadLocalStore(repoDir);
      const keys = new Set(store.customCases.map(c => JSON.stringify([c[1], c[2], c[3]])));
      for (const tc of addTestCases) {
        const k = JSON.stringify([tc[1], tc[2], tc[3]]);
        if (!keys.has(k)) {
          store.customCases.push(tc);
          keys.add(k);
          addedCaseCount++;
        }
      }
      saveLocalStore(repoDir, store);
    }
    return {
      ok: true,
      mode: 'local',
      updatedFiles: patches.map(p => p.file),
      addedCaseCount,
      pass: sim.pass + addedCaseCount,
      fail: 0
    };
  }

  // mode === 'repo'：作者维护模式，写回仓库文件并更新基线（失败全量原子回滚）
  const backups = new Map();
  const casesPath = path.join(repoDir, 'test-cases.json');

  try {
    for (const p of patches) {
      const filePath = assertSafeRuleFileName(repoDir, p.file);
      if (!fs.existsSync(filePath)) {
        throw new Error(`仓库中不存在规则文件: ${p.file}`);
      }
      const raw = fs.readFileSync(filePath, 'utf8');
      if (!backups.has(filePath)) backups.set(filePath, raw);
      const obj = JSON.parse(raw.replace(/^\uFEFF/, ''));
      const ov = overridesMap.get(p.file);
      obj.findRegex = ov.findRegex;
      obj.replaceString = ov.replaceString;
      fs.writeFileSync(filePath, JSON.stringify(obj, null, 4) + '\n', 'utf8');
    }

    if (addTestCases.length > 0) {
      const rawCases = fs.readFileSync(casesPath, 'utf8');
      backups.set(casesPath, rawCases);
      const cases = JSON.parse(rawCases.replace(/^\uFEFF/, ''));
      const existingKeys = new Set(cases.map(c => JSON.stringify([c[1], c[2], c[3]])));
      for (const tc of addTestCases) {
        const key = JSON.stringify([tc[1], tc[2], tc[3]]);
        if (!existingKeys.has(key)) {
          cases.push(tc);
          existingKeys.add(key);
          addedCaseCount++;
        }
      }
      if (addedCaseCount > 0) {
        fs.writeFileSync(casesPath, JSON.stringify(cases, null, 2) + '\n', 'utf8');
      }
    }

    if (runSnapshot) {
      const { execFileSync } = require('child_process');
      execFileSync(process.execPath, [path.join(repoDir, 'snapshot-rules.js')], {
        cwd: repoDir,
        stdio: 'pipe'
      });
    }
  } catch (err) {
    for (const [fp, content] of backups.entries()) {
      try { fs.writeFileSync(fp, content, 'utf8'); } catch { /* ignore */ }
    }
    throw new Error(`写回仓库或同步基线失败，已自动回滚所有文件: ${err.message}`);
  }

  return {
    ok: true,
    mode: 'repo',
    updatedFiles: patches.map(p => p.file),
    addedCaseCount,
    pass: sim.pass + addedCaseCount,
    fail: 0
  };
}

module.exports = {
  readCardFromBuffer,
  writeCardToBuffer,
  inspectCardBuffer,
  deployToCardBuffer,
  removeFromCardBuffer,
  backupFile,
  highlightSuspects,
  expandPatternToSamples,
  scanAndSuggestOriginals,
  computeCharHunks,
  splitTopLevelAlternatives,
  buildBranchPatchOptions,
  simulatePatchVerification,
  analyzeMistakes,
  applyRuleFixes
};
