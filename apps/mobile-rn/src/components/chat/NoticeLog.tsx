// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * NoticeLog —— 对话内「提示留痕」的 **RN 渲染层**(2026-11 立,2026-12-10 改挂载位)。
 *
 * 立因:轻提示(toast)是瞬时的,用户看到后一闪即消、既无法回看也无法记住。用户要求
 * 「凡 toast 都要在 AI 对话框里留痕」。2026-12-10 用户再定档(原话)：「别是现在这个结构
 * 在这里显示，而是真正在 ai 对话流里显示」—— 旧形态把全部记录平铺成日志挂在列表最末;
 * 现由宿主按发生时刻挂进**对应消息之后**(共享列表 `messageListSlots.tailNodes`),
 * 本组件只渲染"某条消息之后的那一簇提示",视觉取系统消息的居中灰条。
 *
 * 2026-11 收口:记录模型(`ChatNotice`/`NoticeKind`)、去重与上限(`appendNotice`/`NOTICE_LOG_CAP`)、
 * 持久化编解码(`serializeNoticeLog`/`parseNoticeLog`/`loadNoticeLog`/`saveNoticeLog`)全部下沉到
 * `@ihui/shared/chat/notice-log`,本文件**只做渲染**。这样 web 端留痕与本端是同一份行为契约 ——
 * 「RN 改一处、web 随源头同动」,而不是两端各养一套(历史教训见 `utils/host-toast.ts` 头注)。
 *
 * 边界:
 * - **不进后端上下文 / 历史**:记录是独立的 `notices` state,不混入 `messages`,故不会被
 *   当成对话内容发给模型,也不会落库 —— 它只是客户端的一份可视 trace。
 * - 文案原样来自 toast(各端已本地化),本组件零硬编码中文,不新增 i18n 键。
 * - 连续同文同类型在展示层折叠成一条并标 `×N`(判据同源 `groupNoticesForDisplay`)。
 */
import type { ReactElement } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Info, type LucideIcon } from 'lucide-react-native'
import type { ChatNotice, NoticeKind } from '@ihui/shared/chat/notice-log'
import { groupNoticesForDisplay } from '@ihui/shared/chat/notice-log'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { tokens } from '../../theme/active-tokens'

import { ICON_SIZES, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
// 记录模型与纯逻辑的**唯一真相源**在 shared;此处转出只为让既有 importer 不必改路径。
export {
  appendNotice,
  NOTICE_LOG_CAP,
  type ChatNotice,
  type NoticeKind,
} from '@ihui/shared/chat/notice-log'

// success/error/warning 语义走全端真相源(不再两端各用旧别名 X/AlertTriangle);
// info 真相源无对应语义 key,保留 Info。
const ICONS: Readonly<Record<NoticeKind, LucideIcon>> = {
  success: semanticIconComponent('success'),
  error: semanticIconComponent('error'),
  warning: semanticIconComponent('warning'),
  info: Info,
}

const COLORS: Readonly<Record<NoticeKind, string>> = {
  success: tokens.success.deep,
  error: tokens.danger.DEFAULT,
  warning: tokens.warning.amberText,
  info: tokens.text.secondary,
}

function fmtTime(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function NoticeLog({ notices }: { notices: readonly ChatNotice[] }): ReactElement | null {
  if (notices.length === 0) return null
  const entries = groupNoticesForDisplay(notices)
  if (entries.length === 0) return null
  return (
    <View style={styles.wrap}>
      {entries.map((n) => {
        const Icon = ICONS[n.kind]
        return (
          <View key={n.id} style={styles.bar}>
            <Icon size={ICON_SIZES.xs} color={COLORS[n.kind]} />
            <Text style={styles.time}>{fmtTime(n.ts)}</Text>
            <Text style={styles.text} selectable>
              {n.text}
              {n.count > 1 ? ` ×${n.count}` : ''}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  // 居中系统提示条:与消息列同宽约束(80%),不抢正文视觉权重
  wrap: {
    marginTop: rnSpacing.sm,
    marginBottom: rnSpacing['2xs'],
    gap: rnSpacing.xs,
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rnSpacing['xs-loose'],
    maxWidth: '80%',
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.md,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  time: {
    ...rnType.caption,
    color: tokens.text.medium,
  },
  text: {
    flexShrink: 1,
    ...rnType.label,
    color: tokens.text.secondary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
