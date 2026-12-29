// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { MasterCockpit } from '@/components/master/MasterCockpit'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('masterMeta')
  return {
    title: t('cockpitTitle'),
    description: t('cockpitDesc'),
    robots: { index: false, follow: false },
  }
}

/**
 * 总管只有一个门（2026-12-13 收敛）：
 * `?view=artifacts|tasks|collab` 是同一驾驶舱的深链，打开舱体并把对应工作区面板铺在
 * 固定主工作区内容槽内；不带 view 就是驾驶舱本体。
 *
 * 三处刻意不进白名单：
 * - `registry`：驾驶舱左栏本来就是智能体库，再叠一层工作区面板等于把同一份清单画两遍。
 * - `approvals`：审批走 `/master/approvals` 的三端同一份屏（带逐字输入名称闸），
 *   不在这里开旧工作区面板，否则同一件事会出现两个安全口径。
 * - 其他乱填的值：直接忽略，不留给用户一个空白工作区面板。
 *
 * 2026-12-14 补 `health`：全员体检是只读一屏，没有自己的页面路由，
 * 但它值得被直接指过去（「点这个链接看谁在爆红」），所以给它一条深链。
 *
 * 2026-12-17 补 `schedule`：定时任务此前只有动态栏「待办」里的弹窗一条路，
 * 手机端早有独立屏、桌面端既不能直接指过去、命令面板也搜不到；补成深链，
 * 打开驾驶舱并直接弹「待办（定时任务与待你确认）」。
 *
 * 2026-12-17 再补 `ledger`：经营账本（产出与成本）只读一屏，与 `health` 同档，
 * 让命令面板和外部链接都能直接指到这屏。
 *
 * 2026-12-17 再补 `expand`：扩编（现成班组套件一键补岗），与 `ledger`/`health` 同档。
 *
 * 2026-12-17 再补 `monetize`：变现路径（盘点产出与上架 → 让总管写变现方案 → 去页面落地），同档。
 *
 * 2026-12-19 再补 `project`：项目档案 / 项目切换（总管能读哪些项目、Git 与计划摘要、一键交给总管），
 * 命令面板搜「项目 / 档案 / 切换项目」能直达，关闭后回退驾驶舱根。
 */
const DEEP_LINK_VIEWS: ReadonlySet<string> = new Set([
  'artifacts',
  'tasks',
  'collab',
  'health',
  'schedule',
  'ledger',
  'expand',
  'monetize',
  'project',
])

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const raw = params.view
  const view = Array.isArray(raw) ? raw[0] : raw
  const initialView =
    view && DEEP_LINK_VIEWS.has(view)
      ? (view as
          | 'artifacts'
          | 'tasks'
          | 'collab'
          | 'health'
          | 'schedule'
          | 'ledger'
          | 'expand'
          | 'monetize'
          | 'project')
      : undefined
  const rawRun = params.run
  const rawRunText = typeof rawRun === 'string' ? rawRun.trim() : ''
  const initialRunId = rawRunText ? rawRunText.slice(0, 200) : undefined
  return <MasterCockpit initialView={initialView} initialRunId={initialRunId} />
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
