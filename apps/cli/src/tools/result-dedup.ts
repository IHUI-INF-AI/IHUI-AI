// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 只读工具结果的重复检测与引用化（第四十九轮）。
 *
 * 立因：读同一份文件三遍是真实会话里最常见的浪费。第一次读的信封已经把正文落盘、
 * 上下文里只剩预览；第二次读同一份文件，输出逐字节一致，却又落一份新产物、再占一遍
 * 预算。模型没有"我刚才读过"的可靠记忆（尤其在压缩之后），于是它会一直重读 ——
 * 这不是模型的错，是系统没给它一条"内容没变"的确定答复。
 *
 * 判据（三层，缺一层就不折叠）：
 *  1) **只对幂等只读工具**：写类工具的"相同输出"不代表相同状态（时间戳、计数器都会骗人）；
 *  2) **输出逐字节一致才折叠**：差一个字符就是不同内容，绝不按"看起来像"折叠；
 *  3) **必须有一份可随时取回的产物**：第一次那次已落盘、路径还在有效期内，才允许
 *     把正文换成一句引用。没有产物就没有折叠 —— 折叠了模型就再也看不到原文。
 *
 * 第三条是这一层与"去重"的分别：内容能取回才算引用，不能取回就是丢数据。
 */

import crypto from 'node:crypto';

/** 可折叠的工具白名单：只读、结果由参数唯一决定（同参数 ⇒ 同结果） */
export const DEDUP_ELIGIBLE_TOOLS: readonly string[] = Object.freeze([
  'read_file',
  'grep',
  'glob',
  'list_dir',
  'git_status',
  'git_diff',
]);

/** 每条记录占多少字符上限（防指纹表自己变内存黑洞） */
export const DEDUP_DEFAULT_CAPACITY = 200;

export interface DedupProbeInput {
  toolName: string;
  args: Record<string, unknown>;
  output: string;
  ok: boolean;
  turn: number;
}

export interface DedupCommitInput extends DedupProbeInput {
  /** 本次落盘的产物相对路径（能直接喂 read_file） */
  artifactPath: string;
  chars: number;
  lines: number;
}

export type DedupProbe =
  | {
      hit: false;
      reason: 'ineligible' | 'failed' | 'empty' | 'first' | 'changed' | 'no-artifact';
      /** reason='changed' 时给出上一次的产物路径：差集视图要回读它才不会少给内容 */
      previousArtifactPath?: string;
      /** reason='changed' 时给出上一次首次登记的轮次：差集文案要写"相对第几轮" */
      previousFirstTurn?: number;
    }
  | {
      hit: true;
      note: string;
      artifactPath: string;
      chars: number;
      lines: number;
      firstTurn: number;
      times: number;
      savedChars: number;
    };

interface DedupRecord {
  key: string;
  hash: string;
  artifactPath: string;
  chars: number;
  lines: number;
  firstTurn: number;
  times: number;
  savedChars: number;
}

export interface DedupStats {
  records: number;
  hits: number;
  savedChars: number;
  eligibleTools: number;
}

/** 稳定指纹：参数按键排序、跳过 undefined，只取标量与标量数组（嵌套对象走 JSON 原文） */
export function fingerprintArgs(args: Record<string, unknown>): string {
  const keys = Object.keys(args ?? {}).sort();
  const parts: string[] = [];
  for (const key of keys) {
    const value = args[key];
    if (value === undefined) continue;
    parts.push(`${key}=${stableScalar(value)}`);
  }
  return parts.join('&');
}

function stableScalar(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value) && value.every((item) => ['string', 'number', 'boolean'].includes(typeof item))) {
    return `[${value.join(',')}]`;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return '[unserializable]';
  }
}

/** 内容哈希：sha1 前 16 位 + 长度（长度放进去，让"截断后的同前缀"不可能撞上） */
export function hashOutput(output: string): string {
  const digest = crypto.createHash('sha1').update(output, 'utf8').digest('hex').slice(0, 16);
  return `${digest}:${output.length}`;
}

function buildKey(toolName: string, args: Record<string, unknown>): string {
  return `${toolName}::${fingerprintArgs(args)}`;
}

function repeatNote(opts: {
  toolName: string;
  args: Record<string, unknown>;
  record: DedupRecord;
  turn: number;
}): string {
  const { record, toolName, args, turn } = opts;
  const argLine = fingerprintArgs(args);
  return [
    `[结果复用] 本次 ${toolName}${argLine ? `(${argLine})` : ''} 的输出与第 ${record.firstTurn} 轮逐字节一致`,
    `（${record.chars} 字符 / ${record.lines} 行，累计第 ${record.times} 次相同结果，本轮第 ${turn} 轮）。`,
    `正文没有再次进入上下文。要重看内容请直接读上次的产物: ${record.artifactPath}`,
    '（用 read_file 带 offset/limit 分块读，不要重复执行原工具）；文件一旦被改动，同样的调用就不会再命中这条复用。',
  ].join('');
}

/**
 * 会话级去重表。刻意不是全局单例：一台机器可能同时跑多个会话，指纹互不可见。
 */
export class ReadResultDedup {
  private readonly capacity: number;
  private readonly records = new Map<string, DedupRecord>();
  private hits = 0;
  private savedChars = 0;

  constructor(capacity: number = DEDUP_DEFAULT_CAPACITY) {
    this.capacity = Math.max(1, capacity);
  }

  /** 判定这次调用要不要折叠；不改表（真正的登记在 commit） */
  probe(input: DedupProbeInput): DedupProbe {
    if (!DEDUP_ELIGIBLE_TOOLS.includes(input.toolName)) return { hit: false, reason: 'ineligible' };
    if (!input.ok) return { hit: false, reason: 'failed' };
    const output = typeof input.output === 'string' ? input.output : '';
    if (output.length === 0) return { hit: false, reason: 'empty' };

    const key = buildKey(input.toolName, input.args);
    const hash = hashOutput(output);
    const previous = this.records.get(key);
    if (!previous) return { hit: false, reason: 'first' };
    if (previous.hash !== hash) {
      return {
        hit: false,
        reason: 'changed',
        previousArtifactPath: previous.artifactPath,
        previousFirstTurn: previous.firstTurn,
      };
    }
    if (!previous.artifactPath) return { hit: false, reason: 'no-artifact' };

    // LRU：命中即移到队尾
    this.records.delete(key);
    previous.times += 1;
    this.records.set(key, previous);

    this.hits += 1;
    this.savedChars += previous.chars;

    return {
      hit: true,
      note: repeatNote({ toolName: input.toolName, args: input.args, record: previous, turn: input.turn }),
      artifactPath: previous.artifactPath,
      chars: previous.chars,
      lines: previous.lines,
      firstTurn: previous.firstTurn,
      times: previous.times,
      savedChars: previous.chars,
    };
  }

  /** 登记本次（未命中或首次时调用）。同键的旧记录被覆盖 —— 内容变了就该覆盖。 */
  commit(input: DedupCommitInput): void {
    if (!DEDUP_ELIGIBLE_TOOLS.includes(input.toolName)) return;
    if (!input.ok) return;
    const output = typeof input.output === 'string' ? input.output : '';
    if (output.length === 0) return;
    if (!input.artifactPath) return;

    const key = buildKey(input.toolName, input.args);
    this.records.delete(key);
    this.records.set(key, {
      key,
      hash: hashOutput(output),
      artifactPath: input.artifactPath,
      chars: input.chars,
      lines: input.lines,
      firstTurn: input.turn,
      times: 1,
      savedChars: 0,
    });

    while (this.records.size > this.capacity) {
      const oldest = this.records.keys().next();
      if (oldest.done) break;
      this.records.delete(oldest.value);
    }
  }

  stats(): DedupStats {
    return {
      records: this.records.size,
      hits: this.hits,
      savedChars: this.savedChars,
      eligibleTools: DEDUP_ELIGIBLE_TOOLS.length,
    };
  }

  /** 测试与诊断用：清空 */
  reset(): void {
    this.records.clear();
    this.hits = 0;
    this.savedChars = 0;
  }
}

/** 一行读数 */
export function formatDedupStats(stats: DedupStats): string {
  return `[结果复用] 记录 ${stats.records} 条 ｜ 命中 ${stats.hits} 次 ｜ 省下 ${stats.savedChars} 字符 ｜ 白名单 ${stats.eligibleTools} 枚工具`;
}
