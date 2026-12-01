// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 团队任务板（2026-11-30）守门。
 *
 * 这一层的价值全在"一一对应"四个字：任务数 ≠ spawn 数、id 重复、下标错位，
 * 任何一条发生都会把 A 的结果记到 B 头上。所以用例只钉三类事：
 *  ① 建板时的硬校验（数量/唯一/非空）；
 *  ② 派工→结算的状态机（pending → running → completed/failed，越界必须抛）；
 *  ③ 渲染与快照的形状（模型能读、上层能存）。
 */

import { describe, expect, it } from 'vitest';

import {
  assignTeamTask,
  createTeamTaskBoard,
  readTeamTaskSpecs,
  renderTeamTaskBoard,
  settleTeamTask,
  snapshotTeamTaskBoard,
} from '../src/subagents/shared-task-board.js';

const SPECS = [
  { id: 't-1', title: '补工具示例' },
  { id: 't-2', title: '跑回归' },
  { id: 't-3', title: '写报告' },
];

describe('team-task-board：建板校验', () => {
  it('正常建板：全部 pending、id 保留顺序', () => {
    const board = createTeamTaskBoard('b-1', SPECS, 3);
    expect(board.boardId).toBe('b-1');
    expect(board.tasks.map((task) => task.status)).toEqual(['pending', 'pending', 'pending']);
    expect(board.tasks.map((task) => task.id)).toEqual(['t-1', 't-2', 't-3']);
  });

  it('数量与 requests 不一致 ⇒ 拒收（不允许下标错位）', () => {
    expect(() => createTeamTaskBoard('b-1', SPECS, 2)).toThrow(/数量/);
  });

  it('id 重复 / title 为空 / boardId 为空 ⇒ 拒收', () => {
    expect(() => createTeamTaskBoard('b-1', [SPECS[0]!, SPECS[0]!], 2)).toThrow(/重复/);
    expect(() => createTeamTaskBoard('b-1', [{ id: 'x', title: ' ' }], 1)).toThrow(/title/);
    expect(() => createTeamTaskBoard(' ', SPECS, 3)).toThrow(/boardId/);
  });
});

describe('team-task-board：派工与结算', () => {
  it('pending → running（带 owner）→ completed（带 note）', () => {
    const board = createTeamTaskBoard('b-1', SPECS, 3);
    const assigned = assignTeamTask(board, 0, 'sub-abc');
    expect(assigned?.status).toBe('running');
    expect(assigned?.owner).toBe('sub-abc');
    settleTeamTask(board, 0, 'completed', '已补 9 条用例');
    expect(board.tasks[0]?.status).toBe('completed');
    expect(board.tasks[0]?.note).toBe('已补 9 条用例');
  });

  it('结算越界 ⇒ 抛（不静默吞掉一条结果）', () => {
    const board = createTeamTaskBoard('b-1', SPECS, 3);
    expect(() => settleTeamTask(board, 3, 'completed')).toThrow(/越界/);
  });

  it('备注超长截到 120 字以内，且 truncated 位必须置真（截断不静默）', () => {
    const board = createTeamTaskBoard('b-1', SPECS, 3);
    settleTeamTask(board, 0, 'failed', 'x'.repeat(400));
    expect((board.tasks[0]?.note ?? '').length).toBeLessThanOrEqual(120);
    expect(board.tasks[0]?.noteTruncated).toBe(true);
    expect(board.tasks[0]?.note?.endsWith('…')).toBe(true);
    // 渲染面看得见省略号，快照面看得见布尔
    expect(renderTeamTaskBoard(board)).toContain('…');
    expect(snapshotTeamTaskBoard(board).tasks[0]?.noteTruncated).toBe(true);
  });

  it('短备注原样保留，truncated 位为假', () => {
    const board = createTeamTaskBoard('b-1', SPECS, 3);
    settleTeamTask(board, 0, 'completed', 'ok');
    expect(board.tasks[0]?.note).toBe('ok');
    expect(board.tasks[0]?.noteTruncated).toBe(false);
  });
});

describe('team-task-board：渲染与快照', () => {
  it('渲染含完成计数与每条任务的状态', () => {
    const board = createTeamTaskBoard('b-1', SPECS, 3);
    assignTeamTask(board, 0, 'sub-abc');
    settleTeamTask(board, 0, 'completed', 'done');
    settleTeamTask(board, 1, 'failed', 'boom');
    const text = renderTeamTaskBoard(board);
    expect(text).toContain('完成 1/3');
    expect(text).toContain('t-1');
    expect(text).toContain('t-2');
    expect(text).toContain('completed');
    expect(text).toContain('failed');
    expect(text).toContain('boom');
  });

  it('快照形状稳定：字段固定、顺序与板一致', () => {
    const board = createTeamTaskBoard('b-1', SPECS, 3);
    const snapshot = snapshotTeamTaskBoard(board);
    expect(snapshot.boardId).toBe('b-1');
    expect(snapshot.tasks).toHaveLength(3);
    expect(Object.keys(snapshot.tasks[0] ?? {})).toEqual(['id', 'title', 'status']);
  });
});

describe('team-task-board：入参读取', () => {
  it('只认 id/title，其余键忽略', () => {
    const specs = readTeamTaskSpecs([{ id: 'a', title: 'A', status: 'completed', extra: 1 }]);
    expect(specs).toEqual([{ id: 'a', title: 'A' }]);
  });

  it('非数组 / 非对象 ⇒ 抛（不把脏结构带进板）', () => {
    expect(() => readTeamTaskSpecs('nope')).toThrow(/数组/);
    expect(() => readTeamTaskSpecs([1])).toThrow(/对象/);
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
