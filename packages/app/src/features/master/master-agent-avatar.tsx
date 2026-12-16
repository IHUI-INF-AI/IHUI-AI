// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体头像（RN，2026-12-16）。
 *
 * 与 Web 的 `AgentAvatar` 共用同一份首字/状态/底色判据（`@ihui/shared`），
 * 只把外观换成 RN 的尺寸与 master 色板；不在这里另写一套名字截取或哈希。
 */
import { Text, View } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor } from '@ihui/design-tokens'
import { agentAvatarToneIndex, agentInitials, type AgentAvatarStatus } from '@ihui/shared'

import type { AppThemeTokens } from '../../theme/tokens'

const SIZES = { sm: 28, md: 36 } as const
const TEXT_SIZE = { sm: 10, md: 12 } as const

export function MasterAgentAvatar({
  name,
  status = 'idle',
  size = 'sm',
  tk,
}: {
  name: string
  status?: AgentAvatarStatus
  size?: keyof typeof SIZES
  tk: AppThemeTokens
}) {
  const label = String(name ?? '').trim() || '未命名智能体'
  const tones = [tk.surface.muted, tk.surface.inputBg, tk.surface.chrome]
  const tone = tones[agentAvatarToneIndex(label)] ?? tk.surface.muted
  // 状态环(2026-12-17 收口,门 344 R36):原先靠 2dp padding + backgroundColor 铺出「伪描边环」,
  // 实际是一圈 2dp 金/红/琥珀粗框;现改为 1px 真描边,与 Web AgentAvatar(p-px)同档;
  // 可用/闲置态落回中性发丝线 stroke.default(不再用 transparent 让内框单独描边)。
  const ring =
    status === 'running'
      ? tk.vip.goldText
      : status === 'failed'
        ? tk.danger.DEFAULT
        : status === 'paused'
          ? tk.warning.amberText
          : tk.stroke.default

  return (
    <View
      testID="master-agent-avatar"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: SIZES[size],
        height: SIZES[size],
        borderRadius: rnRadiusFor.card,
        borderWidth: 1,
        borderColor: ring,
        backgroundColor: tone,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          fontSize: TEXT_SIZE[size],
          lineHeight: TEXT_SIZE[size] + 2,
          fontWeight: FONT_WEIGHTS.semibold,
          color: tk.text.primary,
          textAlign: 'center',
        }}
      >
        {agentInitials(label)}
      </Text>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
