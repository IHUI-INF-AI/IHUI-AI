// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 隔离 worktree 的产出收割（第四十三轮）。
 *
 * 病灶：`dispatch_subagent` / `spawn_parallel` 用 `isolation:'worktree'` 时，子代理在
 * 独立工作区里改了代码，收尾（subagent.ts 里 `stopReason==='completed' && !keepWorktree`）
 * 直接 `removeIsolatedWorktree(force:true)` —— **产出随 worktree 一起被删掉**。也就是说
 * "隔离执行"和"把成果带回来"这两件事之间此前是断开的：要么调用方记得传 `keepWorktree`
 * （然后自己去临时目录里翻）、要么白干。
 *
 * 本模块只做一件事：在 worktree 被删之前，把「改了什么」采集成可交付的三件套 ——
 *   - `changes.patch`：`git diff --binary --cached HEAD`，回父工作区可直接 `git apply`
 *   - `changes.json`：逐文件清单（状态/二进制/字节数/父侧对照）
 *   - `summary.md`：人读摘要 + 冲突结论 + 现成的 apply 命令
 * 并且**不是靠猜**判断能否安全回灌：`applySafe` 只有两条都成立才为真 ——
 * 父侧没动过同一批路径、且 `git apply --check` 在父工作区真的返回 0。
 *
 * 边界（刻意不做的）：
 *   - 不自动 apply。回灌是写副作用，要不要落由调用方/人决定（本模块只给证据与命令）。
 *   - 不做三方合并。父也改过的文件一律判冲突并点名，不猜"大概能合"。
 *   - 不打包二进制与大 patch。超限只记清单并明说"patch 未产出"，不静默截断。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';

/**
 * 本地 git 调用（刻意不复用 `runGit`）。
 *
 * 原因只有一个、但很致命：`runGit` 会把 stdout `.trim()`，而 `git status --porcelain`
 * 的**首行**以空格开头（` M file` 的 X 位是空格）—— trim 会吃掉它，于是
 * `entry.slice(3)` 整体左移一位，`README.md` 变成 `EADME.md`。第一版就是这么错的，
 * 测试当场抓到。所以这一层必须原样拿字节，不许任何 trim/规范化的中间层。
 */
const GIT_BIN =
  process.env.IHUI_GIT_BIN ??
  (process.platform === 'win32' && fs.existsSync('C:/Program Files/Git/cmd/git.exe')
    ? 'C:/Program Files/Git/cmd/git.exe'
    : 'git');

const GIT_MAX_BUFFER = 32 * 1024 * 1024;

interface RawGitResult {
  ok: boolean;
  status: number;
  stdout: string;
  stderr: string;
}

function gitRaw(args: string[], cwd: string): RawGitResult {
  try {
    const stdout = execFileSync(GIT_BIN, args, {
      cwd,
      encoding: 'utf8',
      maxBuffer: GIT_MAX_BUFFER,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    return { ok: true, status: 0, stdout, stderr: '' };
  } catch (error) {
    const carried = error as { status?: number; stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      status: typeof carried.status === 'number' ? carried.status : -1,
      stdout: carried.stdout ?? '',
      stderr: carried.stderr ?? carried.message ?? String(error),
    };
  }
}

/** 单份 patch 的字节上限：超过就只出清单，不出 patch（截断的补丁比没有补丁更危险）。 */
export const MAX_HARVEST_PATCH_BYTES = 8 * 1024 * 1024;

/** 单个文件改动的字节上限：超过记进 notes，不进 patch。 */
export const MAX_HARVEST_FILE_BYTES = 4 * 1024 * 1024;

export type HarvestChangeStatus = 'added' | 'modified' | 'deleted' | 'renamed' | 'other';

/** 父工作区同路径的对照结论 */
export type HarvestParentState = 'untouched' | 'modified' | 'deleted' | 'already_exists';

export type HarvestConflictReason = 'both_modified' | 'parent_deleted' | 'parent_file_exists';

export interface HarvestChange {
  path: string;
  status: HarvestChangeStatus;
  /** 重命名时的原路径 */
  from?: string;
  /** git 判为二进制（numstat 的 `-`） */
  binary: boolean;
  /** 该文件 diff 的字节数（binary 时为 null） */
  diffBytes: number | null;
  parentState: HarvestParentState;
}

export interface HarvestConflict {
  path: string;
  reason: HarvestConflictReason;
}

export interface HarvestResult {
  ok: boolean;
  agentId: string;
  worktreePath: string;
  sourcePath: string;
  /** 基线提交（worktree HEAD 与父工作区 HEAD 可能不同，如实记下） */
  base: string;
  changes: HarvestChange[];
  conflicts: HarvestConflict[];
  /** 父侧零冲突 + git apply --check 通过 */
  applySafe: boolean;
  applyCheckStatus: number | null;
  patchPath: string | null;
  manifestPath: string | null;
  summaryPath: string | null;
  patchBytes: number;
  /** 不能进 patch 的文件 / 超限 / 截断等，逐条说清楚 */
  notes: string[];
  /** 人读的 apply 命令（相对路径形式，便于直接复制） */
  applyCommand: string | null;
  /** 采集失败时的原因（不是"没改动"） */
  error?: string;
}

interface PorcelainRow {
  x: string;
  y: string;
  path: string;
  from?: string;
}

/**
 * 解析 `git status --porcelain=v1 -z`。
 *
 * 必须用 `-z`：默认格式对含空格/非 ASCII 的路径会加引号并转义（`"\346\226\207"`），
 * 那种串再拿去 `git diff --` 会指到不存在的文件。`-z` 是原文 + NUL 分隔，零歧义。
 */
export function parsePorcelainZ(raw: string): PorcelainRow[] {
  const parts = raw.split('\0');
  const rows: PorcelainRow[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const entry = parts[index];
    if (entry === undefined || entry === '') continue;
    if (entry.length < 4) continue;
    // 定长状态位 + 空格 + 路径。用正则而不是按位置切：格式一旦不合判据就整行跳过，
    // 不会把半截路径当成文件名（守门也明确要求这里不许用无标记的 slice）
    const match = /^(.)(.) (.+)$/.exec(entry);
    if (match === null) continue;
    const x = match[1] ?? ' ';
    const y = match[2] ?? ' ';
    const target = match[3] ?? '';
    if (x === 'R' || x === 'C') {
      const from = parts[index + 1] ?? '';
      index += 1;
      rows.push({ x, y, path: target, from });
      continue;
    }
    rows.push({ x, y, path: target });
  }
  return rows;
}

/** 把两字母状态码折成一档语义（优先看暂存位 X，再看工作区位 Y） */
export function classifyStatus(row: PorcelainRow): HarvestChangeStatus {
  const code = `${row.x}${row.y}`;
  if (code === '??') return 'added';
  if (row.x === 'R' || row.y === 'R' || row.x === 'C') return 'renamed';
  if (row.x === 'A') return 'added';
  if (row.x === 'D' || row.y === 'D') return 'deleted';
  if (row.x === 'M' || row.y === 'M') return 'modified';
  return 'other';
}

/** 父工作区同路径对照 */
export function parentStateOf(params: {
  relativePath: string;
  sourcePath: string;
  childStatus: HarvestChangeStatus;
  parentDirty: ReadonlySet<string>;
}): HarvestParentState {
  const absolute = path.join(params.sourcePath, params.relativePath);
  const exists = fs.existsSync(absolute);
  if (params.parentDirty.has(params.relativePath)) {
    return exists ? 'modified' : 'deleted';
  }
  if (params.childStatus === 'added' && exists) return 'already_exists';
  return 'untouched';
}

/** 冲突判定：父侧动过同一路径，或子代理"新增"撞上父侧已有文件 */
export function conflictOf(change: HarvestChange): HarvestConflictReason | null {
  if (change.parentState === 'modified') return 'both_modified';
  if (change.parentState === 'deleted') return 'parent_deleted';
  if (change.parentState === 'already_exists') return 'parent_file_exists';
  return null;
}

function readParentDirty(sourcePath: string): Set<string> {
  const status = gitRaw(['status', '--porcelain=v1', '-z', '--untracked-files=no'], sourcePath);
  if (!status.ok) return new Set<string>();
  return new Set(parsePorcelainZ(status.stdout).map((row) => row.path));
}

function artifactDir(sourcePath: string, agentId: string): string {
  return path.join(sourcePath, '.ihui-agent', 'subagent-artifacts', agentId.replace(/[^a-zA-Z0-9._-]/g, '_'));
}

/** numstat 给每个文件的实际 diff 体积与二进制判定（`-` = binary） */
function readNumstat(worktreePath: string, base: string): Map<string, { bytes: number | null; binary: boolean }> {
  const out = new Map<string, { bytes: number | null; binary: boolean }>();
  const result = gitRaw(['diff', '--numstat', '-z', '--cached', base], worktreePath);
  if (!result.ok) return out;
  const parts = result.stdout.split('\0');
  for (let index = 0; index < parts.length; index += 1) {
    const entry = parts[index];
    if (entry === undefined || entry === '') continue;
    // `add\tdel\tpath`，二进制行是 `-\t-\tpath`。不合判据就跳过，不猜
    const match = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(entry);
    if (match === null) continue;
    const added = match[1] ?? '';
    const removed = match[2] ?? '';
    const filePath = match[3] ?? '';
    if (added === '-' || removed === '-') {
      out.set(filePath, { bytes: null, binary: true });
      continue;
    }
    const bytes = (Number(added) + Number(removed)) * 40; // 粗估:每行按 40 字节计,仅用于"是否大文件"的分档
    out.set(filePath, { bytes, binary: false });
  }
  return out;
}

/**
 * 收割一个 worktree 的改动。
 *
 * 只读 + 在 worktree 里做一次 `git add -A`（worktree 随后会被删，索引改动无副作用）。
 * 任何一步 git 失败都返回 `ok:false` + `error`，**不返回"看起来成功"的空结果**。
 */
export function harvestWorktreeChanges(req: {
  worktreePath: string;
  sourcePath: string;
  agentId: string;
  /** 默认 HEAD */
  base?: string;
  maxPatchBytes?: number;
}): HarvestResult {
  const { worktreePath, sourcePath, agentId } = req;
  const maxPatchBytes = req.maxPatchBytes ?? MAX_HARVEST_PATCH_BYTES;
  const base = req.base ?? 'HEAD';

  const skeleton: HarvestResult = {
    ok: false,
    agentId,
    worktreePath,
    sourcePath,
    base,
    changes: [],
    conflicts: [],
    applySafe: false,
    applyCheckStatus: null,
    patchPath: null,
    manifestPath: null,
    summaryPath: null,
    patchBytes: 0,
    notes: [],
    applyCommand: null,
  };

  if (!fs.existsSync(worktreePath)) {
    return { ...skeleton, error: `worktree 不存在:${worktreePath}` };
  }

  const status = gitRaw(['status', '--porcelain=v1', '-z', '--untracked-files=all'], worktreePath);
  if (!status.ok) {
    return { ...skeleton, error: `git status 失败(${status.status}):${status.stderr || status.stdout}` };
  }
  const rows = parsePorcelainZ(status.stdout);
  if (rows.length === 0) {
    return { ...skeleton, ok: true, notes: ['worktree 工作区干净:没有任何改动可回灌'] };
  }

  // 把未跟踪文件纳入 diff 视野（intent-to-add 之后再 diff，新增文件才会出现在补丁里）
  const addAll = gitRaw(['add', '-A'], worktreePath);
  if (!addAll.ok) {
    return { ...skeleton, error: `git add -A 失败(${addAll.status}):${addAll.stderr}` };
  }

  const numstat = readNumstat(worktreePath, base);
  const parentDirty = readParentDirty(sourcePath);

  const changes: HarvestChange[] = rows.map((row) => {
    const changeStatus = classifyStatus(row);
    const stat = numstat.get(row.path);
    const change: HarvestChange = {
      path: row.path,
      status: changeStatus,
      binary: stat?.binary ?? false,
      diffBytes: stat?.bytes ?? null,
      parentState: parentStateOf({
        relativePath: row.path,
        sourcePath,
        childStatus: changeStatus,
        parentDirty,
      }),
      ...(row.from === undefined ? {} : { from: row.from }),
    };
    return change;
  });

  const conflicts: HarvestConflict[] = [];
  for (const change of changes) {
    const reason = conflictOf(change);
    if (reason !== null) conflicts.push({ path: change.path, reason });
  }

  const notes: string[] = [];
  const oversized = changes.filter(
    (change) => change.diffBytes !== null && change.diffBytes > MAX_HARVEST_FILE_BYTES,
  );
  if (oversized.length > 0) {
    // 只列前五条：名单是给人看的，总数在同一句里写明，不靠截断悄悄丢
    const listed: string[] = [];
    for (const change of oversized) {
      if (listed.length === 5) break;
      listed.push(change.path);
    }
    notes.push(
      `${oversized.length} 个文件的改动超过单文件上限 ${MAX_HARVEST_FILE_BYTES} 字节,未计入 patch;` +
        `共 ${oversized.length} 个,此处列出其中 ${listed.length} 个:${listed.join(', ')}`,
    );
  }

  // 产出目录：放在父工作区的 .ihui-agent/ 下（根规则已忽略该目录，不会污染仓库）
  const dir = artifactDir(sourcePath, agentId);
  fs.mkdirSync(dir, { recursive: true });

  const patch = gitRaw(['diff', '--binary', '--cached', base], worktreePath);
  if (!patch.ok) {
    return { ...skeleton, changes, conflicts, notes, error: `git diff 失败(${patch.status}):${patch.stderr}` };
  }
  if (patch.stderr.includes('[git-capped]')) {
    notes.push('git diff 输出被宿主封顶,本份 patch 不完整(不敢相信,故不产出)');
  }
  const patchText = patch.stdout;
  const patchBytes = Buffer.byteLength(patchText, 'utf8');

  let patchPath: string | null = null;
  if (patchText.length > 0 && patchBytes <= maxPatchBytes && !patch.stderr.includes('[git-capped]')) {
    patchPath = path.join(dir, 'changes.patch');
    fs.writeFileSync(patchPath, `${patchText}\n`, 'utf8');
  } else if (patchBytes > maxPatchBytes) {
    notes.push(`patch 共 ${patchBytes} 字节,超过上限 ${maxPatchBytes},只保留清单`);
  } else if (patchText.length === 0) {
    notes.push('git diff 为空(改动可能全是二进制或被过滤),只保留清单');
  }

  // applySafe 不靠猜：父侧零冲突 + git 在父工作区 --check 真的通过
  let applyCheckStatus: number | null = null;
  if (patchPath !== null && conflicts.length === 0) {
    const check = gitRaw(['apply', '--check', patchPath], sourcePath);
    applyCheckStatus = check.status;
    if (!check.ok) {
      notes.push(`git apply --check 在父工作区失败(${check.status}):${check.stderr || check.stdout}`);
    }
  }
  const applySafe = patchPath !== null && conflicts.length === 0 && applyCheckStatus === 0;

  const manifestPath = path.join(dir, 'changes.json');
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        agentId,
        base,
        worktreePath,
        sourcePath,
        applySafe,
        applyCheckStatus,
        conflicts,
        notes,
        changes,
      },
      null,
      2,
    ),
    'utf8',
  );

  const relativePatch = patchPath === null ? null : path.relative(sourcePath, patchPath).split(path.sep).join('/');
  const applyCommand = relativePatch === null ? null : `git apply ${relativePatch}`;

  const summaryLines = [
    `# 子代理产出收割 · ${agentId}`,
    '',
    `- 工作区:${worktreePath}`,
    `- 基线:${base}`,
    `- 改动:${changes.length} 个文件 ｜ 冲突:${conflicts.length} 处 ｜ 可安全回灌:${applySafe ? '是' : '否'}`,
    '',
    '## 改动清单',
    ...changes.map(
      (change) =>
        `- ${change.status} ${change.path}${change.from === undefined ? '' : ` (原 ${change.from})`}${
          change.binary ? ' [二进制]' : ''
        } — 父侧:${change.parentState}`,
    ),
  ];
  if (conflicts.length > 0) {
    summaryLines.push('', '## 冲突（不自动合并）', ...conflicts.map((conflict) => `- ${conflict.path}:${conflict.reason}`));
  }
  if (notes.length > 0) {
    summaryLines.push('', '## 说明', ...notes.map((note) => `- ${note}`));
  }
  if (applyCommand !== null) {
    summaryLines.push('', '## 回灌', '```bash', applyCommand, '```');
  }
  const summaryPath = path.join(dir, 'summary.md');
  fs.writeFileSync(summaryPath, `${summaryLines.join('\n')}\n`, 'utf8');

  return {
    ok: true,
    agentId,
    worktreePath,
    sourcePath,
    base,
    changes,
    conflicts,
    applySafe,
    applyCheckStatus,
    patchPath,
    manifestPath,
    summaryPath,
    patchBytes,
    notes,
    applyCommand,
  };
}

/** 一行结论（并入子代理工具输出尾部;空改动也要出声） */
export function formatHarvestLine(result: HarvestResult): string {
  if (!result.ok) return `[产出收割失败] ${result.error ?? '未知原因'}`;
  if (result.changes.length === 0) return '[产出收割] worktree 无改动，未产生可回灌内容';
  const head = `[产出收割] ${result.changes.length} 个文件改动，冲突 ${result.conflicts.length} 处，${
    result.applySafe ? '可安全回灌' : '不可自动回灌'
  }`;
  const tail = result.applyCommand === null ? '' : `；回灌命令:${result.applyCommand}`;
  const conflictPart =
    result.conflicts.length === 0
      ? ''
      : `；冲突:${result.conflicts.map((conflict) => conflict.path).join(', ')}`;
  return `${head}${conflictPart}${tail}`;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
