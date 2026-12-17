// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏的页头小徽章、默认欢迎语与时间格式（2026-12-10 O76 第三十二刀）。
 */
import { Text, View } from 'react-native'
import { judgeMasterPulse, type MasterPulseCounts } from '@ihui/shared'
import { rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'

// color-literal-exempt: 删除类操作的专用红(比 danger 档更深更沉,三端历史一致);换 token 会与危险提示红糊在一起
export const AGENT_DELETE_COLOR = '#d9534f'

/** 总管三态小徽章：与 Web 侧栏、悬浮窗同一判据，说人话不甩数字堆。 */
export function MasterPulseInline({ pulse, tk }: { pulse: MasterPulseCounts; tk: AppThemeTokens }) {
  const state = judgeMasterPulse(pulse)
  const textStyle = {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    color: tk.text.secondary,
  }
  if (state === 'unknown') {
    return <Text style={textStyle}>未同步</Text>
  }
  if (state === 'quiet') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] }}>
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: rnRadiusFor.full,
            backgroundColor: tk.success.deepText,
          }}
        />
        <Text style={textStyle}>空闲</Text>
      </View>
    )
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs }}>
      {pulse.active ? <Text style={textStyle}>{pulse.active} 在跑</Text> : null}
      {pulse.pending ? <Text style={textStyle}>{pulse.pending} 待确认</Text> : null}
      {pulse.failed ? <Text style={textStyle}>{pulse.failed} 失败</Text> : null}
    </View>
  )
}

export const DEFAULT_WELCOME = [
  '你专心做你的，有进展或需要你拿主意的事，我会回来找你。',
  '可以这样开口：跑一遍一人公司样板，从拆岗位、派活到上架草案走通一遍。',
  '也可以说：看看我现在有哪些智能体，或建一个专写小红书文案的智能体。',
]

/**
 * 会话时间:当天只给时:分,跨天给月/日。Intl 在小程序 iOS 上可能被裁,
 * 取不到就返回空串 —— 少一个时间戳不该让整行渲染失败。
 */
export function formatSessionTime(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    const now = new Date()
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    return new Intl.DateTimeFormat(
      'zh-CN',
      sameDay
        ? { hour: '2-digit', minute: '2-digit', hour12: false }
        : { month: '2-digit', day: '2-digit' },
    ).format(date)
  } catch {
    return ''
  }
}
