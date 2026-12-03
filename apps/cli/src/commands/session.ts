// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 会话管理 — 持久化对话历史到 ~/.ihui/sessions/
 *
 * P0-2 融合:参考行业 Agent 框架的 `x.ai/session/repair` + `x.ai/rewind/*` ACP 扩展方法。
 *   - `repairSessionHistoryReport`:支持 dry_run + 结构化响应(duplicates_removed / stripped_tool_result_ids / synthetic_results_inserted)
 *   - `rewindHistory`:支持 RewindMode(All/UserOnly/AssistantOnly)+ targetPromptIndex + force
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import {
  SESSION_FORMAT_CURRENT_VERSION,
  SESSION_FORMAT_V0,
  createSessionFormatRegistry,
} from '@ihui/agent-sdk';
import { repairMessages, type RepairableMessage, type ChatMessage } from '@ihui/types';
import { tryParseJson, isRecord } from '../util/json.js';
import { writeFileAtomicSync } from '../util/atomic-write.js';
import { assertPathInside, segmentFilePathInside } from '../util/path-guard.js';
export type { ChatMessage };

/** W4-13:会话格式迁移注册表(v0 历史文件 → v1 现行)。 */
const SESSION_FORMATS = createSessionFormatRegistry();

export interface Session {
  id: string;
  createdAt: string;
  updatedAt: string;
  workspacePath: string;
  modelId: string;
  /**
   * 模型通道(2026-12-03 统一目录):platform=平台直连,pool=个人/运营号池。
   * 旧会话文件没有该字段 ⇒ 按 platform 读;保存时随会话落盘，重开后仍知道该发哪条腿。
   */
  modelChannel?: 'platform' | 'pool';
  history: ChatMessage[];
  /** 落盘格式版本;旧文件缺省按 v0 读入,保存时盖成当前版 */
  formatVersion?: number;
  /** 有损迁移标记:由注册表按迁移链的 lossy 声明写入 */
  formatLossy?: boolean;
}

export function getSessionsDir(): string {
  if (process.env.IHUI_CLI_SESSIONS_DIR) return process.env.IHUI_CLI_SESSIONS_DIR;
  return path.join(os.homedir(), '.ihui', 'sessions');
}

/**
 * 会话文件唯一落点:id 收敛成单段名并断言落在 sessions 目录内(`../` / 盘符一律拒)。
 * save 与 load 共用同一判据,否则恶意 id 会把存档写到目录外、或从目录外读到同名会话。
 */
function sessionFilePath(id: string): string {
  return segmentFilePathInside(getSessionsDir(), id, '.json', '会话文件');
}

function sessionReadCode(error: unknown): string {
  if (error !== null && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string') {
    return (error as { code: string }).code;
  }
  return 'unknown';
}

function ensureSessionsDir(): void {
  const dir = getSessionsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
}

export function createSession(
  workspacePath: string,
  modelId: string,
  modelChannel: 'platform' | 'pool' = 'platform',
): Session {
  ensureSessionsDir();
  const id = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  return {
    id,
    createdAt: now,
    updatedAt: now,
    workspacePath,
    modelId,
    modelChannel,
    history: [],
    formatVersion: SESSION_FORMAT_CURRENT_VERSION,
  };
}

export function saveSession(session: Session): void {
  // session.id 是不可信输入(`../` / 盘符):收敛成单段名并断言落在 sessions 目录内。
  const filePath = sessionFilePath(session.id);
  let raw: string | null = null;
  try {
    raw = fs.readFileSync(filePath, 'utf-8');
  } catch (error) {
    const code = sessionReadCode(error);
    if (code !== 'ENOENT' && code !== 'ENOTDIR') {
      throw new Error(`会话读不到,不能把它覆盖成新会话 (${code})`);
    }
  }
  if (raw !== null && raw.trim() !== '') {
    const existing = tryParseJson(raw);
    if (!isRecord(existing)) {
      throw new Error('会话读不到,不能把它覆盖成新会话 (corrupt)');
    }
    // W4-13:已存文件的版本必须先认得,否则一次保存就会把未来格式静默压平。
    const migrated = SESSION_FORMATS.migrate(existing);
    if (!migrated.ok) throw new Error(`已存会话格式不能覆盖: ${migrated.message}`);
  }
  ensureSessionsDir();
  session.updatedAt = new Date().toISOString();
  // W4-13:写侧也过注册表 —— 旧形状不能靠“字段碰巧还在”直接落盘。
  const formatted = SESSION_FORMATS.migrate(session);
  if (!formatted.ok) throw new Error(`会话格式不能写入: ${formatted.message}`);
  const toWrite = formatted.value as unknown as Session;
  toWrite.updatedAt = session.updatedAt;
  writeFileAtomicSync(filePath, JSON.stringify(toWrite, null, 2), { mode: 0o600 });
}

/**
 * W4-13:读侧唯一迁移入口。
 * 未知/非法版本返回 null 并留下 warn(不猜、不覆盖);调用方仍按“读不到这场会话”处理。
 * 发生真实迁移时通过 `onMigrated` 交给写回路径（备份后再落新格式）。
 */
function migrateLoadedSession(
  parsed: unknown,
  source: string,
  onMigrated?: (fromVersion: number, value: Session) => void,
): Session | null {
  if (!isRecord(parsed)) return null;
  const migrated = SESSION_FORMATS.migrate(parsed);
  if (!migrated.ok) {
    console.warn(`[session-format] ${source} 无法读取: ${migrated.message}`);
    return null;
  }
  const session = migrated.value as unknown as Session;
  if (migrated.migrated) onMigrated?.(migrated.fromVersion, session);
  return session;
}

/** 备份文件路径；与主文件同目录、同 id 段，后缀不是 `.json`，listSessions 不会把它当会话。 */
export function sessionBackupPath(id: string, fromVersion: number): string {
  return `${sessionFilePath(id)}.v${fromVersion}.bak`;
}

/**
 * 读迁移写回：先原样备份源文件（只备份一次，不覆盖已有备份），再原子写新格式。
 * 写回失败只 warn，读结果仍按内存迁移值返回 —— 不能因为磁盘只读就让旧会话打不开。
 */
function persistMigratedSession(
  id: string,
  sourceRaw: string,
  fromVersion: number,
  session: Session,
): void {
  const target = sessionFilePath(id);
  const backup = sessionBackupPath(id, fromVersion);
  try {
    if (!fs.existsSync(backup)) {
      writeFileAtomicSync(backup, sourceRaw, { mode: 0o600 });
    }
    writeFileAtomicSync(target, JSON.stringify(session, null, 2), { mode: 0o600 });
  } catch (error) {
    console.warn(
      `[session-format] ${target} 迁移写回失败(读结果仍可用): ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * 回滚：把备份的原格式文件原子写回主文件。备份不存在/内容非法 ⇒ false，不猜。
 * 回滚本身不删除备份，允许再次前滚/回滚。
 */
export function rollbackSession(id: string, fromVersion: number = SESSION_FORMAT_V0): boolean {
  const backup = sessionBackupPath(id, fromVersion);
  let raw: string;
  try {
    raw = fs.readFileSync(backup, 'utf-8');
  } catch {
    return false;
  }
  const parsed = tryParseJson(raw);
  if (!isRecord(parsed)) return false;
  const checked = SESSION_FORMATS.parse(parsed);
  if (!checked.ok || checked.version !== fromVersion) return false;
  try {
    writeFileAtomicSync(sessionFilePath(id), raw, { mode: 0o600 });
    return true;
  } catch {
    return false;
  }
}

export function loadSession(id: string): Session | null {
  const filePath = sessionFilePath(id);
  let raw: string;
  try {
    raw = fs.readFileSync(filePath, 'utf-8');
  } catch (error) {
    const code = sessionReadCode(error);
    if (code === 'ENOENT' || code === 'ENOTDIR') return null;
    throw new Error(`会话读不到,不能把它说成没有这场会话 (${code})`);
  }
  const parsed = tryParseJson(raw);
  return migrateLoadedSession(parsed, filePath, (fromVersion, session) => {
    persistMigratedSession(id, raw, fromVersion, session);
  });
}

export function listSessions(): Session[] {
  ensureSessionsDir();
  const dir = getSessionsDir();
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  const sessions: Session[] = [];
  for (const f of files) {
    const filePath = path.join(dir, f);
    // 根内符号链接指向根外 ⇒ 跳过,不把目录外的同名文件读成一场会话。
    try {
      assertPathInside(dir, filePath, '会话文件');
    } catch {
      continue;
    }
    let raw: string;
    try {
      raw = fs.readFileSync(filePath, 'utf-8');
    } catch (error) {
      const code = sessionReadCode(error);
      if (code === 'ENOENT' || code === 'ENOTDIR') continue;
      throw new Error(`会话读不到,不能把它说成没有这场会话 (${code})`);
    }
    const parsed = tryParseJson(raw);
    // 跳过损坏 / 非对象 / 未知格式文件,但不把旧格式当成读不到
    const session = migrateLoadedSession(parsed, filePath);
    if (session) sessions.push(session);
  }
  return sessions.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getMostRecentSession(): Session | null {
  const sessions = listSessions();
  return sessions.length > 0 ? sessions[0]! : null;
}

/**
 * 删除一场已存会话。幂等:文件不存在视为已删除,不报错。
 *
 * 路径判据与 save/load 共用 `sessionFilePath`(它内部做单段名收敛 + 越界断言),
 * 因此这里不会出现"删除操作走了另一套路径规则"的洞。
 *
 * 符号链接防御:只删 `lstat` 是普通文件的条目。若目标是链接,删链接本身也不会
 * 波及链接指向的文件,但那种情况下"会话"身份本身就不成立,报错比静默删除安全。
 */
export function deleteSession(id: string): void {
  const filePath = sessionFilePath(id);
  let stat: fs.Stats;
  try {
    stat = fs.lstatSync(filePath);
  } catch (error) {
    const code = sessionReadCode(error);
    if (code === 'ENOENT' || code === 'ENOTDIR') return;
    throw new Error(`会话删不掉,不能把它说成已删除 (${code})`);
  }
  if (!stat.isFile()) {
    throw new Error('会话删不掉:目标不是普通文件');
  }
  try {
    fs.unlinkSync(filePath);
  } catch (error) {
    const code = sessionReadCode(error);
    if (code === 'ENOENT') return;
    throw new Error(`会话删不掉,不能把它说成已删除 (${code})`);
  }
}

/**
 * P1-1 会话历史自愈 — 修复 history 结构异常。
 *
 * 灵感来源:参考行业 Agent 框架的 `x.ai/session/repair` 扩展方法。
 * 跨端共享:5 条修复规则实现在 `@ihui/types/message-repair`,CLI/API/ai-service 共用同一套规则。
 * CLI 本地保留 `tryRecoverSessionFromCorruptedJson`(JSON 文件损坏恢复,CLI 独有)。
 *
 * 修复规则(详见 `packages/types/src/message-repair.ts`):
 *   1. 过滤非法 role(只保留 system/user/assistant)
 *   2. 过滤空 content(去除空字符串/纯空白)
 *   3. 去重连续相同 role(合并为单条,content 用 \n\n 连接)
 *   4. 确保首条是 system 或 user(丢弃开头的 assistant)
 *   5. 移除末尾无响应的 user 消息(interjection 残留,没有 assistant 响应)
 *
 * 返回修复后的 history + 移除条数 + 修复原因清单(供 /repair 命令展示)。
 */
export function repairSessionHistory<T extends RepairableMessage>(
  history: T[],
  options?: { keepTrailingUser?: boolean },
): {
  repaired: T[];
  removed: number;
  reasons: string[];
} {
  // 2026-08-29 立:可选参数透传 RepairOptions。默认 false 保持 /repair 清理语义不变
  // (主动修复时应删除末尾无响应的 interjection 残留);LLM 请求链路如需保留当前输入
  // (末尾 user),由调用方显式传 { keepTrailingUser: true } —— 与 message-repair.ts
  // Rule 5 的 keepTrailingUser 语义一致,CLI 发送链路不经过本函数,无行为变化。
  return repairMessages(history, options);
}

/**
 * P0-2 结构化 Repair 响应 — 参考行业 Agent 框架的 RepairSessionResponse 设计。
 * 用于 ACP `x.ai/session/repair` 扩展方法 + REPL `/repair` 命令统一返回结构。
 */
export interface RepairSessionResponse {
  /** 是否执行了修复(dry_run=true 时为 false 即使发现可修复项) */
  repaired: boolean;
  /** 是否为预演模式(只检测不修改) */
  dryRun: boolean;
  /** 修复后的 history(dry_run=true 时为输入 history 的副本,dry_run=false 时为实际修复结果) */
  repairedHistory: ChatMessage[];
  /** 移除的重复条目数(连续相同 role 合并) */
  duplicatesRemoved: number;
  /** 被剥离的 tool_result 消息 ID 列表(若有 tool_call_id 标记) */
  strippedToolResultIds: string[];
  /** 补全的合成结果数(如末尾 user 后补 synthetic assistant 占位) */
  syntheticResultsInserted: number;
  /** 修复原因清单(供 UI 展示) */
  reasons: string[];
}

/**
 * P0-2 会话历史修复报告 — 既返回修复结果也返回结构化响应。
 * 参考行业 Agent 框架的双轨(居民 actor vs on-disk)+ dry_run 模式。
 *
 * @param history 待修复的对话历史
 * @param opts.dryRun true=只检测不修改,返回 history 副本 + reasons
 * @param opts.persistToSession 若提供,且 dry_run=false,则把修复结果保存到磁盘
 */
export function repairSessionHistoryReport(
  history: ChatMessage[],
  opts: { dryRun?: boolean; persistToSession?: Session } = {},
): RepairSessionResponse {
  const dryRun = opts.dryRun === true;
  const inputCopy: ChatMessage[] = history.map((m) => ({ ...m }));

  if (dryRun) {
    // dry_run:先实际跑一次修复逻辑以得到 reasons,但返回原 history 副本(不修改)
    const probe = repairSessionHistory(inputCopy);
    return {
      repaired: false,
      dryRun: true,
      repairedHistory: inputCopy,
      duplicatesRemoved: 0,
      strippedToolResultIds: [],
      syntheticResultsInserted: 0,
      reasons: probe.reasons,
    };
  }

  // 实际修复
  const result = repairSessionHistory(history);
  if (opts.persistToSession) {
    opts.persistToSession.history = result.repaired;
    saveSession(opts.persistToSession);
  }
  return {
    repaired: result.removed > 0 || result.reasons.length > 0,
    dryRun: false,
    repairedHistory: result.repaired,
    duplicatesRemoved: result.removed,
    strippedToolResultIds: [],
    syntheticResultsInserted: 0,
    reasons: result.reasons,
  };
}

// ==================== P0-2 Rewind ====================

/** Rewind 模式 — 参考行业 Agent 框架的 RewindMode 设计 */
export type RewindMode = 'all' | 'user_only' | 'assistant_only';

export interface RewindRequest {
  /** 目标 prompt 索引(0-based,指 user 消息的索引)。若未提供,默认回退 1 步 */
  targetPromptIndex?: number;
  /** 强制回退(即使会破坏 tool_call/tool_result 配对) */
  force?: boolean;
  /** 回退模式:all=全部 / user_only=仅 user / assistant_only=仅 assistant */
  mode?: RewindMode;
}

export interface RewindPoint {
  /** prompt(user 消息)索引 */
  promptIndex: number;
  /** 当时 history 总长度 */
  messageCount: number;
  /** 时间戳(ISO) */
  timestamp: string;
  /** 附近 user 消息的预览(前 60 字符) */
  preview: string;
}

export interface RewindResponse {
  /** 是否实际回退 */
  rewound: boolean;
  /** 回退到的 prompt 索引 */
  rewoundTo: number;
  /** 移除的消息数 */
  removedCount: number;
  /** 回退后的 history(供调用方替换 state) */
  rewoundHistory: ChatMessage[];
  /** 失败原因(rewound=false 时) */
  reason?: string;
}

/**
 * 列出 history 中所有可回退的 rewind 点(user 消息位置)。
 * 参考行业 Agent 框架的 rewind/points 设计。
 */
export function listRewindPoints(history: ChatMessage[]): RewindPoint[] {
  const points: RewindPoint[] = [];
  let promptIndex = 0;
  let lastUserTimestamp: string | null = null;
  for (let i = 0; i < history.length; i++) {
    const msg = history[i]!;
    if (msg.role === 'user') {
      points.push({
        promptIndex,
        messageCount: i + 1,
        timestamp: lastUserTimestamp ?? new Date().toISOString(),
        preview: msg.content.slice(0, 60),
      });
      promptIndex++;
    }
    // 简化:不持久化 timestamp,用当前时间占位
    lastUserTimestamp = new Date().toISOString();
  }
  return points;
}

/**
 * P0-2 回退 history 到指定 prompt 索引 — 参考行业 Agent 框架的 rewind/execute 设计。
 *
 * @param history 当前对话历史(会被切片但不原地修改)
 * @param request 回退请求
 * @returns RewindResponse,rewoundHistory 为切片后的新 history
 */
export function rewindHistory(history: ChatMessage[], request: RewindRequest): RewindResponse {
  if (history.length === 0) {
    return {
      rewound: false,
      rewoundTo: 0,
      removedCount: 0,
      rewoundHistory: history,
      reason: 'history 为空,无内容可回退',
    };
  }

  const mode: RewindMode = request.mode ?? 'all';
  const points = listRewindPoints(history);
  if (points.length === 0) {
    return {
      rewound: false,
      rewoundTo: 0,
      removedCount: 0,
      rewoundHistory: history,
      reason: '无 user 消息,无可回退点',
    };
  }

  // 默认回退 1 步(到上一个 user 消息之前)
  const targetIdx = request.targetPromptIndex !== undefined
    ? Math.max(0, Math.min(request.targetPromptIndex, points.length - 1))
    : Math.max(0, points.length - 2);

  if (request.targetPromptIndex === undefined && points.length === 1) {
    // 只有一个 user,且未显式指定,清空所有
    return {
      rewound: true,
      rewoundTo: 0,
      removedCount: history.length,
      rewoundHistory: [],
    };
  }

  // 找到目标 prompt 对应的 history 切片位置
  const targetPoint = points[targetIdx];
  if (!targetPoint) {
    return {
      rewound: false,
      rewoundTo: 0,
      removedCount: 0,
      rewoundHistory: history,
      reason: `目标 prompt 索引 ${targetIdx} 超出范围`,
    };
  }

  // 切片:保留到 targetPoint.messageCount(含目标 user)
  const sliced = history.slice(0, targetPoint.messageCount);
  const removedCount = history.length - sliced.length;

  // 按模式过滤
  let rewoundHistory: ChatMessage[];
  if (mode === 'user_only') {
    // 仅回退 user 消息(保留 assistant)
    // 语义:把目标 user 之后的所有 user 移除,assistant 保留
    rewoundHistory = history.filter((m, i) => {
      if (i < targetPoint.messageCount) return true;
      return m.role !== 'user';
    });
  } else if (mode === 'assistant_only') {
    rewoundHistory = history.filter((m, i) => {
      if (i < targetPoint.messageCount) return true;
      return m.role !== 'assistant';
    });
  } else {
    // all:全部移除目标之后的所有消息
    rewoundHistory = sliced;
  }

  // 检查 tool_call/tool_result 配对(非 force 时)
  if (!request.force) {
    const toolCallCount = rewoundHistory.filter((m) => m.role === 'assistant' && m.content.includes('```tool_call')).length;
    const toolResultCount = rewoundHistory.filter((m) => m.role === 'user' && m.content.includes('Tool Result:')).length;
    if (toolCallCount > toolResultCount) {
      return {
        rewound: false,
        rewoundTo: targetIdx,
        removedCount: 0,
        rewoundHistory: history,
        reason: `回退会破坏 tool_call/tool_result 配对(${toolCallCount} 个 tool_call 但只有 ${toolResultCount} 个 tool_result)。使用 force=true 强制回退`,
      };
    }
  }

  return {
    rewound: true,
    rewoundTo: targetIdx,
    removedCount: removedCount,
    rewoundHistory,
  };
}

/**
 * 尝试从损坏的 JSON 文件内容中恢复 Session。
 * 策略:
 *   1. 找最后一个完整的 } 边界截断
 *   2. 直接 parse;失败则统计未闭合的 {/[ 并补全对应的 }/] 后再 parse
 *   3. parse 成功后用 repairSessionHistory 清理 history
 */
export function tryRecoverSessionFromCorruptedJson(raw: string): Session | null {
  const lastBrace = raw.lastIndexOf('}');
  if (lastBrace === -1) return null;
  const truncated = raw.slice(0, lastBrace + 1);

  // 第一次尝试:直接 parse
  let session = tryParseSession(truncated);
  if (session) return session;

  // 第二次尝试:补全未闭合的括号(逐字符扫描,跳过字符串字面量内的 { } [ ])
  const closed = closeUnbalancedBrackets(truncated);
  if (closed !== truncated) {
    session = tryParseSession(closed);
    if (session) return session;
  }

  return null;
}

function tryParseSession(s: string): Session | null {
  try {
    const session = JSON.parse(s) as Session;
    if (!session || typeof session !== 'object') return null;
    if (!session.id || !Array.isArray(session.history)) return null;
    const { repaired } = repairSessionHistory(session.history);
    session.history = repaired;
    return session;
  } catch {
    return null;
  }
}

/** 统计未闭合的 { / [ 并在末尾补全对应的 } / ](跳过字符串字面量) */
function closeUnbalancedBrackets(s: string): string {
  const stack: string[] = [];
  let inString = false;
  let escape = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (escape) { escape = false; continue; }
    if (ch === '\\' && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{' || ch === '[') stack.push(ch);
    else if (ch === '}') { if (stack[stack.length - 1] === '{') stack.pop(); }
    else if (ch === ']') { if (stack[stack.length - 1] === '[') stack.pop(); }
  }
  if (stack.length === 0) return s;
  // 按栈逆序补全
  let result = s;
  for (let i = stack.length - 1; i >= 0; i--) {
    result += stack[i] === '{' ? '}' : ']';
  }
  return result;
}

// Undo/Redo + Share 集成入口(主 agent 在 index.ts 调用)
export { UndoRedoManager } from './undo-redo.js';
export { ShareManager } from './share.js';
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
