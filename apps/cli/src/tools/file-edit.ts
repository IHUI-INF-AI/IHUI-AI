// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 文件编辑工具集 — write_file / edit_file / delete_file。
 *
 * 灵感来源:参考行业 Agent 框架的 tools crate 设计,融合 openai/codex 的 apply_patch。
 * 简化策略(做减法):
 *   - write_file: 全量写入(创建或覆盖)
 *   - edit_file: search-and-replace 块(遵循统一工程规范)
 *   - delete_file: 删除文件
 *   - 所有写操作接入 checkpoints(编辑前自动快照)+ hooks(preToolCall/postToolCall)
 *   - 读后写校验(write_file / edit_file):覆盖已存在文件前,该文件必须在本会话
 *     被 read_file 读过(或由本工具刚写过)且此后未被外部改动;新建文件不要求先读。
 *
 * search-and-replace 格式:
 *   <<<<<<< SEARCH
 *   原始文本(精确匹配)
 *   =======
 *   替换文本
 *   >>>>>>> REPLACE
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { type Tool, type ToolResult, type ToolContext, checkPathWritePermission } from './index.js';
import { deleteFileOnToolHost, writeFileOnToolHost } from '../sandbox/tool-host.js';
import { seekSequence, type MatchLevel } from './seek-sequence.js';
import { locateSymbol, reindentBlock, type SymbolBlock } from './symbol-locate.js';
import { checkStructure, formatStructureIssues, isStructureGatedPath } from './structure-check.js';
import type { CheckpointManager } from '../checkpoints/index.js';
import type { HunkTracker } from '../checkpoints/hunk-tracker.js';
import {
  assertSingleFileDeleteAllowed,
  createBatchEditTools,
  // 删除保护链端内腿(goal-b49 W1-①):单文件删除同样先过护栏判定、再进回收站
  recycleDeleteSingleFile,
} from './file-batch-edit.js';
import {
  AtomicReplaceFailedError,
  captureWriteBaseline,
  commitAtomicWrite,
  SymlinkTargetError,
  WriteConflictError,
} from '../util/atomic-write.js';
import { withMissingFileSuggestion } from '../util/file-suggest.js';
import {
  createReadFileStateKey,
  getReadFileStateMap,
  isCachedReadFresh,
  statFingerprint,
} from './read-file-state.js';

/**
 * 落盘失败 → ToolResult 的归一出口。
 *
 * 三类失败都必须**报得能被自修**:它们都不是"重试一次就好",而是"你手上那份内容已经不是磁盘上那份了"。
 * `errorType` 用稳定字面量,不依赖错误文本做流程判断(调用方/retry 判据都读它)。
 */
function writeFailure(e: unknown): ToolResult | null {
  if (
    e instanceof WriteConflictError ||
    e instanceof SymlinkTargetError ||
    e instanceof AtomicReplaceFailedError
  ) {
    return { success: false, output: '', error: e.message, errorType: e.code };
  }
  return null;
}

export interface EditToolContext extends ToolContext {
  checkpoints?: CheckpointManager;
  /** HunkTracker(可选,启用后记录每次改动的行范围归属 + 写入前检测冲突) */
  hunkTracker?: HunkTracker;
  /** 发起改动的 agent 标识(默认 'main',subagent 传入 subagentId) */
  agentId?: string;
}

/** 计算改动行范围(1-based, inclusive),用于 hunkTracker 记录与冲突检测 */
function computeChangedRange(original: string, modified: string): { startLine: number; endLine: number } {
  const orig = original.split('\n');
  const mod = modified.split('\n');
  if (orig.length === 0 && mod.length === 0) return { startLine: 1, endLine: 1 };
  if (orig.length === 0) return { startLine: 1, endLine: Math.max(1, mod.length) };
  let start = 0;
  while (start < orig.length && start < mod.length && orig[start] === mod[start]) start++;
  let endO = orig.length - 1;
  let endM = mod.length - 1;
  while (endO >= start && endM >= start && orig[endO] === mod[endM]) {
    endO--;
    endM--;
  }
  const startLine = start + 1;
  const endLine = Math.max(startLine, endM + 1);
  return { startLine, endLine };
}

/** 写入前检测冲突(若 hunkTracker 已注入),有冲突 console.warn 不阻塞 */
function warnConflictIfAny(ctx: EditToolContext, abs: string, startLine: number, endLine: number): void {
  if (!ctx.hunkTracker) return;
  try {
    const conflicts = ctx.hunkTracker.detectConflict(abs, startLine, endLine, ctx.agentId ?? 'main');
    if (conflicts.length > 0) {
      const summary = conflicts
        .map((c) => `[${c.source}${c.agentId ? `:${c.agentId}` : ''}] L${c.startLine}-${c.endLine}`)
        .join(', ');
      console.warn(`[hunk-tracker] 检测到 ${conflicts.length} 处冲突 (${abs}): ${summary}`);
    }
  } catch {
    // 冲突检测失败不阻塞编辑
  }
}

/** 写入成功后记录 hunk(若 hunkTracker 已注入) */
function recordHunk(ctx: EditToolContext, abs: string, startLine: number, endLine: number, content?: string): void {
  if (!ctx.hunkTracker) return;
  try {
    ctx.hunkTracker.recordAgentChange(abs, startLine, endLine, ctx.agentId ?? 'main', content);
  } catch {
    // 记录失败不阻塞编辑
  }
}

export function resolvePath(ctx: ToolContext, filePath: string): string {
  return path.isAbsolute(filePath) ? filePath : path.resolve(ctx.workspacePath, filePath);
}

/** 读后写校验的稳定错误码(调用方/重试判据读 errorType,不读中文短句) */
type ReadBeforeWriteErrorCode = 'file_not_read' | 'file_stale_read';

interface ReadGuardRejection {
  error: string;
  errorType: ReadBeforeWriteErrorCode;
}

/**
 * 「读后写」校验(对齐上游 write.ts:278-332 / edit.ts:200 的 FILE_NOT_READ + stale 两档)。
 *
 * 判据只读 ToolContext 上的已读状态(read-file-state.ts 的 WeakMap,与 file_unchanged
 * 短路同源),四态:
 *   - 目标不存在 ⇒ 放行(新建文件,没有"旧内容"可覆盖);
 *   - 有状态且 mtime+size 与磁盘一致 ⇒ 放行;
 *   - 一条状态都没有 ⇒ file_not_read:模型没看过该文件,写进去的是什么它自己都不知道;
 *   - 有状态但已不新鲜 ⇒ file_stale_read:读后被外部改过,或只读过被截断的部分视图。
 *
 * 与落盘前 CAS 的分工:commitAtomicWrite 的逐字节复核防"校验与落盘之间"的微秒级并发,
 * 本校验防"模型写的是旧内容"——两件事,缺一不可(上游同样两档并存)。
 */
function checkReadBeforeWrite(ctx: ToolContext, abs: string, filePath: string): ReadGuardRejection | null {
  let stat: fs.Stats;
  try {
    stat = fs.statSync(abs);
  } catch {
    return null; // 不存在 = 新建,不要求先读
  }
  if (!stat.isFile()) return null; // 目录等交给后续落盘路径报错
  const fingerprint = statFingerprint(stat);
  let sawEntry = false;
  for (const entry of getReadFileStateMap(ctx).values()) {
    if (entry.path !== abs) continue;
    sawEntry = true;
    if (isCachedReadFresh(entry, fingerprint)) return null;
  }
  if (!sawEntry) {
    return {
      errorType: 'file_not_read',
      error:
        `FILE_NOT_READ: 未读取 ${filePath} 的当前内容,拒绝写入。` +
        '请先 read_file 该路径确认现状后再写,避免用旧内容覆盖磁盘上的当前版本。',
    };
  }
  return {
    errorType: 'file_stale_read',
    error: `FILE_STALE_READ: ${filePath} 在读取后已被改动(或只读到部分视图),请重新 read_file 后再写。`,
  };
}

/**
 * 工具自身成功写入后登记状态:内容由本次写入确定,后续 write/edit 不必再读一遍。
 * 登记失败不阻塞写入 —— 失效方向是"下一次多要一次 read_file",不是放行。
 */
function recordWriteState(ctx: ToolContext, abs: string): void {
  try {
    const stat = fs.statSync(abs);
    getReadFileStateMap(ctx).set(createReadFileStateKey(abs), {
      path: abs,
      isPartialView: false,
      mtimeMs: stat.mtimeMs,
      sizeBytes: stat.size,
      recordedAt: Date.now(),
      writtenByTool: true,
    });
  } catch {
    // 记录失败不阻塞写入
  }
}

function snapshotBeforeEdit(ctx: EditToolContext, files: string[], reason: string): string {
  if (!ctx.checkpoints) return '';
  try {
    ctx.checkpoints.snapshotSync(files, reason);
    return '';
  } catch (err) {
    const detail = errorMessage(err);
    return `\n自动检查点没有拍成: ${detail}`;
  }
}

/** 计算简化 unified diff(公共前缀/后缀法,零依赖) */
export function computeUnifiedDiff(original: string, modified: string, filePath: string): string {
  const orig = original.split('\n');
  const mod = modified.split('\n');
  let start = 0;
  while (start < orig.length && start < mod.length && orig[start] === mod[start]) start++;
  let endO = orig.length - 1;
  let endM = mod.length - 1;
  while (endO >= start && endM >= start && orig[endO] === mod[endM]) {
    endO--;
    endM--;
  }
  const removed = orig.slice(start, endO + 1);
  const added = mod.slice(start, endM + 1);
  if (removed.length === 0 && added.length === 0) return '';
  const lines: string[] = [`@@ -${start + 1},${removed.length} +${start + 1},${added.length} @@`];
  for (const l of removed) lines.push(`-${l}`);
  for (const l of added) lines.push(`+${l}`);
  const header = `\n--- a/${filePath}\n+++ b/${filePath}\n`;
  if (lines.length > 200) {
    return header + lines.slice(0, 200).join('\n') + '\n...(diff 超过 200 行,截断)';
  }
  return header + lines.join('\n');
}

/**
 * 派单会话「写即入库」—— IHUI_AUTO_LAND=1 时生效。
 *
 * 立因（2026-12-12 实测）：本机多条腿共用一个工作树，任一条做
 * `git stash` / `checkout` / `reset`，其它腿**未入库**的改动会在几十秒内消失。
 * 实测模型新建的整份组件在跑 tsc 的 37 秒里被抹掉，父件同时被还原到 HEAD
 * ⇒ 未入库 = 不存在。
 *
 * 所以 write_file / edit_file 成功后立刻把它入库（只入库、不推送）。
 * 失败不阻塞写入结果，只把原因附在输出里，让模型自己看得见。
 *
 * 注：本函数曾被并发腿整段抹掉过一次（HEAD 里 0 处出现、559aa0c6ca 里 3 处），
 * 导致 IHUI_AUTO_LAND=1 长期空转。恢复时保持最小侵入：只加定义与调用，不动既有写入路径。
 */
function autoLandAfterWrite(relPath: string, ctx: EditToolContext): string {
  if (process.env.IHUI_AUTO_LAND !== '1') return '';
  try {
    const root = (ctx as { workspaceRoot?: string }).workspaceRoot ?? process.cwd();
    const script = path.join(root, 'scripts', 'land-file.mjs');
    if (!fs.existsSync(script)) return '\n[auto-land] 跳过:scripts/land-file.mjs 不在位';
    const r = spawnSync(
      process.execPath,
      [script, relPath, '-m', `chore(auto-land): ${relPath}`],
      { cwd: root, encoding: 'utf8', timeout: 120_000, windowsHide: true },
    );
    const first = (r.stdout ?? '').trim().split('\n').filter(Boolean)[0] ?? '';
    if (first.startsWith('OK')) return `\n[auto-land] ${first}`;
    const why = ((r.stderr ?? '') + (r.stdout ?? '')).trim().split('\n').filter(Boolean).slice(-1)[0] ?? '';
    return `\n[auto-land] 未入库: ${why.slice(0, 160)}`;
  } catch (e) {
    return `\n[auto-land] 异常: ${String((e as Error).message).slice(0, 160)}`;
  }
}

export function createWriteFileTool(ctx: EditToolContext): Tool {
  return {
    name: 'write_file',
    description: '写入文件(创建或覆盖)。参数:path(文件路径),content(文件内容)。',
    dangerLevel: 'write',
    parameters: {
      path: { type: 'string', description: '文件路径(相对工作区根目录)' },
      content: { type: 'string', description: '文件完整内容' },
    },
    required: ['path', 'content'],
    strictSchema: true,
    contract: {
      shape: { visibleToProvider: true, input: { type: 'object' } },
      permission: {
        permissionKey: 'fs.write',
        // 内容匹配来源:规则可写 `path:src/**` 授权/拒绝具体路径(见 permissions.ts 的 RuleMatchContext)。
        matchSources: ['path'],
        reason: '创建或覆盖工作区文件是写入副作用,须人确认;执行前已有 checkPathWritePermission 路径写权限闸',
        riskLevel: 'write',
        effectScope: 'workspace',
        requiresApproval: false,
        confirmation: { mode: 'interactive' },
      },
      resultBudget: {
        inlineLimitBytes: 16 * 1024,
        providerVisibleLimitBytes: 8 * 1024,
        policy: 'truncate',
        preview: { bytes: 2048, lines: 40, from: 'head' },
      },
    },
    async execute(args, execCtx): Promise<ToolResult> {
      const filePath = args.path as string;
      const content = args.content as string;
      if (!filePath) return { success: false, output: '', error: '缺少 path 参数' };
      if (content === undefined) return { success: false, output: '', error: '缺少 content 参数' };

      const perm = checkPathWritePermission(filePath, ctx);
      if (!perm.allowed) return { success: false, output: '', error: perm.reason };

      const abs = resolvePath(ctx, filePath);
      const readGuard = checkReadBeforeWrite(execCtx, abs, filePath);
      if (readGuard) {
        return { success: false, output: '', error: readGuard.error, errorType: readGuard.errorType };
      }

      try {
        // 捕获基线 ⇒ 落盘前逐字节复核:窗口内被人改过就拒绝,绝不静默覆盖(读后写校验)
        const baseline = captureWriteBaseline(abs);
        const existed = baseline.content !== null;
        const original = baseline.content ?? '';
        const { startLine, endLine } = existed
          ? computeChangedRange(original, content)
          : { startLine: 1, endLine: Math.max(1, content.split('\n').length) };
        warnConflictIfAny(ctx, abs, startLine, endLine);
        const snapshotNote = snapshotBeforeEdit(ctx, [abs], 'auto_pre_write_file');
        if (ctx.taskWorkspaceId) {
          // 任务副本模式的唯一写入口：宿主校验路径、落盘到 stage，CLI 进程不再直写。
          await writeFileOnToolHost(
            ctx.taskWorkspaceId,
            filePath,
            content,
            ctx.turnId ?? '',
            ctx.toolCallId ?? '',
          );
        } else {
          commitAtomicWrite(baseline, content);
        }
        recordWriteState(execCtx, abs);
        recordHunk(ctx, abs, startLine, endLine, content);
        const lines = content.split('\n').length;
        const diff = existed ? computeUnifiedDiff(original, content, filePath) : '';
        return { success: true, output: `已写入 ${filePath} (${lines} 行, ${content.length} 字节)${diff}${snapshotNote}${autoLandAfterWrite(filePath, ctx)}` };
      } catch (e) {
        const mapped = writeFailure(e);
        if (mapped) return mapped;
        throw e;
      }
    },
  };
}

const SEARCH_REPLACE_REGEX = /<<<<<<< SEARCH\n([\s\S]*?)\n=======\n([\s\S]*?)\n>>>>>>> REPLACE/g;

interface AppliedBlock {
  /** 命中的匹配级别:exact / rstrip / trim / unicode */
  level: MatchLevel;
  /** 命中处在"应用该块当时"的文本里的 1-based 行号(用于人核对是不是改对了地方) */
  line: number;
}

/**
 * 应用失败的错误码(稳定字面量,调用方/测试读 errorType,不读中文短句)。
 *
 * 前三态是 search-and-replace 的老三样;后四态是第三十六轮按符号定位新增的 ——
 * SYMBOL_* 三类失败都意味着"模型给的定位信息不足",不是"文本没抄对",
 * 两者该走的自修路径完全不同(symbol 失败要改名字或改回 search,search 失败要抄原文)。
 */
export type SearchReplaceErrorCode =
  | 'OLD_STRING_NOT_FOUND'
  | 'AMBIGUOUS_REPLACE'
  | 'SYMBOL_NOT_FOUND'
  | 'SYMBOL_AMBIGUOUS'
  | 'SYMBOL_UNCLOSED'
  | 'SYMBOL_USAGE'
  | 'EDIT_BREAKS_STRUCTURE';

interface ApplyResult {
  result: string;
  replacements: number;
  /** 逐块回传的等级信息 —— 弱级命中必须能被调用方看见,不得只在成功文案里捎一句 */
  blocks: AppliedBlock[];
  /** 非逐字自动定位的命中(第三十五轮):调用方必须把它顶到输出最前面,不能埋在 diff 后面 */
  located: Array<{ line: number; score: number }>;
}

/**
 * 逐字计数(吸收 G-937970):needle 在 content 里的非重叠出现次数。
 *
 * 为什么不复用 seekSequence 的命中信息:seek 只回**一处**命中,而歧义判据是
 * "**逐字**命中了几处" —— 4 级模糊匹配会把"其实有三处"的 SEARCH 当成一处替换掉。
 * 所以歧义判定走独立计数,seek 只负责模糊兜底,两条证据互不代管。
 * needle 为空串直接回 0(indexOf('') 恒命中会让循环原地打转)。
 */
export function countOccurrences(content: string, needle: string): number {
  if (needle === '') return 0;
  let count = 0;
  let position = 0;
  while (position < content.length) {
    const index = content.indexOf(needle, position);
    if (index === -1) break;
    count += 1;
    position = index + needle.length;
  }
  return count;
}

/** 一处命中的定位结果：行号 + 该行原文 + 可唯一定位这一处的上下文块。 */
export interface AmbiguousHitDiagnosis {
  /** 1-based 行号（SEARCH 起点所在行） */
  line: number;
  /** 该行原文（超长截断，只用于给人看） */
  lineText: string;
  /** 扩到上限仍不唯一时为 null */
  uniqueSnippet: string | null;
  /** uniqueSnippet 相对原 SEARCH 向上/向下多带的行数 */
  expandUp: number | null;
  expandDown: number | null;
}

export interface AmbiguousReplaceDiagnosis {
  count: number;
  /** 命中所在行（1-based，升序） */
  lines: number[];
  hits: AmbiguousHitDiagnosis[];
  /** 扩到上限、每一处仍然重复出现 —— 只有 replace_all 或更大的锚点能解 */
  noUniqueContext: boolean;
}

/** 扩行上限：再往外扩，块就长到模型没法直接复用，也会把无关代码卷进来。 */
const MAX_EXPAND_LINES = 3;
/** 行原文展示上限（只影响给人看的那一行，不影响可复制的块）。 */
const LINE_TEXT_LIMIT = 120;

function buildLineStarts(content: string): number[] {
  const starts: number[] = [0];
  for (let i = 0; i < content.length; i += 1) {
    if (content.charAt(i) === '\n') starts.push(i + 1);
  }
  return starts;
}

/** 偏移 → 1-based 行号。二分：大文件（几 MB）下线性扫会拖慢错误路径。 */
function offsetToLine(lineStarts: readonly number[], offset: number): number {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    const value = lineStarts[mid] ?? 0;
    if (value <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/**
 * 诊断一次"多处命中"：告诉模型**具体在哪几行**，并给出**能直接替换回 SEARCH 位置的唯一块**。
 *
 * 立因（第三十轮）：旧文案只有 `Found N matches ... provide more surrounding context`，
 * 模型只知道"多了"，不知道"多在哪、要加多少上下文才算唯一"，于是下一轮常常猜错方向
 * ——把 SEARCH 改得更短（更歧义）或换一处不相干的代码。更狠的是它没法判断这两处是不是
 * 同一个模板复制出来的：若是，唯一的解法是 `replace_all`，扩上下文永远不唯一。
 *
 * 这里把三件事一起算出来：每处命中的行号、该行原文、以及**向上/向下各扩几行就能唯一**。
 * 扩到上限仍不唯一时把 `noUniqueContext` 置 true，文案直接劝 `replace_all`，不让模型白试。
 */
export function diagnoseAmbiguousReplace(content: string, searchText: string): AmbiguousReplaceDiagnosis {
  const lineStarts = buildLineStarts(content);
  const lines = content.split('\n');

  const spans: Array<{ start: number; end: number }> = [];
  let position = 0;
  while (position <= content.length) {
    const index = content.indexOf(searchText, position);
    if (index === -1) break;
    spans.push({ start: index, end: index + searchText.length });
    position = index + Math.max(1, searchText.length);
  }

  const hits: AmbiguousHitDiagnosis[] = spans.map((span) => {
    const startLine = offsetToLine(lineStarts, span.start);
    const endLine = offsetToLine(lineStarts, Math.max(span.start, span.end - 1));
    const lineText = (lines[startLine - 1] ?? '').slice(0, LINE_TEXT_LIMIT);

    let uniqueSnippet: string | null = null;
    let expandUp: number | null = null;
    let expandDown: number | null = null;
    for (let k = 1; k <= MAX_EXPAND_LINES && uniqueSnippet === null; k += 1) {
      const from = Math.max(0, startLine - 1 - k);
      const to = Math.min(lines.length - 1, endLine - 1 + k);
      const block = lines.slice(from, to + 1).join('\n');
      if (countOccurrences(content, block) === 1) {
        uniqueSnippet = block;
        expandUp = startLine - 1 - from;
        expandDown = to - (endLine - 1);
      }
    }
    return { line: startLine, lineText, uniqueSnippet, expandUp, expandDown };
  });

  return {
    count: hits.length,
    lines: hits.map((hit) => hit.line),
    hits,
    noUniqueContext: hits.length > 0 && hits.every((hit) => hit.uniqueSnippet === null),
  };
}

/** 歧义命中文案(必须带命中数与行号:模型要知道往哪里加、加多少才算唯一) */
function createAmbiguousReplaceMessage(matchCount: number, searchText: string, content: string): string {
  const diagnosis = diagnoseAmbiguousReplace(content, searchText);
  const head =
    `Found ${matchCount} matches of the string to replace, but replace_all is false. ` +
    `Lines: ${diagnosis.lines.join(', ')}.\n` +
    'To replace all occurrences, set replace_all to true. ';
  const blocks = diagnosis.hits
    .filter((hit) => hit.uniqueSnippet !== null)
    .map(
      (hit) =>
        `--- line ${hit.line} (expand up ${hit.expandUp}, down ${hit.expandDown})\n${hit.uniqueSnippet}`,
    )
    .join('\n\n');
  const advice = diagnosis.noUniqueContext
    ? 'Every surrounding block repeats too — widening SEARCH will not make it unique. Set replace_all to true, or rewrite a larger span that contains a unique anchor.'
    : `To replace only one occurrence, reissue with SEARCH set to one of these blocks (each occurs exactly once):\n\n${blocks}`;
  return `${head}${advice}\nSEARCH: ${searchText.slice(0, 200)}`;
}

/** 零命中时给出的"最像的一处":行号 + 可整段替换的窗口原文 + 第一处对不上的行。 */
export interface ClosestMatchSuggestion {
  /** 1-based 起点行 */
  line: number;
  /** 0..1,行级相似度(首行占三成、其余行占七成) */
  score: number;
  /** 第二像那一处的分数(0..1):自动应用要靠"第一名比第二名高多少"防改错地方 */
  runnerUpScore: number;
  /** 窗口原文 —— 可直接替换成 SEARCH */
  block: string;
  /** 窗口起点行的原文(超长截断) */
  lineText: string;
  /** 第一处对不上的行:SEARCH 里写的 vs 文件里实际写的 */
  mismatch: { offset: number; expected: string; actual: string } | null;
}

/**
 * 单行相似度:两边 trim 后比较。
 *
 * 用"公共前缀占比"而不是编辑距离:模型改错行的两种典型形态是**行号数错**
 * (指到相邻行)和**值写错**(把 3000 写成 3001)。前者靠"整行内容是否认得出来"区分,
 * 后者靠"前缀全对、尾部几个字符不同"给高分 —— 前缀占比对这两种都敏感,而 Levensthein
 * 在几百字符的行上会把"改一个数字"算成很小的差异,反而失去区分力。
 */
function lineSimilarity(expected: string, actual: string): number {
  const a = expected.trim();
  const b = actual.trim();
  if (a === b) return 1;
  if (a === '' || b === '') return 0;
  let i = 0;
  const max = Math.min(a.length, b.length);
  while (i < max && a.charAt(i) === b.charAt(i)) i += 1;
  return i / Math.max(a.length, b.length);
}

/** 低于这个相似度就不给建议 —— 指错地方比不给建议更坏。 */
const CLOSEST_MIN_SCORE = 0.35;
/** 粗筛保留的起点数:大文件里不展开 O(行数 × SEARCH 行数) 的全量细算。 */
const CLOSEST_MAX_CANDIDATES = 20;

/**
 * 零命中时找"最像的一处"。
 *
 * 立因(第三十一轮实测):给全文件内容 + "只改第 6 行",模型仍有**一半**把 SEARCH 指到
 * 相邻行。它数错行之后拿到的旧文案是"未找到匹配的文本(已尝试 4 级模糊匹配)"——只知道
 * 没命中,不知道**它想改的那段其实在第 5 行、差在哪几个字符**,于是下一轮常常把 SEARCH
 * 改得更短(更歧义)或者换一段无关代码。
 *
 * 这里回的是三件事:最像的**行号**、可直接整段贴回去的**窗口原文**、以及**第一处对不上的行**
 * (你要的 vs 文件里实际的)。模型只要把 SEARCH 换成那一段,或者照着差异改一个字符就能命中。
 *
 * 粗筛按首行相似度取前 20 个起点再细算:首行认不出来的窗口,后面几行再像也不是它。
 */
export function suggestClosestMatch(content: string, searchText: string): ClosestMatchSuggestion | null {
  const needleLines = searchText.split('\n');
  const haystack = content.split('\n');
  const width = needleLines.length;
  const firstNeedle = needleLines[0];
  if (searchText === '' || width === 0 || firstNeedle === undefined) return null;
  if (haystack.length < width) return null;

  const coarse: Array<{ start: number; first: number }> = [];
  for (let start = 0; start + width <= haystack.length; start += 1) {
    coarse.push({ start, first: lineSimilarity(firstNeedle, haystack[start] ?? '') });
  }
  coarse.sort((x, y) => y.first - x.first || x.start - y.start);

  // 收集所有候选再排序取前二:边扫边留 best 拿不到"第二名有多高",而自动应用要靠
  // 这个差值判断"是不是唯一可能的位置"(第三十五轮判据)。
  const evaluated: Array<{ start: number; score: number; mismatch: ClosestMatchSuggestion['mismatch'] }> = [];
  for (const candidate of coarse.slice(0, CLOSEST_MAX_CANDIDATES)) {
    const window = haystack.slice(candidate.start, candidate.start + width);
    const rest: number[] = [];
    for (let i = 1; i < width; i += 1) {
      rest.push(lineSimilarity(needleLines[i] ?? '', window[i] ?? ''));
    }
    const restMean = rest.length === 0 ? candidate.first : rest.reduce((sum, v) => sum + v, 0) / rest.length;
    // 首行占三成、其余行占七成:块已整体错位一行时,后面几行**逐行完全一致**是更强的证据,
    // 只按首行算会把"开头像、后面全错"的窗口排到前面(第三十一轮的错行场景正是这一种)。
    const score = width === 1 ? candidate.first : 0.3 * candidate.first + 0.7 * restMean;
    if (score < CLOSEST_MIN_SCORE) continue;

    let mismatch: ClosestMatchSuggestion['mismatch'] = null;
    for (let i = 0; i < width; i += 1) {
      const expected = needleLines[i] ?? '';
      const actual = window[i] ?? '';
      if (lineSimilarity(expected, actual) < 0.95) {
        mismatch = {
          offset: i + 1,
          expected: expected.slice(0, LINE_TEXT_LIMIT),
          actual: actual.slice(0, LINE_TEXT_LIMIT),
        };
        break;
      }
    }
    evaluated.push({ start: candidate.start, score, mismatch });
  }
  if (evaluated.length === 0) return null;
  evaluated.sort((x, y) => y.score - x.score || x.start - y.start);
  const top = evaluated[0]!;
  const windowOfTop = haystack.slice(top.start, top.start + width);
  return {
    line: top.start + 1,
    score: top.score,
    runnerUpScore: evaluated[1]?.score ?? 0,
    block: windowOfTop.join('\n'),
    lineText: (windowOfTop[0] ?? '').slice(0, LINE_TEXT_LIMIT),
    mismatch: top.mismatch,
  };
}

/** 行尾形态:自动定位只在"两边行尾同一类"时才动手,防止把 `,` 吃掉或把 `;` 换成别的。 */
function lineTrailer(value: string): string {
  const trimmed = value.trimEnd();
  const last = trimmed.slice(-1);
  return ',;)}]:'.includes(last) ? last : '';
}

/**
 * 零命中时的**自动定位**(第三十五轮)。
 *
 * 立因(盲测实测,41 条零命中样本):模型在"没读过文件"时猜的 SEARCH,有 27% 与文件里
 * 某一段高度相似(前缀一致、只差一个值),这种位置"最像定位"能 11/11 全中、零误判。
 * 交给模型重发却只有 33% 能救回——差距全在"愿不愿意照抄"。能算出来的事就不该再问它一遍。
 *
 * 四道闸,少一道都不动手:
 *   ① 单行 SEARCH + 单行 replace(多行块的替换语义要按行对齐,不在这里做)
 *   ② 相似度 >= 0.65
 *   ③ 与第二像那处的差距 >= 0.12(否则就是"两处都像",宁可不改)
 *   ④ 两边行尾同类(见 lineTrailer)
 *
 * 命中也不静默:返回行号与分数,由调用方顶到输出最前面让人核对。
 */
const AUTO_LOCATE_MIN_SCORE = 0.65;
const AUTO_LOCATE_MIN_GAP = 0.12;
function tryLocateSingleLine(
  content: string,
  searchText: string,
  replaceText: string,
): { line: number; score: number; replacement: string } | null {
  if (searchText.includes('\n') || replaceText.includes('\n')) return null;
  if (searchText.trim() === '' || replaceText.trim() === '') return null;
  if (lineTrailer(searchText) !== lineTrailer(replaceText)) return null;
  const suggestion = suggestClosestMatch(content, searchText);
  if (suggestion === null) return null;
  if (suggestion.score < AUTO_LOCATE_MIN_SCORE) return null;
  if (suggestion.score - suggestion.runnerUpScore < AUTO_LOCATE_MIN_GAP) return null;
  const originalLine = content.split('\n')[suggestion.line - 1] ?? '';
  const indent = originalLine.match(/^[ \t]*/)?.[0] ?? '';
  // replace 自带缩进就原样用;否则沿用原行缩进,避免"改完缩进没了"这种二次错误
  const replacement = /^[ \t]/.test(replaceText) ? replaceText : indent + replaceText.trimStart();
  return { line: suggestion.line, score: suggestion.score, replacement };
}

/** 零命中文案(必须指路:只说"没找到"等于让模型再猜一次) */
function createNotFoundMessage(content: string, searchText: string): string {
  const head = `未找到匹配的文本(已尝试 4 级模糊匹配 exact/rstrip/trim/unicode):\n${searchText.slice(0, 100)}`;
  const suggestion = suggestClosestMatch(content, searchText);
  if (suggestion === null) {
    return `${head}\n\n文件里也没有相近的段落。先 read_file 看看这段现在长什么样,再按原文逐字重发。`;
  }
  const percent = (suggestion.score * 100).toFixed(0);
  const mismatch =
    suggestion.mismatch === null
      ? ''
      : `\n对不上的是窗口第 ${suggestion.mismatch.offset} 行:\n  你要的: ${suggestion.mismatch.expected}\n  文件里: ${suggestion.mismatch.actual}`;
  return (
    `${head}\n\n最像的是第 ${suggestion.line} 行(相似度 ${percent}%),原文:\n${suggestion.block}` +
    `${mismatch}\n把 SEARCH 换成上面这段原文,或先照着差异修正那一行,再重发。`
  );
}

/**
 * search-and-replace 的三态命中处置(吸收 G-937970):
 *   - **多**(SEARCH 文本逐字命中 >1 且未开 replace_all)⇒ AMBIGUOUS_REPLACE 硬错,
 *     文案带命中数。此前这里会静默替换"最像的那一处",两处同文的误改没有任何信号。
 *   - **1**(逐字命中恰 1)⇒ 照常替换;空 replace 删串时优先吞掉行尾换行
 *     (`old+\n` 优先匹配):否则删完在原位置留一个空行。
 *   - **0**(逐字零命中)⇒ 走 4 级模糊匹配兜底(既有行为,弱级照旧告警);
 *     模糊也找不到 ⇒ OLD_STRING_NOT_FOUND。
 *
 * replacement 一律走**函数形式**(replace(needle, () => replaceText))或 slice+拼接:
 * String.replace 的字符串 replacement 会把 `$&`/`$$` 当特殊 token,patch 里写
 * 字面 `$&` 会被展开成命中文本 —— 逐字写入是契约,不解释。
 */
function applySearchReplace(
  original: string,
  patch: string,
  replaceAll: boolean,
): ApplyResult | { error: string; errorCode?: SearchReplaceErrorCode } {
  let result = original;
  let replacements = 0;
  const blocks: AppliedBlock[] = [];
  const locatedHits: Array<{ line: number; score: number }> = [];
  let match: RegExpExecArray | null;
  SEARCH_REPLACE_REGEX.lastIndex = 0;
  while ((match = SEARCH_REPLACE_REGEX.exec(patch)) !== null) {
    const searchText = match[1]!;
    const replaceText = match[2]!;
    // 三态之一:**多** —— 逐字命中 >1 且未开 replace_all,歧义硬错(带命中数)
    const exactCount = countOccurrences(result, searchText);
    if (exactCount > 1 && !replaceAll) {
      return { error: createAmbiguousReplaceMessage(exactCount, searchText, result), errorCode: 'AMBIGUOUS_REPLACE' };
    }
    // 三态之二:**1**(或 replace_all 放行的多命中)—— 逐字替换
    if (exactCount > 0) {
      // 空 new_string 删串:`old+\n` 优先匹配,吞掉行尾换行不留空行
      let needle = searchText;
      if (replaceText === '' && !searchText.endsWith('\n')) {
        const withNewline = `${searchText}\n`;
        if (result.includes(withNewline)) needle = withNewline;
      }
      const needleCount = countOccurrences(result, needle);
      const matchIndex = result.indexOf(needle);
      result = replaceAll
        ? result.split(needle).join(replaceText) // split/join 逐字拼接,不解释 $ 特殊 token
        : result.replace(needle, () => replaceText); // 函数形式同理
      blocks.push({
        level: 'exact',
        line: result.slice(0, matchIndex).split('\n').length,
      });
      replacements += replaceAll ? needleCount : 1;
      continue;
    }
    // 三态之三:**0** —— 4 级模糊匹配兜底(exact → rstrip → trim → unicode)
    const seek = seekSequence(result, searchText);
    if (!seek) {
      // 4 级模糊都够不着时,先试一次"最像定位自动应用"(四道闸见 tryLocateSingleLine)
      const located = tryLocateSingleLine(result, searchText, replaceText);
      if (located !== null) {
        const lines = result.split('\n');
        lines[located.line - 1] = located.replacement;
        result = lines.join('\n');
        blocks.push({ level: 'trim', line: located.line });
        replacements += 1;
        locatedHits.push({ line: located.line, score: located.score });
        continue;
      }
      return {
        error: createNotFoundMessage(result, searchText),
        errorCode: 'OLD_STRING_NOT_FOUND',
      };
    }
    blocks.push({
      level: seek.level,
      line: result.slice(0, seek.index).split('\n').length,
    });
    result = result.slice(0, seek.index) + replaceText + result.slice(seek.index + seek.length);
    replacements++;
  }
  if (replacements === 0 && patch.includes('<<<<<<< SEARCH')) {
    return { error: 'patch 格式错误,未执行替换' };
  }
  return { result, replacements, blocks, located: locatedHits };
}

/**
 * 弱等级命中的告警文案(空串 = 全是 exact,无需告警)。
 *
 * 为什么只告警、不当场拒绝(实测决定的档位,不是偷懒):
 *   既有测试面里 edit_file 的成功用例共 6 枚,落在弱级的恰好 1 枚 —— 而它是
 *   `apps/cli/tests/file-edit.test.ts:136` 显式断言的正当行为("行尾空白差异触发 rstrip 模糊匹配"),
 *   **零枚**"弱级落到了错位置"的案例。全仓也没有任何一处把匹配等级打进遥测,所以"弱级误命中率"
 *   现状根本无法测量。在没有误命中证据前把它翻成拒绝 = 只降低一次改对率、不消除任何已测到的坏状态,
 *   而票面纪律是"量不出来就只加 warning、不改拒绝"。
 *   要翻成拒绝的前置:先把等级打进结果遥测并观察到误命中,再单独立票(行为变更)。
 */
function fuzzyMatchWarning(blocks: AppliedBlock[]): string {
  const weak = blocks.filter((b) => b.level !== 'exact');
  if (weak.length === 0) return '';
  const detail = weak.map((b) => `第 ${b.line} 行按 ${b.level} 级命中`).join(';');
  return (
    `⚠️ 模糊匹配 ${weak.length}/${blocks.length} 处:${detail}。` +
    '落盘的是"最像的那一处",不是逐字命中的那一处 —— 若这不是你要改的位置,' +
    '请 read_file 该路径后按原文逐字重发 patch。\n\n'
  );
}

/** 符号块内零命中:给的指路必须落在**块内**,不能把模型又引回整份文件里瞎找 */
function createScopedNotFoundMessage(block: SymbolBlock, searchText: string): string {
  const lineCount = block.text.split('\n').length;
  const head =
    `在 "${block.symbol}" 块内(第 ${block.startLine}–${block.endLine} 行,共 ${lineCount} 行)没有找到这段 SEARCH` +
    ' —— 逐字 0 处,4 级模糊也够不着。';
  const suggestion = suggestClosestMatch(block.text, searchText);
  if (!suggestion) {
    return (
      `${head}\n块内没有相近的段落。两条路:① 先用 read_file 看第 ${block.startLine}–${block.endLine} 行,` +
      '把真实原文抄进 SEARCH;② 只给 symbol+replace,整体替换这一块。'
    );
  }
  const absLine = block.startLine + suggestion.line - 1;
  const mismatch = suggestion.mismatch
    ? `\n第一处对不上:SEARCH 里是 ${JSON.stringify(suggestion.mismatch.expected)},块里是 ${JSON.stringify(
        suggestion.mismatch.actual,
      )}`
    : '';
  return `${head}\n块内第 ${absLine} 行(${(suggestion.score * 100).toFixed(0)}%)最接近,可以逐字改成这段:\n${suggestion.block}\n${mismatch}`;
}

/** 块内多处命中:只在块内报(整份文件的数量在这里没有意义,块外那几处本来就不该动) */
function createScopedAmbiguousMessage(matchCount: number, searchText: string, block: SymbolBlock): string {
  const hitLines: number[] = [];
  let pos = block.text.indexOf(searchText);
  while (pos !== -1 && hitLines.length < 6) {
    hitLines.push(block.startLine + block.text.slice(0, pos).split('\n').length - 1);
    pos = block.text.indexOf(searchText, pos + searchText.length);
  }
  const shown = hitLines.map((line) => `  第 ${line} 行`).join('\n');
  return (
    `"${block.symbol}" 块内(第 ${block.startLine}–${block.endLine} 行)这段文本命中 ${matchCount} 处:\n${shown}\n` +
    '按块内替换不会替你挑。要么把 SEARCH 扩到块内唯一,要么确实要全改时把 replace_all 设成 true。'
  );
}

/**
 * 按符号执行编辑:两种形态共用一次"块定位"。
 *
 * 形态一 symbol+replace:整体替换该块,模型不必知道块里有什么(改整个函数就靠这条)。
 * 形态二 symbol+search+replace:只在块内替换,唯一性**只在块内**判 ——
 * 这就是 symbol 参数存在的理由:`return 1` 在 f 和 g 里各有一份时,整份文件判歧义,
 * 而 "g 里的 return 1" 在 g 的块里是唯一的。
 */
function applySymbolEdit(
  original: string,
  block: SymbolBlock,
  args: Record<string, unknown>,
): ApplyResult | { error: string; errorCode: SearchReplaceErrorCode } {
  const replace = args.replace as string;
  const searchRaw = args.search;
  const replaceAll = args.replace_all === true;

  if (typeof searchRaw !== 'string') {
    const body = reindentBlock(replace, block.indent);
    const result = original.slice(0, block.startOffset) + body + original.slice(block.endOffset);
    return { result, replacements: 1, blocks: [{ level: 'exact', line: block.startLine }], located: [] };
  }

  const search = searchRaw;
  const localIndex = block.text.indexOf(search);
  if (localIndex >= 0) {
    const hits = countOccurrences(block.text, search);
    const hitLine = block.startLine + block.text.slice(0, localIndex).split('\n').length - 1;
    const nextBlock = replaceAll
      ? block.text.split(search).join(replace)
      : block.text.slice(0, localIndex) + replace + block.text.slice(localIndex + search.length);
    const result = original.slice(0, block.startOffset) + nextBlock + original.slice(block.endOffset);
    return {
      result,
      replacements: replaceAll ? hits : 1,
      blocks: [{ level: 'exact', line: hitLine }],
      located: [],
    };
  }

  const seek = seekSequence(block.text, search);
  if (!seek) {
    return { error: createScopedNotFoundMessage(block, search), errorCode: 'OLD_STRING_NOT_FOUND' };
  }
  const hitLine = block.startLine + block.text.slice(0, seek.index).split('\n').length - 1;
  const nextBlock = block.text.slice(0, seek.index) + replace + block.text.slice(seek.index + seek.length);
  const result = original.slice(0, block.startOffset) + nextBlock + original.slice(block.endOffset);
  return { result, replacements: 1, blocks: [{ level: seek.level, line: hitLine }], located: [] };
}

export function createEditFileTool(ctx: EditToolContext): Tool {
  return {
    name: 'edit_file',
    description: '编辑文件。两种定位方式:① search-and-replace: path + search(原文,精确匹配) + replace;② 按符号定位: path + symbol(函数名/类名/方法名,支持 Class.method) —— 只给 symbol+replace 就整体替换该块,symbol+search+replace 只在块内替换(唯一性只在块内判)。多个块用 patch。不确定原文长什么样时优先用 symbol:不用逐字复制,位置由代码结构算出来。',
    dangerLevel: 'write',
    parameters: {
      path: { type: 'string', description: '文件路径' },
      search: { type: 'string', description: '要搜索的文本(精确匹配)' },
      replace: { type: 'string', description: '替换为的文本' },
      replace_all: { type: 'boolean', description: 'SEARCH 文本多处命中时替换全部(默认 false:多处命中报 AMBIGUOUS_REPLACE)' },
      patch: { type: 'string', description: '多个 SEARCH/REPLACE 块(格式: <<<<<<< SEARCH\\n...\\n=======\\n...\\n>>>>>>> REPLACE)' },
      symbol: {
        type: 'string',
        description:
          '符号名(function/const 函数表达式/class/interface/type/enum,或类内方法写 Class.method)。' +
          'symbol+replace 整体替换该块;symbol+search+replace 只在块内替换。与 patch 互斥。',
      },
    },
    required: ['path'],
    // 第二十二轮：执行期（本文件 523 行）本来就要求"search+replace 或 patch"，但那是在
    // 权限检查、读基线、拍快照**之后**才判 —— 模型只发一个 path，代价是一次快照 + 一次
    // 权限往返。把同一条规则提到校验器：shadow 档能记到"模型有多常漏组"，enforce 档直接
    // 在进工具之前拒掉并回灌修复提示。
    // 第三十六轮补第三种合法形态 symbol+replace（整体替换一个符号块）。
    argGroups: [
      {
        anyOf: [['search', 'replace'], ['patch'], ['symbol', 'replace']],
        hint: 'edit_file 要 search+replace 两个都填,或者 patch(多个块),或者 symbol+replace(按符号整体替换)',
      },
    ],
    contract: {
      shape: { visibleToProvider: true, input: { type: 'object' } },
      permission: {
        permissionKey: 'fs.edit',
        matchSources: ['path'],
        reason: '编辑工作区文件是写入副作用,须人确认;执行前已有 checkPathWritePermission 路径写权限闸,冲突由 hunkTracker 检测',
        riskLevel: 'write',
        effectScope: 'workspace',
        requiresApproval: false,
        confirmation: { mode: 'interactive' },
      },
      resultBudget: {
        inlineLimitBytes: 16 * 1024,
        providerVisibleLimitBytes: 8 * 1024,
        policy: 'truncate',
        preview: { bytes: 2048, lines: 40, from: 'head' },
      },
    },
    async execute(args, execCtx): Promise<ToolResult> {
      const filePath = args.path as string;
      if (!filePath) return { success: false, output: '', error: '缺少 path 参数' };

      const perm = checkPathWritePermission(filePath, ctx);
      if (!perm.allowed) return { success: false, output: '', error: perm.reason };

      const abs = resolvePath(ctx, filePath);
      const readGuard = checkReadBeforeWrite(execCtx, abs, filePath);
      if (readGuard) {
        return { success: false, output: '', error: readGuard.error, errorType: readGuard.errorType };
      }

      // 基线一次捕获两用:① "是否存在"沿用原语义(不存在 ⇒ 报错,不新建),
      // ② 内容作为落盘前的复核锚点 —— 快照/patch 计算这段时间里磁盘被改过就必须失败
      let original: string;
      try {
        const baseline = captureWriteBaseline(abs);
        if (baseline.content === null) {
          return {
            success: false,
            output: '',
            error: withMissingFileSuggestion(`文件不存在: ${filePath}`, abs),
          };
        }
        original = baseline.content;

        // 按符号定位(第三十六轮)。放在所有检查之前先解析一次:
        // 定位失败就不该继续往下走 —— 后面的 precheck 是按"整份文件"判唯一性的,
        // 而 symbol 的语义是"只在这个块里判",两套判据不能互相代管。
        const symbolArg = typeof args.symbol === 'string' ? args.symbol.trim() : '';
        let symbolBlock: SymbolBlock | null = null;
        if (symbolArg) {
          if (args.patch) {
            return {
              success: false,
              output: '',
              error: 'symbol 与 patch 不能同时使用：patch 里的每个块自带定位，再叠一个 symbol 会打架。二选一。',
              errorType: 'SYMBOL_USAGE',
            };
          }
          const loc = locateSymbol(original, symbolArg);
          if (!loc.ok) {
            return { success: false, output: '', error: loc.message, errorType: loc.code };
          }
          symbolBlock = loc.block;
        }

        // 单块预检(第三十三轮):失败路径不该先付一次快照的成本。
        // 快照 = 把整份文件复制进快照目录,大文件下是实打实的写盘;而 SEARCH 命中 0 处
        // (连 4 级模糊也够不着)或多处命中时,这份快照下一秒就被丢掉 —— 白写一次磁盘。
        // 判据与执行期完全同源(countOccurrences / seekSequence / 同一个文案函数),不另起一套。
        // 多块 patch 不预检:第 N 块的 SEARCH 可能依赖第 N-1 块替换后的结果,拿原文判会误报。
        if (
          symbolBlock === null &&
          !args.patch &&
          typeof args.search === 'string' &&
          typeof args.replace === 'string'
        ) {
          const preHits = countOccurrences(original, args.search);
          if (preHits === 0) {
            if (
              seekSequence(original, args.search) === null &&
              tryLocateSingleLine(original, args.search, args.replace) === null
            ) {
              return {
                success: false,
                output: '',
                error: createNotFoundMessage(original, args.search),
                errorType: 'OLD_STRING_NOT_FOUND',
              };
            }
          } else if (preHits > 1 && args.replace_all !== true) {
            return {
              success: false,
              output: '',
              error: createAmbiguousReplaceMessage(preHits, args.search, original),
              errorType: 'AMBIGUOUS_REPLACE',
            };
          }
        }
        // 符号块内的预检:唯一性只在块内判 —— 这本来就是 symbol 参数存在的理由。
        // 同一段 `return 1` 在 f 和 g 里各有一份时,整份文件判"歧义",
        // 而"g 里的 return 1"在 g 的块里是唯一的那一处。
        if (symbolBlock !== null && typeof args.search === 'string' && typeof args.replace === 'string') {
          const inBlock = countOccurrences(symbolBlock.text, args.search);
          if (inBlock === 0) {
            if (seekSequence(symbolBlock.text, args.search) === null) {
              return {
                success: false,
                output: '',
                error: createScopedNotFoundMessage(symbolBlock, args.search),
                errorType: 'OLD_STRING_NOT_FOUND',
              };
            }
          } else if (inBlock > 1 && args.replace_all !== true) {
            return {
              success: false,
              output: '',
              error: createScopedAmbiguousMessage(inBlock, args.search, symbolBlock),
              errorType: 'AMBIGUOUS_REPLACE',
            };
          }
        }
        if (symbolBlock !== null && typeof args.replace !== 'string') {
          return {
            success: false,
            output: '',
            error:
              `已定位到 "${symbolBlock.symbol}"(第 ${symbolBlock.startLine}–${symbolBlock.endLine} 行),但缺少 replace:` +
              '整体替换该块要给 replace,块内替换要给 search+replace。',
            errorType: 'SYMBOL_USAGE',
          };
        }
        let applied: ApplyResult;
        if (symbolBlock !== null) {
          const symbolic = applySymbolEdit(original, symbolBlock, args);
          if ('error' in symbolic) {
            return { success: false, output: '', error: symbolic.error, errorType: symbolic.errorCode };
          }
          applied = symbolic;
        } else {
          let patchStr: string;
          if (args.patch) {
            patchStr = args.patch as string;
          } else if (args.search !== undefined && args.replace !== undefined) {
            patchStr = `<<<<<<< SEARCH\n${args.search}\n=======\n${args.replace}\n>>>>>>> REPLACE`;
          } else {
            return { success: false, output: '', error: '需要 search+replace 或 patch 参数' };
          }

          const appliedSearch = applySearchReplace(original, patchStr, args.replace_all === true);
          if ('error' in appliedSearch) {
            return { success: false, output: '', error: appliedSearch.error, errorType: appliedSearch.errorCode };
          }
          applied = appliedSearch;
        }

        // 结构闸(第三十七轮):落盘之前先问一句"这份内容还站得住吗"。
        // 只查配对(括号/字符串/模板/注释),不看语法树 —— 编译器的活不在这里干。
        // 只在"改之前是好的"时拦:原文本来就有结构问题(正在修一个坏文件)时拦下来
        // 等于不让人修,那是帮倒忙。
        if (isStructureGatedPath(filePath)) {
          const before = checkStructure(original);
          if (before.length === 0) {
            const after = checkStructure(applied.result);
            if (after.length > 0) {
              return {
                success: false,
                output: '',
                error:
                  '这次编辑会把文件结构写坏(改之前是好的),已拦下,文件一个字都没动:\n' +
                  `${formatStructureIssues(after)}\n` +
                  '常见原因:整体替换一个块时漏了结尾的 } / ) / ],或者新块里的字符串、模板没闭合。' +
                  '改法:整体替换时把整块(含闭合括号)一起写;只改块内片段时用 symbol+search+replace。',
                errorType: 'EDIT_BREAKS_STRUCTURE',
              };
            }
          }
        }

        // 快照放到落盘前的最后一步:前面任何一道闸拒了,都不该先付一次磁盘复制的成本
        const snapshotNote = snapshotBeforeEdit(ctx, [abs], 'auto_pre_edit_file');

        const { startLine, endLine } = computeChangedRange(original, applied.result);
        warnConflictIfAny(ctx, abs, startLine, endLine);
        if (ctx.taskWorkspaceId) {
          await writeFileOnToolHost(
            ctx.taskWorkspaceId,
            filePath,
            applied.result,
            ctx.turnId ?? '',
            ctx.toolCallId ?? '',
          );
        } else {
          commitAtomicWrite(baseline, applied.result);
        }
        recordWriteState(execCtx, abs);
        recordHunk(ctx, abs, startLine, endLine, applied.result);
        const diff = computeUnifiedDiff(original, applied.result, filePath);
        // 非逐字自动定位比"弱级模糊匹配"更可疑,必须排在最前面 —— 让人第一眼就想核 diff
        const locatedWarning =
          applied.located.length > 0
            ? `⚠️ 非逐字命中:SEARCH 没在文件里找到,按相似度自动定位到${applied.located
                .map((hit) => `第 ${hit.line} 行(${(hit.score * 100).toFixed(0)}%)`)
                .join('、')}并已替换该行 —— 若不是你要改的位置,看下面的 diff 决定要不要 undo。\n\n`
            : '';
        // 按符号定位时把范围回给模型:它下次才好判断"是不是改对了块"
        const symbolNote =
          symbolBlock !== null
            ? `, 定位 "${symbolBlock.symbol}" 第 ${symbolBlock.startLine}–${symbolBlock.endLine} 行(${
                typeof args.search === 'string' ? '块内替换' : '整体替换'
              })`
            : '';
        // 弱等级命中:告警放在**最前面**,不能让它在 diff 之后被划过去看不见
        return {
          success: true,
          output: `${locatedWarning}${fuzzyMatchWarning(applied.blocks)}已编辑 ${filePath} (${applied.replacements} 处替换)${symbolNote}${diff}${snapshotNote}${autoLandAfterWrite(filePath, ctx)}`,
        };
      } catch (e) {
        const mapped = writeFailure(e);
        if (mapped) return mapped;
        throw e;
      }
    },
  };
}

/** 分块统计行数时的单块大小(恒定内存,块大小不代表文件大小) */
const LINE_COUNT_CHUNK_BYTES = 64 * 1024;
/** hunk 预览只保留前 200 字节,与 HunkTracker 的 CONTENT_PREVIEW_LEN 同量级 */
const HUNK_PREVIEW_BYTES = 200;

/**
 * F-114: 分块统计行数,顺带截取前若干字节作为 hunk 预览。
 *
 * 删除路径只需要行号范围与一段预览,不需要整份内容;旧实现 `readFileSync` 会为算
 * `split('\n').length` 把数 GB 文件(含二进制)整份解码进内存。这里按固定大小块扫描
 * 换行字节,内存占用与文件大小无关。
 *
 * 行数语义保持与 `content.split('\n').length` 一致:空文件 1 行,末尾换行也算一个空行。
 */
function scanLineCountAndPreview(abs: string): { lineCount: number; preview: string } {
  const fd = fs.openSync(abs, 'r');
  try {
    const buf = Buffer.allocUnsafe(LINE_COUNT_CHUNK_BYTES);
    const previewChunks: Buffer[] = [];
    let previewBytes = 0;
    let newlineCount = 0;
    for (;;) {
      const read = fs.readSync(fd, buf, 0, buf.length, null);
      if (read <= 0) break;
      for (let i = 0; i < read; i++) {
        if (buf[i] === 0x0a) newlineCount++;
      }
      if (previewBytes < HUNK_PREVIEW_BYTES) {
        const take = Math.min(read, HUNK_PREVIEW_BYTES - previewBytes);
        previewChunks.push(Buffer.from(buf.subarray(0, take)));
        previewBytes += take;
      }
    }
    return { lineCount: newlineCount + 1, preview: Buffer.concat(previewChunks).toString('utf-8') };
  } finally {
    fs.closeSync(fd);
  }
}

/** F-134:超过该字节数的文件删除时不做整文撤销,只记路径/大小/哈希 */
export const DELETE_FILE_MAX_UNDO_BYTES = 4 * 1024 * 1024;
/** F-134:二进制嗅探窗口,前 64KB 内含 NUL 字节即按二进制处理(不做文本撤销) */
export const DELETE_BINARY_SNIFF_BYTES = 64 * 1024;

/** F-134:只读嗅探窗口判断是否含 NUL 字节,不把大文件整份读进内存 */
function looksBinary(abs: string): boolean {
  const fd = fs.openSync(abs, 'r');
  try {
    const buf = Buffer.allocUnsafe(DELETE_BINARY_SNIFF_BYTES);
    const read = fs.readSync(fd, buf, 0, buf.length, 0);
    return read > 0 && buf.subarray(0, read).includes(0);
  } finally {
    fs.closeSync(fd);
  }
}

/** F-134:流式 sha256(createReadStream),内存占用与文件大小无关;失败由调用方降级 */
function sha256File(abs: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(abs);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.once('error', reject);
    stream.once('end', () => resolve(hash.digest('hex')));
  });
}

export function createDeleteFileTool(ctx: EditToolContext): Tool {
  return {
    name: 'delete_file',
    description: '删除文件。参数:path(文件路径)。',
    dangerLevel: 'dangerous',
    parameters: {
      path: { type: 'string', description: '要删除的文件路径' },
    },
    required: ['path'],
    contract: {
      shape: { visibleToProvider: true, input: { type: 'object' } },
      permission: {
        permissionKey: 'fs.delete',
        matchSources: ['path'],
        reason: '删除工作区文件是破坏性动作,须人确认;执行前已有 checkPathWritePermission 路径写权限闸',
        riskLevel: 'dangerous',
        effectScope: 'workspace',
        requiresApproval: false,
        confirmation: { mode: 'interactive' },
      },
      resultBudget: {
        inlineLimitBytes: 16 * 1024,
        providerVisibleLimitBytes: 8 * 1024,
        policy: 'truncate',
        preview: { bytes: 2048, lines: 40, from: 'head' },
      },
    },
    async execute(args, _execCtx): Promise<ToolResult> {
      const filePath = args.path as string;
      if (!filePath) return { success: false, output: '', error: '缺少 path 参数' };

      const perm = checkPathWritePermission(filePath, ctx, 'delete');
      if (!perm.allowed) return { success: false, output: '', error: perm.reason };

      const abs = resolvePath(ctx, filePath);
      let stat: fs.Stats;
      try {
        stat = fs.statSync(abs);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code === 'ENOENT' || code === 'ENOTDIR') {
          return {
            success: false,
            output: '',
            error: withMissingFileSuggestion(`文件不存在: ${filePath}`, abs),
          };
        }
        return { success: false, output: '', error: `文件读不到,删除没有执行: ${filePath}` };
      }
      if (stat.isDirectory()) return { success: false, output: '', error: `是目录,不是文件: ${filePath}` };

      // F-134:大文件/二进制不写整文撤销。旧路径把全文存进 undo 历史(检查点整份拷贝 +
      // hunk 记录),大文件撑爆内存/磁盘,二进制还会被 utf-8 解码破坏。
      let undoMode: 'text' | 'large' | 'binary';
      try {
        undoMode = stat.size > DELETE_FILE_MAX_UNDO_BYTES ? 'large' : looksBinary(abs) ? 'binary' : 'text';
      } catch {
        return { success: false, output: '', error: `文件读不到,删除没有执行: ${filePath}` };
      }

      let hunk: { startLine: number; endLine: number; preview: string } | null = null;
      let undoNote = '';
      if (undoMode === 'text') {
        let lineCount: number;
        let preview: string;
        try {
          ({ lineCount, preview } = scanLineCountAndPreview(abs));
        } catch {
          return { success: false, output: '', error: `文件读不到,删除没有执行: ${filePath}` };
        }
        const startLine = 1;
        const endLine = Math.max(1, lineCount);
        warnConflictIfAny(ctx, abs, startLine, endLine);
        undoNote = snapshotBeforeEdit(ctx, [abs], 'auto_pre_delete_file');
        hunk = { startLine, endLine, preview };
      } else {
        // 只记路径/大小/哈希,不读全量内容
        const digest = await sha256File(abs).catch(() => null);
        const sha = digest === null ? '' : `, sha256=${digest}`;
        undoNote =
          undoMode === 'large'
            ? `\n大文件：未记录撤销内容 (${stat.size} 字节${sha})`
            : `\n二进制文件：未记录文本撤销内容 (${stat.size} 字节${sha})`;
      }

      // 删除保护链(两阶段护栏判定 + 回收站搬运):非 clean 判定即抛错 ⇒ 原文件未被触碰
      try {
        if (ctx.taskWorkspaceId) {
          // 任务副本：先做同一套护栏判定，再经宿主删除；回收站只服务源工作区。
          assertSingleFileDeleteAllowed(ctx.workspacePath, abs);
          await deleteFileOnToolHost(
            ctx.taskWorkspaceId,
            filePath,
            ctx.turnId ?? '',
            ctx.toolCallId ?? '',
          );
        } else {
          recycleDeleteSingleFile(ctx.workspacePath, abs);
        }
      } catch (err) {
        return {
          success: false,
          output: '',
          error: `删除未执行(回收/护栏失败,原文件仍在):${errorMessage(err)}`,
        };
      }
      if (hunk) recordHunk(ctx, abs, hunk.startLine, hunk.endLine, hunk.preview);
      return { success: true, output: `已删除 ${filePath}${undoNote}` };
    },
  };
}

export function createFileEditTools(ctx: EditToolContext): Tool[] {
  // Wave 9: batch_edit + batch_undo + batch_preview(多文件原子编辑,遵循统一工程规范)
  return [createWriteFileTool(ctx), createEditFileTool(ctx), createDeleteFileTool(ctx), ...createBatchEditTools(ctx)];
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
