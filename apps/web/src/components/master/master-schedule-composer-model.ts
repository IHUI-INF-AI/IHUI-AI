// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { firstTriggerConfigValue } from '@ihui/shared/master'

import { ALWAYS_ON_INTERVAL_MINUTES } from './master-expand-kits'
import { MASTER_FOCUS_RING } from './master-form-fields'

export type TriggerKind = 'always' | 'daily' | 'interval' | 'once'

/** 表单输入框共用外观（与总管其他表单同一套描边 / 聚焦环）。 */
export const SCHEDULE_FIELD_CLASS = `w-full rounded-md border border-line-container bg-master-surface px-2 py-1.5 text-size-label text-master-ink placeholder:text-master-ink-faint ${MASTER_FOCUS_RING}`

/** 编辑入口传进来的那一条（结构对得上列表项即可，不反向 import 弹窗）。 */
export interface ScheduleDraft {
  taskId: string
  kind: 'remind' | 'dispatch'
  mode?: string | null
  target: string | null
  text: string
  triggerType: string
  triggerConfig: Record<string, unknown>
}

/** ISO 时刻 → `datetime-local` 认的本地 `YYYY-MM-DDTHH:mm`。 */
function toLocalInput(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`
}

/** 把一条现有任务还原成表单初值（改一条时要看得见原来是什么）。 */
export function draftOf(initial: ScheduleDraft) {
  const config = initial.triggerConfig ?? {}
  const triggerType = String(initial.triggerType ?? '')
  let kind: TriggerKind = 'daily'
  let dailyAt = '09:00'
  let minutes = '60'
  let at = ''
  if (triggerType === 'interval') {
    const currentMinutes = Number(
      firstTriggerConfigValue(config, 'minutes', 'everyMinutes', 'interval', 'seconds') || 60,
    )
    // 后端最小间隔 5 分钟就是 7×24 常驻节奏：编辑时直接归到「7×24 常驻」，不让人再看到「每隔 5 分钟」的冷冰冰写法。
    if (currentMinutes === ALWAYS_ON_INTERVAL_MINUTES) {
      kind = 'always'
      minutes = String(ALWAYS_ON_INTERVAL_MINUTES)
    } else {
      kind = 'interval'
      minutes = String(currentMinutes)
    }
  } else if (triggerType === 'date') {
    kind = 'once'
    const iso = firstTriggerConfigValue(
      config,
      'at',
      'runAt',
      'run_at',
      'when',
      'iso',
      'scheduledAt',
    )
    at = iso ? toLocalInput(iso) : ''
  } else {
    const hour = Number(firstTriggerConfigValue(config, 'hour') || 9)
    const minute = Number(firstTriggerConfigValue(config, 'minute') || 0)
    if (Number.isFinite(hour) && Number.isFinite(minute)) {
      dailyAt = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    }
  }
  // 工作流（pipeline/parallel/team…）的 target 是「流水线 N 步」这类描述，不是智能体名，
  // 回填进智能体框会指错人；这种条目的编辑只放时间与文案，派活编排原样保留。
  const isWorkflow = Boolean(initial.kind === 'dispatch' && initial.mode)
  return {
    text: initial.text ?? '',
    kind,
    dailyAt,
    minutes,
    at,
    agent: !isWorkflow && initial.kind === 'dispatch' ? (initial.target ?? '') : '',
    isWorkflow,
  }
}

/** 把上游 detail.code 翻成能让用户动手的下一步。 */
export function scheduleErrorHint(
  status: number,
  body: { message?: string; errorCode?: string },
): string {
  // 2026-12-12 门 73：请求改走 @ihui/api-client 后，结论码不再需要自己解析 detail——
  // 客户端库已按「顶层 errorCode → detail.errorCode → detail.code」三级派生到 errorCode。
  const code = String(body.errorCode ?? '')
  if (code === 'SCHEDULE_QUOTA_REACHED') return '每人最多 20 条，先撤销几条旧的再建'
  if (code === 'SCHEDULER_UNAVAILABLE') return '调度器没起来，任务不会触发；先让服务恢复再建'
  if (code === 'SCHEDULE_MODE_CONFLICT') return '「指派给某个智能体」和「多智能体工作流」只能二选一'
  if (code === 'SCHEDULE_TIME_REQUIRED') return '还要选触发时间'
  if (code === 'SCHEDULE_TIME_INVALID') return '时间格式不对，换一个再试'
  if (code === 'SCHEDULE_LOGIN_REQUIRED') return '先登录，定时任务按账号归属'
  if (body.message) return body.message
  return status === 502 ? '定时任务面暂时连不上，稍后再试' : '没建成，稍后再试'
}
