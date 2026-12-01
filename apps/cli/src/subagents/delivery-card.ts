// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 扇出交付卡（第四十六轮）。
 *
 * 问题是上下文侧的：`spawn_parallel` 跑完 N 个子代理，父代理拿到的是一串
 * `[1] sa_x (PID 4242) — completed`。它既不知道这个子代理改了几个文件、能不能合，
 * 也不知道自己该按什么顺序合。要么去翻 artifacts 目录，要么把 N 段子代理原文一起吃进上下文。
 *
 * 交付卡把两件事压成一行：
 *   ① 磁盘证据（几个文件、什么类型、patch 在哪、能不能合）；
 *   ② 阻断理由（跟谁撞了哪条路径、父区冲突几条）。
 *
 * 全部字段来自 `changes.json` 与 `merge-plan.json` 里已有的数据，不从自然语言里猜。
 * 没有产出（isolation=none）时**不回退成谎话**：明确写"无隔离区产出"，
 * 让调用方知道"没产出"不是"没干活"，而是"这条路径本来就不收割"。
 */

import type { FanoutArtifact, MergePlan } from './merge-plan.js';

/** 卡片需要的、与扫描结果无关的运行时事实 */
export interface RuntimeFact {
  agentId: string;
  status: string;
  pid: number;
  error?: string;
}

const STATUS_LABEL: Record<string, string> = {
  added: '新增',
  modified: '修改',
  deleted: '删除',
  renamed: '重命名',
  other: '其他',
};

/** 把改动清单折成"2 文件(新增1 修改1)" */
export function describeChanges(artifact: FanoutArtifact): string {
  if (artifact.changes.length === 0) return '0 文件';
  const counts = new Map<string, number>();
  for (const change of artifact.changes) {
    counts.set(change.status, (counts.get(change.status) ?? 0) + 1);
  }
  const detail = [...counts.entries()]
    .map(([status, count]) => `${STATUS_LABEL[status] ?? status}${count}`)
    .join(' ');
  return `${artifact.changes.length} 文件(${detail})`;
}

/**
 * 单张卡。
 *
 * `verdict` 由调用方给：`applicable` / `blocked` / `unknown`。
 * 之所以不让卡片自己判，是因为"能不能合"是整套扇出的结论（要看别的补丁），
 * 单张卡只负责如实转述。
 */
export function renderDeliveryCard(
  fact: RuntimeFact,
  artifact: FanoutArtifact | null,
  verdict: { kind: 'applicable' | 'blocked' | 'unknown'; reasons?: string[] },
): string {
  const head = `${fact.agentId} (PID ${fact.pid}) — ${fact.status}`;
  if (fact.error !== undefined && fact.error !== '') {
    // 失败原因压缩成一行：多行堆在这里只会把真正的信息淹掉
    const oneLine = fact.error.split('\n')[0] ?? fact.error;
    if (artifact === null || artifact.changes.length === 0) {
      return `${head} ｜ 无产出 ｜ ERROR: ${oneLine}`;
    }
    return `${head} ｜ ${describeChanges(artifact)} ｜ 失败但有改动 ｜ ERROR: ${oneLine} ｜ ${artifact.patchRelative ?? '无 patch'}`;
  }
  if (artifact === null) {
    return `${head} ｜ 无隔离区产出（isolation=none 不收割，不代表没干活）`;
  }
  const parts = [head, describeChanges(artifact)];
  switch (verdict.kind) {
    case 'applicable':
      parts.push('可合入');
      break;
    case 'blocked':
      parts.push(`阻断: ${(verdict.reasons ?? []).join('；') || '见合并计划'}`);
      break;
    default:
      parts.push('待判');
      break;
  }
  parts.push(artifact.patchRelative ?? '无 patch');
  return parts.join(' ｜ ');
}

/** 从计划里查这张卡该说什么 */
export function verdictOf(
  agentId: string,
  plan: MergePlan,
): { kind: 'applicable' | 'blocked' | 'unknown'; reasons?: string[] } {
  const blocked = plan.blocked.find((item) => item.agentId === agentId);
  if (blocked !== undefined) return { kind: 'blocked', reasons: blocked.reasons };
  if (plan.applicable.includes(agentId)) return { kind: 'applicable' };
  return { kind: 'unknown' };
}

/**
 * 扇出汇总：逐卡 + 整体结论。
 *
 * 整体结论只在**真有产出**时给；全都是 isolation=none 时闭嘴，
 * 因为那时 merge-plan 说的"没有找到任何已收割的产出"只是如实描述，不是问题。
 */
export function renderFanoutSummary(
  results: readonly RuntimeFact[],
  artifacts: readonly FanoutArtifact[],
  plan: MergePlan,
): string {
  const byAgent = new Map(artifacts.map((artifact) => [artifact.agentId, artifact]));
  const lines: string[] = [];
  results.forEach((fact, index) => {
    // 行首编号与调用方给的顺序一一对应：任务板的回填、失败计数都靠这个序号
    lines.push(
      `[${index + 1}] ${renderDeliveryCard(fact, byAgent.get(fact.agentId) ?? null, verdictOf(fact.agentId, plan))}`,
    );
  });

  if (artifacts.length > 0) {
    lines.push('');
    if (plan.canApplyAll) {
      lines.push(`整体: ${plan.applicable.length} 份产出可全部合入，顺序 ${plan.order.join(' → ')}`);
    } else {
      lines.push(
        `整体: ${plan.applicable.length} 份可合入，${plan.blocked.length} 份阻断${
          plan.applicable.length > 0 ? `，可先合 ${plan.order.join(' → ')}` : ''
        }`,
      );
    }
    if (plan.overlaps.length > 0) {
      lines.push(
        `冲突: ${plan.overlaps
          .map((overlap) => `${overlap.path}（${overlap.agents.join(' / ')}）`)
          .join('；')}`,
      );
    }
  }
  return lines.join('\n');
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
