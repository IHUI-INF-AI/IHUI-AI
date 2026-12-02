// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第四十六轮：扇出交付卡。
 *
 * 纯函数层，不碰磁盘也不碰 git —— 卡片只负责"把已有的磁盘事实摆成一行"。
 * 所以断言的重点不是格式漂亮，而是**每一类现实都不能被渲染成谎话**：
 * 没产出不能写成"没干活"，失败但有改动不能省掉改动，阻断必须带理由。
 */

import { describe, expect, it } from 'vitest';

import {
  describeChanges,
  renderDeliveryCard,
  renderFanoutSummary,
  verdictOf,
} from '../src/subagents/delivery-card.js';
import { planMerge } from '../src/subagents/merge-plan.js';
import type { FanoutArtifact } from '../src/subagents/merge-plan.js';
import type { HarvestChange } from '../src/subagents/worktree-harvest.js';

function change(path: string, status: HarvestChange['status']): HarvestChange {
  return { path, status, binary: false, diffBytes: 10, parentState: 'untouched' };
}

function artifact(
  agentId: string,
  changes: HarvestChange[],
  opts: Partial<FanoutArtifact> = {},
): FanoutArtifact {
  return {
    agentId,
    dir: `/tmp/${agentId}`,
    base: 'cafe',
    patchPath: `/tmp/${agentId}/changes.patch`,
    patchRelative: `.ihui-agent/subagent-artifacts/${agentId}/changes.patch`,
    changes,
    conflicts: [],
    selfApplySafe: true,
    ...opts,
  };
}

const fact = (agentId: string, over: Partial<{ status: string; pid: number; error: string }> = {}) => ({
  agentId,
  status: over.status ?? 'completed',
  pid: over.pid ?? 4242,
  ...(over.error === undefined ? {} : { error: over.error }),
});

describe('describeChanges', () => {
  it('折叠成"总数(分类计数)"', () => {
    expect(
      describeChanges(
        artifact('a', [change('x.ts', 'added'), change('y.ts', 'modified'), change('z.ts', 'modified')]),
      ),
    ).toBe('3 文件(新增1 修改2)');
  });

  it('空改动说 0 文件，不省略', () => {
    expect(describeChanges(artifact('a', []))).toBe('0 文件');
  });

  it('五类状态都有中文标签', () => {
    const text = describeChanges(
      artifact('a', [
        change('a', 'added'),
        change('b', 'deleted'),
        change('c', 'renamed'),
        change('d', 'other'),
      ]),
    );
    expect(text).toContain('删除1');
    expect(text).toContain('重命名1');
    expect(text).toContain('其他1');
  });
});

describe('renderDeliveryCard', () => {
  it('可合入卡带文件统计与 patch 相对路径', () => {
    const line = renderDeliveryCard(fact('sa_1'), artifact('sa_1', [change('x.ts', 'added')]), {
      kind: 'applicable',
    });
    expect(line).toContain('sa_1 (PID 4242) — completed');
    expect(line).toContain('1 文件(新增1)');
    expect(line).toContain('可合入');
    expect(line).toContain('.ihui-agent/subagent-artifacts/sa_1/changes.patch');
  });

  it('阻断卡把理由原样带上（不概括成"有冲突"）', () => {
    const line = renderDeliveryCard(fact('sa_2'), artifact('sa_2', [change('shared.ts', 'modified')]), {
      kind: 'blocked',
      reasons: ['与其他子代理改了同一批路径（shared.ts 与 sa_1）'],
    });
    expect(line).toContain('阻断');
    expect(line).toContain('shared.ts 与 sa_1');
  });

  it('失败且无产出 ⇒ 写明 ERROR，不写文件统计', () => {
    const line = renderDeliveryCard(fact('sa_3', { status: 'failed', error: 'timeout' }), null, {
      kind: 'unknown',
    });
    expect(line).toContain('failed');
    expect(line).toContain('无产出');
    expect(line).toContain('ERROR: timeout');
    expect(line).not.toContain('0 文件');
  });

  it('失败但有改动 ⇒ 改动不能被省掉（"失败"不等于"白干"）', () => {
    const line = renderDeliveryCard(
      fact('sa_4', { status: 'failed', error: 'exit code 1' }),
      artifact('sa_4', [change('half.ts', 'modified')]),
      { kind: 'unknown' },
    );
    expect(line).toContain('1 文件(修改1)');
    expect(line).toContain('失败但有改动');
    expect(line).toContain('changes.patch');
  });

  it('没有 artifacts ⇒ 说明是 isolation=none，而不是暗示"没干活"', () => {
    const line = renderDeliveryCard(fact('sa_5'), null, { kind: 'unknown' });
    expect(line).toContain('无隔离区产出');
    expect(line).toContain('不代表没干活');
  });

  it('多行 error 只取首行，不把卡片撑爆', () => {
    const line = renderDeliveryCard(
      fact('sa_6', { status: 'failed', error: '第一行\n第二行\n第三行' }),
      null,
      { kind: 'unknown' },
    );
    expect(line).toContain('第一行');
    expect(line).not.toContain('第二行');
    expect(line.split('\n')).toHaveLength(1);
  });
});

describe('renderFanoutSummary', () => {
  it('逐卡编号与调用方顺序一一对应', () => {
    const artifacts = [
      artifact('sa_b', [change('only-b.ts', 'added')]),
      artifact('sa_a', [change('only-a.ts', 'added')]),
    ];
    const text = renderFanoutSummary(
      [fact('sa_b', { pid: 1 }), fact('sa_a', { pid: 2 })],
      artifacts,
      planMerge(artifacts),
    );
    const lines = text.split('\n').filter((line) => line.startsWith('['));
    expect(lines[0]?.startsWith('[1] sa_b')).toBe(true);
    expect(lines[1]?.startsWith('[2] sa_a')).toBe(true);
  });

  it('互不重叠 ⇒ 整体行给出顺序', () => {
    const artifacts = [
      artifact('sa_a', [change('a.ts', 'added')]),
      artifact('sa_b', [change('b.ts', 'added')]),
    ];
    const text = renderFanoutSummary(
      [fact('sa_a'), fact('sa_b')],
      artifacts,
      planMerge(artifacts),
    );
    expect(text).toContain('整体: 2 份产出可全部合入');
    expect(text).toContain('sa_a → sa_b');
  });

  it('重叠 ⇒ 整体行说清可合几份、阻断几份，并列出冲突路径', () => {
    const artifacts = [
      artifact('sa_a', [change('shared.ts', 'modified')]),
      artifact('sa_b', [change('shared.ts', 'modified')]),
    ];
    const text = renderFanoutSummary(
      [fact('sa_a'), fact('sa_b')],
      artifacts,
      planMerge(artifacts),
    );
    expect(text).toContain('0 份可合入');
    expect(text).toContain('2 份阻断');
    expect(text).toContain('冲突: shared.ts（sa_a / sa_b）');
  });

  it('没有任何 artifacts ⇒ 不出整体行（那时"没产出"是事实，不是问题）', () => {
    const text = renderFanoutSummary([fact('sa_a'), fact('sa_b')], [], planMerge([]));
    expect(text).not.toContain('整体:');
    expect(text.split('\n')).toHaveLength(2);
  });
});

describe('verdictOf', () => {
  it('阻断优先于可合入', () => {
    const artifacts = [
      artifact('sa_a', [change('shared.ts', 'modified')]),
      artifact('sa_b', [change('shared.ts', 'modified')]),
    ];
    const plan = planMerge(artifacts);
    expect(verdictOf('sa_a', plan).kind).toBe('blocked');
  });

  it('干净产出判 applicable', () => {
    const artifacts = [artifact('sa_a', [change('only.ts', 'added')])];
    expect(verdictOf('sa_a', planMerge(artifacts)).kind).toBe('applicable');
  });

  it('不在计划里的 agentId 判 unknown，不默认可合', () => {
    expect(verdictOf('sa_ghost', planMerge([])).kind).toBe('unknown');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
