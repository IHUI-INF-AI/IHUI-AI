// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 团队任务板（2026-11-30）——「共享任务列表」的**最小真相源**。
 *
 * 立因：`spawn_parallel` 现在只知道"起了几个子进程、各自成没成功"，主 agent 拿到的是
 * 一串按调用顺序排列的 summary。任务一多（10+），结果和任务就靠下标对；子代理之间
 * 也没有共同的任务视图 —— 这正是 Claude Code 的 Agent Teams 与本仓星型派活的差别。
 *
 * 本模块只做三件事，且都是纯函数：
 *   1) 建板：把 `{id, title}` 规格校验成一份可打印、可回传的任务板；
 *   2) 派工/结算：按**下标**把任务与 spawn 请求一一对应（下标是唯一关联键，不做模糊匹配）；
 *   3) 渲染：给模型一段紧凑文本（id · 状态 · 标题 · 备注），以及一份可 JSON 化的快照。
 *
 * 边界（不冒充）：
 *   - 不做子进程间双向消息（那要 IPC + 回传协议，属另一票）；
 *   - 不落盘（任务板生命周期 = 一次 `spawn_parallel` 调用；跨轮编排由主 agent 的 todo 承担）；
 *   - 不做 claim 抢占（子进程启动即由父侧派定 owner，避免两套状态互相漂移）。
 */

export type TeamTaskStatus = 'pending' | 'running' | 'completed' | 'failed';

/** 结算备注的字符上限：备注是"一句话交代"，不是第二份报告。 */
export const TEAM_TASK_NOTE_MAX_CHARS = 120;

export interface TeamTaskSpec {
  readonly id: string;
  readonly title: string;
}

export interface TeamTask extends TeamTaskSpec {
  status: TeamTaskStatus;
  /** 派定的子代理标识（spawn 后回填；缺省 = 尚未派工） */
  owner?: string;
  /** 结算备注（失败原因 / 完成摘要；可选） */
  note?: string;
  /** 备注是否被截断（截断不是静默动作，模型/上层要能看见"这里少了内容"） */
  noteTruncated?: boolean;
}

export interface TeamTaskBoard {
  readonly boardId: string;
  readonly tasks: TeamTask[];
}

/** 任务板快照（JSON 化形状，供持久化或回传上层）。 */
export interface TeamTaskBoardSnapshot {
  readonly boardId: string;
  readonly tasks: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
    readonly status: TeamTaskStatus;
    readonly owner?: string;
    readonly note?: string;
    readonly noteTruncated?: boolean;
  }>;
}

function assertSpec(spec: TeamTaskSpec, index: number): void {
  if (typeof spec.id !== 'string' || spec.id.trim() === '') {
    throw new Error(`team-task-board: tasks[${index}].id 必须是非空字符串`);
  }
  if (typeof spec.title !== 'string' || spec.title.trim() === '') {
    throw new Error(`team-task-board: tasks[${index}].title 必须是非空字符串`);
  }
}

/**
 * 建板并校验：id 唯一、title 非空、数量与 spawn 请求一致。
 *
 * 数量必须一致：任务板的价值就是"一一对应"，少一条或多一条都会让下标错位，
 * 错位的任务板比没有更坏（会把 A 的结果记到 B 头上）。
 */
export function createTeamTaskBoard(
  boardId: string,
  specs: readonly TeamTaskSpec[],
  expectedCount?: number,
): TeamTaskBoard {
  if (typeof boardId !== 'string' || boardId.trim() === '') {
    throw new Error('team-task-board: boardId 必须是非空字符串');
  }
  if (expectedCount !== undefined && specs.length !== expectedCount) {
    throw new Error(
      `team-task-board: tasks 数量(${specs.length})必须与 requests 数量(${expectedCount})一致`,
    );
  }
  const seen = new Set<string>();
  const tasks: TeamTask[] = [];
  specs.forEach((spec, index) => {
    assertSpec(spec, index);
    const id = spec.id.trim();
    if (seen.has(id)) throw new Error(`team-task-board: 任务 id 重复：${id}`);
    seen.add(id);
    tasks.push({ id, title: spec.title.trim(), status: 'pending' });
  });
  return { boardId: boardId.trim(), tasks };
}

/** 按下标派工：标记 running 并写 owner；下标越界返回 undefined（不抛，调用方判空）。 */
export function assignTeamTask(
  board: TeamTaskBoard,
  index: number,
  owner: string,
): TeamTask | undefined {
  const task = board.tasks[index];
  if (task === undefined) return undefined;
  task.status = 'running';
  if (owner !== '') task.owner = owner;
  return task;
}

/** 按下标结算：completed / failed（其余状态不接受，避免"结算成 pending"这种假动作）。 */
export function settleTeamTask(
  board: TeamTaskBoard,
  index: number,
  status: 'completed' | 'failed',
  note?: string,
): void {
  const task = board.tasks[index];
  if (task === undefined) {
    throw new Error(`team-task-board: 结算下标越界：${index}（共 ${board.tasks.length} 条）`);
  }
  task.status = status;
  if (note !== undefined && note !== '') {
    const truncated = note.length > TEAM_TASK_NOTE_MAX_CHARS;
    task.noteTruncated = truncated;
    task.note = truncated ? `${note.slice(0, TEAM_TASK_NOTE_MAX_CHARS - 1)}…` : note;
  }
}

/** 紧凑文本：一行一条，模型一眼能对上下标与状态。 */
export function renderTeamTaskBoard(board: TeamTaskBoard): string {
  const lines = board.tasks.map((task, index) => {
    const owner = task.owner === undefined ? '' : ` · ${task.owner}`;
    const note = task.note === undefined ? '' : ` · ${task.note}`;
    return `[${index + 1}] ${task.id} · ${task.status} · ${task.title}${owner}${note}`;
  });
  const done = board.tasks.filter((task) => task.status === 'completed').length;
  return `团队任务板 ${board.boardId}（完成 ${done}/${board.tasks.length}）:\n${lines.join('\n')}`;
}

/** 快照：字段固定、顺序稳定，便于上层做 diff 或写进 todo。 */
export function snapshotTeamTaskBoard(board: TeamTaskBoard): TeamTaskBoardSnapshot {
  return {
    boardId: board.boardId,
    tasks: board.tasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      ...(task.owner === undefined ? {} : { owner: task.owner }),
      ...(task.note === undefined ? {} : { note: task.note }),
      ...(task.noteTruncated === undefined ? {} : { noteTruncated: task.noteTruncated }),
    })),
  };
}

/** 从模型入参里读出任务规格（只认 id/title 两个键，其余忽略，避免把脏结构带进板）。 */
export function readTeamTaskSpecs(value: unknown): TeamTaskSpec[] {
  if (!Array.isArray(value)) {
    throw new Error('team-task-board: tasks 必须是数组');
  }
  return value.map((item, index) => {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`team-task-board: tasks[${index}] 必须是对象`);
    }
    const record = item as Record<string, unknown>;
    return {
      id: typeof record.id === 'string' ? record.id : '',
      title: typeof record.title === 'string' ? record.title : '',
    };
  });
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
