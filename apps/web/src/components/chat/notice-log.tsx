// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * ChatNoticeEntries —— 对话内「提示留痕」的 **web 渲染层**(2026-11 立,2026-12-10 改挂载位)。
 *
 * 立因:用户要求「凡 toast 都要在 AI 对话框里留痕」—— sonner 的光条 4s 就消失,无法回看。
 *
 * 2026-12-10 用户口径(原话)：「别是现在这个结构在这里显示，而是真正在 ai 对话流里显示」。
 * 旧形态是消息列表最末一块平铺日志(小灰字逐行堆叠),看着像系统调试输出、不像对话内容。
 * 现改为**按发生时刻插进消息之间**的系统提示条(与后端 system 角色的居中灰条同一视觉语言):
 * 归属判据在 `@ihui/shared/chat/notice-log` 的 `placeNotices`,本组件只渲染"某条消息之后的
 * 那一簇提示",由 MessageList 挂进对应消息的测高块里(随消息滚动、窗口化口径不变)。
 *
 * 视觉与 RN/小程序对齐(同一套语义):
 * - 一条一行:语义色图标 + `HH:mm` + 文案,居中、宽度不超过消息列的 80%;
 * - 类型色:success 绿 / error 红 / warning 琥珀 / info 次要文字色;
 * - 文案原样来自 toast(上游已本地化),本组件零硬编码中文,不新增 i18n 键;
 * - 连续同文同类型在**展示层**折叠成一条并标 `×N`(桌面桥接降级这类反复刷屏不再糊一屏),
 *   记录本身一条不丢,判据同源在 `groupNoticesForDisplay`。
 *
 * 边界:记录不进后端上下文/历史(独立 store,不混入 `messages`),只是客户端可视 trace。
 */
import { memo, type ComponentType, type ReactElement } from 'react'
import { Info } from 'lucide-react'
import type { ChatNotice, NoticeKind } from '@ihui/shared/chat/notice-log'
import { groupNoticesForDisplay } from '@ihui/shared/chat/notice-log'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { formatDateTimeFields } from '@/lib/format'

// success/error/warning 语义走全端真相源(不再两端各用旧别名 X/AlertTriangle);
// info 真相源无对应语义 key,保留 Info。
const ICONS: Readonly<Record<NoticeKind, ComponentType<{ className?: string }>>> = {
  success: semanticIconComponent('success'),
  error: semanticIconComponent('error'),
  warning: semanticIconComponent('warning'),
  info: Info,
}

const COLORS: Readonly<Record<NoticeKind, string>> = {
  success: 'text-emerald-600 dark:text-emerald-400',
  error: 'text-red-600 dark:text-red-400',
  warning: 'text-amber-600 dark:text-amber-400',
  info: 'text-muted-foreground',
}

function fmtTime(ts: number): string {
  return formatDateTimeFields(
    ts,
    { hour: '2-digit', minute: '2-digit' },
    { locale: null, hour12: false, empty: '' },
  )
}

/** 渲染一簇提示(挂在某条消息之后;空簇返回 null,不占位) */
function ChatNoticeEntriesImpl({
  notices,
}: {
  notices: readonly ChatNotice[]
}): ReactElement | null {
  if (notices.length === 0) return null
  const entries = groupNoticesForDisplay(notices)
  // 整簇都是已知历史噪声时，不要留下一个空的 flex 占位（会把相邻消息间距撑开）。
  if (entries.length === 0) return null
  return (
    <div className="my-1 flex flex-col items-center gap-1" data-testid="chat-notice-entries">
      {entries.map((n) => {
        const Icon = ICONS[n.kind]
        return (
          <div
            key={n.id}
            className="flex max-w-[80%] items-start gap-1.5 rounded-md bg-muted-soft px-3 py-1.5"
            data-notice-kind={n.kind}
          >
            <Icon className={`mt-0.5 h-3 w-3 shrink-0 ${COLORS[n.kind]}`} aria-hidden />
            <span className="shrink-0 text-size-caption leading-4 text-muted-foreground/70 tabular-nums">
              {fmtTime(n.ts)}
            </span>
            <span className="font-[weight:inherit] min-w-0 flex-1 select-text break-words text-label leading-4 text-muted-foreground">
              {n.text}
              {n.count > 1 ? ` ×${n.count}` : ''}
            </span>
          </div>
        )
      })}
    </div>
  )
}

export const ChatNoticeEntries = memo(ChatNoticeEntriesImpl)
ChatNoticeEntries.displayName = 'ChatNoticeEntries'

export default ChatNoticeEntries
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
