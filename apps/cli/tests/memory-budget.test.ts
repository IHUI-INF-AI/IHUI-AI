// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 记忆分层 + 注入预算 —— 判据测试（2026-11-30）。
 *
 * 钉住四条契约：层映射（global→always / project→working / ondemand 不进提示）、
 * 同 key 去重（层高 > 更新 > 权重）、预算裁剪逐条留痕、单条超长时截断带 truncated 标记。
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MEMORY_PROMPT_MAX_BYTES,
  planMemoryInjection,
  type MemoryCandidate,
} from '../src/memory-budget.js';

const here = dirname(fileURLToPath(import.meta.url));

function bytes(text: string): number {
  return Buffer.byteLength(text, 'utf8');
}

describe('planMemoryInjection', () => {
  it('没有条目时不产出注入段（空串而非空标题）', () => {
    const plan = planMemoryInjection([]);
    expect(plan.text).toBe('');
    expect(plan.bytes).toBe(0);
    expect(plan.included).toEqual([]);
  });

  it('层映射：global → always，project → working，ondemand 一律不进提示', () => {
    const plan = planMemoryInjection([
      { text: '用户偏好中文', source: 'global', category: '偏好' },
      { text: '本仓用 pnpm workspaces', source: 'project', category: '工程' },
      { text: '临时观察：周三下午带宽差', tier: 'ondemand' },
    ]);
    expect(plan.included.map((entry) => entry.tier)).toEqual(['always', 'working']);
    expect(plan.dropped).toEqual([
      expect.objectContaining({ reason: 'ondemand' }),
    ]);
    const lines = plan.text.split('\n');
    // 稳定顺序：always 分节在前，working 在后
    expect(lines[0]).toBe('## Memory(跨会话记忆)');
    expect(lines[1]).toBe('### 长期记忆(1 条)');
    expect(lines.indexOf('### 项目记忆(1 条)')).toBeGreaterThan(lines.indexOf('### 长期记忆(1 条)'));
  });

  it('同 key 去重：层更高者胜（global 压过 project）', () => {
    const plan = planMemoryInjection([
      { text: '喜欢 TypeScript', source: 'project', category: '偏好' },
      { text: '  喜欢   TypeScript ', source: 'global', category: '偏好' },
    ]);
    expect(plan.included).toHaveLength(1);
    expect(plan.included[0]).toMatchObject({ tier: 'always' });
    expect(plan.included[0]?.text.replace(/\s+/g, ' ')).toBe('喜欢 TypeScript');
    expect(plan.dropped).toEqual([expect.objectContaining({ reason: 'duplicate' })]);
  });

  it('同层同 key：updatedAt 更新者胜', () => {
    const plan = planMemoryInjection([
      { text: '默认分支 main', source: 'project', updatedAt: 1 },
      { text: '默认分支 main', source: 'project', updatedAt: 2 },
    ]);
    expect(plan.included).toHaveLength(1);
    expect(plan.dropped).toHaveLength(1);
    expect(plan.dropped[0]?.reason).toBe('duplicate');
  });

  it('空条目直接剔除，不占预算', () => {
    const plan = planMemoryInjection([{ text: '   ' }, { text: '真条目', source: 'project' }]);
    expect(plan.dropped.some((entry) => entry.reason === 'empty')).toBe(true);
    expect(plan.included).toHaveLength(1);
  });

  it('预算裁剪：超出预算的条目逐条留痕（原因 budget），已进的不被反悔', () => {
    const long = '这是一条很长的记忆'.repeat(3); // 9 字 → 27 字节
    const plan = planMemoryInjection(
      [
        { text: `${long}甲`, source: 'global', category: '甲' },
        { text: `${long}乙`, source: 'global', category: '乙' },
        { text: `${long}丙`, source: 'global', category: '丙' },
      ],
      { maxBytes: 200 },
    );
    expect(plan.included.length).toBeGreaterThanOrEqual(1);
    expect(plan.dropped.every((entry) => entry.reason === 'budget')).toBe(true);
    expect(plan.bytes).toBeLessThanOrEqual(200);
  });

  it('单条就超预算：截断塞入并带 truncated 标记（模型能看见自己拿到的是截断版）', () => {
    const text = '超长记忆'.repeat(100); // 400 字
    const plan = planMemoryInjection([{ text, source: 'global', category: '偏好' }], { maxBytes: 200 });
    expect(plan.text).toContain('[truncated:true');
    expect(plan.truncated).toBe(true);
    expect(plan.bytes).toBeLessThanOrEqual(200);
    expect(plan.dropped).toHaveLength(0);
  });

  it('默认预算为正且 bytes 与文本实际字节一致', () => {
    const plan = planMemoryInjection([
      { text: '用户常住长春', source: 'global', category: '画像' },
      { text: '仓库用 pnpm 离线装', source: 'project', category: '工程' },
    ]);
    expect(DEFAULT_MEMORY_PROMPT_MAX_BYTES).toBeGreaterThan(0);
    expect(plan.bytes).toBe(bytes(plan.text));
    expect(plan.budgetBytes).toBe(DEFAULT_MEMORY_PROMPT_MAX_BYTES);
  });

  it('纯函数：同输入两次结果逐字相同', () => {
    const input: MemoryCandidate[] = [
      { text: 'A 事实', source: 'global' },
      { text: 'B 事实', source: 'project' },
    ];
    expect(planMemoryInjection(input)).toEqual(planMemoryInjection(input));
  });

  it('优先级只在同层同分类间影响顺序', () => {
    const plan = planMemoryInjection([
      { text: '低优先', source: 'project', category: '同组', priority: 1 },
      { text: '高优先', source: 'project', category: '同组', priority: 9 },
    ]);
    expect(plan.included[0]?.text).toBe('高优先');
  });

  it('源码守门：agent 的 session-start 记忆注入真的带了预算（不是只造了预算器）', () => {
    const src = readFileSync(join(here, '../src/commands/agent.ts'), 'utf8');
    expect(src).toMatch(/loadMemoryForPrompt\(opts\.workspacePath, 'session-start', \{[\s\S]{0,120}maxPromptBytes: DEFAULT_MEMORY_PROMPT_MAX_BYTES/);
    // 记忆层自己的注入也有预算档，且超预算时留一行说明（不得静默丢条）
    const memSrc = readFileSync(join(here, '../src/memory/index.ts'), 'utf8');
    expect(memSrc).toMatch(/formatMemoryForPrompt\([\s\S]{0,80}\{\s*maxBytes/);
    expect(memSrc).toContain('超出记忆预算');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
