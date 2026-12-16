// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 失败运行的三种恢复指令文案（2026-12-16 上收，单一真相源）。
 *
 * Web 失败任务卡的「原样重试 / 换人重跑 / 我接手」与 RN 任务卡共用这一份；
 * 不把 runId 丢给用户抄，只把智能体名、原目标、失败原因说成人话交给总管。
 */
export type RunFollowupKind = 'retry' | 'reassign' | 'takeover'

export interface RunFollowupInput {
  runId: string
  definitionName: string
  goal: string
  errorMessage?: string | null
}

function clip(text: string | null | undefined, limit = 240): string {
  const value = String(text ?? '').trim()
  if (!value) return ''
  return value.length > limit ? `${value.slice(0, limit)}…` : value
}

/** 三种动作各说一句人能听懂的话，真正的派单/换人判断仍由总管按工具链执行。 */
export function buildRunFollowupText(kind: RunFollowupKind, input: RunFollowupInput): string {
  const name = input.definitionName || '执行智能体'
  const reason = clip(input.errorMessage)
  const goal = clip(input.goal, 400) || '（原目标没记下）'
  const reasonText = reason ? `（失败原因：${reason}）` : ''

  if (kind === 'retry') {
    return `刚才「${name}」这次失败了${reasonText}。请原样重试同一目标：${goal}。重试完告诉我新的运行编号和结果。`
  }
  if (kind === 'reassign') {
    return `「${name}」这次失败了${reasonText}。请从智能体库里挑一个能力更合适、最近成功率更高的重跑同一目标：${goal}。先告诉我换成谁、为什么换，再用 run_retry 的 reassignTo 落地；如果这次是多参与者编排，别猜换哪一个，按原步骤重新派并写明每一步由谁做。`
  }
  return `「${name}」这次失败了${reasonText}。我自己接手：请把它做到哪一步、还差什么、我下一步做什么列清楚，不要直接再派单。`
}
