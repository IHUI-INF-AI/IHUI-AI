// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 扇出产出的合并计划（第四十四轮）。
 *
 * 上一轮解决了"单个 worktree 子代理的产出怎么带回来"。这一轮解决下一问：
 * **N 个子代理都带回来了，怎么合**。
 *
 * 现实里有三个坑，单看每一份 `changes.json` 都看不出来：
 *   ① 两份补丁改同一个文件 —— 各自对着自己的基线 `apply --check` 都能过，
 *      但串行一合，第二个必然失败（第一个已经把父区的文件改掉了）。
 *   ② 一个子代理"新增"了 f.ts、另一个也"新增"了 f.ts —— 两边的补丁都合法，
 *      合到父区就变成"谁在后面谁覆盖"，而且**不会报冲突**（新增的补丁在已存在的文件上会失败，
 *      但如果先删了再加就悄悄覆盖）。
 *   ③ 某一份自己就带父区冲突 —— 它一份都不该合，却可能因为"文件看起来不重叠"被排进顺序里。
 *
 * 所以本模块只做一件事：把 N 份 artifacts 摆在一起看，产出**有顺序、有理由**的合并计划。
 * 刻意不做自动 apply：合代码是写副作用，要不要落由调用方/人定；这里只给判定与命令。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import type { HarvestChange, HarvestConflict } from './worktree-harvest.js';

/** 磁盘上的一件产出（来自 `changes.json` + `changes.patch` 是否真的存在） */
export interface FanoutArtifact {
  agentId: string;
  dir: string;
  base: string;
  /** patch 文件真的存在才算有补丁；manifest 里写了但文件被删 ⇒ 没有 */
  patchPath: string | null;
  /** 该补丁相对父工作区的路径（给 apply 命令用） */
  patchRelative: string | null;
  /** 该子代理自己声明/检出的改动 */
  changes: HarvestChange[];
  /** 该补丁自身的父区冲突 */
  conflicts: HarvestConflict[];
  /** 采集时算出的可安全回灌（这里会再叠加跨补丁重叠判据） */
  selfApplySafe: boolean;
}

/** 一条被多个子代理同时改到的路径 */
export interface PathOverlap {
  path: string;
  agents: string[];
  /** 各家的改动语义（added/modified/deleted），用于判断冲突严重度 */
  kinds: string[];
}

export interface MergeBlockReason {
  agentId: string;
  reasons: string[];
}

export interface MergePlan {
  artifacts: FanoutArtifact[];
  order: string[];
  applicable: string[];
  blocked: MergeBlockReason[];
  overlaps: PathOverlap[];
  /** 所有补丁都能按 order 依次落地（无自身冲突、无跨补丁重叠、都有 patch） */
  canApplyAll: boolean;
  notes: string[];
}

function readJson(file: string): Record<string, unknown> | null {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * 从父工作区扫描所有已收割的 artifacts。
 *
 * 不做递归搜索：目录结构是固定的 `<source>/.ihui-agent/subagent-artifacts/<agentId>/`，
 * 多一层搜索只会把用户自己的文件卷进来。
 */
export function loadArtifacts(sourcePath: string): FanoutArtifact[] {
  const root = path.join(sourcePath, '.ihui-agent', 'subagent-artifacts');
  if (!fs.existsSync(root)) return [];
  const artifacts: FanoutArtifact[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(root, entry.name);
    const manifest = readJson(path.join(dir, 'changes.json'));
    if (manifest === null) continue;
    const agentId = typeof manifest.agentId === 'string' ? manifest.agentId : entry.name;
    const patchFile = path.join(dir, 'changes.patch');
    const hasPatch = fs.existsSync(patchFile) && fs.statSync(patchFile).size > 0;
    const changes = Array.isArray(manifest.changes) ? (manifest.changes as HarvestChange[]) : [];
    const conflicts = Array.isArray(manifest.conflicts) ? (manifest.conflicts as HarvestConflict[]) : [];
    artifacts.push({
      agentId,
      dir,
      base: typeof manifest.base === 'string' ? manifest.base : 'HEAD',
      patchPath: hasPatch ? patchFile : null,
      patchRelative: hasPatch
        ? path.relative(sourcePath, patchFile).split(path.sep).join('/')
        : null,
      changes,
      conflicts,
      selfApplySafe: manifest.applySafe === true,
    });
  }
  // 顺序必须稳定：按 agentId 排，避免 readdir 顺序在不同文件系统上漂移
  return artifacts.sort((a, b) => a.agentId.localeCompare(b.agentId));
}

/** 找出被 ≥2 个子代理改到的路径 */
export function findOverlaps(artifacts: readonly FanoutArtifact[]): PathOverlap[] {
  const byPath = new Map<string, { agents: string[]; kinds: string[] }>();
  for (const artifact of artifacts) {
    for (const change of artifact.changes) {
      const bucket = byPath.get(change.path) ?? { agents: [], kinds: [] };
      if (!bucket.agents.includes(artifact.agentId)) bucket.agents.push(artifact.agentId);
      if (!bucket.kinds.includes(change.status)) bucket.kinds.push(change.status);
      byPath.set(change.path, bucket);
    }
  }
  const overlaps: PathOverlap[] = [];
  for (const [filePath, bucket] of byPath) {
    if (bucket.agents.length < 2) continue;
    overlaps.push({ path: filePath, agents: bucket.agents, kinds: bucket.kinds });
  }
  return overlaps.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * 生成合并计划。
 *
 * 阻断理由按"最先命中"收集，且**全部列出来**（不是只报第一条）：
 * 一份补丁可能同时"没有 patch"和"跟别人撞了文件"，只报一条会让人以为改完那条就好了。
 */
export function planMerge(artifacts: readonly FanoutArtifact[]): MergePlan {
  const overlaps = findOverlaps(artifacts);
  const overlapByAgent = new Map<string, PathOverlap[]>();
  for (const overlap of overlaps) {
    for (const agentId of overlap.agents) {
      const bucket = overlapByAgent.get(agentId) ?? [];
      bucket.push(overlap);
      overlapByAgent.set(agentId, bucket);
    }
  }

  const blocked: MergeBlockReason[] = [];
  const applicable: string[] = [];

  for (const artifact of artifacts) {
    const reasons: string[] = [];
    if (artifact.patchPath === null) {
      reasons.push('没有可应用的补丁（changes.patch 不存在或为空）');
    }
    if (artifact.conflicts.length > 0) {
      reasons.push(
        `父工作区冲突 ${artifact.conflicts.length} 处（${artifact.conflicts
          .map((conflict) => `${conflict.path}:${conflict.reason}`)
          .join('、')}）`,
      );
    }
    const shared = overlapByAgent.get(artifact.agentId) ?? [];
    if (shared.length > 0) {
      reasons.push(
        `与其他子代理改了同一批路径（${shared.map((overlap) => `${overlap.path} 与 ${overlap.agents
          .filter((agentId) => agentId !== artifact.agentId)
          .join('、')}`).join('；')}）—— 串行合入时后到的那份必然冲突`,
      );
    }
    if (reasons.length > 0) blocked.push({ agentId: artifact.agentId, reasons });
    else applicable.push(artifact.agentId);
  }

  const notes: string[] = [];
  if (artifacts.length === 0) notes.push('没有找到任何已收割的产出（subagent-artifacts 目录为空）');
  if (overlaps.length > 0) {
    notes.push(
      `跨子代理路径重叠 ${overlaps.length} 处：` +
        overlaps.map((overlap) => `${overlap.path}（${overlap.agents.join(' / ')}）`).join('；'),
    );
    notes.push('重叠路径要么先人工定谁为准，要么让其中一个子代理重跑并把改动让给另一个');
  }

  const order = [...applicable].sort((a, b) => a.localeCompare(b));
  const canApplyAll = artifacts.length > 0 && blocked.length === 0;

  return { artifacts: [...artifacts], order, applicable, blocked, overlaps, canApplyAll, notes };
}

/** 人读计划（markdown） */
export function renderMergePlan(plan: MergePlan): string {
  const lines: string[] = ['# 扇出产出合并计划', ''];
  lines.push(
    `- 产出 ${plan.artifacts.length} 份 ｜ 可直接合入 ${plan.applicable.length} 份 ｜ 阻断 ${plan.blocked.length} 份`,
  );
  lines.push(`- 整体结论：${plan.canApplyAll ? '可以按顺序全部合入' : '不能全部合入（见下方阻断原因）'}`);
  if (plan.order.length > 0) {
    lines.push('', '## 建议顺序');
    plan.order.forEach((agentId, index) => {
      const artifact = plan.artifacts.find((item) => item.agentId === agentId);
      lines.push(`${index + 1}. ${agentId} —— \`git apply ${artifact?.patchRelative ?? '?'}\``);
    });
  }
  if (plan.blocked.length > 0) {
    lines.push('', '## 阻断');
    for (const block of plan.blocked) {
      lines.push(`- ${block.agentId}`);
      for (const reason of block.reasons) lines.push(`  - ${reason}`);
    }
  }
  if (plan.overlaps.length > 0) {
    lines.push('', '## 路径重叠');
    for (const overlap of plan.overlaps) {
      lines.push(`- ${overlap.path}：${overlap.agents.join(' / ')}（${overlap.kinds.join(' / ')}）`);
    }
  }
  if (plan.notes.length > 0) {
    lines.push('', '## 说明');
    for (const note of plan.notes) lines.push(`- ${note}`);
  }
  return `${lines.join('\n')}\n`;
}

/** 把计划落盘到 `.ihui-agent/subagent-artifacts/merge-plan.{json,md}` */
export function writeMergePlan(
  sourcePath: string,
  plan: MergePlan,
): { jsonPath: string; markdownPath: string } {
  const root = path.join(sourcePath, '.ihui-agent', 'subagent-artifacts');
  fs.mkdirSync(root, { recursive: true });
  const jsonPath = path.join(root, 'merge-plan.json');
  const markdownPath = path.join(root, 'merge-plan.md');
  fs.writeFileSync(jsonPath, `${JSON.stringify(plan, null, 2)}\n`, 'utf8');
  fs.writeFileSync(markdownPath, renderMergePlan(plan), 'utf8');
  return { jsonPath, markdownPath };
}

/** 一行结论（给工具/命令输出用） */
export function formatMergePlanLine(plan: MergePlan): string {
  if (plan.artifacts.length === 0) return '[合并计划] 没有已收割的产出，无需合并';
  const head = `[合并计划] ${plan.artifacts.length} 份产出：可合 ${plan.applicable.length} 份，阻断 ${plan.blocked.length} 份`;
  if (!plan.canApplyAll) {
    const reasons = plan.blocked.map((block) => `${block.agentId}(${block.reasons.length} 条)`).join('、');
    return `${head}；阻断:${reasons}`;
  }
  return `${head}；建议顺序:${plan.order.join(' → ')}`;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
