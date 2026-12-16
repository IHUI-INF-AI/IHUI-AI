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
import { rnSpacing, FONT_WEIGHTS, rnRadiusFor } from '@ihui/design-tokens'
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
  const ring =
    status === 'running'
      ? tk.vip.goldText
      : status === 'failed'
        ? tk.danger.DEFAULT
        : status === 'paused'
          ? tk.warning.amberText
          : 'transparent'

  return (
    <View
      testID="master-agent-avatar"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        padding: rnSpacing['2xs'],
        borderRadius: rnRadiusFor.card,
        backgroundColor: ring,
      }}
    >
      <View
        style={{
          width: SIZES[size] - 4,
          height: SIZES[size] - 4,
          borderRadius: rnRadiusFor.control,
          borderWidth: 1,
          borderColor: tk.stroke.default,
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
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
