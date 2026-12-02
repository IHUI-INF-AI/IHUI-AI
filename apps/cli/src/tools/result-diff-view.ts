// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs';
import path from 'node:path';

/**
 * 结果差集视图（第五十轮）—— 把上一轮明确留下的边界收掉。
 *
 * 第四十九轮的复用只认"整段逐字节一致"。真实会话里更常见的是**部分重叠**：
 * 同一个 `grep` 隔几轮再跑一次，结果里 199 行没变、新增 12 行、消失 3 行。
 * 上一轮遇到这种情形只能全量返回 —— 省不下那 199 行。
 *
 * 这一层补的是中间那档：**给差集，不给全量，但保证"消失"的部分如实写出**。
 *
 * 三条判据（都是"宁可不用"的方向）：
 *  1) 按**行多重集**比较，不按位置逐行比 —— 结果集的顺序会变（新增文件插在中间），
 *     逐行 diff 会把下面所有行都判成"变"，假差集比全量还长；
 *  2) 只有"变化量不超过未变量"时才用差集。变化过半时差集本身比原文更长，
 *     这时候给差集是自欺；
 *  3) 消失的行**必须列出**（不是只给计数）。消失意味着它真的不在了，
 *     模型据此判断"某个文件被删/某条匹配没了"，只给"消失 3 行"等于让它猜。
 */

/** 单侧最多展开多少行给模型看（其余只计数） */
export const DIFF_VIEW_MAX_MATERIALIZE = 500;
/** 渲染时每侧最多列几条 */
export const DIFF_VIEW_RENDER_LIMIT = 20;

export interface DiffLineEntry {
  text: string;
  /** 该文本在差集里出现的次数（重复行合并成一条） */
  times: number;
}

export interface LineDiff {
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
  /** 按当前文本中的出现顺序，最多 materialize 条 */
  added: DiffLineEntry[];
  /** 按旧文本中的出现顺序，最多 materialize 条 */
  removed: DiffLineEntry[];
}

function splitLines(text: string): string[] {
  if (text === '') return [];
  return text.split('\n');
}

function countByLine(lines: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const line of lines) counts.set(line, (counts.get(line) ?? 0) + 1);
  return counts;
}

/** 按行多重集求差：顺序变化不算变化，重复行按次数算 */
export function diffLineSets(
  previous: string,
  current: string,
  materializeLimit: number = DIFF_VIEW_MAX_MATERIALIZE,
): LineDiff {
  const prevLines = splitLines(previous);
  const currLines = splitLines(current);
  const prevCounts = countByLine(prevLines);
  const currCounts = countByLine(currLines);

  // 净增：当前比之前多出来的份数
  const surplus: Map<string, number> = new Map();
  for (const [line, count] of currCounts) {
    const had = prevCounts.get(line) ?? 0;
    if (count > had) surplus.set(line, count - had);
  }
  // 净消：之前比当前多出来的份数
  const deficit: Map<string, number> = new Map();
  for (const [line, count] of prevCounts) {
    const now = currCounts.get(line) ?? 0;
    if (count > now) deficit.set(line, count - now);
  }

  let addedCount = 0;
  const added: DiffLineEntry[] = [];
  for (const line of currLines) {
    const left = surplus.get(line) ?? 0;
    if (left <= 0) continue;
    surplus.set(line, left - 1);
    addedCount += 1;
    if (added.length < materializeLimit) pushEntry(added, line);
  }

  let removedCount = 0;
  const removed: DiffLineEntry[] = [];
  for (const line of prevLines) {
    const left = deficit.get(line) ?? 0;
    if (left <= 0) continue;
    deficit.set(line, left - 1);
    removedCount += 1;
    if (removed.length < materializeLimit) pushEntry(removed, line);
  }

  return {
    addedCount,
    removedCount,
    unchangedCount: Math.max(0, currLines.length - addedCount),
    added,
    removed,
  };
}

/** 同一文本连续出现时合并成一条（times 累加），渲染才不会刷屏 */
function pushEntry(target: DiffLineEntry[], line: string): void {
  const last = target[target.length - 1];
  if (last && last.text === line) {
    last.times += 1;
    return;
  }
  target.push({ text: line, times: 1 });
}

/**
 * 差集值不值得用。变化量不超过未变量才用 —— 变化过半时差集比原文还长。
 * 变化量为 0 也不走这里（那是上一层的"完全一致"，走引用）。
 */
export function shouldUseDiffView(diff: LineDiff): boolean {
  const churn = diff.addedCount + diff.removedCount;
  if (churn === 0) return false;
  if (diff.unchangedCount === 0) return false;
  return churn <= diff.unchangedCount;
}

export interface DiffViewRenderInput {
  toolName: string;
  argLine: string;
  diff: LineDiff;
  turn: number;
  firstTurn: number;
  /** 本次结果落盘的产物路径（可直接 read_file） */
  artifactPath: string;
  renderLimit?: number;
}

/** 渲染差集正文（模型读到的东西） */
export function renderDiffView(input: DiffViewRenderInput): string {
  const limit = input.renderLimit ?? DIFF_VIEW_RENDER_LIMIT;
  const { diff } = input;
  const lines: string[] = [];

  lines.push(
    `[结果差集] 本次 ${input.toolName}${input.argLine ? `(${input.argLine})` : ''} 相对第 ${input.firstTurn} 轮（本轮第 ${input.turn} 轮）: ` +
      `新增 ${diff.addedCount} 行、消失 ${diff.removedCount} 行，其余 ${diff.unchangedCount} 行逐字节未变。`,
  );

  if (diff.addedCount > 0) {
    lines.push(`新增（列前 ${Math.min(diff.addedCount, limit)} 条，共 ${diff.addedCount} 行）:`);
    for (const entry of diff.added.slice(0, limit)) {
      lines.push(`+ ${entry.text}${entry.times > 1 ? `  (×${entry.times})` : ''}`);
    }
    if (diff.addedCount > Math.min(diff.addedCount, limit)) {
      lines.push(`… 另有 ${diff.addedCount - Math.min(diff.addedCount, limit)} 行未列出`);
    }
  }

  if (diff.removedCount > 0) {
    lines.push(`消失（列前 ${Math.min(diff.removedCount, limit)} 条，共 ${diff.removedCount} 行）:`);
    for (const entry of diff.removed.slice(0, limit)) {
      lines.push(`- ${entry.text}${entry.times > 1 ? `  (×${entry.times})` : ''}`);
    }
    if (diff.removedCount > Math.min(diff.removedCount, limit)) {
      lines.push(`… 另有 ${diff.removedCount - Math.min(diff.removedCount, limit)} 行未列出`);
    }
  }

  lines.push(`未变部分不再重复。完整原文: ${input.artifactPath}（用 read_file 带 offset/limit 读）。`);
  lines.push('参数或源文件一旦变化，同样的调用就不会再走差集。');
  return lines.join('\n');
}

/** 一行读数 */
export function formatDiffViewLine(diff: LineDiff, used: boolean): string {
  return `[结果差集] 新增 ${diff.addedCount} / 消失 ${diff.removedCount} / 未变 ${diff.unchangedCount} ｜ ${used ? '采用差集' : '退回全量'}`;
}

/** 读上一次产物文本的字节上限：差集只是省上下文的手段，不值得为它读一个巨型文件 */
export const DIFF_VIEW_MAX_ARTIFACT_BYTES = 5 * 1024 * 1024;

/**
 * 读上一次的产物原文（算差集用）。
 *
 * 三条硬边界，任何一条不满足就返回 null（调用方退回全量，绝不因为差集失败而少给内容）：
 *  - 路径必须落在工作区内（`..` 穿越与绝对路径跳出都拒）；
 *  - 必须是普通文件（目录、设备文件一律拒）；
 *  - 超过 5MB 不读。
 */
export function readPriorArtifact(
  workspacePath: string,
  relativePath: string,
  maxBytes: number = DIFF_VIEW_MAX_ARTIFACT_BYTES,
  io: {
    resolve?: (from: string, to: string) => string;
    sep?: string;
    statSync?: (target: string) => { isFile(): boolean; size: number };
    readFileSync?: (target: string) => string;
  } = {},
): string | null {
  if (typeof relativePath !== 'string' || relativePath.length === 0) return null;
  if (relativePath.includes('\0')) return null;
  try {
    const resolve = io.resolve ?? ((from: string, to: string) => path.resolve(from, to));
    const sep = io.sep ?? path.sep;
    const statSync = io.statSync ?? ((target: string) => fs.statSync(target));
    const readFileSync = io.readFileSync ?? ((target: string) => fs.readFileSync(target, 'utf8'));

    const root = resolve(workspacePath, '.');
    const target = resolve(root, relativePath);
    if (target !== root && !target.startsWith(root + sep)) return null;
    const stat = statSync(target);
    if (!stat.isFile()) return null;
    if (stat.size > maxBytes) return null;
    return readFileSync(target);
  } catch {
    return null;
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
