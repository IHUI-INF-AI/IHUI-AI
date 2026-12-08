// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
import { AlertTriangle } from 'lucide-react'

/**
 * 事件查询降级提示(与「30 天无事件」互斥)。
 *
 * 后端在查询失败时回 HTTP 200 + `degraded: true`(为了不改状态页整体可用性),
 * 若这里仍按空列表渲染"无事件记录",就是把「没判成」写成「判过了」—— 用户看到的
 * 是"一切正常",而故障列表根本没取到。降级必须可见。
 * 观感沿用 status/page.tsx 里 degraded 徽章同一档(bg-amber-500/10 + amber-600/dark:amber-400),
 * 图标用 lucide,不用 title 属性提示、不用分割线。
 *
 * 2026-12-07:从 app/status/page.tsx 抽出。Next 16 构建期会校验页面文件的导出集合,
 * 页面里再 export 这个组件会直接判构建失败(TS2344)。
 */
export function IncidentsUnavailableNotice({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md bg-amber-500/10 px-3 py-2">
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <span className="text-body text-amber-600 dark:text-amber-400">{label}</span>
    </div>
  )
}
