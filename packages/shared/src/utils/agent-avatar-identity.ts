// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体统一身份纯函数（2026-12-16）。
 *
 * Web 的总管清单与 RN 的智能体抽屉以前各画一套：Web 有首字头像，RN 只有一行名字。
 * 这里把「名字 → 首字」「运行状态 → 环状态」「名字 → 确定性底色序号」三件事收成一份，
 * 两端只消费、不重写；外观（尺寸、圆角、颜色）仍由各端主题决定。
 */

export type AgentAvatarStatus = 'running' | 'failed' | 'paused' | 'active' | 'idle' | 'disabled'

/** 名字 → 首字。中文取前两个汉字；英文/混合取前两个词的首字母；实在没有就给「?」。 */
export function agentInitials(name: string): string {
  const normalized = String(name ?? '')
    .trim()
    .replace(/^@+/, '')
  if (!normalized) return '?'
  const first = normalized[0] ?? ''
  if (/[\u3400-\u9fff]/.test(first)) {
    const han = normalized.match(/[\u3400-\u9fff]/g) ?? []
    return han.slice(0, 2).join('') || first
  }
  const parts = normalized.split(/[\s._\-/·]+/).filter(Boolean)
  const firstPart = parts[0]
  const secondPart = parts[1]
  if (firstPart && secondPart) {
    return `${firstPart[0] ?? ''}${secondPart[0] ?? ''}`.toUpperCase()
  }
  return normalized.slice(0, 2).toUpperCase()
}

/**
 * 运行状态 + 定义状态 → 头像环状态。
 *
 * 优先级：在跑 > 失败/超时 > 暂停/等你确认 > 可用 > 停用 > 闲置。
 * `blocked` 是「卡在等你审批」，不是崩溃，归到琥珀色暂停档；
 * 这样用户看到红环就知道是真失败，不会被「待确认」吓到。
 */
export function agentAvatarStatus(input: {
  status?: string | null
  lastRunStatus?: string | null
}): AgentAvatarStatus {
  const run = String(input.lastRunStatus ?? '')
    .trim()
    .toLowerCase()
  if (run === 'running' || run === 'queued') return 'running'
  if (run === 'failed' || run === 'timeout') return 'failed'
  if (run === 'paused' || run === 'blocked') return 'paused'
  const status = String(input.status ?? '')
    .trim()
    .toLowerCase()
  if (status === 'active' || status === 'published') return 'active'
  if (status === 'disabled' || status === 'deleted' || status === 'archived') return 'disabled'
  return 'idle'
}

/**
 * 名字 → 中性底色序号（0/1/2）。
 *
 * 只用同名同序号，保证同一个人在 Web 与 RN 上永远是同一个底色；
 * 色板本身由两端各自提供，避免把 CSS 类名或十六进制色塞进共享层。
 */
export function agentAvatarToneIndex(name: string): number {
  const normalized = String(name ?? '').trim() || '未命名智能体'
  let hash = 0
  for (let index = 0; index < normalized.length; index += 1) {
    hash = (hash * 31 + normalized.charCodeAt(index)) >>> 0
  }
  return hash % 3
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
