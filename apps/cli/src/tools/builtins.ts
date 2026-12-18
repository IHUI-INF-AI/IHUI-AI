// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 内置工具集 — 文件读取/搜索/命令执行工具。
 *
 * 复用 file-ops.ts 的本地实现(read/ls/grep/glob/bash),
 * 包装为 Tool 接口供 Agent 工具循环调用。
 * 灵感来源:参考行业 Agent 框架的 tools crate 设计(terminal/file edit/search)。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { runSandboxed, runSandboxedAsync, precheckSandbox, DEFAULT_BLOCKED_ENV_VARS, isPathAllowedWithRealpath } from '../sandbox/index.js';
import type { SandboxResult } from '../sandbox/index.js';
import { isToolHostAvailable, runOnToolHost } from '../sandbox/tool-host.js';
// build 配置的 noUnusedLocals 不会把只在 tool-host 分支里出现的导入算作读取;
// 固定别名保留它们的引用,避免生产构建被误判为未使用。
const sandboxPrecheck = precheckSandbox
const defaultBlockedEnvVars = DEFAULT_BLOCKED_ENV_VARS
// 按操作分维的文件访问裁决(goal-b49 复现对侧能力):读正文之前先问这一层。
import { evaluateFileAccess, toAclPath, announceGuardUnjudged } from '../sandbox/file-access-policy.js';
// 第六十一轮:图像生成入口(底层走既有 /v1/images/generations,这里只补模型看得见的那一层)
import { image_generate } from './image-tools.js';
import { markPostToolCallDeferred, runDeferredPostToolCall } from '../hooks/index.js';
import { highlightCode } from '../highlight.js';
import {
  registerTask,
  registerFailedTask,
  getTask,
  listTasks,
  getTaskOutput,
  waitForTask,
  killTask,
  formatSettledTaskNotification,
} from './background-registry.js';
import { projectTaskRoster, formatTaskRoster } from './task-roster-projection.js';
import type { Tool, ToolContext, ToolResult } from './index.js';
// 危险确认的「有没有渠道 / 人答没答真」判定只住 `resolveDangerousConfirmation` 一处
// (契约声明见 tools/index.ts 的 DangerousConfirmationCallback);本文件的 handler 只传上下文,
// 不得再各自读 ctx.confirmDangerous 判放行 —— 由 tests/danger-gate-wiring.test.ts 的 W7 钉住。
import { resolveDangerousConfirmation } from './index.js';
import { mapTerminalState, ABORTED_BEFORE_COMPLETION_NOTE } from './failure-classification.js';
import { todo_read, todo_write } from './todo-write.js';
import { ask_user_question } from './ask-user.js';
import { gateCommandExecution, describeCommandBlock } from './command-safety.js';
import { tryParseJson, isRecord } from '../util/json.js';
import { withMissingFileSuggestion } from '../util/file-suggest.js';
import {
  FILE_UNCHANGED_STUB,
  createReadFileStateKey,
  getReadFileStateMap,
  isCachedReadFresh,
} from './read-file-state.js';
import {
  backfillFromCatCommand,
  getBashReadStateHint,
  markStalePreviouslyRead,
} from './bash-read-file-state.js';
import {
  EMPTY_FILE_REMINDER,
  READ_MAX_OUTPUT_TOKENS,
  buildOffsetBeyondEofReminder,
  buildReadOutputTooManyTokensMessage,
  createTokenCapPartialView,
  estimateReadTokens,
} from './read-text-budget.js';
import { MAX_LINE_SCAN_BYTES, readLineWindow } from './line-window-reader.js';
import { resolveRipgrepBin, RG_PATH_ENV } from './ripgrep-bin.js';
import {
  terminal_open,
  terminal_send,
  terminal_read,
  terminal_resize,
  terminal_close,
} from './terminal.js';

const MAX_READ_LINES = 500;
const MAX_GREP_RESULTS = 50;
const MAX_GLOB_RESULTS = 50;
const IGNORED_DIRS = new Set([
  'node_modules', '.git', 'dist', '.next', '.output', '.wxt', 'target',
  // 2026-12-04 生产实测:真正把 glob/grep 拖死的是这些"依赖/构建/虚拟环境"目录 ——
  // 一个 .venv 就能塞进十万级条目,而它们永远不是要找的源文件。
  '.venv', 'venv', '__pycache__', '.pytest_cache', '.mypy_cache',
  '.turbo', '.cache', '.parcel-cache', '.gradle', 'Pods', 'DerivedData', 'coverage',
]);
/** 搜索类工具的扫描预算:到点即停并明说"没扫完",不让一次找文件把会话挂死。 */
const SEARCH_SCAN_BUDGET_MS = 8000;
/** 目录数上限:时间预算在慢盘/杀软扫描下可能失准,再加一道确定性的闸。 */
const SEARCH_MAX_DIRS = 20000;

/**
 * read_file 的**字节**上限。此前只有 `MAX_READ_LINES` 一道行数闸、没有字节闸,而那道闸
 * 在本处结构上不起作用:实现是 `fs.readFileSync(abs,'utf-8')` —— **先把整个文件读进内存**,
 * 再 `split('\n')` 切前 500 行。于是行闸既不省内存也不防"行数少而单行超长"的文件
 * (minified JS、单行 JSON、CSV 导出),峰值内存与文件实际大小同阶。
 *
 * 取值依据:500 行 × 常见源码行宽(<200 B)≈ 100 KB,给 5 倍余量到 **512 KB** ——
 * 足以容纳合法的超长行(打包产物 / data URI)而不至于让一次 read_file 把半兆字节
 * 塞进模型上下文。超限**必须如实截断并带出总量**(见 `read_file` 里的 ASCII 标注行),
 * 不得静默变短:静默变短等于伪造完整性。
 *
 * `export` 只为让回归测试引用**同一个数**,而不是在测试里再抄一份字面量 ——
 * 抄一份就是第二处真相:哪天一改,测试会安静地验一个仓库里已不存在的边界。
 */
export const MAX_READ_BYTES = 512 * 1024;

/**
 * 二进制嗅探窗口(字节)。
 *
 * 病灶:此处注释长期写着"前 1024 字节内有 NULL 视为二进制",而实现只
 * `fs.readSync(fd, buf, 0, 8, 0)` 读 **8 字节** —— 散文与实现分叉。两边都有理,
 * 就说明其中一边没被落实,所以选窗口要给依据而不是随手对齐:
 *  - magic number 判据最长 6 字节(RAR / 7Z),8 字节对它**够用**;
 *  - "通用 NULL 嗅探"却是个**采样判定**:8 字节的样本会把"前几字节是 ASCII 头、
 *    载荷从第 9 字节起才是二进制"的文件读成文本,进而整份按 utf-8 解码回灌模型。
 * 故把实现**升**到注释承诺的 1024,而不是把注释降到 8 —— 改小实现是"把文档里承诺的
 * 防护删掉",改大实现才是"把承诺的防护装上",只有后者算修 bug。
 * 成本:一次 1 KB 读,相对紧随其后的文件读取可忽略。
 *
 * `export` 同 `MAX_READ_BYTES`:回归要造"NULL 恰在窗口内 / 窗外"的成对夹具,
 * 在测试里再抄一个 1024 就成了第二处真相(窗口一改,测试安静地验一条不存在的边界)。
 */
export const BINARY_SNIFF_BYTES = 1024;

export type BundledToolPlan =
  | { disposition: 'use'; reason: 'bundled' | 'explicit-host'; source: 'bundled' | 'host'; path: string }
  | {
      disposition: 'unjudged';
      reason:
        | 'path-invalid'
        | 'presence-unmeasured'
        | 'host-not-substitute'
        | 'host-absent'
        | 'header-unmeasured'
        | 'header-truncated'
        | 'arch-unrecognized';
      source: 'none';
      path: '';
    }
  | { disposition: 'refused'; reason: 'foreign-arch' | 'not-pe'; source: 'none'; path: '' };

const PE_MACHINE_BY_ARCH: Record<string, number> = {
  x64: 0x8664,
  arm64: 0xaa64,
  ia32: 0x14c,
};

function peBytes(header: unknown): Uint8Array | null {
  if (header instanceof Uint8Array) return header;
  if (!Array.isArray(header) || header.some((item) => !Number.isInteger(item) || item < 0 || item > 255)) {
    return null;
  }
  return Uint8Array.from(header);
}

function peU16(bytes: Uint8Array, offset: number): number | null {
  if (offset < 0 || offset + 2 > bytes.length) return null;
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}

function peU32(bytes: Uint8Array, offset: number): number | null {
  if (offset < 0 || offset + 4 > bytes.length) return null;
  return (
    bytes[offset]! |
    (bytes[offset + 1]! << 8) |
    (bytes[offset + 2]! << 16) |
    (bytes[offset + 3]! << 24)
  ) >>> 0;
}

export type PeArchJudgment = {
  disposition: 'match' | 'unjudged' | 'refused';
  reason: 'match' | 'header-unmeasured' | 'header-truncated' | 'not-pe' | 'arch-unrecognized' | 'foreign-arch';
};

/** 只认 PE 头里的 Machine。宿主架构认不出，或头被截断，都不算匹配。 */
export function judgePeArch(input: { hostArch: unknown; header: unknown }): PeArchJudgment {
  if (typeof input.hostArch !== 'string' || !(input.hostArch in PE_MACHINE_BY_ARCH)) {
    return { disposition: 'unjudged', reason: 'arch-unrecognized' };
  }
  const bytes = peBytes(input.header);
  if (bytes === null) return { disposition: 'unjudged', reason: 'header-unmeasured' };
  if (bytes.length < 0x40) return { disposition: 'unjudged', reason: 'header-truncated' };
  if (bytes[0] !== 0x4d || bytes[1] !== 0x5a) return { disposition: 'refused', reason: 'not-pe' };
  const lfanew = peU32(bytes, 0x3c);
  if (lfanew === null || lfanew > 1024 || peU16(bytes, lfanew + 4) === null) {
    return { disposition: 'unjudged', reason: 'header-truncated' };
  }
  if (
    bytes[lfanew] !== 0x50 ||
    bytes[lfanew + 1] !== 0x45 ||
    bytes[lfanew + 2] !== 0 ||
    bytes[lfanew + 3] !== 0
  ) {
    return { disposition: 'refused', reason: 'not-pe' };
  }
  const machine = peU16(bytes, lfanew + 4);
  if (machine !== PE_MACHINE_BY_ARCH[input.hostArch]) {
    return { disposition: 'refused', reason: 'foreign-arch' };
  }
  return { disposition: 'match', reason: 'match' };
}

function bundledPathOk(value: string): boolean {
  if (!value || value.includes('\0') || value.includes('\n') || value.includes('\r')) return false;
  return !value.split(/[/\\]/).includes('..');
}

/**
 * 包内工具优先。没量到包内文件在不在,不用宿主 PATH 上的同名程序顶上。
 * 量到包内没有、且调用方显式允许时,才用宿主路径,并标明 source=host。
 */
export function selectBundledTool(input: {
  bundledPath: string | null;
  bundledExists: boolean | null;
  hostPath: string | null;
  allowHost: boolean;
  hostArch?: unknown;
  peHeader?: unknown;
}): BundledToolPlan {
  const none = (
    reason:
      | 'path-invalid'
      | 'presence-unmeasured'
      | 'host-not-substitute'
      | 'host-absent'
      | 'header-unmeasured'
      | 'header-truncated'
      | 'arch-unrecognized',
  ): BundledToolPlan => ({
    disposition: 'unjudged',
    reason,
    source: 'none',
    path: '',
  });
  const archAsked = input.hostArch !== undefined || input.peHeader !== undefined;
  const archGate = (): BundledToolPlan | null => {
    if (!archAsked) return null;
    const arch = judgePeArch({ hostArch: input.hostArch, header: input.peHeader });
    if (arch.disposition === 'match') return null;
    if (arch.disposition === 'refused') {
      const reason = arch.reason === 'foreign-arch' || arch.reason === 'not-pe' ? arch.reason : 'not-pe';
      return { disposition: 'refused', reason, source: 'none', path: '' };
    }
    const unjudgedReason =
      arch.reason === 'header-unmeasured' ||
      arch.reason === 'header-truncated' ||
      arch.reason === 'arch-unrecognized'
        ? arch.reason
        : 'header-unmeasured';
    return none(unjudgedReason);
  };
  if (input.bundledExists === null) return none('presence-unmeasured');
  if (input.bundledExists) {
    if (input.bundledPath === null || !bundledPathOk(input.bundledPath)) return none('path-invalid');
    const blocked = archGate();
    if (blocked) return blocked;
    return { disposition: 'use', reason: 'bundled', source: 'bundled', path: input.bundledPath };
  }
  if (!input.allowHost) return none('host-not-substitute');
  if (input.hostPath === null || !bundledPathOk(input.hostPath)) return none('host-absent');
  const blocked = archGate();
  if (blocked) return blocked;
  return { disposition: 'use', reason: 'explicit-host', source: 'host', path: input.hostPath };
}

// ==================== Ripgrep 集成 ====================
//
// 引擎标识与"降级留痕"的口径对齐本仓 Python 侧的
// `apps/ai-service/app/services/rg_fallback_parity.py`(`ENGINE_RIPGREP` /
// `ENGINE_PYTHON_WALK` + `degraded_reason`),不另造一套说法。名字刻意不逐字照抄
// (`js-walk` 而非 `python-walk`):两侧确实不是同一份实现,同名会被读成同源。
// 共用的是那一条规矩:**降级必须留痕,不得用 rg 的名义报告一次纯遍历扫描**;
// 而"rg 跑了但报错"尤其不得折叠成"确实没有匹配"(那正是本票的病灶)。
const ENGINE_RIPGREP = 'ripgrep';
const ENGINE_JS_WALK = 'js-walk';

/** rg 的退出码约定(与 Python 侧同一份注释):0=有匹配,1=无匹配(合法结论),>=2=真失败。
 *  `0` 那一档已不由本文件判 —— 可用性探测交给 `ripgrep-bin.ts` 的 `--version` 真跑。 */
const RG_EXIT_NO_MATCH = 1;

/**
 * 把外部命令的多行 stderr 压成一行并截断。
 * 两个理由:① 换行会把结论行冲散(下游按行读);② 外部内容里的换行是注入面,不进结论。
 */
function oneLine(raw: string, max = 300): string {
  const s = raw.replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

/**
 * 结论尾注:这一份答案出自**哪条通道**、**为什么走了降级**。
 * `degradedReason` 非 null = 本次不是 rg 答的,原因必须让调用方(模型)看得见 ——
 * 它决定"没有匹配"是一句可信的否定,还是一句"我没查出来"。
 * 文案用 ASCII:这一行是给模型读的事实,而本文件受守门 70(硬编码中文基线棘轮,
 * 额度 = max(基线 JSON 该文件一条, 该文件 HEAD 自身的命中数))约束 ——
 * 新增一个中文界面字面量就是凭空 +1,越过额度即拦提交。同款取舍见 `tools/index.ts`
 * 的 `execBudgetResult` 注释(它的结论与这里相同:**给模型读的事实走 ASCII**)。
 */
function engineNote(engine: string, degradedReason: string | null): string {
  const parts = [`engine=${engine}`];
  if (degradedReason) parts.push(`degraded_reason=${oneLine(degradedReason)}`);
  return `\n[${parts.join(' ')}]`;
}

interface RipgrepProbe {
  available: boolean;
  /** available=false 时的原因 —— 探测失败必须可解释,不得只留一个布尔。 */
  reason: string | null;
}

let ripgrepProbe: RipgrepProbe | null = null;

/**
 * 探测 rg 是否可用,并**把"为什么不可用"一起带出来**。
 *
 * 旧实现 `hasRipgrep(): boolean` 探测失败(rg 不在 PATH / 派生失败 / 超时)只留 false,
 * 调用方静默走 JS walk —— 于是"这台机没装 rg"与"装了 rg 且确实搜不到"在结果上同形,
 * 而后者才是模型敢下否定结论的唯一依据。
 */
function probeRipgrep(): RipgrepProbe {
  if (ripgrepProbe) return ripgrepProbe;
  // 2026-11-05:命令不再写死裸名 'rg'。本机 rg 不在 PATH 但 ripgrep 15.1.0 就在盘上,
  // 写死裸名的后果是 grep 工具整年降级 js-walk ⇒ 检索假阴性(见 tools/ripgrep-bin.ts 头注)。
  const rg = resolveRipgrepBin();
  if (rg.verified) {
    ripgrepProbe = { available: true, reason: null };
  } else {
    ripgrepProbe = {
      available: false,
      reason:
        `ripgrep not resolvable (tried: ${rg.tried.slice(0, 6).join(' | ') || 'no candidates'}); ` +
        `set ${RG_PATH_ENV} to an absolute rg path to pin it`,
    };
  }
  return ripgrepProbe;
}

interface RgMatch {
  file: string;
  line: number;
  text: string;
}

/**
 * 一次 rg 调用的**三态**结论。
 *
 * 病灶(本票修的):旧签名是 `RgMatch[] | null` —— 只有"spawn 失败 / 被杀"才回 null
 * 去走 JS walk;而 rg 退出码 **2**(正则语法错:默认引擎不支持 `(?!`、`(?<=` 等
 * lookaround,实测 15.0.0 回 `regex parse error` + 空 stdout)既不降级也不报错,
 * 空数组被下游 `if (rgMatches.length === 0) return '未找到匹配'` 当成合法答案。
 * 于是坏正则的搜索**永远**"什么都没找到",而调用方读到的是 `success:true` ——
 * 模型据此下"确实不存在"的幻觉式否定结论。
 *
 * 三态把这三件事分开:有匹配 / 确认无匹配(rg 退出码 1)/ 失败。失败**不得**折叠进无匹配。
 */
type RgOutcome =
  | { state: 'hits'; matches: RgMatch[]; warning: string | null }
  | { state: 'no-match' }
  | { state: 'failed'; reason: string };

function execRipgrep(pattern: string, opts: { cwd: string; searchPath: string; type?: string; glob?: string; max: number }): RgOutcome {
  const probe = probeRipgrep();
  if (!probe.available) return { state: 'failed', reason: probe.reason ?? 'ripgrep is unavailable' };
  const args = ['--json', '--no-heading', '-i', `--max-count=${opts.max}`];
  if (opts.type) args.push('--type', opts.type);
  if (opts.glob) args.push('-g', opts.glob);
  // `--` 收掉另一条同类入口:以 `-` 开头的 pattern 会被 rg 当成命令行选项解析而退出码 2,
  // 在旧实现里那同样表现为"没有匹配"。Python 侧 search_file_contents 也带这个分隔符。
  args.push('--', pattern, opts.searchPath);
  const result = spawnSync(resolveRipgrepBin().cmd, args, {
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: opts.cwd,
    encoding: 'utf-8',
    timeout: 30_000,
    maxBuffer: 5 * 1024 * 1024,
    windowsHide: true,
  });
  const stderr = oneLine(typeof result.stderr === 'string' ? result.stderr : '');
  // 进程没正常起来(ENOENT / 超时被杀 / status=null):这是失败,不是"没有匹配"。
  if (result.error || result.status === null) {
    const why = result.error instanceof Error ? result.error.message : 'no exit code (process killed or timed out)';
    return { state: 'failed', reason: `ripgrep did not finish: ${why}` };
  }
  const status = result.status;
  if (status >= 2) {
    return {
      state: 'failed',
      reason:
        `ripgrep exit ${status}: ${stderr || '(no stderr)'} - ` +
        'most likely the pattern uses syntax the default rg engine rejects (lookaround such as (?! or (?<= needs -P/PCRE2) or is an invalid regex; use a supported pattern or simplify it',
    };
  }
  if (status === RG_EXIT_NO_MATCH) {
    // rg 报"没有匹配"却又抱怨了点别的 —— 这一份"没有"不可信,按失败处理。
    return stderr
      ? { state: 'failed', reason: `ripgrep reported no match but wrote to stderr: ${stderr}` }
      : { state: 'no-match' };
  }
  const matches: RgMatch[] = [];
  let unparsed = 0;
  for (const line of ((result.stdout as string) ?? '').split('\n')) {
    if (!line.trim()) continue;
    try {
      const obj = tryParseJson(line);
      if (
        isRecord(obj) &&
        obj.type === 'match' &&
        isRecord(obj.data) &&
        isRecord(obj.data.path) &&
        typeof obj.data.path.text === 'string'
      ) {
        const data = obj.data as { path: { text: string }; line_number?: unknown; lines?: unknown };
        const lines = isRecord(data.lines) && typeof data.lines.text === 'string' ? data.lines.text : '';
        matches.push({
          file: path.relative(opts.cwd, data.path.text),
          line: typeof data.line_number === 'number' ? data.line_number : 0,
          text: lines.trimEnd().slice(0, 120),
        });
        if (matches.length >= opts.max) break;
      }
      // JSON 但不是 match(begin / end / context 等):rg --json 的正常事件,不计异常。
    } catch {
      // 连 JSON 都不是 —— 输出形态与 `--json` 约定不符,是"通道坏了"的指纹。
      unparsed += 1;
    }
  }
  if (matches.length === 0) {
    // 退出码 0 而一条都没解析出来:rg 只在**有匹配**时返回 0,所以这一格只能是
    // 输出形态变了(非 JSON 行)。不得把它读成"确实没有匹配"。
    return { state: 'failed', reason: `ripgrep exited 0 but yielded 0 parsed matches (${unparsed} non-JSON output lines); an unreadable channel is not "no match"` };
  }
  // 退出码 0 且有命中,但 stderr 有内容(典型:某个路径 Permission denied 被跳过):
  // 结果是**部分**答案 ⇒ 如实带 warning,不得让它冒充完整覆盖(否则"这个文件里肯定没有"
  // 这种结论又会从一次不完整的搜索里长出来)。
  return { state: 'hits', matches, warning: stderr ? oneLine(stderr) : null };
}

function resolvePath(ctx: ToolContext, filePath: string): string {
  return path.isAbsolute(filePath) ? filePath : path.resolve(ctx.workspacePath, filePath);
}

function relativePath(ctx: ToolContext, absPath: string): string {
  return path.relative(ctx.workspacePath, absPath);
}

/** realpath 存在即解析(用于目录/文件搜索根的容器性判定;不存在返回原路径)。 */
function realpathOrSelf(target: string): string {
  try {
    return fs.realpathSync(target);
  } catch {
    return path.resolve(target);
  }
}

/** target 是否严格落在 root 之下(root 自身也算在内)。 */
function isWithinRootPath(root: string, target: string): boolean {
  const rel = path.relative(path.resolve(root), path.resolve(target));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * 读侧 ACL 的"这条路径能不能把正文交出去"单点判据(供 grep 通道逐文件复用)。
 * 与 read_file 走同一份 `evaluateFileAccess`;此处只回答 enforce-deny 与否。
 */
function isReadAclBlocked(ctx: ToolContext, filePath: string): boolean {
  const verdict = evaluateFileAccess('read', toAclPath(ctx.workspacePath, filePath), ctx.workspacePath);
  return verdict.blocked;
}

const TYPE_EXT_MAP: Record<string, string[]> = {
  ts: ['.ts', '.tsx'], js: ['.js', '.jsx'], py: ['.py'],
  json: ['.json'], css: ['.css', '.scss'], md: ['.md', '.markdown'],
  go: ['.go'], rs: ['.rs'], java: ['.java'], c: ['.c', '.h'], cpp: ['.cpp', '.hpp'],
};

function matchesType(filename: string, type: string): boolean {
  const exts = TYPE_EXT_MAP[type.toLowerCase()];
  if (!exts) return true;
  return exts.includes(path.extname(filename).toLowerCase());
}

function matchesGlob(filePath: string, rootPath: string, pattern: string): boolean {
  const rel = path.relative(rootPath, filePath).replace(/\\/g, '/');
  const regexStr = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '<<<GLOBSTAR>>>')
    .replace(/\*/g, '[^/]*')
    .replace(/<<<GLOBSTAR>>>/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${regexStr}$`).test(rel);
}

/**
 * 只读文件头部至多 `maxBytes` 字节(而不是"整份读进内存再切行")。
 *
 * 截断落在多字节序列中间时 `toString('utf8')` 会产出一个尾部 U+FFFD —— 这里把它去掉:
 * 留着它等于让"读取边界"冒充文件内容,下一次按这份文本去改就会改错。
 * `totalBytes` 用 fstat 现取,与 `bytesRead` 同一次句柄内比对,避免与调用方的 stat 抢时序。
 */
function readHeadOfFile(abs: string, maxBytes: number): {
  text: string;
  bytesRead: number;
  totalBytes: number;
  byteTruncated: boolean;
} {
  const fd = fs.openSync(abs, 'r');
  try {
    const totalBytes = fs.fstatSync(fd).size;
    const want = Math.min(maxBytes, totalBytes);
    if (want <= 0) return { text: '', bytesRead: 0, totalBytes, byteTruncated: false };
    const buf = Buffer.alloc(want);
    const bytesRead = fs.readSync(fd, buf, 0, want, 0);
    const byteTruncated = totalBytes > bytesRead;
    let text = buf.subarray(0, bytesRead).toString('utf8');
    if (byteTruncated && text.endsWith('\uFFFD')) text = text.slice(0, -1);
    return { text, bytesRead, totalBytes, byteTruncated };
  } finally {
    try {
      fs.closeSync(fd);
    } catch {
      // 关闭失败不改变"已经读到的这些字节"这一事实
    }
  }
}

/**
 * read_file 的 offset/limit 入参归一:非正整数一律按"未提供"处理(容错而非报错,
 * 与工具其余参数的宽松口径一致);范围语义与上游 Read 相同,offset 为 1-based 行号。
 */
function normalizeReadRangeParam(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1
    ? Math.floor(value)
    : undefined;
}

/** 正文 + 行号前缀(与 read_file 其余路径同一形态:行号右对齐 4 位 + 两空格) */
function numberLines(text: string, startLine: number, filePath: string): string {
  return highlightCode(text, filePath)
    .split('\n')
    .map((l, i) => `${String(startLine + i).padStart(4)}  ${l}`)
    .join('\n');
}

/**
 * 超字节闸文件的**按行窗口**读取(本票的修复面)。
 *
 * 为什么必须单独一条路径:此前 `byteTruncated === true` 时代码把
 * `readHeadOfFile` 读到的「首 512KB」当成整份文件,于是
 *  (a) 总行数被算成"首 512KB 内的行数",超过它的 offset 一律返回假 EOF;
 *  (b) 即便不越界,range 读读到的也是**文件开头**那几行,不是点名的行。
 * 512KB 以内的文件继续走原快路径(`text.split('\n')`),行为逐字不变。
 *
 * 返回 `record` 而不自己写缓存:越界/判不了这两条分支**不得**登记已读状态
 * (与快路径一致 —— 模型没见过那个窗口,登记了会让读后写校验以为它读过)。
 */
function readWindowedFile(
  abs: string,
  filePath: string,
  offset: number | undefined,
  limit: number | undefined,
): { record: false; result: ToolResult } | { record: true; isPartialView: boolean; result: ToolResult } {
  const startLine = offset ?? 1;
  const win = readLineWindow(abs, {
    offset: startLine,
    limit,
    maxBytes: MAX_READ_BYTES,
    // 扫描硬上限显式写在这里(而不是只靠模块默认值):"数不完就报至少 N 行"是本路径的对外承诺
    byteCap: MAX_LINE_SCAN_BYTES,
  });

  // ① 确实越界:给的行数是**真实总行数**(扫描已到文件末尾,这个数是结论而不是下界)。
  if (win.offsetResolution === 'beyond-eof') {
    return {
      record: false,
      result: { success: true, output: buildOffsetBeyondEofReminder(startLine, win.totalLines) },
    };
  }

  // ② 判不了:扫描撞上硬上限,offset 是否越界**无从确认**。
  //    这里绝不回 EOF 提示,也不报一个"看起来像结论"的小行数 —— 判不了就说判不了。
  if (win.offsetResolution === 'indeterminate') {
    return {
      record: false,
      result: {
        success: true,
        output:
          `<system-reminder>Warning: the file has at least ${win.totalLines} lines ` +
          `(line counting stopped at the ${win.bytesScanned}-byte scan cap of this ${win.totalBytes}-byte file). ` +
          `The provided offset (${startLine}) lies past what this scan could confirm, ` +
          `so whether it is beyond the end of the file is UNKNOWN.</system-reminder>`,
      },
    };
  }

  const viewText = win.lines.join('\n');
  const tokenCount = estimateReadTokens(viewText);

  // ③ token 预算。两条分叉的判据不是"是不是 range 读",而是**窗口本身读全了没有**:
  //    - 窗口完整读到(win.byteLimited=false)却超 token 预算 ⇒ 硬错:模型点名的范围
  //      本身就太大,替它砍等于静默改答,必须让它自己改参数(既有契约不变);
  //    - 窗口已被字节闸截过(win.byteLimited=true)⇒ 改答**已经发生**且无法回避
  //      (512KB 正文必然超 25000 token),此时再喊"改小窗口"只会让模型原地打转;
  //      改用带续读 offset 的部分视图:如实点名看了哪几行,下一步照 offset 走即可。
  //      这一条是本票新增路径的必要让步 —— 否则"大文件尾部"又一次结构上不可达。
  if (tokenCount > READ_MAX_OUTPUT_TOKENS) {
    if (limit !== undefined && !win.byteLimited) {
      return {
        record: false,
        result: {
          success: false,
          output: '',
          error: buildReadOutputTooManyTokensMessage(tokenCount, filePath),
          errorType: 'read_output_too_many_tokens',
        },
      };
    }
    const partial = createTokenCapPartialView({
      content: viewText,
      startLine,
      totalLines: win.totalLines,
      tokenCount,
    });
    if (partial) {
      return {
        record: true,
        isPartialView: true,
        result: {
          success: true,
          output:
            `<system-reminder>${partial.partialViewNotice}</system-reminder>\n\n` +
            numberLines(partial.content, partial.startLine, filePath),
        },
      };
    }
    return {
      record: false,
      result: {
        success: false,
        output: '',
        error: buildReadOutputTooManyTokensMessage(tokenCount, filePath),
        errorType: 'read_output_too_many_tokens',
      },
    };
  }

  const output = numberLines(viewText, startLine, filePath);
  const notes: string[] = [];
  // 位置注记:这是给模型的事实(ASCII),行数是**真实总行数**;撞了扫描上限就带"至少"。
  const totalLabel = win.totalLinesExact
    ? String(win.totalLines)
    : `at least ${win.totalLines} (line counting stopped at the ${win.bytesScanned}-byte scan cap)`;
  notes.push(`\n...(lines ${win.startLine}-${win.endLine} of ${totalLabel})`);
  if (win.byteLimited) {
    // 字节闸是"单次正文上限",不是"文件只有这么长":报清已回字节与截断位置。
    notes.push(
      `\n...(truncated: the window was capped at ${MAX_READ_BYTES} bytes — ${win.bytesRead} bytes returned ` +
        `from this ${win.totalBytes}-byte file; content after line ${win.endLine} was NOT inspected)`,
    );
  }

  const result: ToolResult = { success: true, output: output + notes.join('') };
  if (win.byteLimited) {
    // G-720:同样的两个量落成事实字段(结论由执行器边界从两条字节数推导)。
    result.truncationFacts = {
      originalBytes: win.totalBytes,
      returnedBytes: win.bytesRead,
      budgetStrategy: 'truncate',
    };
  }
  return { record: true, isPartialView: win.byteLimited, result };
}

export const read_file: Tool = {
  name: 'read_file',
  description:
    '读取文件内容(带行号,代码语法高亮)。参数:path(文件路径,相对工作区根目录),offset(可选,起始行号 1-based),limit(可选,最多读取行数)。支持文本文件;PDF/PPTX/image 等二进制文件返回类型提示。文件超 token 预算时返回带续读 offset 的部分视图;同一会话内文件未变时重复读返回 Wasted call 短路。',
  dangerLevel: 'read',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'fs.read',
      reason: '只读读取工作区文件内容,不修改文件,无需批准',
      riskLevel: 'read',
      effectScope: 'workspace',
      requiresApproval: false,
    },
    resultBudget: {
      inlineLimitBytes: 32 * 1024,
      providerVisibleLimitBytes: 16 * 1024,
      policy: 'truncate',
      preview: { bytes: 4096, lines: 80, from: 'head' },
    },
  },
  parameters: {
    path: { type: 'string', description: '要读取的文件路径' },
    offset: { type: 'number', description: '起始行号(1-based)。缺省从第 1 行读。' },
    limit: { type: 'number', description: '最多读取的行数。缺省读到文件尾(受字节/行数/token 上限约束)。' },
  },
  required: ['path'],
  async execute(args, ctx): Promise<ToolResult> {
    const filePath = args.path as string;
    if (!filePath) return { success: false, output: '', error: '缺少 path 参数' };
    const offset = normalizeReadRangeParam(args.offset);
    const limit = normalizeReadRangeParam(args.limit);
    const abs = resolvePath(ctx, filePath);
    // 读侧访问裁决(此前全仓只有写侧一处 folder_trust 消费点,凭据文件可被 read_file 整份读出)。
    // 判据在**任何 fs 调用之前**:命中 deny 就一个字节都不读,也不外泄存在性之外的信息。
    const aclRead = evaluateFileAccess(
      'read',
      toAclPath(ctx.workspacePath, filePath),
      ctx.workspacePath,
    );
    // 守护面清单不可判 ⇒ 出声一次(不改结论、不放宽档):S7 把 unjudged 透到消费点
    announceGuardUnjudged(ctx.workspacePath, aclRead.guard, 'read_file');
    if (aclRead.blocked) {
      return {
        success: false,
        output: '',
        error: aclRead.note ?? `按文件访问裁决禁止读取 ${filePath}`,
      };
    }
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
      return { success: false, output: '', error: `文件读不到,不能把它说成不存在: ${filePath}` };
    }
    if (stat.isDirectory()) return { success: false, output: '', error: `是目录,不是文件: ${filePath}` };

    // G-937971 file_unchanged 短路:cacheKey=(path,offset,limit),mtime+size 同 ⇒
    // 回 stub 不重发内容;partial 视图(截断过)永不短路,外部改写 ⇒ 缓存自然失效。
    const readState = getReadFileStateMap(ctx);
    const cacheKey = createReadFileStateKey(abs, offset, limit);
    const cached = readState.get(cacheKey);
    if (cached && !cached.writtenByTool && isCachedReadFresh(cached, stat)) {
      return { success: true, output: FILE_UNCHANGED_STUB };
    }

    // P0-8 二进制文件检测:PDF/PPTX/image 等不强制解析,返回类型化提示(做减法:不引入重依赖)
    const ext = path.extname(abs).toLowerCase();
    const binaryHint = detectBinaryFile(abs, ext, stat.size);
    if (binaryHint) return { success: true, output: binaryHint };

    // 字节闸在**读取处**生效(旧写法是 readFileSync 整份进内存再切 500 行,行闸形同虚设)。
    let text: string;
    let bytesRead: number;
    let totalBytes: number;
    let byteTruncated: boolean;
    try {
      ({ text, bytesRead, totalBytes, byteTruncated } = readHeadOfFile(abs, MAX_READ_BYTES));
    } catch {
      return { success: false, output: '', error: `文件读不到,不能把它说成是空的: ${filePath}` };
    }

    /** 记一条已读缓存(partial 标记决定它能否被下次短路复用) */
    const recordReadState = (isPartialView: boolean): void => {
      readState.set(cacheKey, {
        path: abs,
        offset,
        limit,
        isPartialView,
        mtimeMs: stat.mtimeMs,
        sizeBytes: stat.size,
        recordedAt: Date.now(),
      });
    };

    // G-937972:空文件给 system-reminder 警示而非空输出/报错(沉默会被读成"没内容可读")。
    // 空文件也要登记已读状态:否则"读过空文件"在 write_file/edit_file 的读后写校验里
    // 永远不算读过,而每次重读都还是空文件 ⇒ 该文件结构上写不进去(死锁,方向性 bug)。
    if (text === '') {
      recordReadState(false);
      return { success: true, output: EMPTY_FILE_REMINDER };
    }

    // 字节闸只限制"单次回给模型的正文",不限制"只许认识文件前 512KB"。
    // 因此**超限且点名了行窗口**时改走按行定位读取器:行数取真实总行数、
    // 窗口按行切、再按字节上限截取。整读(无 offset/limit)保持原样。
    const isRangeRead = offset !== undefined || limit !== undefined;
    if (byteTruncated && isRangeRead) {
      const windowed = readWindowedFile(abs, filePath, offset, limit);
      if (windowed.record) recordReadState(windowed.isPartialView);
      return windowed.result;
    }

    const allLines = text.split('\n');
    // G-937972:offset 越过文件末尾给 system-reminder 警示(真实行数是续读坐标,不是错误)。
    if (offset !== undefined && offset > allLines.length) {
      return { success: true, output: buildOffsetBeyondEofReminder(offset, allLines.length) };
    }

    // 视图选择:range 读按点名窗口;整读先过行数闸(既有行为,保持不变)。
    const startIdx = offset === undefined ? 0 : offset - 1;
    let viewLines: string[];
    let lineTruncated = false;
    if (isRangeRead) {
      const endIdx = limit === undefined ? allLines.length : Math.min(startIdx + limit, allLines.length);
      viewLines = allLines.slice(startIdx, endIdx);
    } else if (allLines.length > MAX_READ_LINES) {
      viewLines = allLines.slice(0, MAX_READ_LINES);
      lineTruncated = true;
    } else {
      viewLines = allLines;
    }
    const viewText = viewLines.join('\n');
    const startLine = startIdx + 1;

    // 字节闸优先:截断过的视图已如实标注"后面没读",token 部分视图不再叠加第二种截断故事
    // (两条截断说明同屏会让模型不知道该信哪一条)。此路径保持既有输出逐字不变。
    if (byteTruncated) {
      const highlighted = highlightCode(viewLines.join('\n'), filePath);
      const output = highlighted.split('\n').map((l, i) => `${String(startLine + i).padStart(4)}  ${l}`).join('\n');
      const notes: string[] = [];
      // 诚实标注(ASCII,理由见 `engineNote` 上方注释):总量 + 实读量都报出来,
      // 否则"只看到前一半"会被读成"文件就这么多"。行数在这一维**不可知**(尾部还没读),
      // 所以只报字节量,不报"共 N 行" —— 报一个算不出来的数比不报更糟。
      notes.push(`...(truncated: file is ${totalBytes} bytes, only the first ${bytesRead} bytes were read; content beyond this point was NOT inspected)`);
      if (allLines.length > MAX_READ_LINES) {
        notes.push(`\n...(仅显示前 ${MAX_READ_LINES} 行)`);
      }
      recordReadState(true);
      // G-720:同样的两个量落成**事实字段**(散文照留 —— 上面那句是给人的口径,字段是给判定用的)。
      // 这里只报事实、不写 `truncated`:结论由执行器边界从两条字节数推导(见 tools/index.ts 的
      // `normalizeToolResultTruncation`)。字节口径 = 源内容字节,不含行号前缀与注记。
      return {
        success: true,
        output: output + notes.join(''),
        truncationFacts: { originalBytes: totalBytes, returnedBytes: bytesRead, budgetStrategy: 'truncate' },
      };
    }

    // G-937972:token 预算。range 读超限 ⇒ 硬错(点名窗口被静默改小等于改答);
    // 整读超限 ⇒ 降级 0.85 预算内的部分视图 + partialViewNotice(带续读 offset)。
    const tokenCount = estimateReadTokens(viewText);
    if (tokenCount > READ_MAX_OUTPUT_TOKENS) {
      if (isRangeRead) {
        return {
          success: false,
          output: '',
          error: buildReadOutputTooManyTokensMessage(tokenCount, filePath),
          errorType: 'read_output_too_many_tokens',
        };
      }
      const partial = createTokenCapPartialView({
        content: viewText,
        startLine,
        totalLines: allLines.length,
        tokenCount,
      });
      if (partial) {
        const highlighted = highlightCode(partial.content, filePath);
        const numbered = highlighted.split('\n').map((l, i) => `${String(partial.startLine + i).padStart(4)}  ${l}`).join('\n');
        const output = `<system-reminder>${partial.partialViewNotice}</system-reminder>\n\n${numbered}`;
        recordReadState(true);
        return { success: true, output };
      }
      return {
        success: false,
        output: '',
        error: buildReadOutputTooManyTokensMessage(tokenCount, filePath),
        errorType: 'read_output_too_many_tokens',
      };
    }

    const highlighted = highlightCode(viewText, filePath);
    const output = highlighted.split('\n').map((l, i) => `${String(startLine + i).padStart(4)}  ${l}`).join('\n');
    const notes: string[] = [];
    if (lineTruncated) {
      notes.push(`\n...(仅显示前 ${MAX_READ_LINES} 行)`);
    }
    // 记缓存。isPartialView 只指被工具截断的视图(line cap 切过);range view 是点名
    // 的那一窗,不算 partial,可被下次同参读取短路复用(G-937971)。
    recordReadState(lineTruncated);
    return { success: true, output: output + notes.join('') };
  },
};

const BINARY_FILE_KINDS: Record<string, { kind: string; hint: string }> = {
  '.pdf': { kind: 'PDF 文档', hint: '使用 /bash pdftotext "<path>" - 提取文本,或 /bash pdfinfo "<path>" 查看元数据' },
  '.docx': { kind: 'Word 文档', hint: '使用 /bash pandoc -t plain "<path>" 提取文本,或 /bash unzip -p "<path>" word/document.xml 查看 XML' },
  '.doc': { kind: 'Word 文档(旧格式)', hint: '使用 /bash antiword "<path>" 或 /bash catdoc "<path>" 提取文本' },
  '.pptx': { kind: 'PowerPoint 文档', hint: '使用 /bash unzip -p "<path>" ppt/slides/slide*.xml 提取文本' },
  '.ppt': { kind: 'PowerPoint 文档(旧格式)', hint: '使用 /bash catppt "<path>" 提取文本' },
  '.xlsx': { kind: 'Excel 文档', hint: '使用 /bash unzip -p "<path>" xl/sharedStrings.xml 提取文本' },
  '.xls': { kind: 'Excel 文档(旧格式)', hint: '使用 /bash xls2csv "<path>" 提取文本' },
  '.png': { kind: 'PNG 图片', hint: '图片无法在终端直接显示;使用 /bash file "<path>" 查看元数据,或 /bash identify "<path>" (ImageMagick)' },
  '.jpg': { kind: 'JPEG 图片', hint: '图片无法在终端直接显示;使用 /bash file "<path>" 查看元数据' },
  '.jpeg': { kind: 'JPEG 图片', hint: '图片无法在终端直接显示;使用 /bash file "<path>" 查看元数据' },
  '.gif': { kind: 'GIF 图片', hint: '图片无法在终端直接显示;使用 /bash file "<path>" 查看元数据' },
  '.webp': { kind: 'WebP 图片', hint: '图片无法在终端直接显示;使用 /bash file "<path>" 查看元数据' },
  '.bmp': { kind: 'BMP 图片', hint: '图片无法在终端直接显示;使用 /bash file "<path>" 查看元数据' },
  '.svg': { kind: 'SVG 矢量图', hint: 'SVG 是 XML 文本,可改为 .xml 后缀读取;或 /bash rsvg-convert "<path>" 转图片' },
  '.mp3': { kind: 'MP3 音频', hint: '音频无法读取;使用 /bash ffprobe "<path>" 查看元数据' },
  '.mp4': { kind: 'MP4 视频', hint: '视频无法读取;使用 /bash ffprobe "<path>" 查看元数据' },
  '.mov': { kind: 'MOV 视频', hint: '视频无法读取;使用 /bash ffprobe "<path>" 查看元数据' },
  '.zip': { kind: 'ZIP 压缩包', hint: '使用 /bash unzip -l "<path>" 列出内容,或 /bash unzip -p "<path>" <file> 提取单个文件' },
  '.tar': { kind: 'TAR 压缩包', hint: '使用 /bash tar -tvf "<path>" 列出内容' },
  '.gz': { kind: 'GZip 压缩文件', hint: '使用 /bash gunzip -c "<path>" 解压输出' },
  '.rar': { kind: 'RAR 压缩包', hint: '使用 /bash unrar l "<path>" 列出内容' },
  '.7z': { kind: '7Z 压缩包', hint: '使用 /bash 7z l "<path>" 列出内容' },
  '.exe': { kind: '可执行文件', hint: '二进制文件无法读取;使用 /bash file "<path>" 查看类型' },
  '.dll': { kind: '动态链接库', hint: '二进制文件无法读取;使用 /bash file "<path>" 查看类型' },
  '.so': { kind: '共享对象', hint: '二进制文件无法读取;使用 /bash file "<path>" 查看类型' },
  '.dylib': { kind: '动态库', hint: '二进制文件无法读取;使用 /bash file "<path>" 查看类型' },
  '.class': { kind: 'Java 类文件', hint: '使用 /bash javap -p "<path>" 反汇编' },
  '.jar': { kind: 'Java JAR 包', hint: '使用 /bash unzip -l "<path>" 列出内容' },
  '.pyc': { kind: 'Python 字节码', hint: '使用 /bash python -m dis "<path>" 反汇编' },
};

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46]; // %PDF
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47]; // \x89PNG
const JPG_MAGIC = [0xff, 0xd8, 0xff];
const GIF_MAGIC = [0x47, 0x49, 0x46, 0x38]; // GIF8
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // PK\x03\x04 (zip/docx/pptx/xlsx/jar)
const RAR_MAGIC = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07]; // Rar!\x1a\x07
const SEVENZ_MAGIC = [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]; // 7z\xbc\xaf\x27\x1c

function detectBinaryFile(absPath: string, ext: string, size: number): string | null {
  // 扩展名优先(快速路径)
  const byExt = BINARY_FILE_KINDS[ext];
  if (byExt) {
    return formatBinaryHint(byExt.kind, absPath, size, byExt.hint);
  }
  // Magic number 兜底(无扩展名或扩展名异常)
  if (size < 4) return null;
  let fd: number | undefined;
  try {
    fd = fs.openSync(absPath, 'r');
    // 窗口 = BINARY_SNIFF_BYTES(1024),与下方 NULL 判据的承诺同值。
    // 此前这里分配并只读 8 字节,而注释写的是"前 1024 字节"—— 散文与实现分叉;
    // 取值依据与"为什么把实现升到注释、而不是把注释降到实现"写在 BINARY_SNIFF_BYTES 上方。
    const buf = Buffer.alloc(BINARY_SNIFF_BYTES);
    const bytesRead = fs.readSync(fd, buf, 0, BINARY_SNIFF_BYTES, 0);
    if (bytesRead >= 4 && PDF_MAGIC.every((b, i) => buf[i] === b)) {
      return formatBinaryHint('PDF 文档(magic)', absPath, size, BINARY_FILE_KINDS['.pdf']!.hint);
    }
    if (bytesRead >= 4 && PNG_MAGIC.every((b, i) => buf[i] === b)) {
      return formatBinaryHint('PNG 图片(magic)', absPath, size, BINARY_FILE_KINDS['.png']!.hint);
    }
    if (bytesRead >= 3 && JPG_MAGIC.every((b, i) => buf[i] === b)) {
      return formatBinaryHint('JPEG 图片(magic)', absPath, size, BINARY_FILE_KINDS['.jpg']!.hint);
    }
    if (bytesRead >= 4 && GIF_MAGIC.every((b, i) => buf[i] === b)) {
      return formatBinaryHint('GIF 图片(magic)', absPath, size, BINARY_FILE_KINDS['.gif']!.hint);
    }
    if (bytesRead >= 4 && ZIP_MAGIC.every((b, i) => buf[i] === b)) {
      return formatBinaryHint('ZIP/Office 文档(magic)', absPath, size, BINARY_FILE_KINDS['.zip']!.hint);
    }
    if (bytesRead >= 6 && RAR_MAGIC.every((b, i) => buf[i] === b)) {
      return formatBinaryHint('RAR 压缩包(magic)', absPath, size, BINARY_FILE_KINDS['.rar']!.hint);
    }
    if (bytesRead >= 6 && SEVENZ_MAGIC.every((b, i) => buf[i] === b)) {
      return formatBinaryHint('7Z 压缩包(magic)', absPath, size, BINARY_FILE_KINDS['.7z']!.hint);
    }
    // 检测 NULL 字节(通用二进制检测:前 BINARY_SNIFF_BYTES 字节内有 NULL 视为二进制)。
    // 这一行刻意引**常量名**而不是数字 —— 上一次就是注释写死 1024、实现写死 8,
    // 两处谁都没被机器问过,于是分叉一直活着。
    if (bytesRead >= 1 && buf.subarray(0, bytesRead).includes(0)) {
      return formatBinaryHint('二进制文件(检测到 NULL 字节)', absPath, size, '使用 /bash file "<path>" 查看类型');
    }
    return null;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
  }
}

function formatBinaryHint(kind: string, absPath: string, size: number, hint: string): string {
  const sizeStr = size < 1024 ? `${size}B` : size < 1024 * 1024 ? `${(size / 1024).toFixed(1)}KB` : `${(size / (1024 * 1024)).toFixed(1)}MB`;
  return `[${kind}] ${path.basename(absPath)} (${sizeStr})\n该文件类型当前不支持直接解析(避免引入重依赖)。\n提示:${hint.replace(/<path>/g, absPath)}`;
}

export const list_dir: Tool = {
  name: 'list_dir',
  description: '列出目录内容。参数:path(目录路径,默认工作区根目录)。',
  parameters: {
    path: { type: 'string', description: '要列出的目录路径(默认 .)' },
  },
  required: [],
  dangerLevel: 'read',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'fs.listDir',
      reason: '只读列出工作区目录条目,不修改文件,无需批准',
      riskLevel: 'read',
      effectScope: 'workspace',
      requiresApproval: false,
    },
    resultBudget: {
      inlineLimitBytes: 32 * 1024,
      providerVisibleLimitBytes: 16 * 1024,
      policy: 'truncate',
      preview: { bytes: 4096, lines: 80, from: 'head' },
    },
  },
  async execute(args, ctx): Promise<ToolResult> {
    const dirPath = (args.path as string) || '.';
    const abs = resolvePath(ctx, dirPath);
    let stat: fs.Stats;
    try {
      stat = fs.statSync(abs);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'ENOENT' || code === 'ENOTDIR') {
        return { success: false, output: '', error: `路径不存在: ${dirPath}` };
      }
      return { success: false, output: '', error: '目录读不到,不能把它说成是空的' };
    }
    if (!stat.isDirectory()) return { success: false, output: '', error: `是文件,不是目录: ${dirPath}` };
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(abs, { withFileTypes: true });
    } catch {
      return { success: false, output: '', error: '目录读不到,不能把它说成是空的' };
    }
    const dirs = entries.filter((e) => e.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
    const files = entries.filter((e) => e.isFile()).sort((a, b) => a.name.localeCompare(b.name));
    const lines: string[] = [];
    let sizeUnread = false;
    for (const d of dirs) lines.push(`${d.name}/`);
    for (const f of files) {
      try {
        const fstat = fs.statSync(path.join(abs, f.name));
        const size = fstat.size < 1024 ? `${fstat.size}B` : `${(fstat.size / 1024).toFixed(1)}K`;
        lines.push(`${f.name} (${size})`);
      } catch {
        sizeUnread = true;
        lines.push(`${f.name} (大小读不到)`);
      }
    }
    if (sizeUnread) lines.push('有文件的大小没有量到');
    return { success: true, output: lines.join('\n') };
  },
};

/**
 * 降级通道:纯 JS 递归遍历搜索(rg 不可用 / rg 失败时走这里)。
 *
 * 与 `execRipgrep` 同构地返回三态 —— 特别是**模式编译不了要判 failed**,不得回落到
 * "没有匹配":那正是本票要消灭的那一型,换条通道不能把它重新引入。
 *
 * 一处如实登记的覆盖面缺口:本函数对每个候选文件走 `fs.readFileSync` 整读,
 * **没有**字节上限(与 `read_file` 的 `MAX_READ_BYTES` 不同一码事)。刻意不在这里加:
 * 搜索通道一旦"只读前 N 字节"就必须承认尾部没查,那等于用一条性能闸换来一个
 * **静默的假否定** —— 比本票修的病灶更难查。要收这一格,得连"未扫完"的计数一起回传,
 * 属另一票的范围(已登记)。
 */
function execJsWalkGrep(
  ctx: ToolContext,
  pattern: string,
  opts: { cwd: string; searchPath: string; type?: string; glob?: string; max: number },
): { state: 'hits'; results: string[] } | { state: 'no-match' } | { state: 'incomplete'; results: string[] } | { state: 'failed'; reason: string } {
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, 'i');
  } catch (err) {
    return { state: 'failed', reason: `JS RegExp cannot compile this pattern: ${err instanceof Error ? err.message : String(err)}` };
  }
  const results: string[] = [];
  let scanComplete = true;
  // 同 glob:大仓 DFS 必须有预算,否则一次 grep 就能把会话拖到超时(这里如实落 incomplete)。
  const scanDeadline = Date.now() + SEARCH_SCAN_BUDGET_MS;
  let dirsSeen = 0;
  function readMatchedFile(entryPath: string): void {
    // 与 read_file 同一份读侧 ACL:凭据件不得经搜索通道把正文漏进结果。
    if (isReadAclBlocked(ctx, entryPath)) return;
    try {
      const content = fs.readFileSync(entryPath, 'utf-8');
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (regex.test(lines[i]!)) {
          const rel = path.relative(opts.cwd, entryPath);
          results.push(`${rel}:${i + 1} ${lines[i]!.trim().slice(0, 120)}`);
          if (results.length >= opts.max) break;
        }
      }
    } catch {
      scanComplete = false;
    }
  }
  function walk(dir: string): void {
    if (results.length >= opts.max) return;
    if (dirsSeen >= SEARCH_MAX_DIRS || Date.now() > scanDeadline) { scanComplete = false; return; }
    dirsSeen++;
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { scanComplete = false; return; }
    for (const entry of entries) {
      if (results.length >= opts.max) return;
      const entryPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        walk(entryPath);
      } else if (entry.isFile()) {
        if (opts.glob && !matchesGlob(entryPath, opts.cwd, opts.glob)) continue;
        if (opts.type && !matchesType(entry.name, opts.type)) continue;
        readMatchedFile(entryPath);
      }
    }
  }
  let root: fs.Stats;
  try {
    root = fs.statSync(opts.searchPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'ENOTDIR') {
      return { state: 'failed', reason: `path missing: ${opts.searchPath}` };
    }
    return { state: 'incomplete', results: [] };
  }
  if (root.isFile()) readMatchedFile(opts.searchPath);
  else if (root.isDirectory()) walk(opts.searchPath);
  else scanComplete = false;
  if (!scanComplete) return { state: 'incomplete', results };
  return results.length === 0 ? { state: 'no-match' } : { state: 'hits', results };
}

export const grep: Tool = {
  name: 'grep',
  description: '在文件中递归搜索正则匹配(优先用 ripgrep,遵循 .gitignore;rg 不存在或报错时降级 JS walk 并在结果里说明降级原因)。参数:pattern(正则),path(搜索路径,默认工作区根目录),type(文件类型如 ts/py),glob(路径通配如 src/**/*.ts)。',
  parameters: {
    pattern: { type: 'string', description: '正则表达式' },
    path: { type: 'string', description: '搜索路径(默认工作区根目录)' },
    type: { type: 'string', description: '文件类型过滤(如 ts/py/js,传给 rg --type)' },
    glob: { type: 'string', description: '路径通配过滤(如 src/**/*.ts,传给 rg -g)' },
  },
  required: ['pattern'],
  dangerLevel: 'read',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'search.grep',
      reason: '只读在工作区搜索文本(ripgrep),不修改文件,无需批准',
      riskLevel: 'read',
      effectScope: 'workspace',
      requiresApproval: false,
    },
    resultBudget: {
      inlineLimitBytes: 32 * 1024,
      providerVisibleLimitBytes: 16 * 1024,
      policy: 'truncate',
      preview: { bytes: 4096, lines: 80, from: 'head' },
    },
  },
  async execute(args, ctx): Promise<ToolResult> {
    const pattern = args.pattern as string;
    if (!pattern) return { success: false, output: '', error: '缺少 pattern 参数' };
    const searchPath = (args.path as string) || '.';
    const abs = resolvePath(ctx, searchPath);

    // 搜索根容器性断言(与 read_file 的凭据裁决互补):绝对路径 / `../../` 能把搜索
    // 目标带到工作区外(如 ~/.ssh、别的项目),ACL 的根层单列族对越界形态打不中。
    // 判定放在任何 fs 调用之前,越界即拒(fail closed;实路径解析封掉符号链接绕行)。
    const wsReal = realpathOrSelf(ctx.workspacePath);
    if (!isWithinRootPath(wsReal, realpathOrSelf(abs))) {
      return { success: false, output: '', error: `搜索根必须位于工作区内: ${searchPath}` };
    }
    // 搜索根本身是文件时,先过读侧 ACL(目录根由逐文件过滤覆盖)。
    let rootStat: fs.Stats;
    try {
      rootStat = fs.statSync(abs);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'ENOENT' || code === 'ENOTDIR') {
        return { success: false, output: '', error: `路径不存在: ${searchPath}` };
      }
      return { success: false, output: '', error: '路径读不到,不能把结果说成没有匹配' };
    }
    if (rootStat.isFile() && isReadAclBlocked(ctx, abs)) {
      return { success: false, output: '', error: `按文件访问裁决禁止读取 ${searchPath}` };
    }

    const rgOpts = {
      cwd: ctx.workspacePath,
      searchPath: abs,
      type: args.type as string | undefined,
      glob: args.glob as string | undefined,
      max: MAX_GREP_RESULTS,
    };

    const rg = execRipgrep(pattern, rgOpts);
    if (rg.state !== 'failed') {
      const note = engineNote(ENGINE_RIPGREP, null) + (rg.state === 'hits' && rg.warning ? `\n[ripgrep warning] ${rg.warning}` : '');
      if (rg.state === 'no-match') return { success: true, output: `未找到匹配${note}` };
      // 搜索命中的每个文件与 read_file 走同一份读侧 ACL:凭据件命中不得把正文漏进结果。
      const visible = rg.matches.filter((m) => !isReadAclBlocked(ctx, m.file));
      if (visible.length === 0) {
        return { success: true, output: `未找到匹配${note}` };
      }
      const results = visible.map((m) => `${m.file}:${m.line} ${m.text}`);
      const truncated = results.length >= MAX_GREP_RESULTS ? `\n...(仅显示前 ${MAX_GREP_RESULTS} 条,用 rg)` : '';
      return { success: true, output: results.join('\n') + truncated + note };
    }

    // rg 失败 ⇒ **带原因降级**到 JS walk。两条处置里为什么选这条:
    //   JS 的 RegExp **支持** rg 默认引擎拒绝的那一类语法(`(?!` / `(?<=` 等 lookaround
    //   是 ES2018 特性),所以对最常见的那一型失败(rg 退出码 2 = 语法不支持)降级是
    //   真能给出正确答案的;直接 success:false 会把一个本可服务的需求推回给用户。
    // 但降级不是无条件出路 —— 两条通道都答不上来时**必须如实失败**(见下面 failed 分支),
    // 否则就是"谁都没答,却回一句没有匹配",与本票立门的原病同形。
    const walk = execJsWalkGrep(ctx, pattern, rgOpts);
    if (walk.state === 'failed') {
      return {
        success: false,
        output: '',
        error:
          `grep got no answer from either channel, so this is NOT "no match":\n` +
          `[${ENGINE_RIPGREP}] ${rg.reason}\n` +
          `[${ENGINE_JS_WALK}] ${walk.reason}`,
      };
    }
    const degradedNote = engineNote(ENGINE_JS_WALK, rg.reason);
    if (walk.state === 'incomplete') {
      if (walk.results.length === 0) {
        return { success: false, output: '', error: '扫描没有完成,不能把结果说成没有匹配' };
      }
      const partialTruncated = walk.results.length >= MAX_GREP_RESULTS ? `\n...(仅显示前 ${MAX_GREP_RESULTS} 条)` : '';
      return {
        success: true,
        output: `${walk.results.join('\n')}${partialTruncated}\n扫描没有完成,下面只是已经读到的匹配${degradedNote}`,
      };
    }
    if (walk.state === 'no-match') return { success: true, output: `未找到匹配${degradedNote}` };
    const truncated = walk.results.length >= MAX_GREP_RESULTS ? `\n...(仅显示前 ${MAX_GREP_RESULTS} 条)` : '';
    return { success: true, output: walk.results.join('\n') + truncated + degradedNote };
  },
};

export const glob: Tool = {
  name: 'glob',
  description: '按文件名通配匹配文件。参数:pattern(如 *.ts, src/**/*.js)。',
  parameters: {
    pattern: { type: 'string', description: '文件名通配符(* 和 ?)' },
  },
  required: ['pattern'],
  dangerLevel: 'read',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'search.glob',
      reason: '只读按 glob 模式匹配工作区文件,不修改文件,无需批准',
      riskLevel: 'read',
      effectScope: 'workspace',
      requiresApproval: false,
    },
    resultBudget: {
      inlineLimitBytes: 32 * 1024,
      providerVisibleLimitBytes: 16 * 1024,
      policy: 'truncate',
      preview: { bytes: 4096, lines: 80, from: 'head' },
    },
  },
  async execute(args, ctx): Promise<ToolResult> {
    const pattern = args.pattern as string;
    if (!pattern) return { success: false, output: '', error: '缺少 pattern 参数' };
    // 展开 {a,b,c} 大括号(支持单层嵌套,常见 glob 扩展语法)
    const expandBraces = (p: string): string[] => {
      const match = p.match(/\{([^{}]+)\}/)
      if (!match) return [p]
      const prefix = p.slice(0, match.index)
      const suffix = p.slice(match.index! + match[0].length)
      const options = match[1]!.split(',')
      return options.flatMap((opt) => expandBraces(prefix + opt + suffix))
    }
    const patterns = expandBraces(pattern)
    // 2026-11-05 重写:旧实现把整条 pattern 做**链式字符串替换**,后一步会再吃掉前一步刚插进
    // 正则里的产物 —— `(?:.*/)?` 里的 `?` 被 `?`→`[^/]` 改掉、`*` 被 `*`→`[^/]*` 改掉,
    // 于是 `**/*attendance*` 编译成 `^([^/]:.[^/]*/)[^/][^/]*attendance[^/]*$`
    // (要求路径里有一个 `X:` 冒号段)⇒ **凡带 `**/` 的 pattern 恒不匹配**,而工具仍回
    // success:true + "未找到匹配文件"。现按段编译:先 split('/') 再把每段单独编译成
    // "不跨目录"的片段,`**` 只在段这一层解释,插进正则的东西不再参与后续替换。
    const compileSegment = (seg: string): string =>
      seg
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '[^/]*')
        .replace(/\?/g, '[^/]');
    const compilePathPattern = (p: string): string => {
      const segs = p.split('/');
      const body: string[] = [];
      let slashPending = false;
      segs.forEach((seg, i) => {
        if (seg === '**' && i < segs.length - 1) {
          body.push('(?:[^/]+/)*'); // 零或多目录:自带尾斜杠,故下一段前不再补 '/'
          slashPending = false;
          return;
        }
        if (slashPending) body.push('/');
        // 末段 `**` 收全部剩余(含"什么都没有");其余段按不跨目录编译
        body.push(seg === '**' ? '.*' : compileSegment(seg));
        slashPending = true;
      });
      return '^' + body.join('') + '$';
    };
    const matchers = patterns.map((p) => {
      if (!p.includes('/')) {
        const re = new RegExp('^' + compileSegment(p) + '$');
        return (_relPath: string, fileName: string) => re.test(fileName);
      }
      const re = new RegExp(compilePathPattern(p));
      return (relPath: string, _fileName: string) => re.test(relPath);
    });
    const results: string[] = [];
    // 结果一律以 `/` 形态呈现:匹配本来就在 `/` 形态上做,若把 Windows 反斜杠原样吐给模型,
    // 模型下一次把它当 pattern 传回来就必然失配(同一件文件两种写法,检索面因此自锁)。
    const relOf = (abs: string): string => relativePath(ctx, abs).replace(/\\/g, '/');
    let scanComplete = true;
    // 扫描预算(2026-12-04 立):prod 仓一次 `glob('**/某文件')` 的 DFS 烧掉 200s+ CPU 仍未返回,
    // 会话在首个工具调用上就被拖到超时。到点/到量即停,置 scanComplete=false 让下面如实回报
    // "没扫完、结果不全",而不是把"没扫到"说成"没有这个文件"。
    const scanDeadline = Date.now() + SEARCH_SCAN_BUDGET_MS;
    let dirsSeen = 0;
    function walk(dir: string): void {
      if (results.length >= MAX_GLOB_RESULTS) return;
      if (dirsSeen >= SEARCH_MAX_DIRS || Date.now() > scanDeadline) { scanComplete = false; return; }
      dirsSeen++;
      let entries: fs.Dirent[];
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { scanComplete = false; return; }
      for (const entry of entries) {
        if (results.length >= MAX_GLOB_RESULTS) return;
        if (entry.isDirectory()) {
          if (IGNORED_DIRS.has(entry.name)) continue;
          walk(path.join(dir, entry.name));
        } else if (matchers.some((m) => m(relOf(path.join(dir, entry.name)), entry.name))) {
          results.push(relOf(path.join(dir, entry.name)));
        }
      }
    }
    walk(ctx.workspacePath);
    if (!scanComplete && results.length === 0) {
      return { success: false, output: '', error: '扫描没有完成,不能把结果说成没有匹配文件' };
    }
    if (results.length === 0) return { success: true, output: '未找到匹配文件' };
    results.sort();
    const truncated = results.length >= MAX_GLOB_RESULTS ? `\n...(仅显示前 ${MAX_GLOB_RESULTS} 个)` : '';
    const scanNote = scanComplete ? '' : '\n扫描没有完成,下面只是已经读到的文件';
    return { success: true, output: results.join('\n') + truncated + scanNote };
  },
};

// ==================== G-896416 超时自动转后台 ====================

/**
 * 收编任务的后台预算(毫秒):与显式后台分支同款 600s,不另立第二处真相。
 * 上游 ZCode 没有这个数 —— 它的 `bash.ts:178-184` 只把执行模式切到
 * `auto_on_timeout`,后续预算由它自己的 background lifecycle 管;我方的预算
 * 统一落在注册表调用方,显式后台是 600s,收编任务沿用同一预算。
 */
const ADOPTED_BACKGROUND_BUDGET_MS = 600_000;

/** 收编任务的预算定时器记账:正常结算路径 clearTimeout + 摘除,不留悬挂句柄。 */
const adoptedDeadlineTimers = new Set<NodeJS.Timeout>();

/**
 * 前台超时钳制:默认 30s(与历史行为同值),下界 1s(防 0/负数把 race 变成
 * "还没跑就转后台"),上界 600s(与后台预算同一条天花板)。非有限数回默认。
 * `export` 只为让回归测试引用同一份实现,不在测试里抄第二处判据。
 */
export function clampForegroundTimeout(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n <= 0) return 30_000;
  return Math.min(Math.max(Math.round(n), 1_000), 600_000);
}

/**
 * 可收编判据 —— 形状照上游 ZCode `tool/handlers/bash-background-policy.ts:3-9`
 * (`isBashAutoBackgroundEligible`):trim 后非空、首 token ≠ 'sleep'(sleep 类
 * 纯等待命令转后台毫无意义,等于把无输出原样押后)。
 * 偏离如实登记:上游还有第二维"闲时 turn 才允许自动后台"(`bash.ts:138-152`
 * 的 offPeakTurn,闲时连显式后台一起拒),我方 HEAD 没有"闲时 turn"概念
 * (git grep offPeak 0 命中),该维无落点;重开条件=未来引入闲时 turn 调度。
 * `export` 同 clampForegroundTimeout:回归直接引同一份判据,不抄第二处。
 */
export function isAutoBackgroundEligible(command: string): boolean {
  const trimmed = command.trim();
  if (!trimmed) return false;
  const first = (trimmed.split(/\s+/)[0] ?? '').toLowerCase();
  return first !== 'sleep';
}

/**
 * W4-06 前台宿主路由的显式 opt-in。
 *
 * 默认只有不可收编（`sleep` 类）的命令进宿主：可收编命令在超时后必须留在
 * CLI 进程里转后台，宿主一次性执行没有这个句柄。要验证/启用全量前台命令走
 * 宿主，显式设 `IHUI_TOOL_HOST_FOREGROUND=1`；此时超时等价于直接失败，不再
 * 自动转后台（这是用宿主换隔离的代价，调用方自己选）。
 */
export function shouldRouteForegroundToToolHost(command: string): boolean {
  if (!isToolHostAvailable()) return false;
  if (process.env.IHUI_TOOL_HOST_FOREGROUND === '1') return true;
  return !isAutoBackgroundEligible(command);
}

/**
 * 前台结算:原 run_command 同步路径的 parts 拼装原样抽成一处,收编路径
 * (" race 输给了正常结束")与原路径共用,保证两条路对同一结果的输出逐字节同形。
 *
 * G-937951 接线:timedOut 的 SandboxResult 经 {@link mapTerminalState} 归档成
 * `terminalState: 'timed_out'` + `interrupted: true`,并在模型面输出追加
 * "完成前被中止"尾注 —— 强杀现场不得被读成干净终态。cancelled 档在我方
 * 落在执行链边界(index.ts `execBudgetResult`),沙箱结果层没有 cancelled 形状。
 */
function settleForegroundResult(result: SandboxResult): ToolResult {
  const terminal = mapTerminalState({ timedOut: result.timedOut });
  const parts: string[] = [];
  if (result.stdout.trim()) parts.push(result.stdout.trimEnd());
  if (result.stderr.trim()) parts.push(`[stderr] ${result.stderr.trimEnd()}`);
  if (result.timedOut) {
    parts.push('[超时]');
    parts.push(ABORTED_BEFORE_COMPLETION_NOTE);
  }
  if (result.exitCode !== null && result.exitCode !== 0) parts.push(`[exit: ${result.exitCode}]`);
  return {
    success: result.exitCode === 0,
    output: parts.join('\n') || '(无输出)',
    error: result.exitCode !== 0 ? `退出码 ${result.exitCode}` : undefined,
    ...(terminal
      ? { terminalState: terminal.status, interrupted: terminal.interrupted }
      : {}),
  };
}

// ==================== G-937954 gh rate limit 提示(命令形状 + 输出匹配 + per-context 冷却) ====================

/** 二次提示的最短间隔:60s 内同一个 ctx 只提示一次(上游 GH_RATE_LIMIT_HINT_COOLDOWN_MS 同值)。 */
const GH_RATE_LIMIT_HINT_COOLDOWN_MS = 60_000;

/**
 * 命令形状:要真发 GitHub API 的 gh 子命令才值得提示。排除不发 API 调用的本地档
 * (auth/help/version/alias/completion/config)—— `gh auth status` 打的是认证端点,
 * 撞到同串文案也该按别的病处置,不能被这条提示带偏。形状与上游
 * `bash-gh-rate-limit.ts` 的 GH_COMMAND_RE 同形。
 */
export const GH_COMMAND_RE =
  /(?:^|[;&|]|\b(?:then|do)\b)\s*gh\s+(?!auth\b|help\b|version\b|alias\b|completion\b|config\b)/;

/** 输出匹配:主限流与次限流两种官方文案(+ GraphQL 的 RATE_LIMITED),大小写不敏感。 */
export const GH_RATE_LIMIT_RE =
  /API rate limit (?:already )?exceeded|exceeded a secondary rate limit|\bRATE_LIMITED\b/i;

const GH_RATE_LIMIT_HINT =
  '<system-reminder>GitHub API rate limit exceeded (5,000/hr shared across all tools and agents). ' +
  'Run `gh api rate_limit --jq .resources` and wait until the reset window before further gh calls; ' +
  'do not retry in a tight loop.</system-reminder>';

/**
 * 冷却账本:**WeakMap 按 ctx 记账**,刻意不做模块级可变标量 —— 模块级全局会让
 * 多 runtime / 多会话互相压制冷却(上游否证过的形态:一个会话的提示把别家 60s 窗口
 * 一起吃掉)。ctx 每会话一份(agent.ts setupAgentTools 构造一次并贯穿工具循环),
 * 冷却天然 per-context;ctx 被回收后账本条目随 GC 走,无泄漏无清扫代码。
 */
const ghRateLimitHintCooldownAt = new WeakMap<object, number>();

/**
 * gh 限流提示的唯一出口(上游 `bash-gh-rate-limit.ts` `getGhRateLimitHint` 的机制等价版):
 * 命中命令形状 + 输出文案 ⇒ 返回提示(调用方附加到模型面输出);同一 ctx 60s 冷却内二发不附。
 * `export` 只为让回归测试引用同一份判据(与 clampForegroundTimeout 同一先例)。
 */
export function getGhRateLimitHint(command: string, output: string, ctx: object): string | undefined {
  if (!GH_COMMAND_RE.test(command) || !GH_RATE_LIMIT_RE.test(output)) return undefined;
  const now = Date.now();
  if (now < (ghRateLimitHintCooldownAt.get(ctx) ?? 0)) return undefined;
  ghRateLimitHintCooldownAt.set(ctx, now + GH_RATE_LIMIT_HINT_COOLDOWN_MS);
  return GH_RATE_LIMIT_HINT;
}

/**
 * 前台结算出口,两条前台路径(收编 race 输了 / 纯同步)共用的**唯一**收口:
 * 终态映射(G-937951)在 settleForegroundResult 里,这里再叠两件 ——
 * ① gh 限流提示(G-937954):输出(stdout+stderr 都进匹配面,gh 的限流文案经常走 stderr)
 *    命中且不在冷却窗 ⇒ system-reminder 附加到模型面输出尾部;
 * ② Bash 副作用回写 readFileState(G-937952 [A4]):stale 条目摘除 + 提示(cat 整文件回填也在
 *    此出口;blocked 的命令没跑过 ⇒ 不扫不回填)。
 * `export` 只为让回归测试引用同一份实现,不在测试里抄第二处拼装。
 */
export function settleForegroundCommand(result: SandboxResult, command: string, ctx: ToolContext): ToolResult {
  const settled = settleForegroundResult(result);
  const stalePaths = result.blocked ? [] : markStalePreviouslyRead(ctx);
  const staleHint = stalePaths.length > 0 ? getBashReadStateHint(stalePaths) : undefined;
  backfillFromCatCommand(result, command, ctx);
  const hint = getGhRateLimitHint(command, `${result.stdout}\n${result.stderr}`, ctx);
  const combined = [staleHint, hint].filter((v): v is string => v !== undefined).join('\n');
  return combined ? { ...settled, output: `${settled.output}\n${combined}` } : settled;
}

/**
 * F-125:后台任务完成时的 postToolCall 载荷 —— 真实 stdout/stderr(脱敏与截断由
 * runDeferredPostToolCall 的统一出口做),不再是启动点的摘要对象。
 */
function backgroundPostPayload(result: SandboxResult, taskId: string): Record<string, unknown> {
  return {
    background: true,
    taskId,
    success: !result.blocked && !result.timedOut && result.exitCode === 0,
    exitCode: result.exitCode,
    output: result.stdout,
    error: result.timedOut ? 'timed out' : result.stderr || undefined,
  };
}

export const run_command: Tool = {
  name: 'run_command',
  description:
    '在沙盒中执行 shell 命令(带超时和路径限制)。参数:command(shell 命令),background(可选 true=后台执行立即返回 task_id),timeout_ms(可选前台超时,默认 30000)。前台命令超时且可收编时自动转入后台继续执行并返回 task_id(sleep 等纯等待命令除外)。',
  dangerLevel: 'dangerous',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'cmd.run',
      // 内容匹配来源:规则可写 `command:git commit*` 只放行具体命令(见 permissions.ts 的 RuleMatchContext)。
      matchSources: ['command'],
      reason: '在沙盒执行 shell 命令,可能产生任意副作用(写文件/出网/启进程),危险动作须人确认',
      riskLevel: 'dangerous',
      effectScope: 'system',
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
  parameters: {
    command: { type: 'string', description: '要执行的 shell 命令' },
    background: { type: 'boolean', description: '后台执行,立即返回 task_id(用 list_background_tasks/get_command_output/wait_command 查询)' },
    timeout_ms: { type: 'number', description: '前台超时毫秒(可选,默认 30000,范围 1000~600000);超时且命令可收编时自动转后台' },
    timeout: { type: 'number', description: '同 timeout_ms 但单位是秒(服务端同名字段,默认 60;与 timeout_ms 同时给时以秒为准)' },
    cwd: { type: 'string', description: '执行目录(可选,必须在工作区内;默认工作区根)' },
    max_timeout: { type: 'number', description: '最长允许秒数(服务端同名字段,默认 600);实际超时取 timeout 与此值的较小者' },
  },
  required: ['command'],
  async execute(args, ctx): Promise<ToolResult> {
    const command = args.command as string;
    if (!command) return { success: false, output: '', error: '缺少 command 参数' };
    const background = args.background === true;
    // 安全闸门:危险档(可被 IHUI_YOLO 越)+ alwaysConfirm 档(逃生舱也拦)
    // + 只读免确认档,三档一次算完 —— 判据在 command-safety 的 gateCommandExecution 里,
    // 本文件与 tools/terminal.ts 共用同一份,不各写一遍。
    const gate = gateCommandExecution(command);
    const blockMessage = describeCommandBlock(gate, !!process.env.IHUI_YOLO);
    if (blockMessage) {
      return { success: false, output: blockMessage };
    }
    // 只读命令自动批准(判据在 command-safety 的 gateCommandExecution,与 profile 无关;
    // 默认档是严档 'limited',见 config/sandbox-profile.ts 的 DEFAULT_SANDBOX_PROFILE)
    if (!gate.autoApprovable) {
      // 默认拒绝策略经唯一判定出口:无渠道(no-channel)与人答假(declined)都是拒绝,
      // 绝不允许「没人可问 = 放行」;拒因文案仍由本 handler 原样发出(可观测行为不变)。
      const confirmation = await resolveDangerousConfirmation(ctx, run_command, args);
      if (confirmation.kind !== 'approved') {
        return { success: false, output: '', error: `危险操作被拒绝(需用户确认): ${run_command.name}` };
      }
    }
    // F-097:preToolCall 由统一执行入口(executeToolCall)派发,这里不再重复调用。

    // cwd（服务端同名字段）：模型可以按目标目录执行，但目录必须落在工作区/已授权路径内。
    // 用带 symlink 解析的同一把尺子，避免 `src/link` 指向外部时形式路径过关、真实读写逃逸。
    let runCwd = ctx.workspacePath;
    if (typeof args.cwd === 'string' && args.cwd.trim()) {
      const requested = args.cwd.trim();
      const abs = path.resolve(ctx.workspacePath, requested);
      const allowedRoots = [ctx.workspacePath, ...(ctx.sandbox?.allowedPaths ?? [])];
      if (!isPathAllowedWithRealpath(abs, ctx.workspacePath, allowedRoots, fs.realpathSync)) {
        return {
          success: false,
          output: '',
          error: `cwd 必须在工作区内: ${requested}`,
          errorType: 'cwd_outside_workspace',
        };
      }
      runCwd = abs;
    }

    if (background) {
      // 后台执行:启动异步沙盒,注册任务,立即返回 task_id
      const handle = runSandboxedAsync(command, {
        cwd: runCwd,
        timeoutMs: 600_000, // 后台任务 10 分钟超时
        allowedPaths: [ctx.workspacePath, ...(ctx.sandbox?.allowedPaths ?? [])],
        commandAllowlist: ctx.sandbox?.commandAllowlist,
        blockedEnvVars: ctx.sandbox?.blockedEnvVars,
      });
      if (!handle.process) {
        // 预检失败
        const failedId = registerFailedTask(command, '沙盒预检失败');
        return {
          success: false,
          output: `任务 ${failedId} 注册但启动失败(沙盒拒绝)`,
          error: '沙盒预检失败',
        };
      }
      const taskId = registerTask(handle.process, command);
      // F-125:启动点没有真实输出 ⇒ 中央 post 让位,完成回调里带真实 stdout/stderr 派发一次。
      markPostToolCallDeferred();
      handle.result.then(async (result) => {
        await runDeferredPostToolCall('bash', backgroundPostPayload(result, taskId));
      }).catch(() => { /* ignore */ });
      return {
        success: true,
        output: `后台任务已启动\n  task_id: ${taskId}\n  command: ${command}\n  用 list_background_tasks 查看,get_command_output ${taskId} 获取输出,wait_command ${taskId} 等待结束,kill_command ${taskId} 终止`,
      };
    }

    // 同步执行。可收编的命令(G-896416)走"到点不杀、收编进后台"变体;其余命令保持
    // runSandboxed 同步原路径逐字不变(失败现场诊断 failureKind/fsExhaustion 只在
    // 同步结算里,不给非收编路径降级)。
    // 超时口径：服务端是秒（timeout / max_timeout），CLI 历史是毫秒（timeout_ms）。
    // 两个名字都接，秒优先；最终统一钳到 1000~600000ms。
    const timeoutMs = (() => {
      const base =
        typeof args.timeout === 'number' ? args.timeout * 1000 : args.timeout_ms;
      const capped =
        typeof args.max_timeout === 'number' ? args.max_timeout * 1000 : 600_000;
      return Math.min(clampForegroundTimeout(base), clampForegroundTimeout(capped));
    })();
    const sandboxOpts = {
      cwd: runCwd,
      timeoutMs,
      allowedPaths: [ctx.workspacePath, ...(ctx.sandbox?.allowedPaths ?? [])],
      commandAllowlist: ctx.sandbox?.commandAllowlist,
      blockedEnvVars: ctx.sandbox?.blockedEnvVars,
    };
    // W4-06 消费方:宿主可用时,前台一次性命令交给独立 tool-host 进程执行。
    // 后台/可收编命令仍走旧路径(需要 ChildProcess 句柄与流式输出);命令白名单与
    // 路径白名单仍先在 CLI 侧过一遍,不能因为换了宿主就跳过策略。
    if (ctx.taskWorkspaceId) {
      // 任务副本模式:所有前台命令都走宿主 AppContainer，cwd 是任务副本（AC 可写根），
      // 默认断网；后台/自动收编命令需要 ChildProcess 句柄，当前宿主协议不提供，直接拒绝，
      // 不回落 CLI 直跑制造第二条执行路径。
      if (background) {
        return {
          success: false,
          output: '',
          error: '任务副本模式暂不支持 background 命令；请用前台命令或拆分任务',
          errorType: 'task_workspace_background_unsupported',
        };
      }
      const precheck = sandboxPrecheck(command, sandboxOpts);
      if (precheck.blocked) {
        return {
          success: false,
          output: '',
          error: `命令被沙箱预检拒绝: ${(precheck as { blockReason?: string }).blockReason ?? 'unknown'}`,
          errorType: 'sandbox_blocked',
        };
      }
      try {
        const host = await runOnToolHost({
          command,
          cwd: runCwd,
          timeoutMs,
          blockedEnvVars: sandboxOpts.blockedEnvVars ?? defaultBlockedEnvVars,
          integrity: 'appcontainer',
          workspaceRoots: ctx.workspaceRoots ?? (ctx.workspacePath ? [ctx.workspacePath] : []),
          taskWorkspaceId: ctx.taskWorkspaceId,
          turnId: ctx.turnId,
          toolCallId: ctx.toolCallId,
        });
        const result: SandboxResult = {
          stdout: host.stdout,
          stderr: host.stderr,
          exitCode: host.exitCode,
          timedOut: host.timedOut,
          truncated:
            host.stdout.includes('[output truncated at 1MiB]') ||
            host.stderr.includes('[output truncated at 1MiB]'),
          blocked: false,
          failureKind: host.timedOut ? 'timed_out' : host.exitCode === 0 ? null : 'failed',
        };
        return settleForegroundCommand(result, command, ctx);
      } catch (err) {
        return {
          success: false,
          output: '',
          error: `tool-host 任务命令执行失败(未回落,避免重复副作用): ${
            err instanceof Error ? err.message : String(err)
          }`,
          errorType: 'tool_host_error',
        };
      }
    }
    if (shouldRouteForegroundToToolHost(command)) {
      const precheck = sandboxPrecheck(command, sandboxOpts);
      if (!precheck.blocked) {
        try {
          // 默认前台宿主只接 `sleep` 类不可收编命令，不需要写工作区，走 AppContainer
          // 断网档；`IHUI_TOOL_HOST_FOREGROUND=1` 才显式放开全量前台命令并保留
          // `inherit`（这些命令可能写 workspacePath，AppContainer 低完整性会被 MIC 拦住）。
          const fullForeground = process.env.IHUI_TOOL_HOST_FOREGROUND === '1';
          const host = await runOnToolHost({
            command,
            cwd: fullForeground ? ctx.workspacePath : '',
            timeoutMs,
            blockedEnvVars: sandboxOpts.blockedEnvVars ?? defaultBlockedEnvVars,
            integrity: fullForeground ? 'inherit' : 'appcontainer',
            workspaceRoots: ctx.workspaceRoots ?? (ctx.workspacePath ? [ctx.workspacePath] : []),
            turnId: ctx.turnId,
            toolCallId: ctx.toolCallId,
          });
          const result: SandboxResult = {
            stdout: host.stdout,
            stderr: host.stderr,
            exitCode: host.exitCode,
            timedOut: host.timedOut,
            truncated:
              host.stdout.includes('[output truncated at 1MiB]') ||
              host.stderr.includes('[output truncated at 1MiB]'),
            blocked: false,
            failureKind: host.timedOut ? 'timed_out' : host.exitCode === 0 ? null : 'failed',
          };
          return settleForegroundCommand(result, command, ctx);
        } catch (err) {
          // 不回落:宿主可能已经执行了一半,回落会制造第二次副作用。
          return {
            success: false,
            output: '',
            error: `tool-host 执行失败(未回落,避免重复副作用): ${
              err instanceof Error ? err.message : String(err)
            }`,
            errorType: 'tool_host_error',
          };
        }
      }
    }
    if (isAutoBackgroundEligible(command)) {
      // G-896416 超时自动转后台 —— 上游 ZCode `tool/handlers/bash.ts:178-184`:
      // `eligibleForAutoBackground && backgroundLifecyclePort ⇒ runBashWithBackgroundLifecycle(request,{mode:"auto_on_timeout"})`。
      // 到点是分叉点不是终点:先回一句"已转后台 bg_xxx",进程不死,由注册表接管。
      let fireDeadline: () => void = () => {};
      const deadlineHit = new Promise<void>((resolve) => {
        fireDeadline = resolve;
      });
      const handle = runSandboxedAsync(command, { ...sandboxOpts, onDeadline: () => fireDeadline() });
      const winner = await Promise.race([
        deadlineHit.then(() => 'deadline' as const),
        handle.result.then(() => 'done' as const),
      ]);
      if (winner === 'deadline') {
        const taskId = registerTask(handle.process, command);
        // 收编后的后台预算:与显式后台同款 600s。到点杀,且必须留 `timedOut` 档
        // (killTask 的 deadline 持有者形态)而不是 user/model —— 与 G-816026 三态互斥。
        const bgDeadline = setTimeout(() => {
          adoptedDeadlineTimers.delete(bgDeadline);
          void killTask(taskId, undefined, { timedOut: true });
        }, ADOPTED_BACKGROUND_BUDGET_MS);
        adoptedDeadlineTimers.add(bgDeadline);
        markPostToolCallDeferred();
        handle.result
          .then(async (result) => {
            clearTimeout(bgDeadline);
            adoptedDeadlineTimers.delete(bgDeadline);
            await runDeferredPostToolCall('bash', backgroundPostPayload(result, taskId));
          })
          .catch(() => {
            /* ignore */
          });
        return {
          success: true,
          output:
            `[前台等待超时(${timeoutMs}ms),已自动转入后台继续执行(进程未被终止)]\n` +
            `  task_id: ${taskId}\n` +
            `  command: ${command}\n` +
            `  收编前的输出不进后台缓冲;用 get_command_output ${taskId} 看输出,wait_command ${taskId} 等结束,kill_command ${taskId} 终止。` +
            `后台预算 ${Math.round(ADOPTED_BACKGROUND_BUDGET_MS / 1000)}s,到点会被终止并标为超时(不要当作用户/模型手停)`,
        };
      }
      const result = await handle.result;
      return settleForegroundCommand(result, command, ctx);
    }
    const result = runSandboxed(command, sandboxOpts);
    return settleForegroundCommand(result, command, ctx);
  },
};

export const list_background_tasks: Tool = {
  name: 'list_background_tasks',
  description: '列出后台任务(running/exited/killed/error 状态)。无参数。',
  dangerLevel: 'read',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'task.list',
      reason: '只读列出后台任务清单,不修改文件与进程,无需批准',
      riskLevel: 'read',
      effectScope: 'workspace',
      requiresApproval: false,
    },
    resultBudget: {
      inlineLimitBytes: 32 * 1024,
      providerVisibleLimitBytes: 16 * 1024,
      policy: 'truncate',
      preview: { bytes: 4096, lines: 80, from: 'head' },
    },
  },
  parameters: {},
  required: [],
  async execute(_args, _ctx): Promise<ToolResult> {
    // G-937976:花名册走投影层(逐字段搬/缺键不补 0/「不知道」与 0 可分辨/截断说出口),
    // 不在这里内联拼行 —— 投影纪律写死在 task-roster-projection 一处,数据面演进不改变模型面。
    const roster = projectTaskRoster(listTasks());
    if (roster.tasks.length === 0) {
      return { success: true, output: '当前无后台任务' };
    }
    // 头部只说「显示多少个」,不说总数:总数是尾部说明行的事(截断时「共 N 个」是一句假话)。
    return {
      success: true,
      output: `后台任务列表(显示 ${roster.tasks.length} 个):\n${formatTaskRoster(roster)}`,
    };
  },
};

export const get_command_output: Tool = {
  name: 'get_command_output',
  description: '获取后台任务的累计输出(stdout/stderr + 状态)。参数:task_id,tail(可选,最后 N 行)。',
  dangerLevel: 'read',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'task.output',
      reason: '只读读取后台命令输出,不修改文件与进程,无需批准',
      riskLevel: 'read',
      effectScope: 'workspace',
      requiresApproval: false,
    },
    resultBudget: {
      inlineLimitBytes: 32 * 1024,
      providerVisibleLimitBytes: 16 * 1024,
      policy: 'truncate',
      preview: { bytes: 4096, lines: 80, from: 'head' },
    },
  },
  parameters: {
    task_id: { type: 'string', description: '后台任务 ID(bg_xxx)' },
    tail: { type: 'number', description: '仅返回最后 N 行(可选,默认全部)' },
  },
  required: ['task_id'],
  async execute(args, _ctx): Promise<ToolResult> {
    const taskId = args.task_id as string;
    const tail = args.tail as number | undefined;
    if (!taskId) return { success: false, output: '', error: '缺少 task_id 参数' };
    const output = getTaskOutput(taskId, tail);
    if (!output) {
      return { success: false, output: '', error: `任务 ${taskId} 不存在` };
    }
    const parts: string[] = [
      // G-816026:模型必须读得出"谁停的"—— 你停的是决定不该被重跑,用户停的更不许被模型续上。
      `任务 ${output.id}  状态: ${output.status}  exitCode: ${output.exitCode ?? '-'}${
        output.status === 'killed'
          ? output.stopInitiator === 'model'
            ? '  停止方: 你(model),这是你的决定,不要重跑'
            : output.stopInitiator === 'user'
              ? '  停止方: 用户,这是用户的决定,不要 resume'
              : '  停止方: 外部/未知'
            : ''
      }`,
    ];
    if (output.stdout.trim()) parts.push(`[stdout]\n${output.stdout.trimEnd()}`);
    if (output.stderr.trim()) parts.push(`[stderr]\n${output.stderr.trimEnd()}`);
    // G-816028 + G-937959:截断注记已由 getTaskOutput 的视图感知投影嵌入内容头部
    // (终态 `[NKB of earlier output omitted]` / 运行中"仅保留前 30k"),此处不再追加第二份注记
    // —— 两份注记会说两个数,读侧无法对账。
    return {
      success: output.status !== 'error',
      output: parts.join('\n') || '(无输出)',
      error: output.status === 'error' ? '任务出错' : undefined,
    };
  },
};

export const wait_command: Tool = {
  name: 'wait_command',
  description: '等待后台任务结束(不杀进程)。返回三态可分辨:观察到终态则报该终态;等待窗口用尽仍未终态则明确报"未等到终态/状态未知",不会把超时当作结论。参数:task_id,timeout_ms(默认 30000;<=0 为一次非阻塞探询)。',
  dangerLevel: 'read',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'task.wait',
      reason: '只读等待后台命令结束并取其输出,不修改文件,无需批准',
      riskLevel: 'read',
      effectScope: 'workspace',
      requiresApproval: false,
    },
    resultBudget: {
      inlineLimitBytes: 32 * 1024,
      providerVisibleLimitBytes: 16 * 1024,
      policy: 'truncate',
      preview: { bytes: 4096, lines: 80, from: 'head' },
    },
  },
  parameters: {
    task_id: { type: 'string', description: '后台任务 ID' },
    timeout_ms: { type: 'number', description: '等待超时(毫秒,默认 30000)' },
  },
  required: ['task_id'],
  async execute(args, _ctx): Promise<ToolResult> {
    const taskId = args.task_id as string;
    const timeoutMs = (args.timeout_ms as number | undefined) ?? 30_000;
    if (!taskId) return { success: false, output: '', error: '缺少 task_id 参数' };
    const task = getTask(taskId);
    if (!task) return { success: false, output: '', error: `任务 ${taskId} 不存在` };

    const result = await waitForTask(taskId, timeoutMs);
    // 三态必须逐支处理:`timed-out-unknown` 不是"结束了且还在跑",
    // 拿它的快照当结论报给模型,就等于把"我没等到"说成"它现在这样"。
    if (result.state === 'gone' || !result.snapshot) {
      return { success: false, output: '', error: `任务 ${taskId} 已被清理或不存在,无终态可报` };
    }
    const snap = result.snapshot;

    // G-937959 视图感知:终态读**尾部**(结论/报错在末尾),未终态的观测读**头部**(含第 1 行)。
    const settledView = result.state === 'settled';
    const stdoutView = settledView ? snap.stdoutBuf : snap.stdoutHead;
    const stderrView = settledView ? snap.stderrBuf : snap.stderrHead;

    // G-937956:终态通知走注册表的顺序化截断组装 —— 状态事实(含结论限定语)是通知的头,
    // stdout/stderr 是 result/error 正文(保住),120k 总预算由 formatSettledTaskNotification 统一执行。
    const statusLines = [
      `任务 ${snap.id}  状态: ${snap.status}  exitCode: ${snap.exitCode ?? '-'}`,
    ];
    if (snap.timedOut) statusLines.push('[任务超时]');
    if (result.state === 'timed-out-unknown') {
      // 如实说明"下面的输出是等待窗口用尽时的观测",而不是结论
      statusLines.push(
        `[未等到终态] 本次等待 ${timeoutMs}ms 已用尽,下面的输出是**该时刻的观测**而非最终结果;请再次调用 wait_command 或改用 get_command_output`,
      );
    } else if (result.state === 'still-running') {
      statusLines.push(`[仍在运行] 未做等待(timeoutMs=${timeoutMs})`);
    }
    const output = formatSettledTaskNotification({
      status: statusLines.join('\n'),
      result: stdoutView.trim() ? `[stdout]\n${stdoutView.trimEnd()}` : undefined,
      error: stderrView.trim() ? `[stderr]\n${stderrView.trimEnd()}` : undefined,
    });

    if (result.state === 'timed-out-unknown') {
      return {
        success: false,
        output,
        error: `等待超时,任务终态未知(此刻状态: ${snap.status})`,
      };
    }
    if (result.state === 'still-running') {
      return { success: false, output, error: `任务仍在运行(此刻状态: ${snap.status})` };
    }
    return {
      success: snap.status === 'exited' && snap.exitCode === 0,
      output,
      error: snap.status !== 'exited' ? `状态: ${snap.status}` : (snap.exitCode !== 0 ? `退出码 ${snap.exitCode}` : undefined),
    };
  },
};

export const kill_command: Tool = {
  name: 'kill_command',
  description: '终止后台任务(SIGTERM,5 秒后强杀 SIGKILL)。参数:task_id。',
  dangerLevel: 'dangerous',
  contract: {
    shape: { visibleToProvider: true, input: { type: 'object' } },
    permission: {
      permissionKey: 'task.kill',
      reason: '终止后台命令进程,中断正在运行的任务,危险动作须人确认',
      riskLevel: 'dangerous',
      effectScope: 'system',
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
  parameters: {
    task_id: { type: 'string', description: '后台任务 ID' },
  },
  required: ['task_id'],
  async execute(args, ctx): Promise<ToolResult> {
    const taskId = args.task_id as string;
    if (!taskId) return { success: false, output: '', error: '缺少 task_id 参数' };
    // 与 run_command 同一条判定路径:只经唯一出口问人,不在 handler 里各判一遍。
    const confirmation = await resolveDangerousConfirmation(ctx, kill_command, args);
    if (confirmation.kind !== 'approved') {
      return { success: false, output: '', error: `危险操作被拒绝(需用户确认): ${kill_command.name}` };
    }
    const result = await killTask(taskId, 'model');
    return {
      success: result.killed,
      output: result.killed ? `任务 ${taskId} 已终止` : `任务 ${taskId} 终止失败: ${result.reason ?? '未知原因'}`,
      error: result.killed ? undefined : result.reason,
    };
  },
};

export const BUILTIN_TOOLS: Tool[] = [
  image_generate,
  read_file,
  list_dir,
  grep,
  glob,
  run_command,
  list_background_tasks,
  get_command_output,
  wait_command,
  kill_command,
  terminal_open,
  terminal_send,
  terminal_read,
  terminal_resize,
  terminal_close,
  todo_write,
  todo_read,
  ask_user_question,
];
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
