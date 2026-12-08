/**
 * AI 总管 ·「我的任务」小程序页（2026-12-09 立）。
 *
 * 屏体在 `@ihui/rn-app`（与 RN 同一份），数据与取词都在 RN 壳
 * `apps/mobile-rn/src/screens/MasterTasksScreen.tsx` 里，本页只做两件事：
 * 套 ThemeRoot、把壳挂上来。端内不写布局、不写取数，源头改一笔这里自动跟随。
 */
import ThemeRoot from '@/components/ThemeRoot'
import { MasterTasksScreen as MasterTasksScreenShell } from '@rn-shells/MasterTasksScreen'

export default function MasterTasksPage() {
  return (
    <ThemeRoot>
      <MasterTasksScreenShell />
    </ThemeRoot>
  )
}
