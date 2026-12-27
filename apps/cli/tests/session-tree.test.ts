// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WP3 本地会话树纯函数单测：
 * 线性建树、追加节点、任意节点开分支、切分支回放、按序号开分支、摘要提示词、不可变性。
 */
import { describe, expect, it } from 'vitest';

import {
  BRANCH_NAME_MAX_CHARS,
  MAIN_BRANCH_ID,
  activeHistory,
  appendNode,
  appendNodeToBranch,
  branchSummaryPath,
  buildSideQuestSummaryPrompt,
  buildTreeFromHistory,
  describeBranches,
  findBranch,
  forkAt,
  forkAtMessageIndex,
  isSessionTree,
  sessionTreeMatchesHistory,
  historyOf,
  pathOf,
  switchBranch,
} from '../src/sessions/session-tree.js';

const fixedNow = () => '2026-12-27T00:00:00.000Z';
const linear = [
  { role: 'user', content: 'u1' },
  { role: 'assistant', content: 'a1' },
  { role: 'user', content: 'u2' },
  { role: 'assistant', content: 'a2' },
];

describe('buildTreeFromHistory', () => {
  it('线性历史建成单链，挂在 main 分支', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    expect(tree.nodes.map((n) => n.id)).toEqual(['n1', 'n2', 'n3', 'n4']);
    expect(tree.nodes.map((n) => n.parentId)).toEqual([null, 'n1', 'n2', 'n3']);
    expect(tree.branches).toHaveLength(1);
    expect(tree.branches[0]).toMatchObject({ id: MAIN_BRANCH_ID, name: 'main', headId: 'n4' });
    expect(tree.activeBranchId).toBe(MAIN_BRANCH_ID);
    expect(tree.nextSeq).toBe(5);
    expect(pathOf(tree).map((n) => n.content)).toEqual(['u1', 'a1', 'u2', 'a2']);
  });

  it('空历史建出 head 为空的 main 分支', () => {
    const tree = buildTreeFromHistory([], fixedNow);
    expect(tree.nodes).toEqual([]);
    expect(tree.branches[0]?.headId).toBeNull();
    expect(pathOf(tree)).toEqual([]);
    expect(activeHistory(tree)).toEqual([]);
  });
});

describe('appendNode', () => {
  it('在当前分支 head 后追加节点，不改入参', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    const next = appendNode(tree, { role: 'user', content: 'u3' }, fixedNow);
    expect(tree.nodes).toHaveLength(4); // 原树未变
    expect(next.nodes).toHaveLength(5);
    expect(next.nodes[4]).toMatchObject({ id: 'n5', parentId: 'n4', content: 'u3' });
    expect(findBranch(next, 'main')?.headId).toBe('n5');
    expect(activeHistory(next).map((m) => m.content)).toEqual(['u1', 'a1', 'u2', 'a2', 'u3']);
  });
});

describe('forkAt / switchBranch', () => {
  it('从中间节点开分支：新支线路径到分叉点为止，原分支不动，并切到新支线', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    const r = forkAt(tree, 'n2', 'side', fixedNow);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tree.activeBranchId).toBe(r.branch.id);
    expect(r.branch.headId).toBe('n2');
    expect(activeHistory(r.tree).map((m) => m.content)).toEqual(['u1', 'a1']);
    // 原分支路径仍完整
    expect(historyOf(r.tree, 'main').map((m) => m.content)).toEqual(['u1', 'a1', 'u2', 'a2']);
    // 入参树未被修改
    expect(tree.branches).toHaveLength(1);
    expect(tree.activeBranchId).toBe('main');
  });

  it('两支线各自追加互不影响，来回切换历史逐条相等', () => {
    const base = buildTreeFromHistory(linear, fixedNow);
    const forked = forkAt(base, 'n2', 'side', fixedNow);
    expect(forked.ok).toBe(true);
    if (!forked.ok) return;
    const sideGrown = appendNode(forked.tree, { role: 'user', content: 'side-q' }, fixedNow);
    const mainBack = switchBranch(sideGrown, 'main');
    expect(mainBack.ok).toBe(true);
    if (!mainBack.ok) return;
    const mainGrown = appendNode(mainBack.tree, { role: 'assistant', content: 'main-next' }, fixedNow);
    // 主线看不到支线消息，支线也看不到主线新消息
    expect(activeHistory(mainGrown).map((m) => m.content)).toEqual(['u1', 'a1', 'u2', 'a2', 'main-next']);
    const sideBack = switchBranch(mainGrown, forked.branch.id);
    expect(sideBack.ok).toBe(true);
    if (!sideBack.ok) return;
    expect(activeHistory(sideBack.tree).map((m) => m.content)).toEqual(['u1', 'a1', 'side-q']);
  });

  it('forkAt 拒绝不存在的节点 / 空名字 / 超长名字 / 重名', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    expect(forkAt(tree, 'n99', 'side', fixedNow)).toMatchObject({ ok: false });
    expect(forkAt(tree, 'n2', '   ', fixedNow)).toMatchObject({ ok: false });
    expect(forkAt(tree, 'n2', 'x'.repeat(BRANCH_NAME_MAX_CHARS + 1), fixedNow)).toMatchObject({ ok: false });
    expect(forkAt(tree, 'n2', 'main', fixedNow)).toMatchObject({ ok: false });
    const okFork = forkAt(tree, 'n2', 'side', fixedNow);
    expect(okFork.ok).toBe(true);
    if (!okFork.ok) return;
    const dup = forkAt(okFork.tree, 'n3', 'side', fixedNow);
    expect(dup).toMatchObject({ ok: false });
    if (!dup.ok) expect(dup.error).toContain('已存在');
  });

  it('switchBranch 支持按 id 或名字，未知支线报错且不改树', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    const forked = forkAt(tree, 'n2', 'side', fixedNow);
    expect(forked.ok).toBe(true);
    if (!forked.ok) return;
    const byName = switchBranch(forked.tree, 'main');
    expect(byName.ok).toBe(true);
    if (byName.ok) expect(byName.tree.activeBranchId).toBe('main');
    const byId = switchBranch(forked.tree, forked.branch.id);
    expect(byId.ok).toBe(true);
    const bad = switchBranch(forked.tree, 'nope');
    expect(bad).toMatchObject({ ok: false });
    expect(forked.tree.activeBranchId).toBe(forked.branch.id);
  });
});

describe('forkAtMessageIndex', () => {
  it('按当前分支 1-based 消息序号开分支', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    const r = forkAtMessageIndex(tree, 3, 'quest', fixedNow);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.branch.headId).toBe('n3');
    expect(activeHistory(r.tree).map((m) => m.content)).toEqual(['u1', 'a1', 'u2']);
  });

  it('越界或空分支明确报错', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    expect(forkAtMessageIndex(tree, 0, 'q', fixedNow)).toMatchObject({ ok: false });
    expect(forkAtMessageIndex(tree, 5, 'q', fixedNow)).toMatchObject({ ok: false });
    expect(forkAtMessageIndex(tree, 1.5, 'q', fixedNow)).toMatchObject({ ok: false });
    const empty = buildTreeFromHistory([], fixedNow);
    const r = forkAtMessageIndex(empty, 1, 'q', fixedNow);
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.error).toContain('没有消息');
  });
});

describe('buildSideQuestSummaryPrompt / describeBranches', () => {
  it('摘要提示词包含支线全部消息并要求只输出摘要', () => {
    const prompt = buildSideQuestSummaryPrompt([
      { role: 'user', content: '帮我查一下缓存问题' },
      { role: 'assistant', content: '初步结论是键冲突' },
    ]);
    expect(prompt).toContain('只保留结论、已做出的决定、未解决的问题与下一步');
    expect(prompt).toContain('【用户】帮我查一下缓存问题');
    expect(prompt).toContain('【助手】初步结论是键冲突');
    expect(prompt).toContain('请直接输出摘要正文');
  });

  it('describeBranches 列出消息数与当前激活标记', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    const forked = forkAt(tree, 'n2', 'side', fixedNow);
    expect(forked.ok).toBe(true);
    if (!forked.ok) return;
    expect(describeBranches(forked.tree)).toEqual([
      { id: 'main', name: 'main', headId: 'n4', messageCount: 4, active: false },
      { id: forked.branch.id, name: 'side', headId: 'n2', messageCount: 2, active: true },
    ]);
  });

  it('pathOf 对未知分支返回空数组，坏环数据不卡死', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    expect(pathOf(tree, 'missing')).toEqual([]);
  });

  it('isSessionTree 认合法树，坏形状或激活支线不存在一律判否', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    expect(isSessionTree(tree)).toBe(true);
    expect(isSessionTree(null)).toBe(false);
    expect(isSessionTree('x')).toBe(false);
    expect(isSessionTree({ ...tree, nodes: [{ id: 1 }] })).toBe(false);
    expect(isSessionTree({ ...tree, activeBranchId: 'missing' })).toBe(false);
    expect(isSessionTree({ ...tree, nextSeq: 0 })).toBe(false);
    expect(isSessionTree({ ...tree, branches: [{ id: 'main', name: 'main', headId: null }] })).toBe(false);
  });

  it('branchSummaryPath 只返回离开支线相对目标支线的独有节点', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    const forked = forkAt(tree, 'n2', 'side', fixedNow);
    if (!forked.ok) throw new Error('fork failed');
    expect(branchSummaryPath(forked.tree, 'main', forked.branch.id).map((n) => n.id)).toEqual(['n3', 'n4']);
    expect(branchSummaryPath(forked.tree, forked.branch.id, 'main')).toEqual([]);
    const sideContinued = appendNodeToBranch(
      forked.tree,
      forked.branch.id,
      { role: 'user', content: 'side-only' },
      fixedNow,
    );
    expect(branchSummaryPath(sideContinued, forked.branch.id, 'main').map((n) => n.content)).toEqual(['side-only']);
    expect(branchSummaryPath(forked.tree, 'missing', 'main')).toEqual([]);
  });

  it('appendNodeToBranch 把节点写到指定支线且不改激活支线与原树', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    const forked = forkAt(tree, 'n2', 'side', fixedNow);
    if (!forked.ok) throw new Error('fork failed');
    const before = JSON.stringify(forked.tree);
    const merged = appendNodeToBranch(
      forked.tree,
      MAIN_BRANCH_ID,
      { role: 'system', content: '支线摘要' },
      fixedNow,
    );
    expect(JSON.stringify(forked.tree)).toBe(before);
    expect(merged.activeBranchId).toBe(forked.tree.activeBranchId);
    expect(merged.branches.find((b) => b.id === MAIN_BRANCH_ID)?.headId).toBe('n6');
    expect(merged.branches.find((b) => b.id === forked.branch.id)?.headId).toBe('n2');
    expect(historyOf(merged, MAIN_BRANCH_ID).at(-1)).toMatchObject({ role: 'system', content: '支线摘要' });
    expect(historyOf(merged, forked.branch.id)).toHaveLength(2);
    const unknown = appendNodeToBranch(forked.tree, 'nope', { role: 'system', content: 'x' }, fixedNow);
    expect(unknown.nodes).toHaveLength(forked.tree.nodes.length);
  });

  it('sessionTreeMatchesHistory 要求形状合法且激活支线逐条匹配历史', () => {
    const tree = buildTreeFromHistory(linear, fixedNow);
    const history = linear.map((m) => ({ ...m }));
    expect(sessionTreeMatchesHistory(tree, history)).toBe(true);
    expect(sessionTreeMatchesHistory(null, history)).toBe(false);
    expect(sessionTreeMatchesHistory(tree, history.slice(1))).toBe(false);
    expect(
      sessionTreeMatchesHistory(tree, [{ ...history[0]!, content: '被改过的正文' }, ...history.slice(1)]),
    ).toBe(false);

    const forked = forkAt(tree, 'n2', 'side', fixedNow);
    if (!forked.ok) throw new Error('fork failed');
    expect(sessionTreeMatchesHistory(forked.tree, history.slice(0, 2))).toBe(true);
    expect(sessionTreeMatchesHistory(forked.tree, history)).toBe(false);
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
