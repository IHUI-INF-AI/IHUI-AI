// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 「我的任务」的文案与编号（2026-12-10 O76 拆分，口径不变） */
'use client'

import { masterStatusLabel, stripInternalIds } from './master-utils'

export const AGENT_LABELS: Record<string, string> = {
  master: '总管',
  researcher: '调研员',
  architect: '架构师',
  coder: '开发工程师',
  reviewer: '审核员',
  debugger: '调试员',
  'test-engineer': '测试工程师',
  tester: '测试员',
  writer: '文案',
  'conversation-task': '任务执行',
}

export const MODE_LABELS: Record<string, string> = {
  single: '单任务',
  parallel: '并行',
  pipeline: '流水线',
  debate: '辩论',
  vote: '投票',
  critique: '评审',
  team: '团队',
  hierarchical: '两级编排',
  decomposed: '任务拆解',
  recursive: '递归',
}

export const AVATAR_ACCENTS = ['#3b82f6', '#2f8f8a', '#8a6a2f', '#6f5cd6']

export function modeLabel(mode?: string): string {
  if (!mode) return ''
  return MODE_LABELS[mode] ?? '任务'
}

export function statusLabel(status?: string | null): string {
  return masterStatusLabel(status)
}

export function agentLabel(name?: string | null): string {
  const raw = String(name ?? '').trim()
  if (!raw) return '执行者'
  const normalized = raw.toLowerCase()
  return AGENT_LABELS[normalized] ?? (/\p{Script=Han}/u.test(raw) ? raw : '执行者')
}

export const TASK_NUMBERS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']

/** 任务是按顺序排的，给用户一个自然的序号，不再用“对话任务 01”这种内部叫法。 */
export function taskIndexLabel(index: number): string {
  if (!Number.isFinite(index) || index <= 0) return '任务'
  if (index <= 10) return `任务${TASK_NUMBERS[index]}`
  return `任务 ${index}`
}

/** 账本里的“对话任务”是内部拆分名；给用户看的描述统一说“任务”。 */
export function humanGoal(goal: string): string {
  return stripInternalIds(goal.replace(/对话任务/g, '任务'))
}

/** 从真实 task goal 推一个短任务名；不改写 goal 本身，卡片仍保留原始目标。 */
export function taskName(goal: string): string {
  const cleanGoal = humanGoal(goal)
  const rules: Array<[RegExp, string]> = [
    [/产物接口|前端入口/, '产物接口与前端入口'],
    [/登录态|页面可达/, '登录态与页面可达'],
    [/运行账本|任务列表/, '运行账本与任务列表'],
    [/文案|内容创作/, '内容创作'],
    [/代码|实现/, '代码实现'],
    [/测试|验收/, '测试验收'],
  ]
  for (const [pattern, title] of rules) {
    if (pattern.test(cleanGoal)) return title
  }
  const firstClause = cleanGoal
    .split(/[：:；;。]/)
    .map((part) => part.trim())
    .filter(Boolean)[0]
  const candidate = (firstClause || cleanGoal).replace(/^[\s:：;；,，.\-]+|[\s:：;；,，.\-]+$/g, '')
  // goal 里没有中文时宁可用“一条任务”，也不把英文 slug/测试编号甩给用户。
  if (!/[\u3400-\u9fff]/u.test(candidate)) return '一条任务'
  return candidate.slice(0, 18)
}

export function stringHash(value: string): number {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash
}
