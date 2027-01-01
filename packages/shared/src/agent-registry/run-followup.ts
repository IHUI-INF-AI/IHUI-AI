// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 任务跟进的指令文案（2026-12-16 上收，单一真相源）。
 *
 * Web 任务卡、RN 任务卡共用这一份：失败任务的三条恢复路
 * （原样重试 / 换人重跑 / 改要求）与已结束任务的「复盘」。
 * 不把 runId 丢给用户抄，只把智能体名、原目标、结果说成人话交给总管。
 */
export type RunFollowupKind = 'retry' | 'reassign' | 'modify' | 'takeover' | 'recap'

export interface RunFollowupInput {
  runId: string
  definitionName: string
  goal: string
  /** 「改要求」时用户编辑后的新目标；缺省退回原目标。 */
  revisedGoal?: string | null
  errorMessage?: string | null
  /** 任务终态（复盘用）：缺省按「已结束」说。 */
  status?: string | null
  /** 产物件数（复盘用）。 */
  artifactCount?: number
  /** 开始/结束时间（复盘用，用来写清用时）。 */
  startedAt?: string | null
  endedAt?: string | null
}

function clip(text: string | null | undefined, limit = 240): string {
  const value = String(text ?? '').trim()
  if (!value) return ''
  return value.length > limit ? `${value.slice(0, limit)}…` : value
}

const RECAP_STATUS_TEXT: Record<string, string> = {
  succeeded: '已成功',
  failed: '失败',
  canceled: '已取消',
  cancelled: '已取消',
  timeout: '超时',
  blocked: '等你确认',
}

/** 复盘状态 → 共享词库 `master.followup.status*` 尾缀。 */
const RECAP_STATUS_KEYS: Record<string, string> = {
  succeeded: 'statusSucceeded',
  failed: 'statusFailed',
  canceled: 'statusCanceled',
  cancelled: 'statusCanceled',
  timeout: 'statusTimeout',
  blocked: 'statusBlocked',
}

/** 跟进文案翻译器：key 为完整路径 `master.followup.*`，占位符由宿主按当前语言替换。 */
export type RunFollowupTranslate = (key: string, params?: Record<string, string | number>) => string

function recapDuration(input: RunFollowupInput, translate?: RunFollowupTranslate | null): string {
  if (!input.startedAt || !input.endedAt) return ''
  const ms = new Date(input.endedAt).getTime() - new Date(input.startedAt).getTime()
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const seconds = Math.round(ms / 1000)
  if (translate) {
    return seconds < 60
      ? translate('master.followup.durationSec', { seconds })
      : translate('master.followup.durationMinSec', {
          minutes: Math.floor(seconds / 60),
          seconds: seconds % 60,
        })
  }
  if (seconds < 60) return `；用时 ${seconds} 秒`
  return `；用时 ${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`
}

/**
 * 四种动作各说一句人能听懂的话，真正的派单/换人判断仍由总管按工具链执行。
 * 传了 translate 时按当前语言取共享词库 `master.followup.*`；不传保持原中文兜底（旧调用/单测）。
 */
export function buildRunFollowupText(
  kind: RunFollowupKind,
  input: RunFollowupInput,
  translate?: RunFollowupTranslate | null,
): string {
  if (translate) {
    const name = input.definitionName || translate('master.followup.defaultAgent')
    const goal = clip(input.goal, 400) || translate('master.followup.missingGoal')
    const reason = clip(input.errorMessage)
    const reasonText = reason ? translate('master.followup.reasonSuffix', { reason }) : ''
    if (kind === 'retry') {
      return translate('master.followup.retry', { name, reason: reasonText, goal })
    }
    if (kind === 'reassign') {
      return translate('master.followup.reassign', { name, reason: reasonText, goal })
    }
    if (kind === 'modify') {
      const revised = clip(input.revisedGoal, 400) || goal
      return translate('master.followup.modify', { name, reason: reasonText, goal: revised })
    }
    if (kind === 'takeover') {
      return translate('master.followup.takeover', { name, reason: reasonText })
    }
    const statusKey = RECAP_STATUS_KEYS[String(input.status ?? '').trim()] ?? 'statusEnded'
    const status = translate(`master.followup.${statusKey}`)
    const artifactCount =
      typeof input.artifactCount === 'number' && input.artifactCount > 0
        ? translate('master.followup.artifacts', { count: input.artifactCount })
        : ''
    return translate('master.followup.recap', {
      name,
      goal: clip(input.goal, 200) || translate('master.followup.missingGoal'),
      status,
      duration: recapDuration(input, translate),
      artifacts: artifactCount,
    })
  }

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
  if (kind === 'modify') {
    const revised = clip(input.revisedGoal, 400) || goal
    return `「${name}」这次失败了${reasonText}。我改了要求，请按新要求重新安排合适的执行者去做：${revised}。做完告诉我新的运行编号和结果。`
  }
  if (kind === 'recap') {
    const status = RECAP_STATUS_TEXT[String(input.status ?? '').trim()] ?? '已结束'
    const artifacts =
      typeof input.artifactCount === 'number' && input.artifactCount > 0
        ? `；产物 ${input.artifactCount} 件`
        : ''
    // 措辞刻意绕开记忆抽取强标记（记住/以后/下次/教训/别/不要/避免/规范/统一/务必/约定）：
    // 这条只是请总管复盘，本身不该被 remember_master_turn 存成一条长期记忆。
    return `「${name}」这单任务已经结束（目标：${clip(input.goal, 200) || '（原目标没记下）'}；状态：${status}${recapDuration(input)}${artifacts}）。请复盘：用三句话讲清最后拿到了什么、哪一步做得好；提炼一条可复用的做法；值得推进就给一个下一步建议。只做复盘，不重新派单。`
  }
  return `「${name}」这次失败了${reasonText}。我自己接手：请把它做到哪一步、还差什么、我下一步做什么列清楚，不要直接再派单。`
}
