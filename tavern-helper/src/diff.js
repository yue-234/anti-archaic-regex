// Patience / LCS 细粒度行内 Diff 引擎

function lcsDiffTokens(aTokens, bTokens) {
  const n = aTokens.length;
  const m = bTokens.length;
  if (n === 0 && m === 0) return [];
  if (n === 0) return [{ type: 'ins', text: bTokens.join('') }];
  if (m === 0) return [{ type: 'del', text: aTokens.join('') }];

  const stride = m + 1;
  const dp = new Int32Array((n + 1) * stride);
  for (let i = n - 1; i >= 0; i--) {
    const row = i * stride;
    const nextRow = (i + 1) * stride;
    for (let j = m - 1; j >= 0; j--) {
      if (aTokens[i] === bTokens[j]) {
        dp[row + j] = dp[nextRow + j + 1] + 1;
      } else {
        const down = dp[nextRow + j];
        const right = dp[row + j + 1];
        dp[row + j] = down >= right ? down : right;
      }
    }
  }

  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (aTokens[i] === bTokens[j]) {
      ops.push({ type: 'same', text: aTokens[i] });
      i++;
      j++;
    } else if (dp[(i + 1) * stride + j] >= dp[i * stride + j + 1]) {
      ops.push({ type: 'del', text: aTokens[i] });
      i++;
    } else {
      ops.push({ type: 'ins', text: bTokens[j] });
      j++;
    }
  }
  while (i < n) ops.push({ type: 'del', text: aTokens[i++] });
  while (j < m) ops.push({ type: 'ins', text: bTokens[j++] });
  return ops;
}

/**
 * Patience / 锚点分治 Diff：先用唯一公共 token 的 LIS 锚点切碎任意长度数组，
 * 再对极小差异区间做精确 LCS，彻底避免长文本退化为“全文删除 + 全文新增”。
 */
function patienceDiffTokens(aTokens, bTokens, depth = 0) {
  let aStart = 0;
  let aEnd = aTokens.length;
  let bStart = 0;
  let bEnd = bTokens.length;

  const head = [];
  while (aStart < aEnd && bStart < bEnd && aTokens[aStart] === bTokens[bStart]) {
    head.push({ type: 'same', text: aTokens[aStart] });
    aStart++;
    bStart++;
  }
  const tail = [];
  while (aStart < aEnd && bStart < bEnd && aTokens[aEnd - 1] === bTokens[bEnd - 1]) {
    tail.push({ type: 'same', text: aTokens[aEnd - 1] });
    aEnd--;
    bEnd--;
  }
  tail.reverse();

  const subA = aTokens.slice(aStart, aEnd);
  const subB = bTokens.slice(bStart, bEnd);
  if (subA.length === 0 && subB.length === 0) return [...head, ...tail];
  if (subA.length === 0) return [...head, { type: 'ins', text: subB.join('') }, ...tail];
  if (subB.length === 0) return [...head, { type: 'del', text: subA.join('') }, ...tail];

  if (subA.length * subB.length <= 40000) {
    return [...head, ...lcsDiffTokens(subA, subB), ...tail];
  }

  // 1. 寻找两边均恰好出现 1 次的唯一锚点，并求其 LIS
  const countA = new Map();
  const idxA = new Map();
  for (let i = 0; i < subA.length; i++) {
    const t = subA[i];
    countA.set(t, (countA.get(t) || 0) + 1);
    idxA.set(t, i);
  }
  const countB = new Map();
  const idxB = new Map();
  for (let j = 0; j < subB.length; j++) {
    const t = subB[j];
    countB.set(t, (countB.get(t) || 0) + 1);
    idxB.set(t, j);
  }

  const pairs = [];
  for (let i = 0; i < subA.length; i++) {
    const t = subA[i];
    if (countA.get(t) === 1 && countB.get(t) === 1) {
      pairs.push([i, idxB.get(t)]);
    }
  }

  let anchors = [];
  if (pairs.length > 0) {
    // O(K log K) 最长递增子序列（按 bIdx 递增）
    const piles = [];
    const pilePairIdx = [];
    const prevIdx = new Int32Array(pairs.length).fill(-1);
    for (let k = 0; k < pairs.length; k++) {
      const bPos = pairs[k][1];
      let lo = 0;
      let hi = piles.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (piles[mid] < bPos) lo = mid + 1;
        else hi = mid;
      }
      piles[lo] = bPos;
      pilePairIdx[lo] = k;
      if (lo > 0) prevIdx[k] = pilePairIdx[lo - 1];
    }
    let cur = pilePairIdx[pilePairIdx.length - 1];
    while (cur !== -1) {
      anchors.push(pairs[cur]);
      cur = prevIdx[cur];
    }
    anchors.reverse();
  } else if (depth < 12) {
    // 无唯一锚点时，在中段附近找一个公共 token 二分切开
    const posInB = new Map();
    for (let j = 0; j < subB.length; j++) {
      if (!posInB.has(subB[j])) posInB.set(subB[j], j);
    }
    const midA = subA.length >>> 1;
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < subA.length; i++) {
      const j = posInB.get(subA[i]);
      if (j !== undefined) {
        const dist = Math.abs(i - midA) + Math.abs(j - (subB.length >>> 1));
        if (dist < bestDist) {
          bestDist = dist;
          best = [i, j];
        }
      }
    }
    if (best) anchors = [best];
  }

  if (anchors.length === 0) {
    return [...head, { type: 'del', text: subA.join('') }, { type: 'ins', text: subB.join('') }, ...tail];
  }

  const midOut = [];
  let prevA = 0;
  let prevB = 0;
  for (const [ai, bj] of anchors) {
    if (ai > prevA || bj > prevB) {
      midOut.push(...patienceDiffTokens(subA.slice(prevA, ai), subB.slice(prevB, bj), depth + 1));
    }
    midOut.push({ type: 'same', text: subA[ai] });
    prevA = ai + 1;
    prevB = bj + 1;
  }
  if (prevA < subA.length || prevB < subB.length) {
    midOut.push(...patienceDiffTokens(subA.slice(prevA), subB.slice(prevB), depth + 1));
  }
  return [...head, ...midOut, ...tail];
}

function diffShortStrings(a, b) {
  if (a === b) return a ? [{ type: 'same', text: a }] : [];
  let prefix = 0;
  const minLen = Math.min(a.length, b.length);
  while (prefix < minLen && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < minLen - prefix && a[a.length - 1 - suffix] === b[b.length - 1 - suffix]) suffix++;

  const out = [];
  if (prefix > 0) out.push({ type: 'same', text: a.slice(0, prefix) });
  const midA = a.slice(prefix, a.length - suffix);
  const midB = b.slice(prefix, b.length - suffix);
  if (midA || midB) {
    if (midA.length * midB.length <= 40000) {
      out.push(...lcsDiffTokens([...midA], [...midB]));
    } else {
      // 超长段落按标点/标签/空白切分为子句后走 Patience 分治，再对真正有差异的短片段跑字符级 Diff
      const splitRe = /(<\/?[^>\n]+>|[。！？；，、：…\n\r\t ]+)/;
      const aParts = midA.split(splitRe).filter(Boolean);
      const bParts = midB.split(splitRe).filter(Boolean);
      const coarse = patienceDiffTokens(aParts, bParts);
      // 合并相邻同类 coarse 块，再对成对的 del+ins 下钻做字符级精确 Diff
      const mergedCoarse = [];
      for (const op of coarse) {
        if (!op.text) continue;
        const prev = mergedCoarse[mergedCoarse.length - 1];
        if (prev && prev.type === op.type) prev.text += op.text;
        else mergedCoarse.push({ type: op.type, text: op.text });
      }
      for (let k = 0; k < mergedCoarse.length; k++) {
        if (mergedCoarse[k].type === 'del' && mergedCoarse[k + 1] && mergedCoarse[k + 1].type === 'ins') {
          out.push(...patienceDiffTokens([...mergedCoarse[k].text], [...mergedCoarse[k + 1].text]));
          k++;
        } else {
          out.push(mergedCoarse[k]);
        }
      }
    }
  }
  if (suffix > 0) out.push({ type: 'same', text: a.slice(a.length - suffix) });
  return out;
}

/**
 * 计算 Git 风格内联红绿 Diff 分片（支持任意长度长文与多行 XML/HTML，绝不退化为全文红绿）。
 * 返回数组元素：{ type: 'same' | 'replace' | 'del' | 'ins', text?, oldText?, newText?, oldStart, oldEnd, newStart, newEnd }
 */
export function buildInlineDiffSegments(beforeText, afterText) {
  const a = String(beforeText ?? '');
  const b = String(afterText ?? '');
  if (a === b) {
    return a ? [{ type: 'same', text: a, oldStart: 0, oldEnd: a.length, newStart: 0, newEnd: b.length }] : [];
  }

  // 先按行做 Patience 分治对齐（无论是否增删换行，未改动行瞬间精准跳过）
  const splitLinesKeep = s => {
    const arr = s.split('\n');
    return arr.map((line, i) => (i < arr.length - 1 ? line + '\n' : line));
  };
  const lineOps = patienceDiffTokens(splitLinesKeep(a), splitLinesKeep(b));
  const mergedLineOps = [];
  for (const op of lineOps) {
    if (!op.text) continue;
    const prev = mergedLineOps[mergedLineOps.length - 1];
    if (prev && prev.type === op.type) prev.text += op.text;
    else mergedLineOps.push({ type: op.type, text: op.text });
  }

  const rawOps = [];
  for (let i = 0; i < mergedLineOps.length; i++) {
    const cur = mergedLineOps[i];
    if (cur.type === 'del' && mergedLineOps[i + 1] && mergedLineOps[i + 1].type === 'ins') {
      rawOps.push(...diffShortStrings(cur.text, mergedLineOps[i + 1].text));
      i++;
    } else {
      rawOps.push(cur);
    }
  }

  // 合并相邻同类操作
  const coalesced = [];
  for (const op of rawOps) {
    if (!op.text) continue;
    const prev = coalesced[coalesced.length - 1];
    if (prev && prev.type === op.type) {
      prev.text += op.text;
    } else {
      coalesced.push({ type: op.type, text: op.text });
    }
  }

  // 中文词级微合并：仅把“识海→意识 / 术法→法术”这类独立被单字拆碎的 swap 合并，绝不粘连两处各自完整的替换（如“我归时正逢→我回来时正好遇到”）
  const normalized = [];
  for (let i = 0; i < coalesced.length; i++) {
    const prevOp = coalesced[i - 1];
    const aOp = coalesced[i];
    const bOp = coalesced[i + 1];
    const cOp = coalesced[i + 2];
    const nextOp = coalesced[i + 3];
    const isPairedBoundary =
      (aOp.type === 'ins' && prevOp && prevOp.type === 'del') ||
      (cOp && cOp.type === 'del' && nextOp && nextOp.type === 'ins');
    if (
      !isPairedBoundary &&
      bOp &&
      cOp &&
      bOp.type === 'same' &&
      bOp.text.length === 1 &&
      !/[\s，。！？；：、,.!?;:()（）\[\]【】<>《》"“”'‘’]/.test(bOp.text) &&
      ((aOp.type === 'del' && cOp.type === 'ins') || (aOp.type === 'ins' && cOp.type === 'del'))
    ) {
      const oldText = aOp.type === 'del' ? aOp.text + bOp.text : bOp.text + cOp.text;
      const newText = aOp.type === 'ins' ? aOp.text + bOp.text : bOp.text + cOp.text;
      normalized.push({ type: 'del', text: oldText });
      normalized.push({ type: 'ins', text: newText });
      i += 2;
      continue;
    }
    normalized.push(aOp);
  }

  // 二次合并可能相邻的同类 del/ins
  const finalOps = [];
  for (const op of normalized) {
    const prev = finalOps[finalOps.length - 1];
    if (prev && prev.type === op.type) prev.text += op.text;
    else finalOps.push({ type: op.type, text: op.text });
  }

  const segments = [];
  let oldPos = 0;
  let newPos = 0;
  for (let i = 0; i < finalOps.length; i++) {
    const cur = finalOps[i];
    if (cur.type === 'same') {
      const len = cur.text.length;
      segments.push({ type: 'same', text: cur.text, oldStart: oldPos, oldEnd: oldPos + len, newStart: newPos, newEnd: newPos + len });
      oldPos += len;
      newPos += len;
    } else if (cur.type === 'del' && finalOps[i + 1] && finalOps[i + 1].type === 'ins') {
      const next = finalOps[i + 1];
      segments.push({
        type: 'replace',
        oldText: cur.text,
        newText: next.text,
        oldStart: oldPos,
        oldEnd: oldPos + cur.text.length,
        newStart: newPos,
        newEnd: newPos + next.text.length
      });
      oldPos += cur.text.length;
      newPos += next.text.length;
      i++;
    } else if (cur.type === 'ins' && finalOps[i + 1] && finalOps[i + 1].type === 'del') {
      const next = finalOps[i + 1];
      segments.push({
        type: 'replace',
        oldText: next.text,
        newText: cur.text,
        oldStart: oldPos,
        oldEnd: oldPos + next.text.length,
        newStart: newPos,
        newEnd: newPos + cur.text.length
      });
      oldPos += next.text.length;
      newPos += cur.text.length;
      i++;
    } else if (cur.type === 'del') {
      segments.push({
        type: 'del',
        oldText: cur.text,
        newText: '',
        oldStart: oldPos,
        oldEnd: oldPos + cur.text.length,
        newStart: newPos,
        newEnd: newPos
      });
      oldPos += cur.text.length;
    } else if (cur.type === 'ins') {
      segments.push({
        type: 'ins',
        oldText: '',
        newText: cur.text,
        oldStart: oldPos,
        oldEnd: oldPos,
        newStart: newPos,
        newEnd: newPos + cur.text.length
      });
      newPos += cur.text.length;
    }
  }
  return segments;
}

